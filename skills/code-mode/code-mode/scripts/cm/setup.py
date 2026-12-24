"""Install, show and remove codemode where the user wants it: this project, the whole computer, Claude Desktop.

`setup` registers the MCP server (its tools are then there in every new session of that scope), can move chosen
servers behind codemode (out of the client's own list: their tool names leave the context and they only start when
used), installs the Claude Code hooks and sets the sandbox. `uninstall` puts everything back as it was. The Claude
Code config is changed through the `claude mcp` commands when `claude` is on the PATH (it owns that file).
"""
from __future__ import annotations

import json
import os
import shlex
import shutil
import subprocess
import sys
import time
from collections.abc import Callable
from pathlib import Path

from . import sandbox, texts
from .broker import brokers
from .daemon import engines
from .hub import Hub, claude_json, desktop_config, discover, is_self
from .paths import (PRESETS, PRIORITIES, VERSION, home, home_path, load_config, priority_of, read_json, save_config, script_command,
                    set_session_priority, write_json)

HOOK_FLAGS = ("remind", "compress", "cap", "images")  # cap: the Bash outputs too; images: the images read (Read, before and after)
CLIENTS = ("claude-code user", "claude-desktop")  # where a moved server can be given back to
STATUS_VERSION = 1  # the format of `status --format json`: raised when a field is renamed or removed

class SetupError(Exception):
    """A step of the setup that could not be done."""

def entry() -> dict:
    """How a client starts codemode as an MCP server."""
    command = script_command()
    return {"type": "stdio", "command": command[0], "args": [command[1], "serve"], "env": {}}

def claude_cli() -> str | None:
    """The `claude` program that owns the Claude Code config, None when the file is edited directly."""
    return None if os.environ.get("CODEMODE_NO_CLAUDE_CLI") else shutil.which("claude")

def run_claude(args: list[str], cwd: str) -> tuple[int, str]:
    """Run a `claude mcp ...` command; 127 when Claude Code is not installed."""
    program = claude_cli()
    if not program:
        return 127, "claude not found"
    try:
        done = subprocess.run([program, *args], capture_output=True, text=True, cwd=cwd, timeout=120, check=False)
    except (OSError, subprocess.TimeoutExpired) as error:
        return 1, str(error)
    return done.returncode, (done.stdout + done.stderr).strip()

def edit_json(path: Path, change: Callable[[dict], None]) -> None:
    """Change a JSON config in place, a copy of the original kept next to it the first time."""
    data = read_json(path, {})
    data = data if isinstance(data, dict) else {}
    backup = path.with_name(path.name + ".codemode.bak")
    if not backup.exists():  # the state before codemode first touched the file ({} when there was none)
        if path.is_file():
            shutil.copy2(path, backup)
        else:
            write_json(backup, {})
    change(data)
    mode = (path.stat().st_mode & 0o777) if path.is_file() else 0o600
    write_json(path, data, mode)

def drop_backups(paths: list[Path]) -> None:
    """Remove the copies setup kept of files that are back to what they were (nothing of codemode left in them)."""
    for path in paths:
        backup = path.with_name(path.name + ".codemode.bak")
        if not backup.is_file():
            continue
        if read_json(backup, None) == read_json(path, None) or (not path.exists() and read_json(backup, None) == {}):
            try:
                backup.unlink()
            except OSError:
                pass  # kept: it is only a copy

def settings_path(scope: str, cwd: str) -> Path:
    """The Claude Code settings file that holds the hooks of a scope."""
    if scope == "user":
        return Path(os.environ.get("CLAUDE_CONFIG_DIR") or Path.home() / ".claude") / "settings.json"
    return Path(cwd) / ".claude" / "settings.local.json"

def hook_command(flags: list[str]) -> str:
    """The command of the hook, with this Python and this script (no PATH lookup at each tool call)."""
    parts = [Path(part).as_posix() if sys.platform == "win32" else part for part in script_command()]
    quoted = [f'"{part}"' if sys.platform == "win32" else shlex.quote(part) for part in parts]
    return " ".join([*quoted, "hook", *flags])

def is_ours(item: dict) -> bool:
    return any("codemode.py" in str(hook.get("command") or "") and " hook" in str(hook.get("command") or "") for hook in item.get("hooks") or [])

def change_hooks(data: dict, flags: list[str] | None) -> None:
    """The settings with the codemode hooks put (flags given) or removed (None), the other hooks untouched."""
    hooks = data.setdefault("hooks", {})
    wanted = {"PostToolUse": "mcp__.*" + ("|Bash" if "cap" in flags else "") + ("|Read" if "images" in flags else ""),
              "PreToolUse": "Read" if "images" in flags else ""} if flags is not None else {}
    for kind in ("PreToolUse", "PostToolUse"):
        kept = [item for item in hooks.get(kind) or [] if not (isinstance(item, dict) and is_ours(item))]
        if wanted.get(kind) and flags is not None:
            kept.append({"matcher": wanted[kind], "hooks": [{"type": "command", "command": hook_command(flags), "timeout": 15}]})
        if kept:
            hooks[kind] = kept
        else:
            hooks.pop(kind, None)
    if not hooks:
        data.pop("hooks", None)

