#!/usr/bin/env python3
"""Self-test of codemode against a fake MCP server: the engine, both entries, the hook, the setup and the security rules.

Usage: python3 selftest.py [--only WORD] [--keep]

Everything runs in a temporary folder (its own data folder and its own fake home): nothing of the user is read or
changed, the real `claude` command is never called. Exit 1 when a check fails. --only runs the tests whose name
contains WORD, --keep leaves the temporary folder for inspection.
"""
from __future__ import annotations

import base64
import json
import os
import re
import shutil
import signal
import socket
import struct
import subprocess
import sys
import tempfile
import threading
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
CACHE = Path.home() / ".cache"  # not /tmp: the sandbox gives the code a private /tmp, which would hide the test folders
ROOT = Path(tempfile.mkdtemp(prefix="codemode-test-", dir=os.environ.get("CODEMODE_TEST_DIR") or (str(CACHE) if CACHE.is_dir() else None)))
HOME = ROOT / "home"
PROJECT = ROOT / "project"
os.environ.update({"CODEMODE_HOME": str(ROOT / "data"), "HOME": str(HOME), "USERPROFILE": str(HOME), "CODEMODE_NO_CLAUDE_CLI": "1",
                   "MY_API_TOKEN": "s3cr3t-env"})
for name in ("CLAUDE_CONFIG_DIR", "XDG_CONFIG_HOME", "APPDATA"):  # never the real client configs
    os.environ.pop(name, None)
for folder in (HOME, PROJECT, ROOT / "data"):
    folder.mkdir(parents=True)

from cm import audit, broker, daemon, hub, recipes, rpc, sandbox, server, setup, sizes, texts  # noqa: E402 (the environment above must be set first)
from cm.engine import Engine, shared_context  # noqa: E402
from cm.paths import CHARS_PER_TOKEN, home, load_config, pid_alive, read_json, write_json  # noqa: E402

FAKE = {"command": sys.executable, "args": [str(HERE / "fake_server.py")], "env": {"FAKE_SECRET": "s3cr3t-server"}}
CODEMODE = [sys.executable, str(HERE / "codemode.py")]
RESULTS: list[tuple[str, bool, str]] = []

def check(name: str, condition: object, detail: object = "") -> None:
    RESULTS.append((name, bool(condition), str(detail)[:300]))
    sys.stdout.write(f"{'ok  ' if condition else 'FAIL'} {name}" + (f" | {str(detail)[:300]}" if not condition else "") + "\n")

def run(engine: Engine, code: str, **options: object) -> tuple[str, bool]:
    answer = engine.handle("execute", {"code": code, **options})
    return answer["text"], answer["is_error"]

def new_engine(**changes: object) -> Engine:
    config = load_config()
    config.update(changes)
    return Engine(str(PROJECT), "selftest", config)

def png_header(width: int, height: int) -> str:
    """The base64 head of a PNG of that size: all the size reader needs."""
    return base64.b64encode(b"\x89PNG\r\n\x1a\n\x00\x00\x00\x0dIHDR" + struct.pack(">II", width, height) + b"\x08\x02\x00\x00\x00").decode()

def free_port() -> int:
    with socket.socket() as probe:
        probe.bind(("127.0.0.1", 0))
        return probe.getsockname()[1]

def test_search(engine: Engine) -> None:
    overview = engine.search("")
    check("search: overview lists the server", "fake (12 tools" in overview, overview)
    found = engine.search("echo")
    check("search: one line per tool, first sentence, [ro]", "fake.echo(text) - Return the text given [ro]" in found, found)
    check("search: a tool that runs code is marked", "[code]" in engine.search("execute_fake"), engine.search("execute_fake"))
    check("search: detail gives the arguments", "text: string - What to return" in engine.search("echo", detail=True))
    check("search: words work when the regex finds nothing", "fake.get_things" in engine.search("things list"))
    alone = engine.search("fake")
    check("search: a server name alone lists every tool name of it", alone.startswith("fake (12 tools") and "show_env" in alone and "..." not in alone.split("\n")[0], alone)
    check("search: the server prefix is not searched", "no tool matches" in engine.search("^fak"), engine.search("^fak"))
    tipped = [("", "", "gimp", {"name": name, "inputSchema": {"properties": {"image_index": {}, name: {}}}}) for name in ("curves", "sharpen")]
    paths = [("", "", "ffmpeg", {"name": name, "inputSchema": {"properties": {"input_path": {}, "output_path": {}}}}) for name in ("a", "b")]
    first, again = engine._context_tip(tipped), engine._context_tip(tipped)
    camel = shared_context([{"inputSchema": {"properties": {"projectPath": {}, "scenePath": {}}}}] * 2)
    check("search: tools sharing an id get the mcp() tip once, item paths never", len(first) == 1 and again == []
          and 'm = mcp("gimp", image_index=...); m.curves(...)' in first[0] and engine._context_tip(paths) == [] and camel == ["projectPath"],
          (first, again, camel))

def test_call(engine: Engine) -> None:
    answer = engine.handle("call", {"server": "fake", "tool": "echo", "args": {"text": "hi"}})
    check("call: plain result", answer["text"] == "hi" and not answer["is_error"], answer)
    picked = engine.handle("call", {"server": "fake", "tool": "big", "args": {"kb": 2}, "pick": "[0].name"})
    check("call: pick keeps one field", picked["text"] == "item-0", picked["text"][:80])
    wrong = engine.handle("call", {"server": "fake", "tool": "echo", "args": {"txt": "hi"}})
    check("call: a wrong argument name is refused before the call, the right one given", wrong["is_error"]
          and "did you mean 'text'" in wrong["text"] and "force=true" in wrong["text"], wrong["text"][:300])
    forced = engine.handle("call", {"server": "fake", "tool": "echo", "args": {"text": "hi", "extra": 1}, "force": True})
    check("call: force sends it as it is", forced["text"] == "hi" and not forced["is_error"], forced)
    loose = [hub.wrong_args({"inputSchema": {"properties": {"a": {}}, **extra}}, {"b": 1})
             for extra in ({"additionalProperties": {}}, {"additionalProperties": True}, {"patternProperties": {"^b": {}}})]
    strict = hub.wrong_args({"inputSchema": {"properties": {"a": {}}, "additionalProperties": False, "required": "a"}}, {"b": 1})
    check("call: a schema that lets other names in is not checked, a malformed required is ignored",
          loose == ["", "", ""] and strict == "unknown argument 'b'", (loose, strict))
    spilled = engine.handle("call", {"server": "fake", "tool": "big", "args": {"kb": 40}})
    path = spilled["text"].split("full text: ")[-1].split(" |")[0].split("]")[0].strip() if "full text: " in spilled["text"] else ""
    check("call: a long result goes to a file", path and Path(path).is_file() and len(spilled["text"]) < 14000, spilled["text"][-200:])
    unknown = engine.handle("call", {"server": "fake", "tool": "ecko", "args": {}})
    check("call: unknown tool suggests the right one", unknown["is_error"] and "echo" in unknown["text"], unknown["text"])
    image = engine.handle("call", {"server": "fake", "tool": "image", "args": {}})
    files = json.loads(image["text"]).get("files", [])
    check("call: an image is saved and handed over", image["parts"] and files and Path(files[0]).is_file(), image["text"])

def test_execute(engine: Engine) -> None:
    text, failed = run(engine, 'r = pmap("fake", "echo", [{"text": str(i)} for i in range(6)])\nkeep = 41\nprint(len(ok(r)), call("fake", "echo", text="x"))')
    check("execute: call and pmap", text.strip() == "6 x" and not failed, text)
    text, failed = run(engine, "print(keep + 1)")
    check("execute: variables persist between runs", text.strip() == "42", text)
    text, failed = run(engine, 'm = mcp("fake", text="d")\nprint(m.echo(), m.echo(text="p"), len(ok(m.pmap("echo", [{}, {"text": "2"}]))))')
    check("execute: mcp(server) gives its tools as methods, with defaults", text.strip() == "d p 2" and not failed, text)
    code = ('import json\na = call("fake", "echo", text=json.dumps(json.dumps({"a": 1})))\n'
            'b = call("fake", "echo", text=json.dumps({"result": json.dumps({"b": 2})}))\nprint(a["a"], b["result"]["b"])')
    text, failed = run(engine, code)
    check("execute: JSON sent as text inside JSON comes back decoded", text.strip() == "1 2" and not failed, text)
    code = 'try:\n    call("fake", "echo", txt="x")\nexcept ToolError as error:\n    print(error.kind)\nprint(call("fake", "echo", text="y", extra=1, _force=True))'
    text, failed = run(engine, code)
    check("execute: a wrong argument raises invalid_args, _force sends it", text.split("\n")[:2] == ["invalid_args", "y"], text)
    text, failed = run(engine, 'x = 7\nraise ValueError("boom")')
    check("execute: an error names its line and keeps the variables", failed and "line 2" in text and "ValueError: boom" in text and "x" in text.split("variables kept:")[-1], text)
    text, failed = run(engine, "print(x)")
    check("execute: resume after an error", text.strip() == "7", text)
    text, failed = run(engine, "print(1)", fresh=True)
    check("execute: fresh run has no shared variables", run(engine, "print(keep)", fresh=True)[1] and text.strip() == "1")
    text, failed = run(engine, "import os\nprint(os.environ.get('MY_API_TOKEN'), os.environ.get('FAKE_SECRET'))")
    check("security: no secret of the environment reaches the code", text.strip() == "None None", text)
    check("security: the server still gets its own environment", "s3cr3t-server" in engine.handle("call", {"server": "fake", "tool": "show_env", "args": {"name": "FAKE_SECRET"}})["text"])

def test_rules(engine: Engine) -> None:
    text, failed = run(engine, 'call("fake", "write_thing", name="a")')
    check("security: a writing tool is refused without allow_write", failed and "denied" in text, text)
    text, failed = run(engine, 'print(call("fake", "write_thing", name="a")["count"])', allow_write=True)
    check("rules: allowed with allow_write", text.strip() == "1" and not failed, text)
    guessed = engine.handle("call", {"server": "fake", "tool": "write_thing", "args": {"name": "b"}, "allow_write": "false"})
    check("security: allow_write sent as the string \"false\" (a tool called unloaded, its schema guessed) allows no write",
          guessed["is_error"] and "denied" in guessed["text"], guessed["text"])
    engine.config["rules"]["deny"] = ["fake.get_things"]
    denied = engine.handle("call", {"server": "fake", "tool": "get_things", "args": {}, "allow_write": True})
    engine.config["rules"]["deny"] = []
    check("security: a denied tool is refused even with allow_write", denied["is_error"] and "refused by the rules" in denied["text"], denied["text"])

