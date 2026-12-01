"""The MCP entry: codemode as a stdio MCP server with four tools (search, call, execute, job).

The rules of use travel in the `instructions` of the server and in the tool descriptions, so a client without skills
(Claude Desktop) gets them too. No output schema: results come back as plain text, not wrapped and escaped again.

`update` reloads it in place (POSIX): once idle, the process becomes the new code with os.execv - same process id, same
pipes, the client keeps its connection and only sees the tools listed again; what it had already sent goes over in a
private file. The variables and jobs of the session start empty.
"""
from __future__ import annotations

import json
import os
import select
import sys
import threading
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from .engine import Engine
from .paths import PROTOCOL, PROTOCOLS, RULES, VERSION, priority_of, sub

RESUME = "CODEMODE_RESUME"  # set across a reload in place: the file with what the client sent and was not handled yet
CAN_RELOAD = sys.platform != "win32"  # os.execv keeps the process id and the pipes of the client on POSIX only

INSTRUCTIONS = """codemode drives the user's local MCP servers through code: only what your code prints enters the context.
{priority}
Choose:
- 1-2 calls with a small result you need as it is: `call` (or the server's own tool when it is loaded here).
- 3 calls or more, a loop over items, a chain where a result feeds the next call, or a result to filter / count / aggregate (search shows `~Nk tok` on tools measured to return a lot): `execute` with one Python script.
- An image you must look at: `call` (execute only gives file paths).
Flow: `search` with server=NAME and no query (every tool name of that server, cheap), or with precise words (never the server name alone); detail=true for the arguments of the 2-5 tools you will use; then `execute`. In the code: call(server, tool, **args) returns parsed data; pmap(server, tool, [args, ...], key="a name") runs in parallel and puts a ToolError in place of each failed item; use("recipe") runs a saved recipe of helpers once; variables persist between executes, so look at the shape of one result first, then process everything. Print only what the answer needs: counts, a short table, ids, errors.{toolsearch}
Failures: a usage limit is waited and tried again by itself; when it lasts, the batch stops, what already succeeded is kept and the footer lists what failed or was not sent. Never redo what succeeded: run the same pmap with the same key, it only sends the missing items.
Writes: a tool without [ro] needs allow_write=true; set it only when the user's request asks for a change.
A run longer than its wait goes on as a job: `job` with its id waits for its end (wait=0: a quick look)."""

TOOLSEARCH = (" If the codemode tools are deferred, load the ones you need in one ToolSearch "
              "(select:mcp__codemode__search,mcp__codemode__execute,mcp__codemode__job).")  # Claude Code only: Sonnet / Haiku
# called them unloaded without it (arguments guessed, a call wasted), Opus loads them in one ToolSearch anyway (live bench)
CLIENT = "CODEMODE_CLIENT"  # set across a reload in place: the client said its name at initialize, it never says it again

APP_WIDE = ("One engine for the whole app (no session id: Claude Desktop): every conversation runs in it and sees the same variables, "
            "so keep your state under a name of your own task (a dict named after it), never in a bare global another conversation may "
            "overwrite (an id, a list); fresh=true for a clean separate run.")  # added to INSTRUCTIONS for an app-wide engine only