def set_hooks(path: Path, flags: list[str] | None) -> None:
    """Put (flags given) or remove (None) the codemode hooks in a settings file."""
    if flags is None and not path.is_file():
        return
    edit_json(path, lambda data: change_hooks(data, flags))

def plan_hooks(scope: str, cwd: str, flags: list[str] | None) -> str:
    """The files hooks_only would touch, one "<action> <path>" line each; nothing is written."""
    path = settings_path(scope, cwd)
    backup = path.with_name(path.name + ".codemode.bak")
    folder = home_path()
    plan: list[tuple[str, Path]] = []
    if flags is None and not path.is_file():
        if backup.is_file() and read_json(backup, None) == {}:
            plan.append(("remove", backup))
    else:
        data = read_json(path, {})
        data = data if isinstance(data, dict) else {}
        before = read_json(backup, None) if backup.is_file() else (read_json(path, None) if path.is_file() else {})
        change_hooks(data, flags)
        kept = flags is not None or data != before  # off: a copy equal to the result is dropped again
        if kept and not backup.exists():
            plan.append(("write", backup))
        plan.append(("modify" if path.is_file() else "write", path))
        if not kept and backup.is_file():
            plan.append(("remove", backup))
    if not folder.is_dir():
        plan.append(("mkdir", folder))
    plan.append(("modify" if (folder / "install.json").is_file() else "write", folder / "install.json"))
    return "\n".join(f"{action:<7} {target}" for action, target in plan)

def installed_hooks(path: Path) -> str:
    """The flags of the codemode hook found in a settings file ('' when there is none)."""
    data = read_json(path, {})
    for item in ((data.get("hooks") or {}).get("PostToolUse") or []) if isinstance(data, dict) else []:
        if isinstance(item, dict) and is_ours(item):
            command = str(item["hooks"][0].get("command") or "")
            return " ".join(flag for flag in HOOK_FLAGS if f" {flag}" in command.split(" hook", 1)[-1]) or "sizes only"
    return ""

def hooks_only(scope: str, cwd: str, flags: list[str] | None, show: bool) -> str:
    """Put, change (flags) or remove (None) only the hooks of a scope, the rest of the install untouched; show: what is there."""
    path = settings_path(scope, cwd)
    if not show:
        state = manifest()
        set_hooks(path, flags)
        state["hooks"] = sorted(set(state["hooks"]) | {str(path)}) if flags is not None else [item for item in state["hooks"] if item != str(path)]
        write_json(home() / "install.json", state)
        if flags is None:
            drop_backups([path])
    return f"{path}: {installed_hooks(path) or 'no codemode hook'}"

def drop_hooks_under(data: dict, folder: str) -> bool:
    """Remove the codemode hooks that run a script of this folder; True when there was one."""
    def under(hook: dict) -> bool:
        command = str(hook.get("command") or "").replace("\\", "/")
        return f"{folder}/" in command and is_ours({"hooks": [hook]})

    hooks = data.get("hooks")
    if not isinstance(hooks, dict):
        return False
    changed = False
    for kind in ("PreToolUse", "PostToolUse"):
        kept = []
        for item in hooks.get(kind) or []:
            inner = item.get("hooks") if isinstance(item, dict) else None
            others = [hook for hook in inner or [] if not (isinstance(hook, dict) and under(hook))]
            if len(others) != len(inner or []):
                changed = True
                if not others:
                    continue
                item = {**item, "hooks": others}
            kept.append(item)
        if kept:
            hooks[kind] = kept
        else:
            hooks.pop(kind, None)
    if not hooks:
        data.pop("hooks")
    return changed

def unhook(folder: str, cwd: str, dry: bool) -> str:
    """Before a skill folder is removed: take out the hooks that run its script, in the user settings and in every
    settings file codemode put hooks in; the files changed, one line each ('' when no hook runs it)."""
    folder = Path(os.path.abspath(folder)).as_posix()
    record = home_path() / "install.json"
    state = read_json(record, {})
    state = state if isinstance(state, dict) else {}
    listed = [str(item) for item in state.get("hooks") or []]
    lines: list[str] = []
    emptied: set[str] = set()
    for text in dict.fromkeys([str(settings_path("user", cwd)), *listed]):
        path = Path(text)
        data = read_json(path, None) if path.is_file() else None
        if not isinstance(data, dict) or not drop_hooks_under(data, folder):
            continue
        backup = path.with_name(path.name + ".codemode.bak")
        useless = backup.is_file() and read_json(backup, None) == data  # the copy is the file again
        if not installed_hooks_left(data):
            emptied.add(text)
        if dry:
            lines.append(f"{'modify':<7} {path}")
            if useless:
                lines.append(f"{'remove':<7} {backup}")
            continue
        write_json(path, data, path.stat().st_mode & 0o777)
        drop_backups([path])
        lines.append(f"code-mode hooks removed from {path}")
    if emptied & set(listed):
        if dry:
            lines.append(f"{'modify':<7} {record}")
        else:
            write_json(record, {**state, "hooks": [item for item in listed if item not in emptied]})
    return "\n".join(lines)