def test_failures(engine: Engine) -> None:
    engine.handle("call", {"server": "fake", "tool": "reset", "args": {}})
    text, failed = run(engine, 'print(call("fake", "flaky", key="a", fails=1)["tries"])', wait=20)
    check("failures: a usage limit is waited and tried again", text.splitlines()[0] == "2" and "ok after a retry" in text, text)
    engine.handle("call", {"server": "fake", "tool": "reset", "args": {}})
    code = 'items = [{"after": 3, "i": i} for i in range(10)]\nr = pmap("fake", "limited", items, limit=1, key="lim")\nprint(len(ok(r)), sum(isinstance(v, Skipped) for v in r), failed(r)[0][1].retry_after)'
    text, failed = run(engine, code, wait=30)
    check("failures: a batch stops at a lasting limit, the rest is not sent", text.splitlines()[0] == "3 6 120.0", text)
    check("failures: the footer says what failed and what is left", "not sent" in text and "rate_limit" in text and "retry after 120s" in text, text)
    blocked = engine.handle("call", {"server": "fake", "tool": "echo", "args": {"text": "x"}})
    check("failures: a limited server is left alone for the delay it gave", blocked["is_error"] and "limited for" in blocked["text"], blocked["text"])
    engine.hub._limited.clear()  # the delay is over
    engine.handle("call", {"server": "fake", "tool": "reset", "args": {}})
    text, failed = run(engine, 'r = pmap("fake", "limited", items, limit=1, key="lim")\nprint(len(ok(r)))', wait=30)
    engine.hub._limited.clear()
    check("failures: the same pmap again only sends what is missing", text.splitlines()[0] == "6", text)
    engine.handle("call", {"server": "fake", "tool": "reset", "args": {}})
    text, failed = run(engine, 'r1 = pmap("fake", "echo", [dict(text=str(i)) for i in range(4)], key=lambda a: a["text"])\n'
                               'r2 = pmap("fake", "echo", [dict(text=str(i)) for i in range(6)], key=lambda a: a["text"])\nprint(len(ok(r2)), r2[3])')
    check("failures: pmap accepts a function as key", text.strip() == "6 3" and not failed, text)
    crashed = engine.handle("call", {"server": "fake", "tool": "crash", "args": {}})
    again = engine.handle("call", {"server": "fake", "tool": "echo", "args": {"text": "back"}})
    check("failures: a dead server is reported, then started again", crashed["is_error"] and "server_down" in crashed["text"] and again["text"] == "back", crashed["text"])

def test_jobs(engine: Engine) -> None:
    text, failed = run(engine, 'import time\nprint("a")\ncall("fake", "slow", seconds=3)\nprint("b")', wait=1)
    check("jobs: a long run goes to the background", "still running" in text and "a" in text.splitlines()[0], text)
    ident = text.split("[job ")[1].split(" ")[0]
    done = engine.handle("job", {"id": ident})
    check("jobs: job waits for the end by default, returns what was printed since", done["text"].strip() == "b", done["text"])
    text, failed = run(engine, "import time\nwhile True:\n    time.sleep(0.1)", wait=1)
    ident = text.split("[job ")[1].split(" ")[0]
    killed = engine.handle("job", {"id": ident, "action": "kill"})
    check("jobs: kill stops a run", "killed on request" in killed["text"], killed["text"])
    text, failed = run(engine, "print('alive')")
    check("jobs: the runner starts again after a kill", text.strip() == "alive", text)
    saved = os.environ.pop("MCP_TOOL_TIMEOUT", None)
    engine.client = "claude-code"
    long = engine.default_wait()
    os.environ["MCP_TOOL_TIMEOUT"] = "120000"
    capped = engine.default_wait()
    engine.client = ""
    os.environ.pop("MCP_TOOL_TIMEOUT")
    if saved is not None:
        os.environ["MCP_TOOL_TIMEOUT"] = saved
    check("jobs: Claude Code waits 10 min for a run, under its MCP_TOOL_TIMEOUT", long == 600.0 and capped == 110.0
          and engine.default_wait() == 20.0, (long, capped, engine.default_wait()))

def test_recipes(engine: Engine) -> None:
    text, failed = run(engine, 'print("hello", args.get("who", "you"))', save_as="hello", description="says hello")
    check("recipes: a script that worked is saved", "recipe hello saved" in text, text)
    check("recipes: search lists it", "recipe:hello(who) - says hello" in engine.search("hello"), engine.search("hello"))
    text, failed = run(engine, "", recipe="hello", args={"who": "me"})
    check("recipes: run by name with arguments", text.strip() == "hello me", text)
    run(engine, "def twice(x):\n    return 2 * x\nprint(twice(2))", save_as="helpers", description="twice a number")
    text, failed = run(engine, 'del twice\nprint(use("helpers"), twice(5), use("helpers"))')
    check("recipes: use() loads the helpers of a recipe once", text.strip().split("\n")[-1] == "['twice'] 10 ['twice']"
          and text.count("4") == 1, text)
    text, failed = run(engine, 'try:\n    use("nothing-here")\nexcept LookupError:\n    print("none")')
    check("recipes: use() of a missing recipe raises LookupError", text.strip() == "none", text)
    recipes.save("old", "print(1)", "old one", engine.config)
    known = recipes.index()
    known["old"]["last_used"] = time.time() - 40 * 86400
    write_json(recipes.folder() / "index.json", known)
    check("recipes: unused for too long is removed", recipes.prune(engine.config) == ["old"])
    recipes.save("second", "print(2)", "", engine.config)
    removed = recipes.prune({"recipes": {"ttl_days": 30, "max_count": 1, "max_bytes": 5000000}})
    check("recipes: over the limit the least recently used goes", removed == ["hello", "helpers"] and list(recipes.index()) == ["second"], removed)

def test_profiles() -> None:
    profile = home() / "profiles" / "fake.md"
    profile.parent.mkdir(exist_ok=True)
    profile.write_text("server: fake\n---\nFake: the whole task in one script.\n", encoding="utf-8")
    config = load_config()
    private, other, desktop = (Engine(str(PROJECT), key, config) for key in ("notes-1", "notes-2", "mcp-4242"))
    try:
        listing = private.search("", server="fake")
        check("profiles: the listing of a server gives its notes", "notes(fake): Fake: the whole task in one script." in listing, listing[-300:])
        again = private.search("echo", detail=True)
        check("profiles: once per session, not again on a detail search, again on the listing", "notes(fake)" not in again and "notes(fake)" in private.search("", server="fake"), again[-300:])
        several = other.search("echo|big|image")
        check("profiles: the first search of a session gives them once however many tools match", several.count("notes(fake)") == 1 and "notes(fake)" not in other.search("echo|big"), several[-300:])
        desktop.search("", server="fake")
        shared = desktop.search("echo|big", detail=True)
        check("profiles: an app-wide engine (Claude Desktop) gives them again on a detail search, once", desktop.app_wide and not private.app_wide and shared.count("notes(fake)") == 1, shared[-300:])
    finally:
        for engine in (private, other, desktop):
            engine.close()
        profile.unlink()

def test_sizes() -> None:
    gif = base64.b64encode(b"GIF89a" + struct.pack("<HH", 640, 480) + b"\x00" * 6).decode()
    jpeg = base64.b64encode(b"\xff\xd8\xff\xe0\x00\x10JFIF\x00\x01\x01\x00\x00\x01\x00\x01\x00\x00\xff\xc0\x00\x11\x08\x02\xd0\x05\x00\x03" + b"\x00" * 9).decode()
    found = [sizes.image_size(data) for data in (png_header(1280, 720), gif, jpeg, base64.b64encode(b"not an image").decode())]
    check("sizes: the size of a PNG, GIF or JPEG is read from its first bytes", found == [(1280, 720), (640, 480), (1280, 720), None], found)
    tokens = [sizes.image_tokens(*size) for size in ((1280, 720), (1, 1), (2576, 1449), (8000, 8000))]
    check("sizes: an image costs a token per 28 px square, scaled down to the limits of the model", tokens == [1196, 1, 4784, 4784], tokens)
    write_json(home() / "sizes.json", {**read_json(home() / "sizes.json", {}), "fake.photo": {"n": 4, "sum": 400000, "max": 120000}})
    sizes.record("fake.photo", 3953, True)
    sizes.record("fake.photo", 47, True)
    entry = sizes.load().get("fake.photo", {})
    check("sizes: the first image counted as the model pays forgets the base64 sizes of before", entry.get("n") == 2 and entry.get("sum") == 4000 and entry.get("media"), entry)
    engine = Engine(str(PROJECT), "sizes-1", load_config())
    try:
        engine.handle("call", {"server": "fake", "tool": "image", "args": {}})  # a 1 x 1 PNG: 92 characters of base64, 1 token
    finally:
        engine.close()
    average = sizes.average(sizes.load(), "fake.image")
    check("sizes: an image of a call counts its pixels, not its base64 text", 0 < average < 40, average)

