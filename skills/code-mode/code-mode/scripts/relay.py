#!/usr/bin/env python3
"""The lazy entry of codemode: it holds the connection of the client, the server starts at the first tool call.

Usage: python3 -S -B relay.py CODEMODE_PY [--session ID]

`codemode.py serve` puts it in its own place when `codemode.py lazy on` is set: nothing declares it by itself.
initialize and tools/list are answered with the instructions and tools of the server, described by codemode before it
left (CODEMODE_RELAY, with the line it had read) or by `codemode.py describe` (run once, then gone). The first tools/call starts `codemode.py serve --eager`, then every line goes both ways. A
server that ends or does not start answers the calls waiting with a clear error, the next call starts a new one. The
relay ends with its client (end of stdin) and takes its server with it. Few modules are imported: its memory is what
every session pays. CODEMODE_START_TIMEOUT: seconds the server gets to answer (default 30).
"""
from __future__ import annotations

import _thread
import json
import os
import sys

TYPE_CHECKING = False  # as typing.TYPE_CHECKING, without importing typing
if TYPE_CHECKING:
    import subprocess

STOP_TIMEOUT = 10.0  # seconds the server gets to end by itself before terminate, then kill
HELLO = "codemode-relay-initialize"  # ids of the requests of the relay itself to the server
LIST = "codemode-relay-tools"

def encode(message: dict) -> bytes:
    return json.dumps({"jsonrpc": "2.0", **message}, ensure_ascii=False).encode("utf-8") + b"\n"