def installed_hooks_left(data: dict) -> bool:
    """True when a codemode hook is still in these settings."""
    return any(isinstance(item, dict) and is_ours(item) for kind in ("PreToolUse", "PostToolUse")
               for item in (data.get("hooks") or {}).get(kind) or [])

def manifest() -> dict:
    data = read_json(home_path() / "install.json", {})
    data = data if isinstance(data, dict) else {}
    data.setdefault("scopes", {"user": False, "local": [], "project": []})
    data.setdefault("hooks", [])
    data.setdefault("desktop", False)
    return data

def register(scope: str, cwd: str, report: list[str]) -> None:
    """Declare the codemode server in Claude Code for a scope (user, local or project)."""
    run_claude(["mcp", "remove", "codemode", "--scope", scope], cwd)
    code, out = run_claude(["mcp", "add-json", "--scope", scope, "codemode", json.dumps(entry())], cwd)
    if code == 127:
        if scope == "project":
            edit_json(Path(cwd) / ".mcp.json", lambda data: data.setdefault("mcpServers", {}).update({"codemode": entry()}))
        elif scope == "user":
            edit_json(claude_json(), lambda data: data.setdefault("mcpServers", {}).update({"codemode": entry()}))
        else:
            edit_json(claude_json(), lambda data: data.setdefault("projects", {}).setdefault(cwd, {}).setdefault("mcpServers", {})
                      .update({"codemode": entry()}))
        report.append(f"codemode written in the Claude Code config ({scope} scope; `claude` not on the PATH, file edited directly)")
    elif code != 0:
        raise SetupError(f"claude mcp add-json failed: {out[:300]}")
    else:
        report.append(f"codemode registered in Claude Code ({scope} scope)")

def unregister(scope: str, cwd: str, report: list[str]) -> None:
    code, _ = run_claude(["mcp", "remove", "codemode", "--scope", scope], cwd)
    if code == 127:
        if scope == "project":
            edit_json(Path(cwd) / ".mcp.json", lambda data: data.get("mcpServers", {}).pop("codemode", None))
        elif scope == "user":
            edit_json(claude_json(), lambda data: data.get("mcpServers", {}).pop("codemode", None))
        else:
            edit_json(claude_json(), lambda data: data.get("projects", {}).get(cwd, {}).get("mcpServers", {}).pop("codemode", None))
    report.append(f"codemode removed from Claude Code ({scope} scope{', ' + cwd if scope != 'user' else ''})")

def movable() -> dict[str, dict]:
    """The user scope servers of Claude Code that can go behind codemode."""
    data = read_json(claude_json(), {})
    servers = data.get("mcpServers") if isinstance(data, dict) else {}
    return {name: spec for name, spec in (servers or {}).items() if isinstance(spec, dict) and not is_self(name, spec)}

def move_servers(names: list[str], cwd: str, report: list[str]) -> None:
    """Take servers out of Claude Code's own list and keep them for codemode alone (saved before they are removed)."""
    available = movable()
    moved = read_json(home() / "servers.json", {})
    moved = moved if isinstance(moved, dict) else {}
    for name in names:
        if name not in available:
            report.append(f"{name}: not in the user scope of Claude Code, left as it is")
            continue
        moved[name] = {"config": available[name], "origin": "claude-code user", "moved": time.time()}
        write_json(home() / "servers.json", moved)
        code, out = run_claude(["mcp", "remove", name, "--scope", "user"], cwd)
        if code == 127:
            edit_json(claude_json(), lambda data, key=name: data.get("mcpServers", {}).pop(key, None))
        elif code != 0:
            moved.pop(name)
            write_json(home() / "servers.json", moved)
            report.append(f"{name}: could not be removed from Claude Code ({out[:120]}), left as it is")
            continue
        report.append(f"{name}: now behind codemode only (its tools leave the context of new sessions)")

def restore_servers(names: list[str] | None, cwd: str, report: list[str]) -> None:
    """Give servers back to the client they were taken from."""
    moved = read_json(home() / "servers.json", {})
    moved = moved if isinstance(moved, dict) else {}
    for name in list(moved):
        item = moved[name]
        if (names is not None and name not in names) or item.get("origin") not in ("claude-code user", "claude-desktop"):
            continue  # not asked for, or a server the user declared for codemode alone: it stays
        if item.get("origin") == "claude-desktop":
            edit_json(desktop_config(), lambda data, key=name, spec=item["config"]: data.setdefault("mcpServers", {}).update({key: spec}))
        else:
            code, out = run_claude(["mcp", "add-json", "--scope", "user", name, json.dumps(item["config"])], cwd)
            if code == 127:
                edit_json(claude_json(), lambda data, key=name, spec=item["config"]: data.setdefault("mcpServers", {}).update({key: spec}))
            elif code != 0:
                report.append(f"{name}: could not be given back to Claude Code ({out[:120]}); its config stays in {home() / 'servers.json'}")
                continue
        moved.pop(name)
        write_json(home() / "servers.json", moved)
        report.append(f"{name}: back in {item.get('origin', 'its client')}")