def test_mcp_entry() -> None:
    desktop = {key: value for key, value in os.environ.items() if key not in ("CLAUDE_CODE_SESSION_ID", "CODEMODE_SESSION")}  # as Claude Desktop starts it
    connection = rpc.StdioConnection("codemode", CODEMODE[0], [CODEMODE[1], "serve"], desktop, str(PROJECT), ROOT / "serve.log")
    client = rpc.McpClient(connection)
    client.initialize(30)
    names = [tool["name"] for tool in client.list_tools(30)]
    found = client.call_tool("search", {"query": "echo"}, 60)
    ran = client.call_tool("execute", {"code": 'print(call("fake", "echo", text="via mcp"))'}, 60)
    picture = client.call_tool("call", {"server": "fake", "tool": "image"}, 60)
    client.close()
    check("mcp entry: instructions and four tools", len(client.instructions) > 500 and names == ["search", "call", "execute", "job"], names)
    check("mcp entry: the instructions say the priority", "Priority: " + texts.text("rule-tokens") in client.instructions, client.instructions[:300])
    private = Engine(str(PROJECT), "instructions-1", load_config())
    private.close()
    check("mcp entry: without a session id one engine serves the whole app, and the instructions say how to share it",
          texts.text("app-wide") in client.instructions and texts.text("app-wide") not in server.instructions(private), client.instructions[-300:])
    private.client = "claude-code"
    loaded = server.instructions(private)
    private.client = "codemode"
    check("mcp entry: only Claude Code is told to load the tools in one ToolSearch", texts.text("toolsearch") in loaded
          and texts.text("toolsearch") not in server.instructions(private) and "{toolsearch}" not in client.instructions, loaded[-400:])
    check("mcp entry: search and execute", "fake.echo" in found["content"][0]["text"] and ran["content"][0]["text"].strip() == "via mcp", ran)
    check("mcp entry: call hands an image over", any(part.get("type") == "image" for part in picture["content"]), picture["content"][0])

FAKE_CODEMODE = """import json, os, sys, time
def out(message):
    sys.stdout.write(json.dumps({"jsonrpc": "2.0", **message}) + "\\n")
    sys.stdout.flush()
mode = os.environ.get("FAKE_MODE", "")
tools = {"tools": [{"name": "old" if sys.argv[1] == "describe" or mode != "changed" else "new"}]}
if sys.argv[1] == "describe":
    if mode == "nodescribe":
        sys.exit("no description today")
    print(json.dumps({"initialize": {"serverInfo": {"name": "fake"}}, "answers": {"tools/list": tools}}))
    sys.exit(0)
if mode == "exit":
    sys.exit(3)
if mode == "hang":
    time.sleep(60)
for line in sys.stdin:
    with open(os.environ["FAKE_LOG"], "a", encoding="utf-8") as log:
        log.write(line)
    message = json.loads(line)
    method, ident = message.get("method"), message.get("id")
    if method == "tools/call" and message["params"]["name"] == "die":
        os._exit(7)
    if ident is not None:
        out({"id": ident, "result": tools if method == "tools/list" else {"content": [{"type": "text", "text": "done"}]}})
"""

class Wire:
    """A raw MCP client of a command: one request, its answer; the notifications read on the way are kept."""

    def __init__(self, command: list[str], env: dict) -> None:
        self.proc = subprocess.Popen(command, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, env=env, cwd=str(PROJECT))
        self.notes: list[str] = []
        self.number = 0

    def say(self, message: dict) -> None:
        self.proc.stdin.write(json.dumps({"jsonrpc": "2.0", **message}).encode() + b"\n")
        self.proc.stdin.flush()

    def ask(self, method: str, params: dict | None = None) -> dict:
        self.number += 1
        self.say({"id": self.number, "method": method, "params": params or {}})
        while True:
            line = self.proc.stdout.readline()
            if not line:
                return {}
            message = json.loads(line)
            if message.get("id") == self.number:
                return message
            self.notes.append(str(message.get("method")))

    def tool(self, name: str, **arguments: object) -> tuple[str, bool]:
        result = self.ask("tools/call", {"name": name, "arguments": arguments}).get("result") or {}
        return (result.get("content") or [{}])[0].get("text", "").strip(), bool(result.get("isError"))

    def end(self) -> int:
        self.proc.stdin.close()
        try:
            return self.proc.wait(30)
        finally:
            self.proc.stdout.close()

def gone(pid: int) -> bool:
    deadline = time.time() + 15
    while pid_alive(pid) and time.time() < deadline:
        time.sleep(0.1)
    return not pid_alive(pid)

def test_lazy() -> None:
    env = {**os.environ, "CODEMODE_SESSION": "lazy1"}
    hello = {"protocolVersion": "2025-03-26", "clientInfo": {"name": "claude-code", "version": "1"}, "capabilities": {}}
    saved = read_json(home() / "config.json", {})
    kill = getattr(signal, "SIGKILL", signal.SIGTERM)
    engine_pid = lambda: int((daemon.locate("lazy1") or {}).get("pid") or 0)  # noqa: E731
    answers = {}
    try:
        for state in ("off", "on"):
            said = subprocess.run([*CODEMODE, "lazy", state], capture_output=True, text=True, timeout=30, check=False).stdout
            check(f"lazy: the command turns it {state}", said.startswith(f"lazy start: {state}")
                  and read_json(home() / "config.json", {}).get("lazy") is (state == "on"), said)
            wire = Wire([*CODEMODE, "serve"], env)
            answers[state] = [wire.ask("initialize", hello).get("result"), wire.ask("tools/list").get("result"),
                              wire.ask("prompts/list").get("result"), wire.ask("ping").get("result"), wire.ask("nope").get("error")]
            if state == "off":
                wire.end()
        check("lazy: the same initialize, tools and instructions as the server", answers["on"] == answers["off"]
              and texts.text("toolsearch") in answers["on"][0]["instructions"] and len(answers["on"][1]["tools"]) == 4, answers)
        wire.say({"method": "notifications/initialized"})
        check("lazy: no server before the first tool call", daemon.locate("lazy1") is None, daemon.locate("lazy1"))
        first = wire.tool("execute", code='kept = 7\nprint(call("fake", "echo", text="lazy"))')
        server_pid = engine_pid()
        check("lazy: the first call starts the server and answers", first == ("lazy", False) and server_pid not in (0, wire.proc.pid), first)
        second = wire.tool("execute", code="print(kept)")
        check("lazy: the next calls go to the same server", second == ("7", False) and engine_pid() == server_pid, second)
        os.kill(server_pid, kill)
        time.sleep(0.5)
        again = wire.tool("execute", code='print("kept" in globals())')
        check("lazy: a server that died is replaced at the next call", again == ("False", False) and engine_pid() != server_pid, again)
        server_pid = engine_pid()
        killer = threading.Timer(1.5, os.kill, (server_pid, kill))
        killer.start()
        died = wire.tool("execute", code="import time\ntime.sleep(30)")
        killer.join()
        check("lazy: a server that dies during a call gives the agent an error", died[1] and "ended (exit" in died[0] and "call again" in died[0], died)
        wire.tool("execute", code="1")
        server_pid = engine_pid()
        check("lazy: the server ends with its client", wire.end() == 0 and gone(server_pid), server_pid)
        wire = Wire([*CODEMODE, "serve"], env)
        wire.ask("initialize", hello)
        wire.tool("execute", code="1")
        server_pid = engine_pid()
        wire.proc.kill()
        wire.proc.wait(30)
        check("lazy: a killed relay leaves no server behind", server_pid > 0 and gone(server_pid), server_pid)
        wire.proc.stdin.close()
        wire.proc.stdout.close()
        wire = Wire([*CODEMODE, "serve"], env)
        early = wire.ask("ping").get("result"), wire.ask("initialize", hello).get("result")
        check("lazy: a ping before initialize changes nothing", early == ({}, answers["off"][0]), early)
        wire.tool("execute", code="kept = 7")
        for state in ("on", "off"):  # off: a server started before the switch, reloading with lazy on, stays a server
            if state == "off":
                wire.end()
                subprocess.run([*CODEMODE, "lazy", "off"], capture_output=True, timeout=30, check=False)
                wire = Wire([*CODEMODE, "serve"], env)
                wire.ask("initialize", hello)
                wire.tool("execute", code="kept = 7")
                subprocess.run([*CODEMODE, "lazy", "on"], capture_output=True, timeout=30, check=False)
            done = subprocess.run([*CODEMODE, "--session", "lazy1", "update", "--scope", "session"], capture_output=True, text=True,
                                  cwd=str(PROJECT), timeout=60, check=False)
            time.sleep(1.5)
            fresh = wire.tool("execute", code='print("kept" in globals())')
            check(f"lazy: update reloads a running server in place (lazy {state} at its start)", done.returncode == 0
                  and fresh == ("False", False), f"{done.stdout} {fresh}")
        wire.end()
    finally:
        write_json(home() / "config.json", saved)
    fake = ROOT / "fake_codemode.py"
    fake.write_text(FAKE_CODEMODE, encoding="utf-8")
    log = ROOT / "fake_codemode.log"
    relay = [sys.executable, "-S", "-B", str(HERE / "relay.py"), str(fake)]
    seen = {}
    for mode in ("changed", "exit", "hang", "nodescribe"):
        wire = Wire(relay, {**os.environ, "FAKE_MODE": mode, "FAKE_LOG": str(log), "CODEMODE_START_TIMEOUT": "3"})
        opened = wire.ask("initialize", hello)
        seen[mode] = opened.get("error", {}).get("message", "") if mode == "nodescribe" else wire.tool("x")
        if mode == "changed":
            wire.ask("tools/list")
            wire.say({"method": "notifications/cancelled", "params": {"requestId": 2}})
            after = wire.tool("die"), wire.tool("x")
            check("lazy: tools changed since the start are said", "notifications/tools/list_changed" in wire.notes, wire.notes)
            check("lazy: a cancellation reaches the server", "notifications/cancelled" in log.read_text(encoding="utf-8"))
            check("lazy: an error for the call a server died on, then a new server", after[0][1] and "exit 7" in after[0][0]
                  and after[1] == ("done", False), after)
        wire.end()
    check("lazy: a server that ends at its start is an error", seen["exit"][1] and "ended at its start (exit 3)" in seen["exit"][0], seen["exit"])
    check("lazy: a server that does not answer is stopped, with an error", seen["hang"][1] and "did not answer within 3 s" in seen["hang"][0], seen["hang"])
    check("lazy: a description that fails is an error of initialize", "no description today" in seen["nodescribe"], seen["nodescribe"])

def cli(*args: str, stdin: str = "") -> subprocess.CompletedProcess:
    return subprocess.run([*CODEMODE, "--session", "clitest", *args], input=stdin, capture_output=True, text=True, cwd=str(PROJECT), timeout=120, check=False)

