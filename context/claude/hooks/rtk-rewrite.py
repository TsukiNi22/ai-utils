#!/usr/bin/env python3
"""
PreToolUse hook on Bash: the bare aliased names guarded, then `rtk hook claude`.

Usage: ~/.claude/hooks/rtk-rewrite.py < hook-input.json    (installed by ./setup.sh context install)

A shell of the agent can load the aliases of the user, some of them harmful (`git` -> `lock`). Each name typed bare at a
command position (quotes, comments and heredoc bodies left alone) gets the decision of its alias: `keep` (as written),
`bypass` (`command name`, a shell builtin `builtin name`) or `refuse` (the command is stopped with a reason). Decisions:
~/.config/xcluster/aliases.json (written by xcluster, read here), else by default: an alias that locks, ends the session,
shuts down or deletes is bypassed (an editor refused), a name that is also a command or a builtin is bypassed, a name
that only exists as an alias is kept. The alias list of the shell comes from ~/.cache/ai-utils/shell-aliases.txt
(written by session-aliases.sh, built here when missing or older than the rc file): no shell start per command.

Then `\\name` becomes `command name` too (rtk skips the backslash form) and rtk decides. No rtk: only the guard.
"""

import json
import os
import re
import shutil
import subprocess
import sys

TIMEOUT = 10

REGISTRY = "~/.config/xcluster/aliases.json"
CACHE = "~/.cache/ai-utils/shell-aliases.txt"
RC_FILES = {"zsh": ("~/.zshenv", "~/.zshrc", "~/.zsh_aliases", "~/.aliases"), "bash": ("~/.bashrc", "~/.bash_aliases")}

DECISIONS = ("keep", "bypass", "refuse")
EDITORS = {"vi", "vim", "nvim", "nano"}
# Commands of an alias value that lock, end the session, shut down or destroy
DANGEROUS = {"lock", "hyprlock", "swaylock", "i3lock", "shutdown", "reboot", "poweroff", "halt", "logout", "shred", "mkfs", "wipefs"}
SESSION = re.compile(r"\b(?:loginctl\s+(?:lock|terminate|kill)[\w-]*|systemctl\s+(?:suspend|poweroff|reboot|hibernate|halt|kexec)"
                     r"|xdg-screensaver\s+lock)\b")
BUILTINS = {"alias", "bg", "break", "builtin", "cd", "command", "continue", "dirs", "disown", "echo", "enable", "eval", "exec",
            "exit", "export", "false", "fc", "fg", "getopts", "hash", "history", "jobs", "kill", "let", "local", "logout",
            "popd", "print", "printf", "pushd", "pwd", "read", "return", "set", "shift", "source", "test", "times", "trap",
            "true", "type", "ulimit", "umask", "unalias", "unset", "wait", "whence", "where", "which", ".", ":", "["}

# A word at a command position: after a separator or a keyword, assignments skipped; group 1 the backslash, 2 the name
SEPARATOR = r"(?:^|[;(){\n`]|(?<![<>])[&|])"
KEYWORDS = ("then", "do", "else", "elif", "if", "while", "until", "time", "nocorrect", "coproc", "!")
WORD = r"(\\?)([^\s;&|()<>`'\"\\$={}\x01]+)(?=[\s;&|()<>`\x01]|$)"
# `name()` defines a function, `name)` / `name|other)` is a pattern of `case`: left alone
NOT_A_CALL = r"(?![ \t]*\()(?![ \t]*(?:\|[ \t]*[\w.*?-]+[ \t]*)*\))"
HEREDOC = re.compile(r"<<-?[ \t]*(['\"]?)\\?([A-Za-z_]\w*)\1")
CLOSED = "\x01"

def mask(command: str) -> str:
    """Same length as command: quoted text, comments, heredoc bodies, arrays and tests replaced by '_', the closing
    parenthesis of a subshell (and backtick) by CLOSED. `$( )` inside "..." stays readable."""
    out, pending, stack, i = list(command), [], [""], 0
    while i < len(command):
        c, state = command[i], stack[-1]
        if state in ("'", "$'"):
            if c == "\\" and state == "$'":
                out[i:i + 2] = "_" * len(command[i:i + 2])
                i += 2
                continue
            if c == "'":
                stack.pop()
            out[i] = "_"
        elif c == "\\":
            # `\name` stays readable: it is rewritten too
            if not command[i + 1:i + 2].isalpha():
                out[i:i + 2] = "_" * len(command[i:i + 2])
                i += 1
        elif command.startswith("$((", i):
            stack.append("=")
            i += 1
        elif command.startswith("$(", i):
            stack.append("(")
            i += 1
        elif c == "`":
            if state == "`":
                stack.pop()
                out[i] = CLOSED
            else:
                stack.append("`")
        elif state == '"':
            if c == '"':
                stack.pop()
            out[i] = "_"
        elif c in "'\"":
            stack.append("$'" if c == "'" and command[i - 1:i] == "$" else c)
            out[i] = "_"
        elif state in ("=", "["):
            # An array, an arithmetic or a [[ ]] test: its words are data
            if state == "=" and c == ")":
                stack.pop()
            elif state == "[" and command.startswith("]]", i):
                stack.pop()
                out[i + 1] = "_"
                i += 1
            elif c == "(":
                stack.append("=")
            out[i] = "_"
        elif command.startswith("[[ ", i):
            stack.append("[")
            out[i:i + 2] = "__"
            i += 1
        elif c == "(":
            stack.append("=" if command[i - 1:i] == "=" or command[i + 1:i + 2] == "(" else "(")
            if stack[-1] == "=":
                out[i] = "_"
        elif c == ")" and state == "(":
            stack.pop()
            out[i] = CLOSED
        elif c == "#" and (i == 0 or command[i - 1] in " \t\n;("):
            while i < len(command) and command[i] != "\n":
                out[i] = "_"
                i += 1
            continue
        elif command.startswith("<<<", i):
            i += 2
        elif (found := HEREDOC.match(command, i)):
            pending.append(found.group(2))
            i = found.end() - 1
        elif c == "\n" and pending:
            j = i + 1
            for word in pending:
                end = re.compile(rf"^[ \t]*{word}[ \t]*$", re.M).search(command, j)
                stop = end.end() if end else len(command)
                out[j:stop] = "_" * (stop - j)
                j = stop
            pending, i = [], j - 1
        i += 1
    return "".join(out)