def moved_servers() -> dict:
    """The servers kept behind codemode (servers.json): name -> {"config", "origin", "moved"}."""
    moved = read_json(home_path() / "servers.json", {})
    return {name: item for name, item in moved.items() if isinstance(item, dict)} if isinstance(moved, dict) else {}

def restore(names: list[str], cwd: str) -> tuple[str, int]:
    """`restore <server>...`: give these moved servers back to their client; 1 when one of them could not be."""
    moved = moved_servers()
    report: list[str] = []
    wanted: list[str] = []
    refused = 0
    for name in dict.fromkeys(names):
        item = moved.get(name)
        if item is None or item.get("origin") not in CLIENTS:
            report.append(f"{name}: " + ("not behind codemode, nothing to give back" if item is None
                                         else "declared for codemode alone, it stays"))
            refused += 1
            continue
        config = read_json(desktop_config() if item["origin"] == "claude-desktop" else claude_json(), {})
        declared = ((config.get("mcpServers") or {}) if isinstance(config, dict) else {}).get(name)
        if declared is None:
            wanted.append(name)
        elif declared == item.get("config"):  # already given back by hand: only the copy of codemode goes
            rest = read_json(home() / "servers.json", {})
            rest.pop(name, None)
            write_json(home() / "servers.json", rest)
            report.append(f"{name}: already in {item['origin']}")
        else:
            report.append(f"{name}: {item['origin']} declares another server of this name, left behind codemode (remove one of the two)")
            refused += 1
    restore_servers(wanted, cwd, report)
    refused += sum(1 for name in wanted if name in moved_servers())
    drop_backups([claude_json(), desktop_config()])
    return "\n".join(report), 1 if refused else 0

def unreadable(path: Path) -> bool:
    """True when the file is there but is no JSON object: writing it would lose what it holds."""
    return path.is_file() and not isinstance(read_json(path, None), dict)

def declared_in(data: object, scope: str, folder: str) -> dict:
    """The mcpServers of a client config ('local' scope: the ones of this project folder)."""
    data = data if isinstance(data, dict) else {}
    if scope == "local":
        data = (data.get("projects") or {}).get(folder) or {}
    servers = data.get("mcpServers")
    return servers if isinstance(servers, dict) else {}

def registrations() -> list[tuple[str, str, Path]]:
    """Every place a client declares the codemode server: (scope, project folder or '', config file)."""
    claude = read_json(claude_json(), {})
    places = [("user", "", claude_json()), ("desktop", "", desktop_config())]
    places += [("local", folder, claude_json()) for folder in (claude.get("projects") or {} if isinstance(claude, dict) else {})]
    places += [("project", folder, Path(folder) / ".mcp.json") for folder in manifest()["scopes"]["project"]]
    return [(scope, folder, path) for scope, folder, path in places
            if is_self("", declared_in(read_json(path, {}), scope, folder).get("codemode") or {})]

def runs_under(folder: str, place: tuple[str, str, Path]) -> bool:
    spec = declared_in(read_json(place[2], {}), place[0], place[1]).get("codemode") or {}
    words = [str(spec.get("command") or ""), *(str(arg) for arg in spec.get("args") or [])]
    return any(word.replace("\\", "/").startswith(f"{folder}/") for word in words)

def removal_needs_uninstall(folder: str) -> bool:
    """True when removing this skill folder needs a whole uninstall first: a registration runs its script, or it is
    the user's skill and codemode is registered or holds moved servers."""
    found = registrations()
    if any(runs_under(folder, place) for place in found):
        return True
    if folder != Path(os.path.abspath(Path.home() / ".claude" / "skills" / "code-mode")).as_posix():
        return False  # the copy of a project: what the user set up elsewhere does not run it
    moved = any(item.get("origin") in CLIENTS for item in moved_servers().values())
    if not os.path.lexists(folder):
        return moved and not found  # hidden with nothing to reach them; a registration elsewhere (plugin) is left alone
    state = manifest()
    return bool(found or moved or state["desktop"] or any(state["scopes"].values()) or unreadable(home_path() / "servers.json"))

