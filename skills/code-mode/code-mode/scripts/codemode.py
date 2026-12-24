#!/usr/bin/env python3
"""Code mode for the local MCP servers: drive them with code, so only what the code prints enters the context.

    codemode.py search [QUERY] [--server S] [--detail] [--refresh]    tools (and recipes): words or a regex; empty = the servers
    codemode.py call SERVER.TOOL [name=value ...] [--json ARGS] [--pick PATHS] [--write] [--force]
    codemode.py run [FILE | -] [--write] [--fresh] [--wait N] [--args JSON] [--recipe NAME] [--save NAME --desc TEXT] [--standalone]
    codemode.py job [ID] [--wait N] [--kill]           wait for the end of a background run (--wait 0: a quick look), kill it;
                                                       no id = the list
    codemode.py recipe [list | show NAME | rm NAME | prune]
    codemode.py stats [--all | --period session|1d|7d|30d|all] [--by kind|server|tool|profile|failure|day|session]
                      [--format text|md|json|html] [--out FILE] [--top N]   what code mode saved and cost (default: this session)
    codemode.py status [--format text|json]            what is installed and running (json: servers, state, tokens saved, no secret)
    codemode.py doctor | off                           check every server / stop this session's engine
    codemode.py restore SERVER...                      give moved servers back to their client (exit 1 when one could not be)
    codemode.py priority [tokens | cost] [--global]    what to save first: tokens (subscription) or $ (API); this session or all
    codemode.py setup --scope session|project|user [--shared] [--move a,b] [--hooks remind,compress,cap,images|none] [--sandbox on|off]
                      [--priority tokens|cost] [--desktop] [--desktop-move a,b] [--dry-run]
    codemode.py uninstall --for-removal DIR [--dry-run]  what setup.sh runs before the code-mode skill goes
    codemode.py uninstall [--scope project|user|all] [--purge]   exit 1: a server cannot be put back
    codemode.py update [--scope session|pc]           the new code everywhere it runs (no scope: the one found; both found: exit 3)
    codemode.py serve                                  the MCP server (stdio) a client starts: tools search, call, execute, job
    codemode.py lazy [on|off]                          new sessions: the server starts at their first tool call, a small relay
                                                       (relay.py) holds the connection until then (default: off)
    codemode.py hooks [--set remind,compress,cap,images | --off] [--scope user|project] [--dry-run]
                                                       only the hooks (no flag: what is there; dry run: the files touched)
    codemode.py hook [remind] [compress] [cap] [images]   the Claude Code hook (event JSON on stdin; cap: Bash, images: Read)

The servers are the ones already declared: Claude Code (user, local, approved .mcp.json), Claude Desktop, and the ones
`setup --move` took behind codemode. In a script: call(server, tool, **args), pmap(server, tool, items, key=None),
use(recipe), mcp(server).tool(**args), ToolError, ok(results), failed(results), args; variables persist between runs of one
session (--fresh: a clean separate process, --standalone: no shared engine at all, for cron and CI). A tool that changes
things needs --write; arguments a tool does not declare are refused before sending (--force sends them anyway). run and job
wait up to ~100 s (under the time the Bash tool gives a command: BASH_DEFAULT_TIMEOUT_MS), then the run goes on as a job.
The session is --session, else $CODEMODE_SESSION, else $CLAUDE_CODE_SESSION_ID; data in $CODEMODE_HOME (default: the user
data folder of the system). Standard library only, Python 3.9+, Linux / macOS / Windows.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys
from pathlib import Path

READ = re.compile(r'"tool_name"\s*:\s*"Read"')  # the hook gate: only an image read, or a #full asked, goes further
PRE = re.compile(r'"hook_event_name"\s*:\s*"PreToolUse"')
FULL = re.compile(r'#full"')
IMAGE = re.compile(r'"type"\s*:\s*"image"')

sys.path.insert(0, str(Path(__file__).resolve().parent))

def parse_value(text: str) -> object:
    """A command line value: JSON when it is JSON (numbers, true, lists), the text itself otherwise."""
    try:
        return json.loads(text)
    except ValueError:
        return text

def read_code(source: str | None) -> str:
    if source in (None, "-"):
        return sys.stdin.read()
    with open(source, "r", encoding="utf-8") as file:
        return file.read()

STATUS_FIELDS = """fields of --format json ("version": 1, raised when one is renamed or removed):
  codemode, data                  version of the skill, data folder
  registered                      user, local, project_file, desktop (null: no Claude Desktop)
  hooks[]                         scope, path, flags[]
  sandbox, priority               on, mechanism / value, from
  gain                            saved_tokens, share (0 to 1), calls, usd, period
  servers[]                       name, state (hidden | direct | disabled), source, origin, restorable, moved_at,
                                  transport (stdio | http | sse), index (ok | failed | never), tools, shared_connection,
                                  gain {saved_tokens, share, calls} or null
  notes[], engines[], shared[]    servers left out and why, engines running, shared connections