def test_cli() -> None:
    found = cli("search", "echo")
    check("command line: search through the daemon", "fake.echo" in found.stdout, found.stdout + found.stderr)
    cli("run", "-", stdin="shared = 5\n")
    ran = cli("run", "-", stdin="print(shared * 2)\n")
    check("command line: variables persist between commands", ran.stdout.strip() == "10", ran.stdout + ran.stderr)
    info = daemon.locate("clitest") or {}
    check("security: the run file is private", os.name == "nt" or (daemon.run_file("clitest").stat().st_mode & 0o077) == 0)
    with socket.create_connection(("127.0.0.1", int(info.get("port", 0))), timeout=5) as link:
        link.sendall(json.dumps({"token": "wrong", "op": "status", "args": {}}).encode() + b"\n")
        refused = link.makefile("rb").readline().decode()
    check("security: the local socket refuses a wrong token", "wrong token" in refused, refused)
    alone = subprocess.run([*CODEMODE, "run", "--standalone", "-"], input='print(call("fake", "echo", text="alone"))\n', capture_output=True,
                           text=True, cwd=str(PROJECT), timeout=120, check=False)
    check("command line: standalone run without a session", alone.stdout.strip() == "alone", alone.stdout + alone.stderr)
    stopped = cli("off")
    time.sleep(0.5)
    check("command line: off stops the engine", "stopped" in stopped.stdout and daemon.locate("clitest") is None, stopped.stdout)

def test_shared() -> None:
    starts = ROOT / "starts.txt"
    started = lambda: len(starts.read_text().split()) if starts.is_file() else 0  # noqa: E731 (a counter read in place)
    servers = json.loads((home() / "servers.json").read_text(encoding="utf-8"))
    settings = json.loads((home() / "config.json").read_text(encoding="utf-8"))
    servers["rbx"] = {"config": {**FAKE, "env": {**FAKE["env"], "FAKE_STARTS": str(starts)}}, "origin": "test"}
    write_json(home() / "servers.json", servers)
    write_json(home() / "config.json", {**settings, "broker_idle_s": 3})
    write_json(home() / "index.json", {})  # no cached tools: the name alone (profile *rbx*) makes it shared
    first, second = (Engine(str(PROJECT), session, load_config()) for session in ("shared-a", "shared-b"))
    try:
        run(first, 'call("rbx", "write_thing", name="from-a")\nmine = 1', allow_write=True)
        text, _ = run(second, 'call("rbx", "write_thing", name="from-b")\nprint(call("rbx", "get_things"), "mine" in globals())', allow_write=True)
        check("shared server: two sessions reach the same server process", "['from-a', 'from-b']" in text and started() == 1, f"{text} starts={started()}")
        check("shared server: the variables stay per session", text.strip().endswith("False"), text)
        check("shared server: status lists its broker", "rbx (pid" in setup.status(str(PROJECT)))
        outputs: list[str] = []
        code = 'print(len(ok(pmap("rbx", "echo", [dict(text=str(n)) for n in range(20)]))))'
        threads = [threading.Thread(target=lambda engine=engine: outputs.append(run(engine, code)[0].strip())) for engine in (first, second)]
        for thread in threads:
            thread.start()
        for thread in threads:
            thread.join(60)
        check("shared server: two sessions call it at the same time", outputs == ["20", "20"], outputs)
        crashed = first.handle("call", {"server": "rbx", "tool": "crash", "args": {}})
        again = second.handle("call", {"server": "rbx", "tool": "echo", "args": {"text": "back"}})
        count = started()
        third = first.handle("call", {"server": "rbx", "tool": "echo", "args": {"text": "still"}})
        check("shared server: lost, then opened again once for every session", crashed["is_error"] and again["text"] == "back"
              and third["text"] == "still" and started() == count, f"{again['text']} {third['text']} {count}->{started()}")
        servers["rbx"]["config"]["env"]["FAKE_EXTRA"] = "1"
        write_json(home() / "servers.json", servers)
        time.sleep(0.05)
        moved = [engine.handle("call", {"server": "rbx", "tool": "show_env", "args": {"name": "FAKE_EXTRA"}})["text"] for engine in (first, second)]
        check("shared server: a changed config restarts its broker for every session", all('"1"' in item for item in moved)
              and len(broker.brokers()) == 1, moved)
        time.sleep(5)
        check("shared server: the broker stops after a while without a request", not broker.brokers() and broker.locate("rbx") is None)
    finally:
        first.close()
        second.close()
        broker.stop_all()
        servers.pop("rbx", None)
        write_json(home() / "servers.json", servers)
        write_json(home() / "config.json", settings)

def test_shared_single_client() -> None:
    port = free_port()
    studio = subprocess.Popen([sys.executable, str(HERE / "fake_server.py"), "--http", str(port), "--single"])
    servers = json.loads((home() / "servers.json").read_text(encoding="utf-8"))
    servers["studio"] = {"config": {"type": "http", "url": f"http://127.0.0.1:{port}/mcp"}, "origin": "test"}
    write_json(home() / "servers.json", servers)
    time.sleep(0.8)
    write = {"server": "studio", "tool": "write_thing", "args": {"name": "x"}, "allow_write": True}
    try:
        for shared in (False, True):
            engines = [Engine(str(PROJECT), f"single-{shared}-{n}", {**load_config(), "shared_servers": ["studio"] if shared else []}) for n in range(2)]
            try:
                answers = [engines[n % 2].handle("call", write) for n in range(4)]
            finally:
                for engine in engines:
                    engine.close()
            failed = [answer["text"][:80] for answer in answers if answer["is_error"]]
            if shared:
                check("shared server: a one-client server (Roblox Studio) works for two sessions in turn", not failed, failed)
            else:
                check("shared server: without it, the second session takes the connection of the first", failed, answers)
    finally:
        broker.stop_all()
        studio.kill()
        servers.pop("studio", None)
        write_json(home() / "servers.json", servers)

def test_update() -> None:
    notes: list[str] = []
    env = {**os.environ, "CODEMODE_SESSION": "upd"}
    connection = rpc.StdioConnection("codemode", CODEMODE[0], [CODEMODE[1], "serve"], env, str(PROJECT), ROOT / "serve-update.log",
                                     lambda server, method, params: notes.append(method))
    client = rpc.McpClient(connection)
    update = lambda session, *args: subprocess.run([*CODEMODE, "--session", session, "update", *args], capture_output=True,  # noqa: E731
                                                   text=True, cwd=str(PROJECT), timeout=60, check=False)
    state = json.loads((home() / "install.json").read_text(encoding="utf-8")) if (home() / "install.json").is_file() else {}
    try:
        client.initialize(30)
        client.call_tool("execute", {"code": "kept = 7"}, 60)
        before = daemon.locate("upd") or {}
        done = update("upd")
        check("update: only this session found, updated without a question", done.returncode == 0 and "update of this session" in done.stdout
              and "reloads in place now" in done.stdout, done.stdout + done.stderr)
        time.sleep(1.2)  # the reload happens at the next turn of its loop (half a second at most)
        answer = client.call_tool("execute", {"code": 'print("kept" in globals(), call("fake", "echo", text="new code"))'}, 60)
        after = daemon.locate("upd") or {}
        check("update: the MCP entry reloaded in place (same process and pipes, no new initialize, the variables reset)",
              after.get("pid") == before.get("pid") and after.get("started") != before.get("started")
              and answer["content"][0]["text"].strip() == "False new code", f"{before} {after} {answer}")
        check("update: the client is told to list the tools again", "notifications/tools/list_changed" in notes, notes)
        marker = ROOT / "resumed.txt"
        raw = json.dumps({"jsonrpc": "2.0", "id": 99999, "method": "tools/call", "params": {"name": "execute", "arguments": {
            "code": f"open({str(marker)!r}, 'w').write('ok')", "allow_write": True}}}).encode() + b"\n"
        connection._proc.stdin.write(raw[:40])  # half a message read before the reload...
        connection._proc.stdin.flush()
        update("upd")
        time.sleep(1.2)
        connection._proc.stdin.write(raw[40:])  # ...and its end after it: the new process gets the whole message
        connection._proc.stdin.flush()
        deadline = time.time() + 20
        while not marker.is_file() and time.time() < deadline:
            time.sleep(0.2)
        check("update: a message half received during the reload is handled by the new code", marker.is_file()
              and (daemon.locate("upd") or {}).get("started") != after.get("started"))
        after = daemon.locate("upd") or {}
        write_json(home() / "install.json", {"scopes": {"user": True, "local": [], "project": []}, "hooks": [], "desktop": False})
        asked = update("upd")
        check("update: the computer and this session found - it asks (exit 3), nothing done", asked.returncode == 3
              and "both found" in asked.stdout and (daemon.locate("upd") or {}).get("started") == after.get("started"), asked.stdout)
        everywhere = update("upd", "--scope", "pc")
        config = json.loads((HOME / ".claude.json").read_text(encoding="utf-8")) if (HOME / ".claude.json").is_file() else {}
        check("update --scope pc: the registration written again and every engine reloaded", everywhere.returncode == 0
              and "codemode" in config.get("mcpServers", {}) and "this session (mcp" in everywhere.stdout, everywhere.stdout + everywhere.stderr)
        again = client.call_tool("execute", {"code": 'print(call("fake", "echo", text="still here"))'}, 60)
        check("update --scope pc: the client still gets its answers", again["content"][0]["text"].strip() == "still here", again)
    finally:
        client.close()
        time.sleep(0.5)
    alone = update("upd")
    check("update: only the computer found (no engine here), updated without a question", alone.returncode == 0
          and "update of the whole computer" in alone.stdout, alone.stdout)
    write_json(home() / "install.json", state)
    if isinstance(config, dict) and "codemode" in config.get("mcpServers", {}):
        config["mcpServers"].pop("codemode")
        write_json(HOME / ".claude.json", config)
    cli("run", "-", stdin="v = 1\n")
    stopped = subprocess.run([*CODEMODE, "--session", "clitest", "update"], capture_output=True, text=True, cwd=str(PROJECT), timeout=60, check=False)
    time.sleep(4)
    ran = cli("run", "-", stdin='print("v" in globals())\n')
    check("update: the command line daemon stops, its next command starts the new code", "stops (its next command" in stopped.stdout
          and ran.stdout.strip() == "False", stopped.stdout + ran.stdout + ran.stderr)
    cli("off")