def removal_blockers(scope: str, cwd: str) -> list[str]:
    """Why codemode cannot be uninstalled from this scope without losing something, one line per server or file, with
    what to do: a server that cannot be put back, a config that writing would empty."""
    record = home_path() / "servers.json"
    again = "then run it again"
    user = scope in ("user", "all")
    if user and unreadable(record):
        return [f"moved servers: {record} is not valid JSON; repair it, {again}"]
    lines = []
    moved = {name: item for name, item in moved_servers().items() if user and item.get("origin") in CLIENTS}
    for name, item in moved.items():
        path = desktop_config() if item["origin"] == "claude-desktop" else claude_json()
        declared = declared_in(read_json(path, {}), "user", "").get(name)
        if unreadable(path):
            lines.append(f"{name}: cannot be put back, {path} is not valid JSON; repair that file, {again}")
        elif declared is not None and declared != item.get("config"):
            lines.append(f"{name}: cannot be put back, {path} declares another server of this name; rename or remove that one "
                         f"(the one behind codemode is in {record}), {again}")
    state = manifest()
    folders = {kind: [folder for folder in state["scopes"][kind] if scope == "all" or (scope == "project" and folder == cwd)]
               for kind in ("local", "project")}
    written = [claude_json()] if (user and state["scopes"]["user"]) or folders["local"] else []
    written += [settings_path("user", cwd)] if user else []
    written += [desktop_config()] if scope == "all" and state["desktop"] else []
    written += [Path(folder) / ".mcp.json" for folder in folders["project"]]
    written += [settings_path("project", folder) for folder in folders["local"] + folders["project"]]
    written += [Path(path) for path in state["hooks"]] if scope == "all" else []
    for path in dict.fromkeys(written):
        if unreadable(path) and not any(str(path) in line for line in lines):
            lines.append(f"codemode: nothing can be removed from {path}, it is not valid JSON; repair that file, {again}")
    return lines

def removal_plan(cwd: str) -> list[tuple[str, Path, str]]:
    """The steps of the uninstall before a removal as (action, file, detail), worked out on copies of the configs."""
    state = manifest()
    moved = {name: item for name, item in moved_servers().items() if item.get("origin") in CLIENTS}
    files: dict[Path, tuple[object, dict]] = {}
    steps: list[tuple[str, Path, str]] = []

    def content(path: Path) -> dict:
        if path not in files:
            before = read_json(path, {}) if path.is_file() else {}
            before = before if isinstance(before, dict) else {}
            files[path] = (before, json.loads(json.dumps(before)))
        return files[path][1]

    def step(path: Path, detail: str) -> None:
        steps.append(("modify" if path.is_file() else "write", path, detail))

    for name, item in moved.items():
        path = desktop_config() if item["origin"] == "claude-desktop" else claude_json()
        if declared_in(content(path), "user", "").get(name) is None:
            content(path).setdefault("mcpServers", {})[name] = item["config"]
            step(path, f"{name} put back in {item['origin']}")
    if moved:
        step(home_path() / "servers.json", f"{', '.join(moved)} no longer behind codemode")
    for scope, folder, path in registrations():
        content(path)
        declared_in(files[path][1], scope, folder).pop("codemode", None)
        step(path, f"codemode registration removed, {scope} scope" + (f" of {folder}" if folder else ""))
    projects = [*state["scopes"]["local"], *state["scopes"]["project"]]
    settings = [settings_path("user", cwd), *(Path(path) for path in state["hooks"]), *(settings_path("project", folder) for folder in projects)]
    for path in dict.fromkeys(settings):
        if path.is_file() and installed_hooks_left(content(path)):
            change_hooks(content(path), None)
            step(path, "code-mode hooks removed")
    step(home_path() / "install.json", "record of the codemode setup")
    for path, (before, after) in files.items():
        backup = path.with_name(path.name + ".codemode.bak")
        owned = claude_cli() is not None and path.name in (".claude.json", ".mcp.json")  # `claude mcp` writes these
        if before == after:
            continue
        if backup.is_file() and read_json(backup, None) == after:
            steps.append(("remove", backup, "copy equal to the file again"))
        elif not backup.is_file() and not owned:
            steps.append(("write", backup, "copy of the file kept"))
    return steps

def before_removal(folder: str, cwd: str, dry: bool) -> tuple[str, int]:
    """`uninstall --for-removal <skill folder>`, run before this folder is removed: moved servers put back, then the
    registration, then the hooks. Returns 1 when something cannot be done: the folder must then stay. A dry run gives
    one "<action> <tab> <path> <tab> <detail>" line per step, or "keep" lines when the folder would be kept."""
    folder = Path(os.path.abspath(folder)).as_posix()
    if not removal_needs_uninstall(folder):
        lines = unhook(folder, cwd, dry)  # no registration and nothing hidden: only hooks can run the script
        if not dry:
            return lines, 0
        return "\n".join(f"{action}\t{path}\tcode-mode hooks removed"
                         for action, path in (line.split(None, 1) for line in lines.splitlines())), 0
    if dry:
        blocked = removal_blockers("all", cwd)
        if blocked:
            return "\n".join(f"keep\t{folder}\t{line}" for line in blocked), 0
        return "\n".join(f"{action}\t{path}\t{detail}" for action, path, detail in removal_plan(cwd)), 0
    text, code = uninstall("all", cwd, False)
    if code:
        return text, code
    report = [text]
    for scope, project, path in registrations():  # one made by hand, or that `claude mcp remove` did not take
        data = read_json(path, {})
        declared_in(data, scope, project).pop("codemode", None)
        write_json(path, data, path.stat().st_mode & 0o777)
        drop_backups([path])
        report.append(f"codemode removed from {path} ({scope} scope)")
    report.append(unhook(folder, cwd, False))  # hooks in a settings file the record of setup does not name
    return "\n".join(line for line in report if line), 0

