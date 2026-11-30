"""`update`: the code on disk put in place of the running one - this session, or the whole computer.

Session: its engine takes the new code once idle (the MCP entry reloads in place and keeps its pipes with the client, the
daemon of the command line stops and its next command starts the new code). Computer: the registrations and hooks are
written again when they start another command, every engine of every session and client takes the new code, and the
brokers of the shared servers end once idle (the next request starts the new one). A running job delays its engine until
it ends; an engine too old to reload in place is said with what to do. A reloaded session starts with no variables.
"""
from __future__ import annotations

from pathlib import Path

from . import broker, daemon
from .hub import claude_json, desktop_config
from .paths import VERSION, read_json, script_command
from .setup import HOOK_FLAGS, desktop, hook_command, installed_hooks, is_ours, manifest, register, set_hooks

ASK = 3  # exit code: a setup of the computer and an engine of this session were both found, the choice is the user's

def detect(session: str) -> dict:
    """What there is to update: where codemode is set up on this computer, and the engine of this session."""
    state = manifest()
    claude = read_json(claude_json(), {})
    claude = claude if isinstance(claude, dict) else {}
    places = []
    if state["scopes"]["user"] or "codemode" in (claude.get("mcpServers") or {}):
        places.append("Claude Code (every project)")
    places += [f"Claude Code ({kind}: {folder})" for kind in ("local", "project") for folder in state["scopes"][kind]]
    places += ["Claude Desktop"] if state["desktop"] else []
    return {"pc": places, "session": daemon.locate(session) if session else None}

def describe(found: dict) -> str:
    mine = found["session"]
    engine = f"{mine.get('kind')} engine, pid {mine.get('pid')}, {mine.get('version') or 'before 1.2.0'}" if mine else "no engine"
    return f"set up on this computer: {', '.join(found['pc']) or 'nothing'}\nthis session: {engine}"

def update(scope: str, cwd: str, session: str) -> tuple[str, int]:
    """Do the update of a scope (session / pc); no scope: the one found, or ASK when both are there."""
    found = detect(session)
    if not scope:
        choices = [name for name in ("session", "pc") if found[name]]
        if len(choices) > 1:
            return (describe(found) + "\nboth found: ask which one, then update --scope session (this session only) or --scope pc"
                    " (every session, the registrations, the shared servers)"), ASK
        if not choices:
            return (f"nothing to update: codemode is not set up on this computer and does not run in this session - its next "
                    f"start uses the code on disk ({VERSION})"), 0
        scope = choices[0]
    lines = [f"codemode {VERSION} (the code on disk): update of {'this session' if scope == 'session' else 'the whole computer'}"]
    if scope == "session":
        mine = found["session"]
        lines.append(reload_engine("this session", mine) if mine else "this session: no engine running, its next command starts the new code")
        return "\n".join(lines), 0
    lines += refresh(cwd)
    running = daemon.engines()
    for item in running:
        info = daemon.locate(str(item["session"]))
        if info is not None:
            lines.append(reload_engine("this session" if item["session"] == session else f"session {item['session']}", info))
    lines += [] if running else ["engines: none running"]
    for item in broker.brokers():
        info = broker.locate(str(item["server"]))
        if info is not None:
            lines.append(f"shared server {item['server']} (broker pid {info.get('pid')}): {broker.reload(info)}")
    return "\n".join(lines), 0

def reload_engine(label: str, info: dict) -> str:
    """Ask one engine for the new code; what happens to it."""
    what = f"{label} ({info.get('kind')}, pid {info.get('pid')}, {info.get('version') or 'before 1.2.0'})"
    if not info.get("version"):
        if info.get("kind") == "daemon":
            reach(info, "stop")
            return f"{what}: stopped, its next command starts the new code"
        return f"{what}: too old to reload in place - in that session: /mcp, codemode, Reconnect (or restart the session / the app)"
    return f"{what}: {reach(info, 'reload')}"

def reach(info: dict, op: str) -> str:
    try:
        answer = daemon.exchange(info, op, {}, 15)
    except (OSError, ValueError) as error:
        return f"no answer ({error})"
    return str(answer.get("text") or "")

def same(current: object, command: list[str]) -> bool:
    """Whether a declaration of the codemode server starts this code."""
    return isinstance(current, dict) and current.get("command") == command[0] and current.get("args") == [command[1], "serve"]

def hook_current(path: Path, flags: list[str]) -> bool:
    data = read_json(path, {})
    items = ((data.get("hooks") or {}).get("PostToolUse") or []) if isinstance(data, dict) else []
    return any(isinstance(item, dict) and is_ours(item) and item["hooks"][0].get("command") == hook_command(flags) for item in items)

def refresh(cwd: str) -> list[str]:
    """The registrations and hooks written again when they start another command (another Python, a moved folder)."""
    state = manifest()
    command = script_command()
    claude = read_json(claude_json(), {})
    claude = claude if isinstance(claude, dict) else {}
    places: list[tuple[str, str, object]] = []
    if state["scopes"]["user"]:
        places.append(("user", cwd, (claude.get("mcpServers") or {}).get("codemode")))
    for folder in state["scopes"]["local"]:
        places.append(("local", folder, ((((claude.get("projects") or {}).get(folder) or {}).get("mcpServers")) or {}).get("codemode")))
    for folder in state["scopes"]["project"]:
        shared = read_json(Path(folder) / ".mcp.json", {})
        places.append(("project", folder, (((shared if isinstance(shared, dict) else {}).get("mcpServers")) or {}).get("codemode")))
    lines: list[str] = []
    for scope, folder, current in places:
        where = "every project" if scope == "user" else f"{scope}: {folder}"
        if same(current, command):
            lines.append(f"Claude Code ({where}): its declaration already starts this code")
        else:
            register(scope, folder, lines)
    for name in state["hooks"]:
        path = Path(name)
        flags = [flag for flag in HOOK_FLAGS if flag in installed_hooks(path).split()]
        if not installed_hooks(path):
            lines.append(f"hook of {path}: no longer there, left as it is")
        elif hook_current(path, flags):
            lines.append(f"hook of {path}: already runs this code")
        else:
            set_hooks(path, flags)
            lines.append(f"hook of {path}: written again for this code")
    if state["desktop"]:
        config = read_json(desktop_config(), {})
        current = ((config.get("mcpServers") or {}) if isinstance(config, dict) else {}).get("codemode")
        if same(current, command):
            lines.append("Claude Desktop: its declaration already starts this code")
        else:
            desktop(True, [], lines)
    return lines
