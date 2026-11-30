"""One connection per computer to a server that keeps a single client (Roblox Studio...), shared by every session.

Such a server hands out one connection id, and a new client takes it from the one before: with one engine per session,
two sessions would take it from each other at every call. A shared server is reached through a broker instead - a small
process of this computer (127.0.0.1 and a token kept in a 0600 file) started by the first engine that needs it. It opens
the real connection once, relays the requests of every engine (in parallel, each with its own id), opens the server again
when it is lost and stops after a while without a request. Variables, jobs and results stay per session.
"""
from __future__ import annotations

import hashlib
import hmac
import json
import os
import secrets
import socket
import subprocess
import sys
import threading
import time
from pathlib import Path

from .paths import VERSION, load_config, pid_alive, read_json, safe_name, script_command, sub, write_json
from .rpc import Connection, ConnectionLost, McpClient, Notify, RpcError, open_connection

MAX_MESSAGE = 50000000  # bytes of one request or answer line (a tool result can be big)
MARGIN = 30.0  # seconds an engine waits on top of the timeout of its request (the broker or the server starting)
START_WAIT = 20.0  # seconds to wait for a broker just started
STOP_WAIT = 10.0  # seconds to wait for a broker asked to stop

def fingerprint(config: dict) -> str:
    """What identifies the config of a server: a broker only serves the config it was started with."""
    return hashlib.sha256(json.dumps(config, sort_keys=True, default=str).encode("utf-8")).hexdigest()[:16]

def run_file(server: str) -> Path:
    return sub("run") / f"broker-{safe_name(server)}.json"

def lock_file(server: str) -> Path:
    return sub("run") / f"broker-{safe_name(server)}.lock"

# ==================================================================================================================== #
# The engine side
# ==================================================================================================================== #

class BrokerConnection(Connection):
    """The connection of an engine to a shared server: every request goes through the broker of this computer."""

    def __init__(self, name: str, config: dict, cwd: str, on_notification: Notify | None = None) -> None:
        super().__init__(name, on_notification)
        self.config = config
        self.fp = fingerprint(config)
        self.cwd = cwd
        self._changed = -1

    def request(self, method: str, params: dict | None = None, timeout: float | None = None) -> object:
        """The request answered by the real server (initialize: by the broker, which keeps what the server said)."""
        if self.closed:
            raise ConnectionLost(self.reason or f"{self.name}: connection closed")
        limit = float(timeout or 300)
        message = {"op": "initialize" if method == "initialize" else "request", "method": method, "params": params or {},
                   "timeout": limit, "fp": self.fp}
        answer = self._exchange(message, limit + MARGIN)
        changed = int(answer.get("changed") or 0)
        if 0 <= self._changed < changed and self.on_notification is not None:
            self.on_notification(self.name, "notifications/tools/list_changed", {})
        self._changed = changed
        if "lost" in answer:
            self.closed = True
            self.reason = str(answer["lost"])
            raise ConnectionLost(self.reason)
        if "timeout" in answer:
            raise TimeoutError(str(answer["timeout"]))
        if "error" in answer:
            error = answer["error"] if isinstance(answer["error"], dict) else {"message": str(answer["error"])}
            raise RpcError(int(error.get("code", -32000)), str(error.get("message", "")), error.get("data"))
        return answer.get("result")

    def notify(self, method: str, params: dict | None = None) -> None:
        """Nothing to send: the broker did the handshake of the real connection itself."""

    def close(self) -> None:
        """Only this engine lets go: the broker keeps the server for the other sessions."""
        self.closed = True

    def _exchange(self, message: dict, timeout: float) -> dict:
        """Send one request to the broker (started when none runs) and give its answer."""
        for attempt in range(2):
            info = ensure(self.name, self.config, self.cwd)
            try:
                answer = exchange(info, message, timeout)
            except ConnectionRefusedError as error:  # a broker that just stopped: the request never left, start one again
                if attempt:
                    raise ConnectionLost(f"{self.name}: the broker of this computer does not answer") from error
                forget(self.name, info)
                continue
            except socket.timeout as error:
                raise TimeoutError(f"{self.name}: no answer from the broker after {timeout:.0f}s") from error
            except (OSError, ValueError) as error:
                raise ConnectionLost(f"{self.name}: the broker connection broke ({error})") from error
            if "stale" not in answer or attempt:
                return answer
            stop(self.name, info)  # a broker of an older config of the server: it starts again with this one
        raise ConnectionLost(f"{self.name}: the broker of this computer does not answer")