def transport(spec: object) -> str:
    """How a server is reached; never its command, arguments, address or environment (they may hold secrets)."""
    spec = spec if isinstance(spec, dict) else {}
    kind = str(spec.get("type") or "")
    return kind if kind in ("http", "sse") else "http" if spec.get("url") else "stdio"

def status_data(cwd: str, session: str = "") -> dict:
    """`status --format json`: what is installed, the servers with their state and the tokens saved; no secret value."""
    from . import audit

    config = load_config(session)
    claude = read_json(claude_json(), {})
    claude = claude if isinstance(claude, dict) else {}
    shared_file = read_json(Path(cwd) / ".mcp.json", {})
    desk = read_json(desktop_config(), None)
    registered = {"user": "codemode" in (claude.get("mcpServers") or {}),
                  "local": "codemode" in (((claude.get("projects") or {}).get(cwd) or {}).get("mcpServers") or {}),
                  "project_file": "codemode" in ((shared_file.get("mcpServers") if isinstance(shared_file, dict) else {}) or {}),
                  "desktop": None if desk is None else "codemode" in ((desk or {}).get("mcpServers") or {})}
    hooks = [{"scope": scope, "path": str(path), "flags": flags.split() if flags != "sizes only" else []}
             for scope, path in (("user", settings_path("user", cwd)), ("project", settings_path("project", cwd)))
             for flags in [installed_hooks(path)] if flags]
    opts = audit.options({"all": True}, session)
    stats = audit.build(list(audit.records()), opts, "all", 1000000)
    gains = {row["name"]: row for row in stats["by"]["server"]}
    found, notes = discover(cwd, {**config, "disabled_servers": []})
    moved = moved_servers()
    index = read_json(home() / "index.json", {})
    index = index if isinstance(index, dict) else {}
    running = brokers()
    connected = {item["server"] for item in running if item.get("connected")}

    def figures(row: dict) -> dict:
        return {"saved_tokens": row["saved"], "share": row["share"], "calls": row["all_calls"]}

    servers = []
    for name in sorted(set(found) | set(moved)):
        item = moved.get(name)
        source = found[name]["source"] if name in found else "codemode"
        origin = str(item.get("origin") or "codemode") if item else source
        listed = index.get(name) if isinstance(index.get(name), dict) else {}
        hidden = source == "codemode"
        servers.append({"name": name,
                        "state": "disabled" if name in config.get("disabled_servers", []) else "hidden" if hidden else "direct",
                        "source": source, "origin": origin, "restorable": hidden and origin in CLIENTS,
                        "moved_at": item.get("moved") if item else None,
                        "transport": transport(found[name]["config"] if name in found else item.get("config") if item else None),
                        "index": "never" if not listed else "failed" if listed.get("error") else "ok",
                        "tools": None if not listed or listed.get("error") else len(listed.get("tools") or []),
                        "shared_connection": name in connected,
                        "gain": figures(gains[name]) if name in gains else None})
    value, origin = priority_of(session)
    return {"version": STATUS_VERSION, "codemode": VERSION, "data": str(home()), "registered": registered, "hooks": hooks,
            "sandbox": {"on": bool(config.get("sandbox")), "mechanism": sandbox.describe()},
            "priority": {"value": value, "from": origin},
            "gain": {**figures(stats["total"]), "period": "all", "usd": stats["total"]["usd"]},
            "servers": servers, "notes": notes,
            "engines": [{"session": item["session"], "kind": item.get("kind"), "pid": item.get("pid")} for item in engines()],
            "shared": [{"server": item["server"], "pid": item["pid"], "connected": bool(item.get("connected"))} for item in running]}

def desktop(enable: bool, move: list[str], report: list[str]) -> None:
    """Declare (or remove) codemode in Claude Desktop, optionally taking some of its servers behind it."""
    path = desktop_config()
    if not path.parent.is_dir():
        report.append(f"Claude Desktop: not found ({path.parent} does not exist), nothing changed")
        return
    moved = read_json(home() / "servers.json", {})
    moved = moved if isinstance(moved, dict) else {}

    def change(data: dict) -> None:
        servers = data.setdefault("mcpServers", {})
        if not enable:
            servers.pop("codemode", None)
            return
        command = script_command()
        servers["codemode"] = {"command": command[0], "args": [command[1], "serve"]}
        for name in move:
            if isinstance(servers.get(name), dict) and name != "codemode":
                moved[name] = {"config": servers.pop(name), "origin": "claude-desktop", "moved": time.time()}
                report.append(f"{name}: now behind codemode only in Claude Desktop")
    edit_json(path, change)
    write_json(home() / "servers.json", moved)
    report.append("Claude Desktop: codemode " + ("declared" if enable else "removed") + " - quit and restart the app to apply")