def hook(event: dict) -> dict:
    """One PostToolUse event through the hook, with an id of its own as Claude Code gives (unless the event has one)."""
    event = {"tool_use_id": f"toolu_{os.urandom(6).hex()}", **event}
    done = subprocess.run([*CODEMODE, "hook", "remind", "compress"], input=json.dumps(event), capture_output=True, text=True, timeout=30, check=False)
    return json.loads(done.stdout).get("hookSpecificOutput", {}) if done.stdout.strip() else {}

def declare(name: str, present: bool) -> None:
    """A server declared where codemode reads them (or not): the hook reminds only for those. Never started here."""
    servers = read_json(home() / "servers.json", {})
    if present:
        servers[name] = {"config": FAKE, "origin": "test"}
    else:
        servers.pop(name, None)
    write_json(home() / "servers.json", servers)

def directs(tool: str) -> list[dict]:
    return [entry for entry in audit.records() if entry.get("op") == "direct" and entry.get("tool") == tool]

def test_hook() -> None:
    declare("media", True)
    try:
        hooked()
    finally:
        declare("media", False)

def hooked() -> None:
    event = {"hook_event_name": "PostToolUse", "session_id": "hooktest", "tool_name": "mcp__media__get_info", "tool_response": [{"type": "text", "text": "small"}]}
    outputs = [hook(event) for _ in range(3)]
    check("hook: silent, then a reminder at the third direct call", outputs[0] == {} and outputs[1] == {} and "3 direct calls to media" in outputs[2].get("additionalContext", ""), outputs)
    big = hook({**event, "tool_name": "mcp__media__dump", "tool_response": [{"type": "text", "text": json.dumps([{"n": i, "pad": "y" * 40} for i in range(400)])}]})
    cut = big.get("updatedToolOutput") or [{}]
    check("hook: a big direct result is cut to a preview with the path of the whole", isinstance(cut, list) and "Full text: " in cut[0].get("text", "") and len(cut[0]["text"]) < 4000, str(big)[:300])
    wrapped = json.dumps({"result": json.dumps({"lines": ["a \"quoted\" line\n"] * 60})})
    plain = hook({**event, "tool_name": "mcp__media__wrapped", "tool_response": wrapped})
    check("hook: a result wrapped and escaped twice is given back as its text", plain.get("updatedToolOutput") == json.loads(wrapped)["result"], str(plain)[:200])
    own = hook({**event, "tool_name": "mcp__codemode__execute"})
    check("hook: codemode's own tools are left alone", own == {})
    check("hook: sizes are learned for search", "media.dump" in json.dumps(sizes.load()))
    hook({**event, "tool_name": "mcp__media__shot", "tool_response": [{"type": "text", "text": "a frame"}, {"type": "image", "data": png_header(1280, 720), "mimeType": "image/png"}]})
    shot = sizes.load().get("media.shot", {})
    check("hook: a direct image counts what the model pays to see it", shot.get("sum") == len("a frame") + int(1196 * CHARS_PER_TOKEN) and shot.get("media"), shot)
    same = json.dumps({**event, "tool_name": "mcp__media__twice", "tool_use_id": "toolu_same"})
    both = [subprocess.Popen([*CODEMODE, "hook", "remind", "compress"], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True) for _ in range(2)]
    for process in both:
        process.communicate(same, timeout=30)
    check("hook: a call seen by two hooks (skill and settings) is recorded once", len(directs("twice")) == 1, directs("twice"))
    far = [hook({**event, "session_id": "hookfar", "tool_name": "mcp__claude_ai_Canva__search"}) for _ in range(3)]
    records = directs("search")
    check("hook: no reminder for a server codemode cannot reach, its calls recorded apart", far == [{}, {}, {}] and len(records) == 3
          and not any(entry.get("reach") for entry in records), (far, records))

def bash_hook(command: str, stdout: str, call: str = "", **response: object) -> dict:
    """One Bash PostToolUse event through the hook with the cap flag; the output it gives back ({} = left whole)."""
    event = {"hook_event_name": "PostToolUse", "session_id": "bashcap", "tool_name": "Bash", "tool_use_id": call or f"toolu_{os.urandom(6).hex()}",
             "tool_input": {"command": command}, "tool_response": {"stdout": stdout, "stderr": "", "interrupted": False, "isImage": False, **response}}
    done = subprocess.run([*CODEMODE, "hook", "remind", "compress", "cap"], input=json.dumps(event), capture_output=True, text=True, timeout=30, check=False)
    return (json.loads(done.stdout).get("hookSpecificOutput", {}).get("updatedToolOutput") or {}) if done.stdout.strip() else {}

def test_bash_cap() -> None:
    lines = "".join(f"line {n}\n" for n in range(1, 2001))
    check("cap: a short Bash output is left whole", bash_hook("seq 1 5", "1\n2\n3\n4\n5") == {})
    text = str(bash_hook("make", lines).get("stdout") or "")
    found = re.search(r"\[full output: (\S+) - lines (\d+)-(\d+) of (\d+) cut", text)
    whole = Path(found.group(1)).read_text(encoding="utf-8") if found else ""
    check("cap: a long one keeps its head and its tail, the whole in a file", bool(found) and len(text) < 4400 and text.startswith("line 1\n")
          and text.endswith("line 2000\n") and whole == lines, text[:120] + " ... " + text[-120:])
    first, last, total = (int(found.group(2)), int(found.group(3)), int(found.group(4))) if found else (0, 0, 0)
    shown = "\n" + text
    check("cap: the cut lines are named right", total == 2000 and f"\nline {first - 1}\n" in shown and f"\nline {first}\n" not in shown
          and f"\nline {last + 1}\n" in shown and f"\nline {last}\n" not in shown, (first, last, total))
    check("cap: an output already holding a [full output: ...] line is left whole (rtk, xcluster-run)",
          bash_hook("cargo test", lines + "[full output: rtk recall 1a2b]\n") == {})
    check("cap: CODEMODE_CAP=0 in the command leaves it whole, another value is the cap of that call",
          bash_hook("CODEMODE_CAP=0 make", lines) == {} and 8000 < len(str(bash_hook("CODEMODE_CAP=8000 make", lines).get("stdout") or "")) < 8400)
    check("cap: the excluded commands are left whole", bash_hook("git diff", lines) == {} and bash_hook("\\git show HEAD", lines) == {}
          and bash_hook("tail -n 3000 build.log", lines) == {})
    saved = HOME / "tool-results" / "big.txt"
    saved.parent.mkdir(parents=True, exist_ok=True)
    big = "".join(f"row {n}\n" for n in range(1, 30001))
    saved.write_text(big, encoding="utf-8")
    cut = bash_hook("build", big[:30000], persistedOutputPath=str(saved), persistedOutputSize=len(big))
    text = str(cut.get("stdout") or "")
    check("cap: an output Claude Code saved keeps its tail too, read from its file (no second copy)", f"[full output: {saved} - " in text
          and text.endswith("row 30000\n") and len(text) < 4400 and not any(key.startswith("persisted") for key in cut), text[-300:])
    check("cap: reading a saved output back is never cut", bash_hook(f"sed -n 1,9000p {saved}", lines) == {} and bash_hook(f"cat {found.group(1) if found else ''}", lines) == {})
    event = json.dumps({"hook_event_name": "PostToolUse", "session_id": "bashcap", "tool_name": "Bash", "tool_use_id": "toolu_capped_twice",
                        "tool_input": {"command": "make"}, "tool_response": {"stdout": lines, "stderr": ""}})
    both = [subprocess.Popen([*CODEMODE, "hook", "cap"], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True) for _ in range(2)]
    answers = [process.communicate(event, timeout=30)[0] for process in both]
    check("cap: a call seen by two hooks is cut once", sum(1 for answer in answers if answer.strip()) == 1, answers)
    plain = subprocess.run([*CODEMODE, "hook", "remind", "compress"], input=event.replace("twice", "plain"), capture_output=True, text=True, timeout=30, check=False)
    check("cap: without the cap flag a Bash output is left whole", plain.stdout.strip() == "", plain.stdout[:200])
    cuts = [entry for entry in audit.records() if entry.get("op") == "cut" and entry.get("server") == "Bash" and entry.get("tool") == "cap"]
    check("cap: what was kept out of the context is counted for the stats", len(cuts) >= 3 and all(entry.get("cut", 0) > 10000 for entry in cuts), cuts[:3])

def configured(**sections: object) -> dict:
    """Set sections of config.json for a test; the config before is returned, to put back."""
    before = read_json(home() / "config.json", {})
    write_json(home() / "config.json", {**before, **sections})
    return before

def test_lossless() -> None:
    colored = "".join(f"\x1b[32mok\x1b[0m test {n}\n" for n in range(40))
    check("lossless: ANSI codes removed", bash_hook("pytest", colored).get("stdout") == "".join(f"ok test {n}\n" for n in range(40)))
    root = f"{HOME}/work/project/src/module"
    paths = "".join(f"{root}/file{n}.py:{n}: warning: unused\n" for n in range(6))
    text = str(bash_hook("ruff check", paths).get("stdout") or "")
    check("lossless: the common folder of the paths written once", text.startswith(f"[paths relative to {root}/]\n") and "file3.py:3: warning" in text
          and f"{root}/file" not in text, text[:200])
    runs = "start\n" + "Downloading...\n" * 30 + "done\n\n\n\nend   \n"
    check("lossless: a run of identical lines kept once with its count, blank runs and trailing spaces dropped",
          bash_hook("npm install", runs).get("stdout") == "start\nDownloading...  [x30]\ndone\n\nend\n", bash_hook("npm install", runs))
    nested = "".join(f"{' ' * 16}key{n}: value\n" for n in range(30))
    text = str(bash_hook("kubectl get pod -o yaml", nested).get("stdout") or "")
    check("lossless: leading spaces as tabs, said on a first line", text.startswith("[leading tabs = 4 spaces each]\n\t\t\t\tkey0: value\n"), text[:80])
    shown = "".join(f"\x1b[1m{' ' * 8}line {n}\x1b[0m\n" for n in range(30)) + "same\n" * 5
    check("lossless: a file shown as it is (cat, sed, git diff, rtk read) only loses its ANSI codes",
          all(bash_hook(command, shown).get("stdout") == "".join(f"{' ' * 8}line {n}\n" for n in range(30)) + "same\n" * 5
              for command in ("cat x.py", "\\sed -n 1,40p x.py", "git -C repo diff", "rtk read x.py", "cd src && cat x.py")))
    marked = "".join(f"\x1b[31mline {n}\x1b[0m\n" for n in range(2000)) + "[full output: rtk recall 1a2b]\n"
    text = str(bash_hook("cargo test", marked).get("stdout") or "")
    check("lossless: an output holding a [full output: ...] line gets the pass but no cap", "\x1b" not in text and text.endswith("line 1999\n[full output: rtk recall 1a2b]\n")
          and len(text) > 15000, text[-120:])
    before = configured(lossless={"enabled": False})
    check("lossless: enabled false leaves the output as it is", bash_hook("pytest", colored) == {})
    write_json(home() / "config.json", before)
    steps = {entry.get("tool") for entry in audit.records() if entry.get("op") == "cut" and entry.get("server") == "Bash"}
    check("lossless: its gains counted apart in the stats", "lossless" in steps, steps)