def words(command: str, prefixes: tuple[str, ...] = ()) -> list[tuple[int, str, str]]:
    """The words at a command position: (where the backslash or the name starts, backslash, name).
    prefixes: aliases after which the next word is a command too (their value ends with a space)."""
    keywords = "|".join(re.escape(k) for k in KEYWORDS + prefixes)
    pattern = (SEPARATOR + rf"[ \t]*(?:(?:{keywords})[ \t]+)*(?:[A-Za-z_]\w*\+?=[^\s;&|()<>\x01]*[ \t]+)*" + WORD + NOT_A_CALL)
    return [(f.start(1), f.group(1), f.group(2)) for f in re.finditer(pattern, mask(command))]

def unquote(value: str) -> str:
    """The text of a value printed by `alias`: '...', $'...' or bare."""
    if value.startswith("$'") and value.endswith("'"):
        escapes = {"n": "\n", "t": "\t"}
        return re.sub(r"\\(.)", lambda f: escapes.get(f.group(1), f.group(1)), value[2:-1], flags=re.S)
    if len(value) > 1 and value.startswith("'") and value.endswith("'"):
        return value[1:-1].replace("'\\''", "'")
    return value

def shell_aliases() -> dict[str, str] | None:
    """name -> value of the aliases of the shell, from the cache (built when stale). None: not known."""
    cache = os.path.expanduser(CACHE)
    shell = os.path.basename(os.environ.get("SHELL", ""))
    shell = shell if shell in RC_FILES else "zsh"
    changed = max((os.path.getmtime(p) for p in map(os.path.expanduser, RC_FILES[shell]) if os.path.exists(p)), default=0.0)
    if not os.path.exists(cache) or os.path.getmtime(cache) < changed:
        if not shutil.which(shell):
            return None
        try:
            done = subprocess.run([shell, "-ic", "echo @@BEGIN@@; alias"], stdin=subprocess.DEVNULL, capture_output=True,
                                  text=True, errors="replace", timeout=TIMEOUT, check=False, start_new_session=True)
            listed = done.stdout.partition("@@BEGIN@@\n")[2]
        except (OSError, subprocess.TimeoutExpired):
            listed = "" # kept empty: never 10 s more on each command, the next session writes it again
        try:
            os.makedirs(os.path.dirname(cache), exist_ok=True)
            with open(f"{cache}.{os.getpid()}", "w", encoding="utf-8") as f:
                f.write(listed)
            os.replace(f"{cache}.{os.getpid()}", cache)
        except OSError:
            pass
    else:
        try:
            with open(cache, encoding="utf-8", errors="replace") as f:
                listed = f.read()
        except OSError:
            return None
    aliases = {}
    for line in listed.splitlines():
        name, equal, value = line.removeprefix("alias ").partition("=")
        if equal:
            aliases[unquote(name)] = unquote(value)
    return aliases or None

def registry() -> dict[str, dict]:
    """The entries of the alias registry; absent or unreadable: none (the defaults)."""
    try:
        with open(os.path.expanduser(REGISTRY), encoding="utf-8") as f:
            entries = json.load(f)["aliases"]
        return {name: entry for name, entry in entries.items() if isinstance(entry, dict)}
    except (OSError, ValueError, KeyError, TypeError, AttributeError):
        return {}

def dangerous(name: str, aliases: dict[str, str], seen: tuple[str, ...] = ()) -> str:
    """'' or why the alias is dangerous: 'itself' (its value) or the alias it runs bare."""
    value = aliases[name]
    masked = mask(value)
    found = words(value)
    if SESSION.search(masked) or any(word.rpartition("/")[2] in DANGEROUS for _, _, word in found):
        return "itself"
    # Deleting: rm first, or a recursive rm anywhere
    if (found and found[0][2].rpartition("/")[2] == "rm") or re.search(r"(?:^|[;&|\n]\s*)\\?rm\s+-\w*[rR]", masked):
        return "itself"
    # zsh expands the aliases of an alias: a bare locked name inside locks too
    for _, backslash, word in found:
        if not backslash and word != name and word not in seen and word in aliases and dangerous(word, aliases, (*seen, name)):
            return word
    return ""