def exchange(info: dict, message: dict, timeout: float) -> dict:
    """One request on its own local connection, one answer."""
    with socket.create_connection(("127.0.0.1", int(info["port"])), timeout=10) as connection:
        connection.settimeout(timeout)
        stream = connection.makefile("rwb")
        stream.write(json.dumps({**message, "token": info["token"]}, ensure_ascii=False, default=str).encode("utf-8") + b"\n")
        stream.flush()
        line = stream.readline(MAX_MESSAGE)
    if not line:
        raise OSError("the broker closed the connection without an answer")
    answer = json.loads(line.decode("utf-8", "replace"))
    return answer if isinstance(answer, dict) else {}

def locate(server: str) -> dict | None:
    """The broker of a server when its process is still there."""
    info = read_json(run_file(server), None)
    if isinstance(info, dict) and pid_alive(int(info.get("pid") or 0)):
        return info
    if info is not None:
        forget(server, {})
    return None

def forget(server: str, info: dict) -> None:
    """Remove the run file of a broker that no longer answers (only when it is still the one given)."""
    current = read_json(run_file(server), {})
    if info and isinstance(current, dict) and current.get("pid") != info.get("pid"):
        return  # another broker took its place meanwhile
    try:
        run_file(server).unlink()
    except OSError:
        pass  # already removed

def ensure(server: str, config: dict, cwd: str) -> dict:
    """The broker of a server for this config: the running one, else one started now."""
    fp = fingerprint(config)
    info = locate(server)
    if info is not None and info.get("fp") == fp:
        if info.get("version") != VERSION:
            reload(info)  # an older broker: it ends once idle, the next request starts the new code
        return info
    if info is not None:
        stop(server, info)  # the config of the server changed: its broker starts again with the new one
    for attempt in range(2):
        spawn(server, config, cwd)
        deadline = time.time() + START_WAIT  # a broker writes its run file before it opens the server
        while time.time() < deadline:
            info = locate(server)
            if info is not None and info.get("fp") == fp:
                return info
            time.sleep(0.1)
        if not attempt:
            try:
                lock_file(server).unlink()  # kept by a process that is no broker (its pid taken again): once
            except OSError:
                pass  # there was none
    raise ConnectionLost(f"{server}: the broker did not start (see {sub('logs') / 'broker.log'})")

def spawn(server: str, config: dict, cwd: str) -> None:
    """Start the broker of a server, detached; its config goes through stdin (never on the command line or on disk)."""
    argv = [*script_command(), "broker", "--server", server, "--cwd", cwd]
    with open(sub("logs") / "broker.log", "ab") as log:
        options: dict = {"creationflags": 0x08000208} if sys.platform == "win32" else {"start_new_session": True}
        process = subprocess.Popen(argv, stdin=subprocess.PIPE, stdout=log, stderr=log, cwd=cwd or None, close_fds=True, **options)
    if process.stdin is None:
        return
    try:
        process.stdin.write(json.dumps({"config": config}, default=str).encode("utf-8"))
        process.stdin.close()
    except OSError:
        pass  # it already stopped: another broker holds the lock

def reload(info: dict) -> str:
    """Ask a broker to end once no request is in progress (update, a newer code); what it said."""
    try:
        answer = exchange(info, {"op": "reload"}, STOP_WAIT)
    except (OSError, ValueError) as error:
        return f"no answer ({error})"
    return "ends once idle" if "result" in answer else "stops (an older version)"