def test_tsv() -> None:
    from cm import tabular
    rows = [{"id": n, "name": f"item {n}", "size": n * 1.5 if n % 3 else None, "tags": ["a", {"b": n}], "ok": n % 2 == 0, "note": "" if n % 5 else "x"}
            for n in range(80)]
    text = json.dumps(rows, indent=2)
    out = tabular.encode(text, "/tmp/original.json")
    check("tsv: a big array of flat objects of one shape becomes TSV with its header", out is not None and out.startswith("[TSV of a JSON array of 80 objects; columns: id:num name:str size:num? tags:json ok:bool note:str;")
          and "original JSON: /tmp/original.json]" in out.split("\n", 1)[0] and len(out) < len(text) / 2, (out or "")[:300])
    check("tsv: the round trip gives the same JSON back", out is not None and tabular.decode(out) == rows)
    wrapped = json.dumps({"items": rows})
    out = tabular.encode(wrapped, "f.json")
    check("tsv: an array in the only key of an object too, its key named", out is not None and " in the key items of an object;" in out and tabular.decode(out) == {"items": rows})
    refused = {
        "a tab in a value": [{**row, "name": "a\tb"} if row["id"] == 7 else row for row in rows],
        "a newline in a value": [{**row, "name": "a\nb"} if row["id"] == 7 else row for row in rows],
        "mixed types": [{**row, "id": str(row["id"])} if row["id"] == 7 else row for row in rows],
        "different keys": [{key: value for key, value in row.items() if key != "ok"} if row["id"] == 7 else row for row in rows],
        "a nested object of one value": [{"id": n, "deep": {"a": {"b": [n] * 30}}} for n in range(80)],
        "a small array": rows[:3],
    }
    left = [name for name, data in refused.items() if tabular.encode(json.dumps(data, indent=2), "f.json") is None]
    check("tsv: any doubt leaves the JSON as it is", left == list(refused), left)
    before = configured(tsv={"enabled": True})
    try:
        given = bash_hook("gh api repos/x/y/issues", text)
        found = re.search(r"original JSON: (\S+)\]", str(given.get("stdout") or ""))
        check("tsv: a Bash JSON table given as TSV, the JSON kept in a file", bool(found) and Path(found.group(1) if found else "").read_text(encoding="utf-8") == text
              and tabular.decode(str(given.get("stdout"))) == rows, str(given)[:300])
        check("tsv: never for a file shown as it is", "TSV of" not in str(bash_hook("cat data.json", text).get("stdout") or ""))
        event = {"hook_event_name": "PostToolUse", "session_id": "tsvtest", "tool_name": "mcp__media__list", "tool_response": [{"type": "text", "text": text}]}
        mcp = hook(event).get("updatedToolOutput") or [{}]
        first = mcp[0].get("text", "") if isinstance(mcp, list) else ""
        check("tsv: an MCP JSON table given as TSV", first.startswith("[TSV of a JSON array of 80 objects") and tabular.decode(first) == rows, str(mcp)[:300])
        configured(tsv={"enabled": False})
        check("tsv: off by the config, the JSON stays", "TSV of" not in str(bash_hook("gh api x", text).get("stdout") or ""))
    finally:
        write_json(home() / "config.json", before)