def priority(value: str, session: str, everywhere: bool) -> str:
    """Set the priority for this session only, or for every session (config.json)."""
    if value not in PRIORITIES:
        raise SetupError(f"priority {value!r}: tokens or cost")
    if everywhere:
        save_config({"priority": value})
        set_session_priority(session, None)
    else:
        set_session_priority(session, value)
    preset = ", ".join(f"{key} {number}" for key, number in PRESETS[value].items()) or "the default thresholds"
    where = "every session (config.json)" if everywhere else f"this session ({session})"
    return f"priority {value} for {where}: {texts.text('rule-' + value)} Hooks: {preset}."

def setup(scope: str, cwd: str, move: list[str], hooks: list[str] | None, sandbox_on: bool | None, with_desktop: bool,
          desktop_move: list[str], shared: bool, dry_run: bool, chosen: str | None = None, session: str = "") -> str:
    """Do (or only list, with dry_run) what the chosen options mean."""
    claude_scope = {"user": "user", "project": "project" if shared else "local"}.get(scope, "")
    plan: list[str] = []
    if scope == "session":
        plan.append("session: nothing to install - the skill drives codemode through its command line, the engine stops with the session")
    if claude_scope:
        where = "every project of this computer" if scope == "user" else f"{cwd} ({'shared in .mcp.json' if shared else 'only for you'})"
        plan.append(f"register the codemode MCP server in Claude Code for {where}")
    if move and scope != "user":
        raise SetupError("moving servers behind codemode needs --scope user: they would disappear from the other projects")
    plan += [f"move behind codemode: {', '.join(move)} (removed from Claude Code's own list, restored by uninstall)"] if move else []
    if hooks is not None and scope in ("user", "project"):
        plan.append(f"install the hook in {settings_path(scope, cwd)}: sizes" + "".join(f" + {flag}" for flag in hooks))
    if sandbox_on is not None:
        plan.append(f"sandbox of the code: {'on' if sandbox_on else 'off'} ({sandbox.describe()})")
    if chosen is not None:
        plan.append(f"priority: {chosen} for {'this session' if scope == 'session' else 'every session'}")
    if with_desktop:
        plan.append("declare codemode in Claude Desktop" + (f", move behind it: {', '.join(desktop_move)}" if desktop_move else ""))
    if dry_run:
        return "would do:\n" + "\n".join(f"- {line}" for line in plan)
    if sandbox_on and not sandbox.available():
        raise SetupError(f"the sandbox is {sandbox.describe()}")
    report: list[str] = []
    state = manifest()
    if claude_scope:
        register(claude_scope, cwd, report)
        if claude_scope == "user":
            state["scopes"]["user"] = True
        elif cwd not in state["scopes"][claude_scope]:
            state["scopes"][claude_scope].append(cwd)
    if move:
        move_servers(move, cwd, report)
    if hooks is not None and scope in ("user", "project"):
        path = settings_path(scope, cwd)
        set_hooks(path, hooks)
        state["hooks"] = sorted(set(state["hooks"]) | {str(path)})
        report.append(f"hook installed in {path} (sizes" + "".join(f", {flag}" for flag in hooks) + ")")
    if sandbox_on is not None:
        save_config({"sandbox": bool(sandbox_on)})
        report.append(f"sandbox of the code: {'on' if sandbox_on else 'off'}")
    if chosen is not None:
        report.append(priority(chosen, session, scope != "session"))
    if with_desktop:
        desktop(True, desktop_move, report)
        state["desktop"] = True
    write_json(home() / "install.json", state)
    if claude_scope or move:
        report.append("Claude Code sessions already open keep their tools until they restart; new sessions get codemode")
    return "\n".join(report) if report else "nothing to do"

def uninstall(scope: str, cwd: str, purge: bool) -> tuple[str, int]:
    """Remove codemode from a scope (or everywhere) and give the moved servers back. Returns 1, codemode still registered,
    when one of them cannot be: a server of the same name is never overwritten."""
    blocked = removal_blockers(scope, cwd)
    if blocked:
        return "\n".join(blocked), 1
    report: list[str] = []
    state = manifest()
    everything = scope == "all"
    if everything or scope == "user":
        moved = [name for name, item in moved_servers().items() if item.get("origin") in CLIENTS]
        if moved:
            text, code = restore(moved, cwd)
            report.append(text)
            if code:  # codemode stays registered: it is still the only way to reach what was not put back
                left = [name for name, item in moved_servers().items() if item.get("origin") in CLIENTS]
                report += [f"{name}: still behind codemode; add it to its client yourself (its config is in "
                           f"{home_path() / 'servers.json'}) or fix the error above, then run it again" for name in left]
                return "\n".join(report), 1
        if state["scopes"]["user"] or "codemode" in (read_json(claude_json(), {}) or {}).get("mcpServers", {}):
            unregister("user", cwd, report)
        state["scopes"]["user"] = False
        user_settings = settings_path("user", cwd)
        set_hooks(user_settings, None)
        state["hooks"] = [path for path in state["hooks"] if path != str(user_settings)]
    for kind in ("local", "project"):
        for folder in list(state["scopes"][kind]):
            if everything or (scope == "project" and folder == cwd):
                unregister(kind, folder, report)
                state["scopes"][kind].remove(folder)
                set_hooks(settings_path("project", folder), None)
                state["hooks"] = [path for path in state["hooks"] if path != str(settings_path("project", folder))]
    if everything:
        for path in list(state["hooks"]):
            set_hooks(Path(path), None)
        state["hooks"] = []
        if state["desktop"]:
            desktop(False, [], report)
            state["desktop"] = False
    write_json(home() / "install.json", state)
    drop_backups([claude_json(), settings_path("user", cwd), settings_path("project", cwd), Path(cwd) / ".mcp.json", desktop_config()])
    if purge and everything:
        left = read_json(home() / "servers.json", {})
        if left:
            report.append(f"data kept: {home()} still holds the config of the servers declared for codemode alone")
        else:
            shutil.rmtree(home(), ignore_errors=True)
            report.append(f"data removed: {home()}")
    return "\n".join(report) if report else "codemode was not installed there", 0