TOOLS = [
    {"name": "search",
     "description": "Find tools of the local MCP servers (and saved recipes). Empty query: the servers; with server=NAME: every tool name "
                    "of it. query: words or a regex on `tool(args) - summary`; detail=true adds the arguments of up to 5 tools. [ro] = read "
                    "only, [code] = runs a script inside its application, `~N tok` = the measured size of its results.",
     "inputSchema": {"type": "object", "properties": {
         "query": {"type": "string", "description": "Words or a regex; empty lists the servers"},
         "server": {"type": "string", "description": "Only this server"},
         "detail": {"type": "boolean", "description": "Arguments and full description (5 tools at most)"}}},
     "annotations": {"readOnlyHint": True, "title": "Search tools"}},
    {"name": "call",
     "description": "Call one tool of a local MCP server and get its result compact. pick keeps only some fields "
                    "(`format.duration,streams[].codec_name`). A long result goes to a file: its head and path come back.",
     "inputSchema": {"type": "object", "required": ["server", "tool"], "properties": {
         "server": {"type": "string"}, "tool": {"type": "string"},
         "args": {"type": "object", "description": "The arguments of the tool"},
         "pick": {"type": "string", "description": "Fields to keep, comma separated paths"},
         "allow_write": {"type": "boolean", "description": "Needed by a tool without [ro]"},
         "force": {"type": "boolean", "description": "Send even with argument names the tool does not declare"}}},
     "annotations": {"title": "Call one tool"}},
    {"name": "execute",
     "description": "Run Python against the local MCP servers; only what it prints comes back. Helpers: call(server, tool, **args), "
                    "pmap(server, tool, items, key=\"a name\": resumable), use(\"recipe\"), ToolError, ok(results), failed(results), args. "
                    "Variables persist between calls (fresh=true: a clean separate run). recipe= runs a saved script, save_as= keeps this one "
                    "once it succeeded.",
     "inputSchema": {"type": "object", "properties": {
         "code": {"type": "string", "description": "Python source"},
         "recipe": {"type": "string", "description": "Name of a saved recipe to run instead of code"},
         "args": {"type": "object", "description": "Values the code reads as args[...]"},
         "allow_write": {"type": "boolean", "description": "Let the code call tools without [ro]"},
         "fresh": {"type": "boolean", "description": "Separate process with an empty namespace"},
         "wait": {"type": "integer", "description": "Seconds before it goes on as a job (default: 600 in Claude Code, 40 elsewhere)"},
         "save_as": {"type": "string", "description": "Keep the code as a recipe under this name"},
         "description": {"type": "string", "description": "What the recipe does (with save_as)"}}},
     "annotations": {"title": "Run code on the servers"}},
    {"name": "job",
     "description": "A script gone on in the background: wait for its end and get what it printed (the default), look at it now "
                    "(wait=0), kill it, or list the jobs.",
     "inputSchema": {"type": "object", "properties": {
         "id": {"type": "string", "description": "The job id; empty lists the jobs"},
         "action": {"type": "string", "enum": ["wait", "status", "kill", "list"]},
         "wait": {"type": "integer", "description": "Seconds to wait for its end (0: a quick look)"}}},
     "annotations": {"title": "Follow a job"}},
]
EMPTY = {"resources/list": {"resources": []}, "resources/templates/list": {"resourceTemplates": []}, "prompts/list": {"prompts": []}}

def instructions(engine: Engine) -> str:
    """The rules of use with the priority of the session; Claude Code (where MCP tools may be deferred) is told to load them
    in one ToolSearch, an app-wide engine how to keep conversations apart."""
    text = INSTRUCTIONS.replace("{priority}", "Priority: " + RULES[priority_of(engine.session)[0]])
    text = text.replace("{toolsearch}", TOOLSEARCH if engine.client == "claude-code" else "")
    return text + ("\n" + APP_WIDE if engine.app_wide else "")