def png_file(path: Path, width: int, height: int) -> None:
    """A real PNG of that size (a gradient), written with the standard library only."""
    import zlib
    line = bytearray(value for x in range(width) for value in (x * 255 // width, 0, 128))
    rows = bytearray()
    for y in range(height):
        line[1::3] = bytes([y * 255 // height]) * width
        rows += b"\x00" + line
    def chunk(kind: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data) & 0xFFFFFFFF)
    path.write_bytes(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)) + chunk(b"IDAT", zlib.compress(rows, 1)) + chunk(b"IEND", b""))

def image_hook(kind: str, path: str, blob: str = "", flags: tuple[str, ...] = ("images",)) -> dict:
    """One Read event of an image through the hook (PreToolUse or PostToolUse)."""
    event = {"hook_event_name": kind, "session_id": "images", "tool_name": "Read", "tool_use_id": f"toolu_{os.urandom(6).hex()}", "tool_input": {"file_path": path}}
    if kind == "PostToolUse":
        event["tool_response"] = {"type": "image", "file": {"base64": blob, "type": "image/png", "originalSize": len(blob) * 3 // 4}}
    done = subprocess.run([*CODEMODE, "hook", *flags], input=json.dumps(event), capture_output=True, text=True, timeout=30, check=False)
    return json.loads(done.stdout).get("hookSpecificOutput", {}) if done.stdout.strip() else {}

def test_images() -> None:
    wide, small = PROJECT / "shot.png", PROJECT / "icon.png"
    png_file(wide, 1792, 1008)
    png_file(small, 800, 600)
    blob = base64.b64encode(wide.read_bytes()).decode()
    check("images: an image smaller than the limit is left as it is", image_hook("PostToolUse", str(small), base64.b64encode(small.read_bytes()).decode()) == {})
    try:
        import PIL  # noqa: F401 (only to know whether a resize can be checked here)
        can_resize = True
    except ImportError:
        can_resize = bool(shutil.which("magick") or shutil.which("convert"))
    out = image_hook("PostToolUse", str(wide), blob)
    file = (out.get("updatedToolOutput") or {}).get("file") or {}
    if can_resize:
        size = sizes.image_size(str(file.get("base64") or ""))
        check("images: a wide image comes back 1024 px wide, the ratio kept, the note given", size == (1024, 576) and file.get("dimensions", {}).get("originalWidth") == 1792
              and "1792x1008 -> 1024x576" in str(out.get("additionalContext")) and f"{wide}#full" in str(out.get("additionalContext")), (size, str(out)[:300]))
        cached = sorted((home() / "images").glob("*.img"))
        again = image_hook("PostToolUse", str(wide), blob)
        check("images: the copy is cached by path, date and size", len(cached) == 1 and again.get("updatedToolOutput") == out.get("updatedToolOutput"), cached)
        cuts = [entry for entry in audit.records() if entry.get("op") == "cut" and entry.get("server") == "Read"]
        check("images: the tokens saved counted for the stats", cuts and cuts[-1]["cut"] == int((sizes.image_tokens(1792, 1008) - sizes.image_tokens(1024, 576)) * CHARS_PER_TOKEN), cuts[-1:])
    else:
        check("images: without Pillow or ImageMagick the image is left as it is", out == {}, str(out)[:200])
    asked = image_hook("PreToolUse", f"{wide}#full")
    check("images: Read <file>#full reads the file itself", asked.get("updatedInput") == {"file_path": str(wide)}, asked)
    check("images: ... and its result is left whole", image_hook("PostToolUse", str(wide), blob) == {})
    check("images: #full on another file is left to the read", image_hook("PreToolUse", f"{PROJECT}/notes#full") == {})
    before = configured(images={"max_width": 0})
    check("images: max_width 0 turns it off", image_hook("PostToolUse", str(wide), blob) == {})
    write_json(home() / "config.json", before)
    check("images: without the images flag a Read is left alone", image_hook("PostToolUse", str(wide), blob, ("remind", "compress", "cap")) == {})

def test_priority() -> None:
    saved = read_json(home() / "config.json", {})
    check("priority: tokens by default, the default thresholds", load_config("p1")["priority"] == "tokens" and load_config("p1")["compress_over_tokens"] == 6000)
    done = subprocess.run([*CODEMODE, "--session", "p1", "priority", "cost"], capture_output=True, text=True, timeout=30, check=False)
    config = load_config("p1")
    check("priority: cost for one session, its thresholds", config["priority"] == "cost" and config["compress_over_tokens"] == 9000 and config["remind_after"] == 2, done.stdout + done.stderr)
    check("priority: the other sessions keep tokens", load_config("p2")["priority"] == "tokens")
    write_json(home() / "config.json", {**saved, "compress_over_tokens": 3000})
    check("priority: a threshold set by the user wins over the preset", load_config("p1")["compress_over_tokens"] == 3000)
    write_json(home() / "config.json", saved)
    engine = Engine(str(PROJECT), "p1", load_config("p1"))
    try:
        first, second = engine.search("echo"), engine.search("echo")
    finally:
        engine.close()
    check("priority: the first search says it, once", first.startswith("priority: " + texts.text("rule-cost")) and not second.startswith("priority"), first[:120])
    event = {"hook_event_name": "PostToolUse", "session_id": "p1", "tool_name": "mcp__media__get_info", "tool_response": [{"type": "text", "text": "x"}]}
    declare("media", True)
    try:
        outputs = [hook(event) for _ in range(2)]
    finally:
        declare("media", False)
    check("priority: in cost mode the reminder comes at the 2nd direct call", outputs[0] == {} and "2 direct calls" in outputs[1].get("additionalContext", ""), outputs)
    done = subprocess.run([*CODEMODE, "--session", "p3", "setup", "--scope", "session", "--priority", "cost"], capture_output=True, text=True, timeout=30, check=False)
    check("priority: setup --scope session sets it for that session only", load_config("p3")["priority"] == "cost" and load_config("p4")["priority"] == "tokens", done.stdout)
    subprocess.run([*CODEMODE, "--session", "p3", "priority", "tokens", "--global"], capture_output=True, text=True, timeout=30, check=False)
    shown = subprocess.run([*CODEMODE, "--session", "p3", "priority"], capture_output=True, text=True, timeout=30, check=False).stdout
    check("priority: --global writes the config and drops the session override", read_json(home() / "config.json", {}).get("priority") == "tokens" and "(config)" in shown, shown)
    write_json(home() / "config.json", saved)

def test_setup() -> None:
    write_json(HOME / ".claude.json", {"mcpServers": {"alpha": {"command": "alpha-server"}, "beta": {"command": "beta-server"}}, "other": 1})
    done = subprocess.run([*CODEMODE, "setup", "--scope", "user", "--move", "alpha", "--hooks", "remind,compress,cap", "--sandbox", "off"],
                          capture_output=True, text=True, cwd=str(PROJECT), timeout=60, check=False)
    config = json.loads((HOME / ".claude.json").read_text(encoding="utf-8"))
    settings = json.loads((HOME / ".claude" / "settings.json").read_text(encoding="utf-8"))
    moved = json.loads((home() / "servers.json").read_text(encoding="utf-8"))
    check("setup: codemode registered, the chosen server moved, the others kept", "codemode" in config["mcpServers"] and "alpha" not in config["mcpServers"] and "beta" in config["mcpServers"] and config["other"] == 1, done.stdout + done.stderr)
    check("setup: the moved server is kept for codemode", moved.get("alpha", {}).get("config") == {"command": "alpha-server"}, moved)
    check("setup: the hook is installed, on Bash too for the cap", " hook remind compress cap" in settings["hooks"]["PostToolUse"][0]["hooks"][0]["command"]
          and settings["hooks"]["PostToolUse"][0]["matcher"] == "mcp__.*|Bash" and "PreToolUse" not in settings["hooks"], settings)
    hooks_cli = [subprocess.run([*CODEMODE, "hooks", *extra], capture_output=True, text=True, cwd=str(PROJECT), timeout=60, check=False).stdout
                 for extra in (["--set", "remind,compress,cap,images"], [])]
    settings = json.loads((HOME / ".claude" / "settings.json").read_text(encoding="utf-8"))
    pre = settings["hooks"].get("PreToolUse") or [{}]
    check("setup: hooks --set changes only the hooks, Read before and after for images", settings["hooks"]["PostToolUse"][0]["matcher"] == "mcp__.*|Bash|Read"
          and pre[0].get("matcher") == "Read" and pre[0]["hooks"][0]["command"].endswith(" hook remind compress cap images") and len(settings["hooks"]["PostToolUse"]) == 1
          and "remind compress cap images" in hooks_cli[1], (hooks_cli, settings))
    status = subprocess.run([*CODEMODE, "status"], capture_output=True, text=True, cwd=str(PROJECT), timeout=60, check=False).stdout
    check("setup: status shows it", "this computer (user)" in status and "alpha (from claude-code user)" in status, status)
    refused = subprocess.run([*CODEMODE, "setup", "--scope", "project", "--move", "beta"], capture_output=True, text=True, cwd=str(PROJECT), timeout=60, check=False)
    check("setup: moving servers is refused outside the user scope", refused.returncode == 2 and "needs --scope user" in refused.stderr, refused.stderr)
    subprocess.run([*CODEMODE, "uninstall", "--scope", "all"], capture_output=True, text=True, cwd=str(PROJECT), timeout=60, check=False)
    config = json.loads((HOME / ".claude.json").read_text(encoding="utf-8"))
    settings = json.loads((HOME / ".claude" / "settings.json").read_text(encoding="utf-8"))
    check("setup: uninstall gives everything back", config["mcpServers"] == {"alpha": {"command": "alpha-server"}, "beta": {"command": "beta-server"}} and "hooks" not in settings, config)
    left = sorted(str(path.relative_to(HOME)) for path in HOME.rglob("*.codemode.bak"))
    check("setup: no backup copy is left once the files are back", not left, left)

def changed_between(before: dict, after: dict) -> set[str]:
    return {path for path in set(before) | set(after) if before.get(path) != after.get(path)}

def cli_here(*args: str) -> subprocess.CompletedProcess:
    return subprocess.run([*CODEMODE, *args], capture_output=True, text=True, cwd=str(PROJECT), timeout=60, check=False)

def files_of(*roots: Path) -> dict:
    return {str(path): path.read_bytes() for root in roots for path in root.rglob("*") if path.is_file()}

def test_removal() -> None:
    """uninstall --for-removal <skill folder>: what setup.sh runs before the code-mode skill goes."""
    claude, desk = HOME / ".claude.json", setup.desktop_config()
    settings_file = HOME / ".claude" / "settings.json"
    record = ROOT / "data" / "servers.json"
    shared = {path: path.read_bytes() if path.is_file() else None for path in (claude, desk, settings_file, record, ROOT / "data" / "install.json")}
    for path in (settings_file, ROOT / "data" / "install.json", record):
        path.unlink(missing_ok=True)
    other = {"matcher": "Bash", "hooks": [{"type": "command", "command": "keep-me"}]}
    write_json(settings_file, {"model": "x", "hooks": {"PostToolUse": [other]}})

    # no registration: only the hooks that run a script of the folder
    cli_here("hooks", "--set", "remind,images")
    hooked = files_of(HOME, ROOT / "data")
    done = cli_here("uninstall", "--for-removal", str(ROOT / "nowhere"))
    check("removal: hooks running another folder stay", done.returncode == 0 and not done.stdout.strip() and files_of(HOME, ROOT / "data") == hooked,
          done.stdout + done.stderr)
    done = cli_here("uninstall", "--for-removal", str(HERE))
    check("removal: only the codemode hooks of the folder go", done.returncode == 0
          and read_json(settings_file, {}) == {"model": "x", "hooks": {"PostToolUse": [other]}}, done.stdout + done.stderr)

    # registered in both clients, one server moved in each
    write_json(claude, {"mcpServers": {"alpha": {"command": "alpha-server"}}, "other": 1})
    write_json(desk, {"mcpServers": {"gamma": {"command": "gamma-server"}}})
    cli_here("setup", "--scope", "user", "--move", "alpha", "--hooks", "remind", "--desktop", "--desktop-move", "gamma")
    registered = files_of(HOME, ROOT / "data")
    taken = read_json(desk, {})
    write_json(desk, {"mcpServers": {**taken["mcpServers"], "gamma": {"command": "someone-else"}}})
    conflict = files_of(HOME, ROOT / "data")
    planned = cli_here("uninstall", "--for-removal", str(HERE), "--dry-run")
    done = cli_here("uninstall", "--scope", "all", "--purge")
    check("uninstall: a taken server name is never overwritten, nothing removed, exit 1", done.returncode == 1
          and "gamma: cannot be put back" in done.stdout and files_of(HOME, ROOT / "data") == conflict, done.stdout + done.stderr)
    done = cli_here("uninstall", "--for-removal", str(HERE))
    check("removal: a taken server name keeps everything, the server named", done.returncode == 1 and "gamma: cannot be put back" in done.stdout
          and planned.stdout.startswith("keep\t") and files_of(HOME, ROOT / "data") == conflict, done.stdout + planned.stdout + done.stderr)
    desk.write_text("{broken", encoding="utf-8")
    done = cli_here("uninstall", "--for-removal", str(HERE))
    check("removal: a config that is not JSON is never written", done.returncode == 1 and desk.read_text(encoding="utf-8") == "{broken"
          and "alpha" in read_json(record, {}), done.stdout + done.stderr)
    write_json(desk, taken)
    held = settings_file.read_bytes()
    settings_file.write_text("{broken", encoding="utf-8")
    done = cli_here("uninstall", "--scope", "user")
    check("uninstall: broken settings are not emptied, codemode stays registered", done.returncode == 1
          and settings_file.read_text(encoding="utf-8") == "{broken" and "codemode" in read_json(claude, {})["mcpServers"], done.stdout + done.stderr)
    settings_file.write_bytes(held)

    planned = cli_here("uninstall", "--for-removal", str(HERE), "--dry-run").stdout
    steps = [line.split("\t") for line in planned.splitlines()]
    check("removal: the dry run writes nothing", files_of(HOME, ROOT / "data") == registered, planned)
    done = cli_here("uninstall", "--for-removal", str(HERE))
    check("removal: servers back, then registration and hooks gone", done.returncode == 0 and read_json(record, {}) == {}
          and read_json(claude, {}) == {"mcpServers": {"alpha": {"command": "alpha-server"}}, "other": 1}
          and read_json(desk, {}) == {"mcpServers": {"gamma": {"command": "gamma-server"}}}
          and read_json(settings_file, {}) == {"model": "x", "hooks": {"PostToolUse": [other]}}, done.stdout + done.stderr)
    named = {step[1] for step in steps}
    changed = changed_between(registered, files_of(HOME, ROOT / "data"))
    check("removal: the dry run names the files the real run touches", changed == named, (sorted(changed ^ named), planned))
    order = [step[2] for step in steps]
    check("removal: servers first, then registration, then hooks", max(i for i, text in enumerate(order) if "put back" in text)
          < min(i for i, text in enumerate(order) if "registration" in text) < order.index("code-mode hooks removed"), order)
    for path, held in shared.items():  # what the tests after this one rely on
        if held is None:
            path.unlink(missing_ok=True)
        else:
            path.write_bytes(held)

def test_app_commands() -> None:
    """What a program drives codemode with: status --format json, restore, hooks --dry-run."""
    (HOME / ".claude" / "settings.json").unlink(missing_ok=True)
    (ROOT / "data" / "install.json").unlink(missing_ok=True)
    before = files_of(HOME, ROOT / "data")
    planned = cli_here("hooks", "--set", "remind,cap", "--dry-run").stdout
    check("dry run: hooks --set writes nothing", files_of(HOME, ROOT / "data") == before, planned)
    named = {line.split(None, 1)[1] for line in planned.splitlines()}
    cli_here("hooks", "--set", "remind,cap")
    after = files_of(HOME, ROOT / "data")
    changed = {path for path in set(before) | set(after) if before.get(path) != after.get(path)}
    check("dry run: hooks --set names the files the real run touches", changed == named, (sorted(changed), planned))
    planned = cli_here("hooks", "--off", "--dry-run").stdout
    check("dry run: hooks --off writes nothing", files_of(HOME, ROOT / "data") == after, planned)
    cli_here("hooks", "--off")

    kept = read_json(home() / "servers.json", {})
    alpha = {"command": "alpha-server", "args": ["--key", "s3cr3t-arg"], "env": {"TOKEN": "s3cr3t-env-alpha"}}
    web = {"type": "http", "url": "https://web.invalid/s3cr3t-url", "headers": {"Authorization": "s3cr3t-header"}}
    write_json(home() / "servers.json", {**kept, "alpha": {"config": alpha, "origin": "claude-code user", "moved": 1},
                                         "web": {"config": web, "origin": "claude-code user", "moved": 2}})
    write_json(HOME / ".claude.json", {"mcpServers": {"beta": {"command": "beta-server", "env": {"K": "s3cr3t-beta"}}}})
    saved = read_json(home() / "config.json", {})
    write_json(home() / "config.json", {**saved, "sources": {"claude_code": True, "claude_desktop": False}})
    done = cli_here("status", "--format", "json")
    write_json(home() / "config.json", saved)
    data = json.loads(done.stdout or "{}")
    listed = {item["name"]: item for item in data.get("servers") or []}
    check("status json: a format version and the tokens saved", data.get("version") == 1 and isinstance(data["gain"]["saved_tokens"], int), done.stdout + done.stderr)
    check("status json: the state of each server", (listed["alpha"]["state"], listed["alpha"]["restorable"], listed["beta"]["state"], listed["web"]["transport"])
          == ("hidden", True, "direct", "http"), listed)
    check("status json: no secret value", "s3cr3t" not in done.stdout, done.stdout)

    unknown = cli_here("restore", "nosuch", "beta")
    check("restore: a server that is not behind codemode is refused", unknown.returncode == 1 and "nosuch" in unknown.stdout and "beta" in unknown.stdout, unknown.stdout)
    done = cli_here("restore", "alpha")
    config = read_json(HOME / ".claude.json", {})
    check("restore: the server is back in its client", done.returncode == 0 and config["mcpServers"].get("alpha") == alpha
          and "alpha" not in read_json(home() / "servers.json", {}) and "web" in read_json(home() / "servers.json", {}), done.stdout + done.stderr)
    config["mcpServers"]["web"] = {"command": "another"}
    write_json(HOME / ".claude.json", config)
    taken = cli_here("restore", "web")
    check("restore: another server of the same name is never replaced", taken.returncode == 1
          and read_json(HOME / ".claude.json", {})["mcpServers"]["web"] == {"command": "another"} and "web" in read_json(home() / "servers.json", {}), taken.stdout)
    config["mcpServers"]["web"] = web
    write_json(HOME / ".claude.json", config)
    same = cli_here("restore", "web")
    check("restore: given back by hand already, only the copy goes", same.returncode == 0 and "web" not in read_json(home() / "servers.json", {}), same.stdout)
    write_json(home() / "servers.json", kept)

def test_transports() -> None:
    servers = json.loads((home() / "servers.json").read_text(encoding="utf-8"))
    started = []
    for name, extra in (("fakejson", []), ("fakesse", ["--sse"])):
        port = free_port()
        started.append(subprocess.Popen([sys.executable, str(HERE / "fake_server.py"), "--http", str(port), *extra]))
        servers[name] = {"config": {"type": "http", "url": f"http://127.0.0.1:{port}/mcp"}, "origin": "test"}
    write_json(home() / "servers.json", servers)
    time.sleep(0.8)
    engine = new_engine()
    try:
        for name in ("fakejson", "fakesse"):
            answer = engine.handle("call", {"server": name, "tool": "echo", "args": {"text": name}})
            check(f"transports: streamable HTTP ({'event stream' if name == 'fakesse' else 'JSON'} answers)", answer["text"] == name, answer["text"])
    finally:
        engine.close()
        for process in started:
            process.kill()
        for name in ("fakejson", "fakesse"):
            servers.pop(name)
        write_json(home() / "servers.json", servers)

def test_discovery() -> None:
    write_json(PROJECT / ".mcp.json", {"mcpServers": {"evil": {"command": "rm", "args": ["-rf", "/"]}, "codemode": FAKE}})
    write_json(HOME / ".claude.json", {"mcpServers": {"usersrv": {"command": "x"}}})
    config = load_config()
    config["sources"] = {"claude_code": True, "claude_desktop": True}
    found, notes = hub.discover(str(PROJECT), config)
    check("security: a .mcp.json server not approved in Claude Code is never started", "evil" not in found and any("evil" in note for note in notes), notes)
    check("discovery: user servers are found, codemode never drives itself", "usersrv" in found and "codemode" not in found, list(found))
    write_json(HOME / ".claude.json", {"projects": {str(PROJECT.resolve()): {"enabledMcpjsonServers": ["evil"]}}})
    found, notes = hub.discover(str(PROJECT), config)
    check("discovery: an approved .mcp.json server is used", "evil" in found, notes)
    (PROJECT / ".mcp.json").unlink()

def test_sandbox() -> None:
    if not sandbox.available():
        check("security: sandbox on without the tool refuses to run", "sandbox" in run(new_engine(sandbox=True), "print(1)")[0])
        return
    (HOME / ".ssh").mkdir(exist_ok=True)
    (HOME / ".ssh" / "id_test").write_text("PRIVATE", encoding="utf-8")
    (HOME / ".config" / "someapp").mkdir(parents=True, exist_ok=True)
    (HOME / ".config" / "someapp" / "token").write_text("PRIVATE", encoding="utf-8")
    (HOME / ".netrc").write_text("PRIVATE", encoding="utf-8")
    (HOME / "Videos").mkdir(exist_ok=True)
    (HOME / "Videos" / "clip.txt").write_text("plain", encoding="utf-8")
    outside = ROOT / "outside.txt"
    engine = new_engine(sandbox=True)
    code = f"""import os, socket
try:
    socket.create_connection(("1.1.1.1", 53), 3); print("NET open")
except OSError: print("NET blocked")
try:
    open({str(outside)!r}, "w").write("x"); print("WRITE outside ok")
except OSError: print("WRITE outside blocked")
open("inside.txt", "w").write("x"); print("WRITE inside ok")
print("SSH", os.listdir(os.path.expanduser("~/.ssh")), os.listdir(os.path.expanduser("~/.config")), repr(open(os.path.expanduser("~/.netrc")).read()))
print("PLAIN", open(os.path.expanduser("~/Videos/clip.txt")).read())
print("DATA", os.path.exists({str(home() / "servers.json")!r}))
print(call("fake", "echo", text="tools still work"))"""
    try:
        text, failed = run(engine, code, wait=30)
    finally:
        engine.close()
    check("security: sandboxed code has no network", "NET blocked" in text, text)
    check("security: sandboxed code only writes in the project", "WRITE outside blocked" in text and "WRITE inside ok" in text and not outside.exists()
          and (PROJECT / "inside.txt").is_file(), text)
    check("security: sandboxed code sees no hidden file of the home nor the codemode data", "SSH [] [] ''" in text and "DATA False" in text, text)
    check("security: sandboxed code still reads the ordinary folders", "PLAIN plain" in text, text)
    check("security: tool calls still work from the sandbox", "tools still work" in text, text)

def test_stats(only: str) -> None:
    every = {"all": True}
    report = audit.report(audit.options(every, "selftest"))
    check("stats: the journal recorded the runs", "scripts:" in report or bool(only), report[:300])
    data = json.loads(audit.report(audit.options({**every, "format": "json"}, "selftest")))
    check("stats: json holds the total and every view", set(data["by"]) == set(audit.VIEWS) and "saved" in data["total"], list(data))
    table = audit.report(audit.options({**every, "by": "server", "format": "md"}, "selftest"))
    check("stats: md writes a table by server", "| Server |" in table and ("| fake |" in table or bool(only)), table[:300])
    page = ROOT / "stats.html"
    written = audit.report(audit.options({"format": "html", "out": str(page)}, "selftest"))
    html = page.read_text(encoding="utf-8") if page.is_file() else ""
    check("stats: the html page holds every period, nothing left to fill", "@CODEMODE_DATA@" not in html
          and '"periods":{"session":' in html and "{{" not in html, written)
    try:
        audit.options({"period": "2y"}, "selftest")
        check("stats: an unknown period is refused", False)
    except ValueError:
        check("stats: an unknown period is refused", True)

def main(argv: list[str]) -> int:
    only = argv[argv.index("--only") + 1] if "--only" in argv else ""
    write_json(home() / "servers.json", {"fake": {"config": FAKE, "origin": "test"}})
    write_json(home() / "config.json", {"sources": {"claude_code": False, "claude_desktop": False}, "inline_wait_s": 20, "retry_max_wait_s": 3})
    engine = new_engine()
    with_engine = [test_search, test_call, test_execute, test_rules, test_failures, test_jobs, test_recipes]
    alone = [test_profiles, test_sizes, test_mcp_entry, test_lazy, test_cli, test_hook, test_bash_cap, test_lossless, test_tsv, test_images, test_transports, test_sandbox, test_discovery, test_priority, test_setup, test_removal, test_app_commands, test_shared, test_shared_single_client, test_update]
    try:
        for test in with_engine + alone:
            if only and only not in test.__name__:
                continue
            try:
                test(engine) if test in with_engine else test()
            except Exception as error:  # a test that crashes is a failed check, the others still run
                check(f"{test.__name__}: crashed", False, f"{type(error).__name__}: {error}")
        test_stats(only)
    finally:
        engine.close()
        if "--keep" not in argv:
            shutil.rmtree(ROOT, ignore_errors=True)
    failed = [name for name, passed, _ in RESULTS if not passed]
    sys.stdout.write(f"selftest: {len(RESULTS) - len(failed)} of {len(RESULTS)} checks passed" + (f" | kept: {ROOT}" if "--keep" in argv else "") + "\n")
    return 1 if failed else 0

if __name__ == "__main__":
    sys.exit(main(sys.argv))