def lazy(value: str) -> str:
    """`lazy on|off`: whether a new session starts the server only at its first tool call; no value: what is set."""
    if value:
        save_config({"lazy": value == "on"})
    state = ("on - a new session runs a small relay, the server starts at its first tool call" if load_config()["lazy"]
             else "off - every new session starts the server")
    return f"lazy start: {state}" + (" (running sessions keep what they have, no registration changed)" if value else "")

def status(cwd: str, session: str = "") -> str:
    """What is installed where, and what runs."""
    config = load_config(session)
    claude = read_json(claude_json(), {})
    claude = claude if isinstance(claude, dict) else {}
    local = ((claude.get("projects") or {}).get(cwd) or {}).get("mcpServers") or {}
    shared = read_json(Path(cwd) / ".mcp.json", {})
    shared = (shared.get("mcpServers") if isinstance(shared, dict) else {}) or {}
    moved = read_json(home() / "servers.json", {})
    moved = moved if isinstance(moved, dict) else {}
    desk = read_json(desktop_config(), None)
    places = [name for name, yes in (("this computer (user)", "codemode" in (claude.get("mcpServers") or {})), ("this project (local)", "codemode" in local),
                                     ("this project (.mcp.json)", "codemode" in shared)) if yes]
    hooks = [f"{path}: {flags}" for path in (settings_path("user", cwd), settings_path("project", cwd)) for flags in [installed_hooks(path)] if flags]
    lines = [f"codemode {VERSION} | data: {home()} | python: {sys.executable}",
             f"Claude Code: {', '.join(places) or 'not registered (the skill can still use it for a session)'}",
             f"hooks: {'; '.join(hooks) or 'none installed'}",
             "moved behind codemode: " + (", ".join(f"{name} (from {item.get('origin')})" for name, item in sorted(moved.items())) or "none"),
             "Claude Desktop: " + ("not found" if desk is None else "codemode declared" if "codemode" in ((desk or {}).get("mcpServers") or {}) else "found, codemode not declared"),
             f"sandbox: {'on' if config.get('sandbox') else 'off'} - {sandbox.describe()}",
             "priority: {0} ({1})".format(*priority_of(session))]
    if config.get("lazy"):
        lines.append("lazy start: on - the server of a session starts at its first tool call")
    running = engines()
    lines.append("engines running: " + ("; ".join(f"{item['session']} ({item['kind']}, pid {item['pid']})" for item in running) or "none"))
    shared = [f"{item['server']} (pid {item['pid']}, {'connected' if item['connected'] else 'not connected yet'})" for item in brokers()]
    lines.append("shared servers (one connection for every session): " + ("; ".join(shared) or "none"))
    return "\n".join(lines)

def doctor(cwd: str) -> str:
    """Check what codemode needs and try every declared server once."""
    config = load_config()
    lines = [f"python {sys.version.split()[0]}: {'ok' if sys.version_info >= (3, 9) else 'too old (3.9 or newer needed)'}",
             f"data folder {home()}: {'writable' if os.access(home(), os.W_OK) else 'NOT writable'}",
             f"claude command: {shutil.which('claude') or 'not found (setup edits the config files directly)'}",
             f"sandbox: {'on' if config.get('sandbox') else 'off'} - {sandbox.describe()}"]
    hub = Hub(cwd, config, "doctor")
    started = time.monotonic()
    tools, errors = hub.index(refresh=True)
    for name in sorted(hub.servers()):
        source = hub.servers()[name]["source"]
        lines.append(f"{'ok  ' if name in tools else 'FAIL'} {name} [{source}]: " + (f"{len(tools[name])} tools" if name in tools else errors.get(name, "?")[:200]))
    lines += [f"note: {note}" for note in hub.notes]
    lines.append(f"{len(tools)} of {len(hub.servers())} servers answered in {time.monotonic() - started:.1f}s")
    hub.close()
    return "\n".join(lines)