"""

def start_relay(key: str, options: list[str]) -> int:
    """`serve` with `lazy on`: the relay takes over the client, in place of this process (Windows: inside it)."""
    script = os.path.abspath(__file__)  # not resolved: a skill folder linked elsewhere later is followed
    if sys.platform == "win32":
        import relay
        return relay.serve(script, options)
    first = b""
    while not first.endswith(b"\n"):  # one byte at a time: what follows stays in the pipe for the relay
        byte = os.read(0, 1)
        if not byte:
            return 0
        first += byte
    from cm import server  # described here: no third process to start, and the relay needs no subprocess while idle
    try:
        described = server.describe(key, first)
    except ValueError:
        described = ""  # not an initialize request: the relay deals with it, and asks `describe` later
    os.environ["CODEMODE_RELAY"] = json.dumps({"first": first.decode("utf-8", "replace"), "described": described})
    os.execv(sys.executable, [sys.executable, "-S", "-B", os.path.join(os.path.dirname(script), "relay.py"), script, *options])

def parser() -> argparse.ArgumentParser:
    top = argparse.ArgumentParser(prog="codemode.py", description="Code mode for the local MCP servers", epilog="Full help: the top of this file")
    top.add_argument("--session", help="the session this command belongs to (default: the Claude Code session)")
    sub = top.add_subparsers(dest="command", required=True)
    search = sub.add_parser("search", help="find tools and recipes")
    search.add_argument("query", nargs="?", default="")
    search.add_argument("--server", default="")
    search.add_argument("--detail", action="store_true")
    search.add_argument("--refresh", action="store_true", help="ask every server for its tools again")
    call = sub.add_parser("call", help="one tool call, its result compact")
    call.add_argument("target", help="server.tool")
    call.add_argument("values", nargs="*", help="name=value arguments")
    call.add_argument("--json", dest="json_args", default="", help="the arguments as one JSON object")
    call.add_argument("--pick", default="")
    call.add_argument("--write", action="store_true")
    call.add_argument("--force", action="store_true", help="send arguments the tool does not declare")
    run = sub.add_parser("run", help="run a script against the servers")
    run.add_argument("file", nargs="?", help="a file, or - for stdin (default)")
    run.add_argument("--write", action="store_true")
    run.add_argument("--fresh", action="store_true")
    run.add_argument("--standalone", action="store_true", help="no shared engine: servers started and stopped by this command")
    run.add_argument("--wait", type=int)
    run.add_argument("--args", default="", help="JSON object the code reads as args")
    run.add_argument("--recipe", default="")
    run.add_argument("--save", default="", help="keep the script as a recipe under this name")
    run.add_argument("--desc", default="")
    job = sub.add_parser("job", help="follow a background run")
    job.add_argument("id", nargs="?", default="")
    job.add_argument("--wait", type=int, help="seconds to wait for its end (0: a quick look; default: ~100)")
    job.add_argument("--kill", action="store_true")
    recipe = sub.add_parser("recipe", help="the saved recipes")
    recipe.add_argument("action", nargs="?", default="list", choices=["list", "show", "rm", "prune"])
    recipe.add_argument("name", nargs="?", default="")
    stats = sub.add_parser("stats", help="what code mode saved and cost")
    stats.add_argument("--all", action="store_true", help="every session (same as --period all)")
    stats.add_argument("--period", default="", choices=["", "session", "1d", "7d", "30d", "all"])
    stats.add_argument("--by", default="", choices=["", "kind", "server", "tool", "profile", "failure", "day", "session"])
    stats.add_argument("--format", default="text", choices=["text", "md", "json", "html"])
    stats.add_argument("--out", default="", help="write to this file (html: default <data>/stats/stats.html)")
    stats.add_argument("--top", type=int, default=8, help="rows per table")
    status = sub.add_parser("status", help="what is installed and running", formatter_class=argparse.RawDescriptionHelpFormatter,
                            epilog=STATUS_FIELDS)
    status.add_argument("--format", default="text", choices=["text", "json"],
                        help='json: {"version", servers with their state, tokens saved...}, never a secret value')
    for name, text in (("doctor", "check every server"), ("off", "stop the engine of this session")):
        sub.add_parser(name, help=text)
    restore = sub.add_parser("restore", help="give moved servers back to their client")
    restore.add_argument("servers", nargs="+", metavar="SERVER")
    setup = sub.add_parser("setup", help="install for a project or the whole computer")
    setup.add_argument("--scope", default="session", choices=["session", "project", "user"])
    setup.add_argument("--shared", action="store_true", help="project scope: write .mcp.json (shared) instead of the private local scope")
    setup.add_argument("--move", default="", help="user scope servers to put behind codemode (a,b or all)")
    setup.add_argument("--hooks", default=None, help="remind,compress,cap,images | any of them | none (cap: Bash outputs, images: Read)")
    setup.add_argument("--sandbox", default=None, choices=["on", "off"])
    setup.add_argument("--priority", default=None, choices=["tokens", "cost"], help="tokens (subscription) or cost ($, API)")
    priority = sub.add_parser("priority", help="tokens (subscription) or cost ($, API) first")
    priority.add_argument("value", nargs="?", default="", choices=["", "tokens", "cost"])
    priority.add_argument("--global", dest="everywhere", action="store_true", help="every session (config.json), not only this one")
    setup.add_argument("--desktop", action="store_true")
    setup.add_argument("--desktop-move", default="")
    setup.add_argument("--dry-run", action="store_true")
    hooks = sub.add_parser("hooks", help="put, change or remove only the Claude Code hooks (no flag: what is there)")
    hooks.add_argument("--set", default=None, help="remind,compress,cap,images | any of them (sizes are always learned)")
    hooks.add_argument("--off", action="store_true", help="remove the codemode hooks of the scope")
    hooks.add_argument("--scope", default="user", choices=["user", "project"])
    hooks.add_argument("--dry-run", action="store_true", help="with --set or --off: the files that would be touched, nothing written")
    update = sub.add_parser("update", help="put the code on disk in place of the running one: this session or the whole computer")
    update.add_argument("--scope", default="", choices=["", "session", "pc"])
    uninstall = sub.add_parser("uninstall", help="remove what setup installed")
    uninstall.add_argument("--scope", default="all", choices=["project", "user", "all"])
    uninstall.add_argument("--purge", action="store_true", help="also delete the codemode data folder")
    uninstall.add_argument("--for-removal", default=None, metavar="DIR",
                           help="before the skill folder DIR is removed: moved servers put back, registration and hooks removed; "
                                "exit 1 when one cannot be, DIR must then stay")
    uninstall.add_argument("--dry-run", action="store_true", help="with --for-removal: the steps, nothing written")
    serve = sub.add_parser("serve", help="the MCP server (stdio)")
    serve.add_argument("--eager", action="store_true", help=argparse.SUPPRESS)  # the server itself, `lazy on` or not
    sub.add_parser("describe", help=argparse.SUPPRESS)  # initialize line on stdin, what the server would answer (the relay)
    lazy = sub.add_parser("lazy", help="new sessions start the server at their first tool call")
    lazy.add_argument("value", nargs="?", default="", choices=["", "on", "off"])
    daemon = sub.add_parser("daemon", help=argparse.SUPPRESS)
    daemon.add_argument("--cwd", default="")
    daemon.add_argument("--owner", type=int, default=0)
    broker = sub.add_parser("broker", help=argparse.SUPPRESS)
    broker.add_argument("--server", required=True)
    broker.add_argument("--cwd", default="")
    return top

def names(text: str) -> list[str]:
    return [name.strip() for name in text.split(",") if name.strip()]

def install(args: argparse.Namespace, cwd: str, key: str) -> str:
    from cm import setup  # only this command needs it
    if args.command == "hooks":
        flags = None if args.off else [flag for flag in names(args.set or "") if flag in setup.HOOK_FLAGS]
        if args.dry_run and (args.off or args.set is not None):
            return setup.plan_hooks(args.scope, cwd, flags)
        return setup.hooks_only(args.scope, cwd, flags, args.set is None and not args.off)
    move = sorted(setup.movable()) if args.move == "all" else names(args.move)
    hooks = None if args.hooks is None else [flag for flag in names(args.hooks) if flag in setup.HOOK_FLAGS]
    sandbox_on = None if args.sandbox is None else args.sandbox == "on"
    return setup.setup(args.scope, cwd, move, hooks, sandbox_on, args.desktop, names(args.desktop_move), args.shared, args.dry_run,
                       args.priority, key)

def cli_wait(key: str) -> float:
    """How long run and job wait for the end of a run before answering that it goes on: under the time the Bash tool of
    Claude Code gives a command (BASH_DEFAULT_TIMEOUT_MS, 2 min by default), so the answer always comes back."""
    from cm import paths
    config = paths.load_config(key)
    waits = config.get("client_wait_s")
    seconds = float(waits.get("cli", config["inline_wait_s"])) if isinstance(waits, dict) else float(config["inline_wait_s"])
    limit = os.environ.get("BASH_DEFAULT_TIMEOUT_MS", "")
    if limit.isdigit():
        seconds = int(limit) / 1000.0 - 15.0
    return max(1.0, min(seconds, 3600.0))

def request_of(args: argparse.Namespace, key: str) -> tuple[str, dict]:
    """The engine request a command line means."""
    if args.command == "search":
        return "search", {"query": args.query, "server": args.server, "detail": args.detail, "refresh": args.refresh}
    if args.command == "call":
        server, _, tool = args.target.partition(".")
        values = json.loads(args.json_args) if args.json_args else {}
        for pair in args.values:
            name, _, value = pair.partition("=")
            values[name] = parse_value(value)
        return "call", {"server": server, "tool": tool, "args": values, "pick": args.pick, "allow_write": args.write, "force": args.force}
    if args.command == "run":
        code = "" if args.recipe else read_code(args.file)
        return "execute", {"code": code, "recipe": args.recipe, "args": json.loads(args.args) if args.args else {}, "allow_write": args.write,
                           "fresh": args.fresh, "wait": args.wait if args.wait is not None else cli_wait(key), "save_as": args.save,
                           "description": args.desc}
    if args.command == "job":
        return "job", {"id": args.id, "action": "kill" if args.kill else "wait", "wait": args.wait if args.wait is not None else cli_wait(key)}
    return "recipe", {"action": args.action, "name": args.name}

def main(argv: list[str]) -> int:
    if argv[1:2] == ["hook"]:  # the fast path: called at every direct MCP tool call, Bash command and Read
        raw = sys.stdin.read()
        if READ.search(raw[:4000]) and not (FULL.search(raw) if PRE.search(raw[:4000]) else IMAGE.search(raw)):
            return 0  # a Read of a text file, or a Read without #full before it: nothing to do, nothing imported
        from cm import hooks
        return hooks.run(argv[2:], raw)
    if argv[1:2] == ["worker"]:
        from cm import worker
        return worker.main()
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(encoding="utf-8", errors="replace")
    args = parser().parse_args(argv[1:])
    from cm import paths
    key = args.session or paths.session_key()
    reloaded = "CODEMODE_RESUME" in os.environ  # a running server reloading in place stays one
    if args.command == "serve" and not args.eager and not reloaded and paths.load_config(key)["lazy"]:
        return start_relay(key, argv[1:-1])
    if args.command == "describe":
        from cm import server
        try:
            sys.stdout.write(server.describe(key, sys.stdin.buffer.readline()) + "\n")
        except ValueError as error:
            sys.stderr.write(f"codemode: {error}\n")
            return 2
        return 0
    from cm import daemon
    from cm.engine import Engine
    cwd = os.environ.get("CLAUDE_PROJECT_DIR") if args.command == "serve" and os.environ.get("CLAUDE_PROJECT_DIR") else os.getcwd()
    if args.command == "serve":
        from cm.server import Server
        engine = Engine(cwd, key if key != "default" else f"mcp-{os.getpid()}")
        control = daemon.Control(engine, engine.session, "mcp")
        control.start()
        try:
            return Server(engine, control).serve()
        finally:
            control.close()
    if args.command == "daemon":
        return daemon.run_daemon(key, args.cwd or cwd, args.owner)
    if args.command == "broker":
        from cm import broker
        return broker.run_broker(args.server, args.cwd or cwd)
    try:
        if args.command == "uninstall":
            from cm import setup
            if args.dry_run and not args.for_removal:
                raise setup.SetupError("uninstall --dry-run goes with --for-removal")
            text, code = (setup.before_removal(args.for_removal, cwd, args.dry_run) if args.for_removal
                          else setup.uninstall(args.scope, cwd, args.purge))
            sys.stdout.write(text + "\n" if text else "")
            return code
        if args.command in ("setup", "hooks"):
            sys.stdout.write(install(args, cwd, key) + "\n")
            return 0
        if args.command == "lazy":
            from cm import setup
            sys.stdout.write(setup.lazy(args.value) + "\n")
            return 0
        if args.command == "priority":
            from cm import setup, texts
            if args.value:
                sys.stdout.write(setup.priority(args.value, key, args.everywhere) + "\n")
            else:
                value, origin = paths.priority_of(key)
                sys.stdout.write(f"priority: {value} ({origin}) - {texts.text('rule-' + value)}\n")
            return 0
        if args.command == "update":
            from cm import update
            text, code = update.update(args.scope, cwd, key)
            sys.stdout.write(text + "\n")
            return code
        if args.command == "stats":
            from cm import audit  # only reads the journal: no engine needed
            asked = {"all": args.all, "period": args.period, "by": args.by, "format": args.format, "out": args.out, "top": args.top}
            sys.stdout.write(audit.report(audit.options(asked, key)) + "\n")
            return 0
        if args.command == "doctor":
            from cm import setup
            sys.stdout.write(setup.doctor(cwd) + "\n")
            return 0
        if args.command == "restore":
            from cm import setup
            text, code = setup.restore(args.servers, cwd)
            sys.stdout.write(text + "\n")
            return code
        if args.command == "status":
            from cm import setup
            if args.format == "json":
                sys.stdout.write(json.dumps(setup.status_data(cwd, key), ensure_ascii=False) + "\n")
                return 0
            sys.stdout.write(setup.status(cwd, key) + "\n")
            if daemon.locate(key) is not None:
                sys.stdout.write(daemon.request(key, "status", {}, cwd, autostart=False)["text"] + "\n")
            return 0
        if args.command == "off":
            if daemon.locate(key) is None:
                sys.stdout.write("no codemode engine runs for this session\n")
                return 0
            sys.stdout.write(daemon.request(key, "stop", {}, cwd, autostart=False)["text"] + "\n")
            return 0
        op, payload = request_of(args, key)
        if args.command == "run" and args.standalone:
            engine = Engine(cwd, f"standalone-{os.getpid()}")
            try:
                payload["wait"] = int(engine.config["job_timeout_s"])
                answer = engine.handle(op, payload)
            finally:
                engine.close()
        else:
            answer = daemon.request(key, op, payload, cwd)
    except (daemon.NoEngine, OSError, ValueError) as error:
        sys.stderr.write(f"codemode: {error}\n")
        return 2
    except Exception as error:  # setup errors and the like: one clear line, no traceback for the model to read
        if type(error).__name__ != "SetupError":
            raise
        sys.stderr.write(f"codemode: {error}\n")
        return 2
    sys.stdout.write(answer["text"] + "\n")
    return 1 if answer.get("is_error") else 0

if __name__ == "__main__":
    sys.exit(main(sys.argv))