def decide(name: str, aliases: dict[str, str] | None, entries: dict[str, dict]) -> tuple[str, str]:
    """(keep | bypass | refuse, reason) for a bare name."""
    entry = entries.get(name, {})
    value = None if aliases is None else aliases.get(name)
    if aliases is not None and value is None:
        return "keep", ""
    # A decision holds while the value it was taken on did not change
    if entry.get("decision") in DECISIONS and (value is None or entry.get("value", value) == value):
        if entry["decision"] != "refuse":
            return entry["decision"], ""
        note = str(entry.get("note", "")).strip()
        return "refuse", f"refused in the alias registry ({REGISTRY})" + (f": {note}" if note else "")
    if value is None or aliases is None:
        return "keep", ""
    why = dangerous(name, aliases)
    real = name in BUILTINS or shutil.which(name) is not None
    if name in EDITORS:
        return "refuse", (f"an alias ({value.strip()[:60]!r}) and an interactive editor, useless in an agent shell: change files "
                          f"with the Read / Edit / Write tools; for a headless run write `command {name}`")
    if why == "itself" or real:
        return "bypass", ""
    if why:
        return "refuse", f"a shortcut that runs the alias `{why}` bare (dangerous): write its commands with `command`"
    return "keep", ""

def plain(name: str) -> str:
    """The form of name that skips the alias."""
    return f"builtin {name}" if name in BUILTINS else f"command {name}"

def guard(command: str, aliases: dict[str, str] | None, entries: dict[str, dict]) -> tuple[str, str]:
    """(command with the bare aliased names bypassed, '' or the reason it is refused)."""
    names = set(entries) if aliases is None else set(aliases)
    # Cheap way out: no guarded name anywhere in the text
    if not any(name in command for name in names):
        return command, ""
    prefixes = tuple(name for name, value in (aliases or {}).items() if value.endswith(" "))
    decisions, edits = {}, []
    for at, backslash, name in words(command, prefixes):
        if backslash or name not in names:
            continue
        if name not in decisions:
            decisions[name] = decide(name, aliases, entries)
        decision, reason = decisions[name]
        if decision == "refuse":
            return command, f"`{name}`: {reason}."
        if decision == "bypass":
            edits.append((at, name))
    for at, name in reversed(edits):
        command = command[:at] + plain(name) + command[at + len(name):]
    return command, ""

def unprefix(command: str) -> str:
    """`\\name` at a command position -> `command name` (`builtin name`), for rtk."""
    for at, backslash, name in reversed(words(command)):
        if backslash and name[0].isalpha():
            command = command[:at] + plain(name) + command[at + 1 + len(name):]
    return command

def rtk_hook(event: dict) -> tuple[dict[str, dict], str]:
    """(what `rtk hook claude` prints, the command it rewrote to); ({}, '') when nothing."""
    rtk = shutil.which("rtk")
    if not rtk:
        return {}, ""
    try:
        done = subprocess.run([rtk, "hook", "claude"], input=json.dumps(event), capture_output=True, text=True, timeout=TIMEOUT, check=False)
        out = json.loads(done.stdout)
        return out, str(out["hookSpecificOutput"]["updatedInput"]["command"])
    except (OSError, subprocess.TimeoutExpired, ValueError, KeyError, TypeError):
        return {}, ""

def main() -> int:
    if len(sys.argv) > 1 and sys.argv[1] in ("-h", "--help"):
        sys.stdout.write(__doc__.strip() + "\n")
        return 0
    try:
        event = json.loads(sys.stdin.read())
        given = dict(event["tool_input"])
        command = str(given["command"])
    except (ValueError, KeyError, TypeError):
        return 0

    # The guard first: it holds with or without rtk
    aliases, entries = shell_aliases(), registry()
    guarded, refused = guard(command, aliases, entries)
    if refused:
        deny = {"hookEventName": "PreToolUse", "permissionDecision": "deny", "permissionDecisionReason": refused}
        sys.stdout.write(json.dumps({"hookSpecificOutput": deny}) + "\n")
        return 0

    event["tool_input"] = {**given, "command": unprefix(guarded)}
    out, final = rtk_hook(event)
    if final and final != event["tool_input"]["command"]:
        final = guard(final, aliases, entries)[0] # whatever rtk wrote, no bare name left
    else:
        own: dict[str, dict] = {"hookSpecificOutput": {"hookEventName": "PreToolUse"}}
        out, final = own, guarded
    if final != command:
        out["hookSpecificOutput"]["updatedInput"] = {**given, "command": final}
        sys.stdout.write(json.dumps(out) + "\n")
    return 0

if __name__ == "__main__":
    sys.exit(main())
