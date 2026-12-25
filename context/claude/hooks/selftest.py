#!/usr/bin/env python3
"""
Self test of rtk-rewrite.py: JSON on its stdin only, no tested command is ever run.

Usage: selftest.py [--hook PATH]    (--hook: the installed copy, default the one next to this file)

A temporary HOME holds a made-up alias list and registry, the PATH only fake commands: nothing of the user is read.
"""

import argparse
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

LOCKED = ("curl", "git", "mkdir", "nano", "nvim", "sh", "sudo", "vi", "vim")
ALIASES = {
    **dict.fromkeys(LOCKED, "lock"), "lock": "echo no; loginctl lock-session;", "cd": "z", "ls": "sl", "_": "'sudo '",
    "cm": "'build && cmake_no_target'", "build": "'cmake -S . -B build'", "gs": "'git status'", "gst": r"'\git status'",
    "cmf": "'cmc; rm -rf $BUILD_DIR'", "cds": "'mf; style . && rm -f report.log'", "off": "'systemctl poweroff'",
}

# (command, number of bare locked names to bypass)
CASES = [
    ("git status", 1), ("command git status", 0), ("\\git status", 0), ("/usr/bin/git status", 0), ("rtk git log", 0),
    ("cd /x && git log", 1), ("ls; mkdir a", 1), ("ls | sh", 1), ("true || curl x", 1), ("x=$(git rev-parse HEAD)", 1),
    ('echo "$(git log -1)"', 1), ("echo `git log`", 1), ("echo 'a; git status'", 0), ('echo "a && git push"', 0),
    ("cat <<'EOF' > a.sh\ngit status\nmkdir x\nEOF", 0), ("cat <<EOF\ncurl x\nEOF\ngit log", 1), ("ls # ; git x", 0),
    ("ls | xargs git add", 0), ("find . -exec git add {} ;", 0), ("nice -n 19 git gc", 0), ("env A=1 git log", 0),
    ("timeout 5 curl x", 0), ("LANG=C git log", 1), ("for f in a b; do mkdir $f; done", 1), ("if git diff; then ls; fi", 1),
    ("bash -c 'git status'", 0), ("ssh host 'sudo ls'", 0), ("grep -r git .", 0), ("echo git", 0), ("ls git-repo/", 0),
    ("git-lfs ls", 0), ("(cd /x && git log)", 1), ("{ mkdir a; }", 1), ("! git diff --quiet", 1),
    ('git commit -m "x" && git push', 2), ("ls \\\n  && git log", 1), ("cat <<< 'git'", 0), ("case $x in a) git log;; esac", 1),
    # Not a command position
    ("echo do git", 0), ("echo $(date) git", 0), ("echo `date` git", 0), ("a=(git curl)", 0), ("(( sh + 1 ))", 0),
    ("echo $((sh + 1))", 0), ("[[ -n $a && sh == b ]]", 0), ("git() { :; }", 0), ("case $x in git) :;; esac", 0),
    ("case $x in git|curl) :;; esac", 0), ("ls >& git", 0), ("echo $'a\\'; git x'", 0), ('git commit -m "$(cat <<\'EOF\'\ngit x\nEOF\n)"', 1),
    # A command position
    ("(cd /x; git)", 1), ('echo "`git log`"', 1), ("_ git log", 1), ("SUDO_ASKPASS=/a sudo -A dnf", 1), ("[[ -f x ]] && git log", 1),
]

# (command, expected command; None: refused)
DEFAULTS = [
    ("cd /tmp", "builtin cd /tmp"),            # a builtin under an alias
    ("ls -a", "command ls -a"),                # a real command under an alias
    ("cm", "cm"),                              # only an alias: kept
    ("gst", "gst"),                            # a shortcut running \git
    ("cds", "cds"),                            # rm of a file inside a shortcut
    ("cmf", "command cmf"),                    # deletes a tree
    ("off", "command off"),                    # ends the session
    ("lock", "command lock"),
    ("gs", None),                              # runs the locked git bare
    ("vim a.txt", None),
    ("cd /x && nvim a", None),
    ("\\vim a.txt", "\\vim a.txt"),            # no rtk: a backslash form is left
]

# (alias, registry entry, expected command for `<alias> x`; None: refused)
REGISTRY = [
    ("git", {"value": "lock", "decision": "keep", "by": "user"}, "git x"),
    ("cm", {"value": "build && cmake_no_target", "decision": "bypass", "by": "user"}, "command cm x"),
    ("cm", {"decision": "bypass"}, "command cm x"),
    ("cm", {"value": "build && cmake_no_target", "decision": "refuse", "note": "ask first"}, None),
    ("vim", {"value": "lock", "decision": "bypass"}, "command vim x"),
    ("ls", {"value": "sl", "decision": "undecided"}, "command ls x"),
    ("git", {"value": "git -c a=b", "decision": "keep"}, "command git x"), # the value changed: the default again
]

FAKE_RTK = """import json, sys
event = json.load(sys.stdin)
command = event["tool_input"]["command"]
new = command.replace("command git", "command rtk git").replace("command echo-bare", "git")
if new != command:
    print(json.dumps({"hookSpecificOutput": {"hookEventName": "PreToolUse", "updatedInput": {"command": new}}}))
"""

FAKE_ZSH = """import os
with open(os.path.expanduser("~/calls"), "a") as f:
    f.write("x")
print("noise\\n@@BEGIN@@\\ngit=lock\\ncm=$'a \\\\\\n  b'")
"""

def script(path: Path, body: str) -> None:
    """An executable python script."""
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(f"#!{sys.executable}\n{body}", encoding="utf-8")
    path.chmod(0o755)