def stop(server: str, info: dict) -> None:
    """Ask a broker to stop and wait until it is gone."""
    try:
        exchange(info, {"op": "stop"}, STOP_WAIT)
    except (OSError, ValueError):
        pass  # it is already gone or does not answer
    deadline = time.time() + STOP_WAIT
    while pid_alive(int(info.get("pid") or 0)) and time.time() < deadline:
        time.sleep(0.1)
    forget(server, info)

def brokers() -> list[dict]:
    """Every broker running on this computer (for status)."""
    found = []
    for path in sorted(sub("run").glob("broker-*.json")):
        info = read_json(path, None)
        if isinstance(info, dict) and pid_alive(int(info.get("pid") or 0)):
            found.append({name: info.get(name) for name in ("server", "pid", "started", "connected", "version")})
    return found

def stop_all() -> int:
    """Stop every broker of this data folder; how many there were."""
    running = [read_json(path, {}) for path in sorted(sub("run").glob("broker-*.json"))]
    for info in running:
        if isinstance(info, dict) and info.get("server"):
            stop(str(info["server"]), info)
    return len(running)

# ==================================================================================================================== #
# The broker process
# ==================================================================================================================== #

def take_lock(server: str) -> bool:
    """Whether this process becomes the broker of the server (one per server and data folder)."""
    path = lock_file(server)
    for _ in range(2):
        try:
            descriptor = os.open(path, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
        except FileExistsError:
            try:
                owner = int(path.read_text(encoding="utf-8").strip() or 0)
            except (OSError, ValueError):
                owner = 0
            if owner and owner != os.getpid() and pid_alive(owner):
                return False
            try:
                path.unlink()  # left by a broker that ended without cleaning
            except OSError:
                pass  # another one removed it first
            continue
        with os.fdopen(descriptor, "w", encoding="utf-8") as file:
            file.write(str(os.getpid()))
        return True
    return False

def release_lock(server: str) -> None:
    path = lock_file(server)
    try:
        if path.read_text(encoding="utf-8").strip() == str(os.getpid()):
            path.unlink()
    except OSError:
        pass  # already removed

class Broker:
    """The broker of one server: its one real connection and the local socket of the engines."""

    def __init__(self, server: str, config: dict, cwd: str) -> None:
        self.server = server
        self.config = config
        self.cwd = cwd
        self.fp = fingerprint(config)
        self.settings = load_config()
        self.client: McpClient | None = None
        self.init: dict = {}
        self.changed = 0
        self.busy = 0
        self.last = time.time()
        self.stop_requested = threading.Event()
        self.reload_requested = threading.Event()
        self._connect = threading.Lock()
        self._count = threading.Lock()
        self._token = secrets.token_hex(24)
        self._socket = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        self._socket.bind(("127.0.0.1", 0))
        self._socket.listen(64)
        self._started = time.time()
        self.publish()

    def publish(self) -> None:
        write_json(run_file(self.server), {"pid": os.getpid(), "port": self._socket.getsockname()[1], "token": self._token,
                                           "server": self.server, "fp": self.fp, "cwd": self.cwd, "started": self._started,
                                           "connected": self.client is not None, "version": VERSION})

    def serve(self) -> None:
        while True:
            try:
                connection, _ = self._socket.accept()
            except OSError:
                return  # closed: the broker is stopping
            threading.Thread(target=self._serve, args=(connection,), daemon=True).start()

    def _serve(self, connection: socket.socket) -> None:
        with self._count:
            self.busy += 1
        try:
            with connection:
                stream = connection.makefile("rwb")
                request = json.loads(stream.readline(MAX_MESSAGE).decode("utf-8", "replace"))
                request = request if isinstance(request, dict) else {}
                if not hmac.compare_digest(str(request.get("token") or ""), self._token):
                    answer: dict = {"error": {"code": -32001, "message": "codemode broker: wrong token"}}
                else:
                    answer = self.handle(request)
                answer["changed"] = self.changed
                stream.write(json.dumps(answer, ensure_ascii=False, default=str).encode("utf-8") + b"\n")
                stream.flush()
        except (OSError, ValueError):
            pass  # the engine left (its own timeout) or sent garbage
        finally:
            with self._count:
                self.busy -= 1
                self.last = time.time()

    def handle(self, request: dict) -> dict:
        """One request of an engine, relayed to the real server."""
        if request.get("op") == "stop":
            self.stop_requested.set()
            return {"result": None}
        if request.get("op") == "reload":
            self.reload_requested.set()
            return {"result": None}
        if request.get("fp") != self.fp:
            self.stop_requested.set()
            return {"stale": "the config of the server changed: its broker starts again"}
        client = None
        try:
            client = self._client()
            if request.get("op") == "initialize":
                return {"result": dict(self.init)}
            return {"result": client.connection.request(str(request.get("method") or ""), request.get("params") or {},
                                                        float(request.get("timeout") or 300))}
        except RpcError as error:
            return {"error": {"code": error.code, "message": error.message, "data": error.data}}
        except TimeoutError as error:
            return {"timeout": str(error) or f"{self.server}: no answer"}
        except (ConnectionLost, OSError) as error:
            self._drop(client)
            return {"lost": str(error) or f"{self.server}: {type(error).__name__}"}

    def _client(self) -> McpClient:
        """The real connection, opened again when it was lost (one opening at a time, for every engine)."""
        with self._connect:
            if self.client is not None and not self.client.connection.closed:
                return self.client
            self._close_client()
            timeout = float(self.settings["connect_timeout_s"])
            connection = open_connection(self.server, self.config, self.cwd, sub("logs"), timeout, self._notified)
            client = McpClient(connection)
            try:
                client.initialize(timeout)
            except (ConnectionLost, RpcError, TimeoutError, OSError):
                connection.close()
                raise
            self.client = client
            self.init = {"serverInfo": client.info, "instructions": client.instructions}
            self.publish()
            return client

    def _drop(self, client: McpClient | None) -> None:
        """Forget a lost connection (only the one that failed: another request may have opened a new one)."""
        with self._connect:
            if client is not None and client is self.client:
                self._close_client()
                self.publish()

    def _close_client(self) -> None:
        if self.client is None:
            return
        try:
            self.client.close()
        except OSError:
            pass  # the server is already gone
        self.client = None

    def _notified(self, server: str, method: str, params: dict) -> None:
        if method == "notifications/tools/list_changed":
            self.changed += 1

    def close(self) -> None:
        """Stop listening, close the real connection (a server started here stops) and remove the run file."""
        try:
            self._socket.close()
        except OSError:
            pass  # already closed
        with self._connect:
            self._close_client()
        forget(self.server, {"pid": os.getpid()})

def run_broker(server: str, cwd: str) -> int:
    """The broker process of a server: until it is asked to stop or nothing was asked for a while."""
    try:
        spec = json.loads(sys.stdin.buffer.read(MAX_MESSAGE).decode("utf-8") or "{}")
    except (OSError, ValueError):
        return 2
    config = spec.get("config") if isinstance(spec, dict) else None
    if not isinstance(config, dict) or not take_lock(server):
        return 0  # nothing to serve, or another broker already serves this server
    broker = None
    try:
        broker = Broker(server, config, cwd)
        threading.Thread(target=broker.serve, name="broker", daemon=True).start()
        idle = float(broker.settings["broker_idle_s"])
        while not broker.stop_requested.wait(1):
            if broker.busy == 0 and (time.time() - broker.last > idle or broker.reload_requested.is_set()):
                break
    finally:
        if broker is not None:
            broker.close()
        release_lock(server)
    return 0