class Relay:
    def __init__(self, script: str, options: list[str]) -> None:
        self.command = [sys.executable, script, *options]
        self.timeout = float(os.environ.get("CODEMODE_START_TIMEOUT") or 30)
        self.hello: dict = {}  # the initialize request of the client, sent again to the server
        self.answers: dict = {"ping": {}}  # method -> result while no server runs
        self.described = ""  # the description codemode handed over
        self.child = None
        self.pending: dict = {}  # requests the server has not answered yet: id as JSON -> (id, method)
        self.lock = _thread.allocate_lock()  # child and pending
        self.output = _thread.allocate_lock()
        self.drained = _thread.allocate_lock()  # held while what a server says is being read

    def send(self, data: bytes) -> None:
        with self.output:
            try:
                sys.stdout.buffer.write(data)
                sys.stdout.buffer.flush()
            except (OSError, ValueError):
                pass  # the client left: stdin ends next

    def failed(self, ident: object, method: str, reason: str) -> None:
        """A request no server will answer: a tool call gets an error the agent reads."""
        if method == "tools/call":
            content = [{"type": "text", "text": f"codemode: {reason}"}]
            self.send(encode({"id": ident, "result": {"content": content, "isError": True}}))
        else:
            self.send(encode({"id": ident, "error": {"code": -32603, "message": f"codemode: {reason}"}}))

    def describe(self, ident: object) -> None:
        """Answer initialize as the server would: handed over, else asked to a process that ends right after."""
        if self.described:
            answer = json.loads(self.described)
        else:
            import subprocess  # not at the top: only when needed, the memory of an idle relay is what counts
            try:
                done = subprocess.run([*self.command, "describe"], input=encode(self.hello), capture_output=True, timeout=self.timeout,
                                      check=False)
            except (OSError, subprocess.TimeoutExpired) as error:
                self.failed(ident, "initialize", f"cannot describe itself: {error}")
                return
            try:
                answer = json.loads(done.stdout.decode("utf-8"))
            except ValueError:
                tail = done.stderr.decode("utf-8", "replace").strip()[-600:]
                self.failed(ident, "initialize", f"cannot describe itself (exit {done.returncode}): {tail}")
                return
        self.answers = answer["answers"]
        self.send(encode({"id": ident, "result": answer["initialize"]}))

    def start(self) -> str:
        """Start the server and greet it for the client: "" once it answers, else why it did not."""
        import subprocess
        try:
            child = subprocess.Popen([*self.command, "serve", "--eager"], stdin=subprocess.PIPE, stdout=subprocess.PIPE)
        except OSError as error:
            return f"the server did not start: {error}"
        ready = _thread.allocate_lock()
        ready.acquire()
        with self.lock:
            self.child = child
        self.drained = _thread.allocate_lock()
        self.drained.acquire()
        _thread.start_new_thread(self.pump, (child, ready))
        self.write(child, encode({**self.hello, "id": HELLO}))
        if not ready.acquire(True, self.timeout):
            self.stop(child, 0)
            return f"the server did not answer within {self.timeout:g} s of its start and was stopped - call again"
        if self.child is not child:
            return f"the server ended at its start (exit {child.poll()}); its messages are in the MCP log of the client"
        self.write(child, encode({"method": "notifications/initialized"}))
        self.write(child, encode({"id": LIST, "method": "tools/list"}))
        return ""

    def write(self, child: subprocess.Popen, data: bytes) -> None:
        try:
            child.stdin.write(data)
            child.stdin.flush()
        except (OSError, ValueError):
            self.lost(child)

    def pump(self, child: subprocess.Popen, ready: _thread.LockType) -> None:
        """What the server says goes to the client, except the answers to the relay itself."""
        drained = self.drained
        for line in iter(child.stdout.readline, b""):
            try:
                message = json.loads(line.decode("utf-8", "replace"))
            except ValueError:
                message = None
            if isinstance(message, dict) and "method" not in message:
                ident = message.get("id")
                if ident == HELLO:
                    ready.release()
                    continue
                if ident == LIST:
                    self.listed(message)
                    continue
                if ident is not None:
                    with self.lock:
                        if self.pending.pop(json.dumps(ident), None) is None:
                            continue  # already answered for a server taken as gone
            self.send(line)
        self.lost(child)
        if ready.locked():
            ready.release()  # start() does not wait for a server that is gone
        drained.release()

    def listed(self, message: dict) -> None:
        """The code changed since this session started: the client is told to list the tools again."""
        result = message.get("result") or {}
        if result and result != self.answers.get("tools/list"):
            self.answers["tools/list"] = result
            self.send(encode({"method": "notifications/tools/list_changed"}))

    def lost(self, child: subprocess.Popen) -> None:
        """The server ended by itself: the requests it still held are answered, the next call starts another."""
        with self.lock:
            if self.child is not child:
                return
            self.child = None
            waiting, self.pending = self.pending, {}
        self.wait(child, 2.0)
        for ident, method in waiting.values():
            self.failed(ident, method, f"the server ended (exit {child.poll()}) before answering; the variables and jobs of this "
                                       "session are lost - call again, a new one starts")

    def wait(self, child: subprocess.Popen, seconds: float) -> None:
        """Let the server end, terminate then kill one that does not."""
        import subprocess
        for end, limit in ((None, seconds), (child.terminate, 3.0), (child.kill, 3.0)):
            if end is not None:
                end()
            try:
                child.wait(limit)
                return
            except subprocess.TimeoutExpired:
                continue

    def stop(self, child: subprocess.Popen, seconds: float) -> None:
        with self.lock:
            if self.child is child:
                self.child = None  # what it still answers is passed on
        try:
            child.stdin.close()
        except OSError:
            pass  # already gone
        self.wait(child, seconds)

    def line(self, line: bytes) -> None:
        """One message line of the client (a batch is a list)."""
        if not line.strip():
            return
        try:
            message = json.loads(line.decode("utf-8", "replace"))
        except ValueError:
            message = None
        if isinstance(message, list):
            for item in message:
                self.line(json.dumps(item).encode("utf-8") + b"\n")
            return
        child = self.child
        if child is not None and child.poll() is not None:
            self.lost(child)
        if not isinstance(message, dict):
            if self.child is not None:
                self.write(self.child, line)
            else:
                self.send(encode({"id": None, "error": {"code": -32700, "message": "not JSON"}}))
            return
        method, ident = message.get("method"), message.get("id")
        request = method is not None and ident is not None
        if request and method == "initialize" and self.child is None:
            self.hello = message
            self.describe(ident)
            return
        if self.child is None:
            if not request:
                return  # nothing runs: nothing to notify or to cancel
            if method != "tools/call":
                if method in self.answers:
                    self.send(encode({"id": ident, "result": self.answers[method]}))
                else:
                    self.send(encode({"id": ident, "error": {"code": -32601, "message": f"codemode has no method {method}"}}))
                return
            problem = self.start()
            if problem:
                self.failed(ident, method, problem)
                return
        with self.lock:
            child = self.child
            if child is not None and request:
                self.pending[json.dumps(ident)] = (ident, method)
        if child is None:  # it ended between its start and now
            if request:
                self.failed(ident, str(method), "the server ended before the call could be sent - call again")
            return
        self.write(child, line if line.endswith(b"\n") else line + b"\n")

    def serve(self) -> int:
        opened = json.loads(os.environ.pop("CODEMODE_RELAY", "") or "{}")  # popped: the server must not get it
        try:
            if opened:
                self.described = opened["described"]
                self.line(opened["first"].encode("utf-8"))
            for line in iter(sys.stdin.buffer.readline, b""):
                self.line(line)
        except KeyboardInterrupt:
            pass
        if self.child is not None:
            self.stop(self.child, STOP_TIMEOUT)
            self.drained.acquire(True, 2.0)  # its last answers
        return 0

def serve(script: str, options: list[str]) -> int:
    return Relay(script, options).serve()

def main(argv: list[str]) -> int:
    if len(argv) < 2 or argv[1] in ("-h", "--help"):
        sys.stdout.write(__doc__ or "")
        return 0 if len(argv) > 1 else 2
    return serve(argv[1], argv[2:])

if __name__ == "__main__":
    sys.exit(main(sys.argv))