class Hook:
    """The hook in a made-up HOME."""

    def __init__(self, hook: str, root: Path) -> None:
        self.hook, self.home, self.bin, self.failed, self.count = hook, root / "home", root / "bin", 0, 0
        for name in ("git", "curl", "mkdir", "sh", "sudo", "ls", "vi", "vim", "nvim", "nano"):
            script(self.bin / name, "")
        self.home.mkdir()
        self.cache = self.home / ".cache" / "ai-utils" / "shell-aliases.txt"
        self.registry = self.home / ".config" / "xcluster" / "aliases.json"

    def aliases(self, listed: dict[str, str]) -> None:
        """Write the alias list, as `alias` prints it."""
        self.cache.parent.mkdir(parents=True, exist_ok=True)
        self.cache.write_text("".join(f"{n}={v}\n" for n, v in listed.items()), encoding="utf-8")

    def run(self, stdin: str, extra: str = "") -> dict:
        """What the hook prints for stdin ({} when nothing)."""
        env = {"HOME": str(self.home), "SHELL": "/bin/zsh", "PATH": f"{extra}:{self.bin}" if extra else str(self.bin)}
        done = subprocess.run([sys.executable, "-B", self.hook], input=stdin, capture_output=True, text=True, env=env, timeout=30, check=False)
        if done.returncode or done.stderr:
            return {"error": done.stderr.strip()[-300:] or done.returncode}
        return json.loads(done.stdout)["hookSpecificOutput"] if done.stdout else {}

    def command(self, command: str, extra: str = "") -> str | None:
        """The command that would run; None when refused."""
        out = self.run(json.dumps({"tool_name": "Bash", "tool_input": {"command": command}}), extra)
        if "error" in out:
            return f"error: {out['error']}"
        if out.get("permissionDecision") == "deny":
            return None
        return out.get("updatedInput", {}).get("command", command)

    def check(self, what: str, got: object, expected: object) -> None:
        self.count += 1
        if got != expected:
            self.failed += 1
            sys.stdout.write(f"FAIL {what!r}: {got!r}, expected {expected!r}\n")

def tests(hook: Hook, root: Path) -> None:
    # The cases of the matcher: the locked names, and `_` whose value ends with a space
    hook.aliases({n: ALIASES[n] for n in (*LOCKED, "_")})
    for command, wanted in CASES:
        got = hook.command(command)
        if got is None:
            hook.check(command, "refused", wanted)
            continue
        added = got.count("command ") - command.count("command ")
        stripped = got.replace("command ", "").replace("builtin ", "")
        hook.check(command, (added, stripped), (wanted, command.replace("command ", "")))
    hook.aliases(ALIASES)
    for command, expected in DEFAULTS:
        hook.check(command, hook.command(command), expected)

    hook.registry.parent.mkdir(parents=True)
    for name, entry, expected in REGISTRY:
        hook.registry.write_text(json.dumps({"version": 1, "aliases": {name: entry}}), encoding="utf-8")
        hook.check(f"{name} {entry}", hook.command(f"{name} x"), expected)
    hook.registry.write_text("{ broken", encoding="utf-8")
    hook.check("broken registry", hook.command("git x"), "command git x")
    hook.registry.unlink()

    # With rtk: the backslash forms compacted, no bare name back, the other fields kept
    rtk = root / "rtk"
    script(rtk / "rtk", FAKE_RTK)
    hook.check("rtk backslash", hook.command("\\cd /x && \\git log", str(rtk)), "builtin cd /x && command rtk git log")
    hook.check("rtk bare", hook.command("git log", str(rtk)), "command rtk git log")
    hook.check("rtk nothing", hook.command("\\vim a", str(rtk)), "\\vim a")
    hook.check("rtk writes bare", hook.command("\\echo-bare x", str(rtk)), "command git x")
    given = {"command": "git log", "description": "d", "timeout": 5}
    hook.check("fields", hook.run(json.dumps({"tool_input": given})).get("updatedInput"), {**given, "command": "command git log"})
    hook.check("unchanged", hook.run(json.dumps({"tool_input": {"command": "cm && echo x"}})), {})
    hook.check("not json", hook.run("nonsense"), {})

    # The list built once when missing, then read
    hook.cache.unlink()
    script(hook.bin / "zsh", FAKE_ZSH)
    hook.check("built", hook.command("git x"), "command git x")
    hook.check("cached", hook.command("git y"), "command git y")
    hook.check("one shell start", (hook.home / "calls").read_text(encoding="utf-8"), "x")
    (hook.home / ".zshrc").write_text("", encoding="utf-8")
    os.utime(hook.cache, (0, 0))
    hook.command("git z")
    hook.check("rc newer: built again", (hook.home / "calls").read_text(encoding="utf-8"), "xx")

    # No list at all: the registry alone
    hook.cache.unlink()
    (hook.bin / "zsh").unlink()
    hook.check("no list", hook.command("git x"), "git x")
    hook.registry.write_text(json.dumps({"version": 1, "aliases": {"git": {"value": "lock", "decision": "bypass"}}}), encoding="utf-8")
    hook.check("no list, registry", hook.command("git x"), "command git x")

def main() -> int:
    parser = argparse.ArgumentParser(description="Self test of the rtk-rewrite hook")
    parser.add_argument("--hook", default=str(Path(__file__).with_name("rtk-rewrite.py")), help="the hook to test")
    args = parser.parse_args()
    with tempfile.TemporaryDirectory() as tmp:
        hook = Hook(os.path.abspath(args.hook), Path(tmp))
        tests(hook, Path(tmp))
    sys.stdout.write(f"hook selftest: {hook.count - hook.failed}/{hook.count} passed\n")
    return 1 if hook.failed else 0

if __name__ == "__main__":
    sys.exit(main())