class Server:
    """JSON-RPC over stdin / stdout: one message per line."""

    def __init__(self, engine: Engine, control: object = None) -> None:
        self.engine = engine
        self.control = control  # the local socket of the engine (daemon.Control): it carries the reload asked by update
        self._in = sys.stdin.buffer
        self._out = sys.stdout.buffer
        self._lock = threading.Lock()
        self._pool = ThreadPoolExecutor(max_workers=8, thread_name_prefix="tool")
        self._running = 0
        self._count = threading.Lock()
        self.resumed, self._buffer = resumed()
        self.engine.client = os.environ.pop(CLIENT, "") or self.engine.client
        sys.stdout = sys.stderr  # nothing but the protocol may reach the real stdout

    def send(self, message: dict) -> None:
        data = json.dumps(message, ensure_ascii=False, default=str).encode("utf-8") + b"\n"
        with self._lock:
            try:
                self._out.write(data)
                self._out.flush()
            except (OSError, ValueError):
                pass  # the client left: the loop ends at its next read

    def serve(self) -> int:
        if self.resumed:
            self.send({"jsonrpc": "2.0", "method": "notifications/tools/list_changed"})
        if not CAN_RELOAD:
            while True:
                line = self._in.readline()
                if not line:
                    break
                self.line(line)
        else:
            descriptor = self._in.fileno()
            while True:
                while b"\n" in self._buffer:
                    line, _, self._buffer = self._buffer.partition(b"\n")
                    self.line(line)
                if self.reload_asked() and self.idle():
                    self.reload()
                ready, _, _ = select.select([descriptor], [], [], 0.5)
                if not ready:
                    continue
                data = os.read(descriptor, 1 << 16)
                if not data:
                    break
                self._buffer += data
            self.line(self._buffer)
        self._pool.shutdown(wait=False)
        self.engine.close()
        return 0

    def line(self, line: bytes) -> None:
        """One message line of the client (a batch is a list)."""
        if not line.strip():
            return
        try:
            message = json.loads(line.decode("utf-8", "replace"))
        except ValueError:
            self.send({"jsonrpc": "2.0", "id": None, "error": {"code": -32700, "message": "not JSON"}})
            return
        for item in message if isinstance(message, list) else [message]:
            if isinstance(item, dict):
                self.dispatch(item)

    def reload_asked(self) -> bool:
        event = getattr(self.control, "reload_requested", None)
        return bool(event is not None and event.is_set())

    def idle(self) -> bool:
        """No tool call in progress and no job running: a reload loses nothing in flight."""
        with self._count:
            return self._running == 0 and self.engine.idle()

    def reload(self) -> None:
        """Become the code on disk in place: same process id and pipes, the client only sees the tools listed again."""
        path = sub("run") / f"resume-{os.getpid()}.bin"
        descriptor = os.open(path, os.O_CREAT | os.O_TRUNC | os.O_WRONLY, 0o600)
        with os.fdopen(descriptor, "wb") as file:
            file.write(self._buffer)
        self._pool.shutdown(wait=True)
        self.engine.close()
        close = getattr(self.control, "close", None)
        if close is not None:
            close()
        os.environ[RESUME] = str(path)
        os.environ[CLIENT] = self.engine.client
        sys.stderr.flush()
        try:
            os.execv(sys.executable, [sys.executable, *sys.argv])
        except OSError as error:
            sys.stderr.write(f"codemode: reload failed ({error}): the client must reconnect\n")
            raise SystemExit(1) from error

    def dispatch(self, message: dict) -> None:
        method, ident = message.get("method"), message.get("id")
        if method is None or ident is None:
            return  # an answer to nothing we asked, or a notification: nothing to reply
        params = message.get("params") if isinstance(message.get("params"), dict) else {}
        if method == "initialize":
            info = params.get("clientInfo") if isinstance(params.get("clientInfo"), dict) else {}
            self.engine.client = str(info.get("name") or "")  # how long a tool may take before its answer depends on it
            asked = str(params.get("protocolVersion") or "")
            result: object = {"protocolVersion": asked if asked in PROTOCOLS else PROTOCOL, "capabilities": {"tools": {"listChanged": True}},
                              "serverInfo": {"name": "codemode", "title": "Code mode", "version": VERSION},
                              "instructions": instructions(self.engine)}
        elif method == "ping":
            result = {}
        elif method == "tools/list":
            result = {"tools": TOOLS}
        elif method == "tools/call":
            with self._count:
                self._running += 1
            self._pool.submit(self.run_tool, ident, params)
            return
        elif method in EMPTY:
            result = EMPTY[method]
        else:
            self.send({"jsonrpc": "2.0", "id": ident, "error": {"code": -32601, "message": f"codemode has no method {method}"}})
            return
        self.send({"jsonrpc": "2.0", "id": ident, "result": result})

    def run_tool(self, ident: object, params: dict) -> None:
        """One tools/call, in its own thread: a long execute never blocks the other requests."""
        name = str(params.get("name") or "")
        arguments = params.get("arguments") if isinstance(params.get("arguments"), dict) else {}
        try:
            if name not in ("search", "call", "execute", "job"):
                result = {"text": f"codemode has no tool {name} (search, call, execute, job)", "is_error": True, "parts": []}
            else:
                result = self.engine.handle(name, arguments)
        except Exception as error:  # a bug of codemode must come back as an error, not kill the server
            result = {"text": f"codemode internal error: {type(error).__name__}: {error}", "is_error": True, "parts": []}
        try:
            content = [{"type": "text", "text": result["text"]}] + [part for part in result.get("parts") or [] if part.get("type") == "image"]
            self.send({"jsonrpc": "2.0", "id": ident, "result": {"content": content, "isError": bool(result["is_error"])}})
        finally:
            with self._count:
                self._running -= 1

def resumed() -> tuple[bool, bytes]:
    """Whether this process comes from a reload in place, and what the client had sent that was not handled yet."""
    name = os.environ.pop(RESUME, "")
    if not name:
        return False, b""
    path = Path(name)
    try:
        data = path.read_bytes()
        path.unlink()
    except OSError:
        data = b""
    return True, data
