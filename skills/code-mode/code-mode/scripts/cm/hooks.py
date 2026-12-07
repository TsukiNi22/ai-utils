"""The Claude Code hook (PostToolUse on the MCP tools, and on Bash for the cap): sizes learned, reminder, compressor, cap.

`codemode.py hook [remind] [compress] [cap]` reads the hook event on stdin and answers on stdout:
- always: the size of the direct result is recorded (search shows it next to the tool) and counted for the stats;
- remind: at the Nth direct call in a row on a server codemode can reach, or after one big result, one line tells to use
  codemode (a server it cannot reach - a claude.ai connector, a plugin server - gets no reminder, only its record);
- compress: a direct result over the threshold is replaced by a preview, its shape and the path of the full text; a
  result that Claude Code hands over as `{"result": "<the text, escaped again>"}` is given back as the text itself
  (the same content, 5 to 25% fewer tokens);
- cap: a Bash output over `bash_cap.chars` keeps its head and its tail, the whole kept in a file (bashcap).
The same event may reach two hooks (the one of the skill and the one of the settings): a lock per session and the id of
the call make the second one apply only the flags the first did not have, never a second record or reminder.
It costs nothing in the context while it has nothing to say. Checked on Claude Code 2.1.331: the result of an MCP tool
arrives here as one string, and a string is accepted back as its replacement.
"""
from __future__ import annotations

import hashlib
import json
import os
import re
import sys
import time

from . import audit, sizes
from .paths import (claude_json, compact, est_tokens, load_config, locked, read_json, safe_name, shape, source_stamp, sub, tokens_label,
                    write_json)

OWN = ("codemode", "plugin_code-mode-skills_codemode")  # the servers that are codemode itself
HANDLED_KEEP = 64  # calls remembered per session, to apply each flag once when two hooks get the same event
HANDLED_WINDOW = 120.0  # seconds: an event without an id is the same call only this close in time
REACH_TTL = 600.0  # seconds the list of the servers codemode reaches is kept (~/.claude.json changes at every turn)

def split(name: str) -> tuple[str, str]:
    """mcp__<server>__<tool> -> (server, tool)."""
    server, _, tool = name[len("mcp__"):].partition("__")
    return server, tool

def mcp_name(name: str) -> str:
    """A server name as Claude Code writes it in the tool names (mcp__<this>__<tool>)."""
    return re.sub(r"[^A-Za-z0-9_-]", "_", name)

def reachable(server: str, cwd: str, config: dict) -> bool:
    """Whether codemode can call this server: declared where it reads them (cached, the declarations checked by date)."""
    path = sub("run") / "reach.json"
    stamp = [[name, value] for name, value in source_stamp(cwd) if name != str(claude_json())]
    cache = read_json(path, {})
    cache = cache if isinstance(cache, dict) else {}
    entry = cache.get(cwd)
    if not isinstance(entry, dict) or entry.get("stamp") != stamp or time.time() - float(entry.get("t") or 0) > REACH_TTL:
        from .hub import discover  # only when the cache is old: it reads every declaration
        found, _ = discover(cwd, config)
        entry = {"stamp": stamp, "t": time.time(), "names": sorted({mcp_name(name) for name in found})}
        cache[cwd] = entry
        for old in sorted(cache, key=lambda key: float(cache[key].get("t") or 0) if isinstance(cache[key], dict) else 0)[:-16]:
            cache.pop(old, None)
        try:
            write_json(path, cache)
        except OSError:
            pass  # checked again at the next call
    return server in entry.get("names", [])

def response_text(response: object) -> tuple[str, bool]:
    """The text of a tool result as the model reads it, and whether it also holds media (never cut then)."""
    if isinstance(response, str):
        if response.startswith('{"result":'):
            try:
                inner = json.loads(response)
            except ValueError:
                inner = None
            if isinstance(inner, dict) and list(inner) == ["result"] and isinstance(inner["result"], str):
                return inner["result"], False  # the text itself, not its escaped copy
        return response, False
    blocks = response.get("content") if isinstance(response, dict) and isinstance(response.get("content"), list) else response
    if isinstance(blocks, list) and all(isinstance(block, dict) for block in blocks):
        media = any(block.get("type") not in ("text", None) for block in blocks)
        return "\n".join(str(block.get("text") or "") for block in blocks if block.get("type") in ("text", None)), media
    if isinstance(response, dict) and list(response) == ["result"] and isinstance(response["result"], str):
        return response["result"], False
    return compact(response), False

def media_parts(response: object) -> list[dict]:
    """The image and sound blocks of a tool result."""
    blocks = response.get("content") if isinstance(response, dict) and isinstance(response.get("content"), list) else response
    return [block for block in blocks if isinstance(block, dict) and block.get("type") in ("image", "audio")] if isinstance(blocks, list) else []

def replaced(response: object, preview: str) -> object:
    """The preview in the same shape as the result it replaces."""
    if isinstance(response, list):
        return [{"type": "text", "text": preview}]
    if isinstance(response, dict) and isinstance(response.get("content"), list):
        kept = {key: value for key, value in response.items() if key != "structuredContent"}
        return {**kept, "content": [{"type": "text", "text": preview}]}
    if isinstance(response, dict) and list(response) == ["result"]:
        return {"result": preview}
    return preview

def preview_of(text: str, config: dict, path: str, reach: bool = True) -> str:
    """The head of a long result, its shape when it is JSON, and where the whole of it is."""
    head = text[:int(config["preview_chars"])]
    form = ""
    try:
        form = f" Shape: {compact(shape(json.loads(text)))[:500]}."
    except ValueError:
        pass  # not JSON: the head is all there is to show
    other = " or get it through codemode `execute` / `call` with pick and print what matters" if reach else ""
    return (f"{head}\n[codemode: result of {tokens_label(len(text))} cut to this preview.{form} Full text: {path} - read only the part "
            f"you need (Read with offset / limit, or grep){other}.]")

def event_key(event: dict, name: str, response: object) -> tuple[str, bool]:
    """What names one tool call: its id (True), else its tool, arguments and result size (False: the same only close in time)."""
    ident = str(event.get("tool_use_id") or "")
    if ident:
        return ident, True
    seen = response if isinstance(response, str) else compact(response)
    return hashlib.sha1(f"{name}\0{compact(event.get('tool_input'))}\0{len(seen)}".encode("utf-8")).hexdigest()[:16], False

def run(flags: list[str]) -> int:
    """Handle one hook event (JSON on stdin); print the answer of the hook when there is one."""
    try:
        raw = sys.stdin.read()
        event = json.loads(raw)
    except ValueError:
        return 0
    if os.environ.get("CODEMODE_HOOK_DEBUG"):  # keep the events as received, to check the shape a client sends
        with open(os.environ["CODEMODE_HOOK_DEBUG"], "a", encoding="utf-8") as file:
            file.write(raw.strip() + "\n")
    if not isinstance(event, dict):
        return 0
    name = str(event.get("tool_name") or "")
    if event.get("hook_event_name") != "PostToolUse" or not (name.startswith("mcp__") or (name == "Bash" and "cap" in flags)):
        return 0
    session = str(event.get("session_id") or "default")
    if name == "Bash":
        from . import bashcap  # only for Bash: the MCP path stays as light as it was
        if not bashcap.needed(event, load_config(session)):
            return 0  # a short output (most of them): no lock, no state
    server, tool = split(name) if name != "Bash" else ("Bash", "output")
    state_path = sub("run") / f"hook-{safe_name(session)}.json"
    with locked(sub("run") / f"hook-{safe_name(session)}.lock"):
        state = read_json(state_path, {})
        state = state if isinstance(state, dict) else {}
        if server in OWN or server.endswith("_codemode"):
            if state.get("streak"):
                state["streak"] = {}
                write_json(state_path, state)
            return 0
        output = capped(event, session, state) if name == "Bash" else handle(event, flags, session, server, tool, state)
        write_json(state_path, state)
    if output:
        sys.stdout.write(json.dumps({"hookSpecificOutput": {"hookEventName": "PostToolUse", **output}}, ensure_ascii=False) + "\n")
    return 0

def claim(state: dict, event: dict, name: str, wanted: set[str]) -> set[str]:
    """The steps of this hook not done yet for this call by another hook (two hooks may get the same event); claimed."""
    key, by_id = event_key(event, name, event.get("tool_response"))
    handled = state.setdefault("handled", {})
    earlier = handled.get(key) if isinstance(handled.get(key), dict) else {}
    fresh = by_id or time.time() - float(earlier.get("t") or 0) < HANDLED_WINDOW
    done = set(earlier.get("did") or []) if fresh else set()
    todo = wanted - done
    if todo:
        handled[key] = {"did": sorted(done | todo), "t": time.time()}
        for old in list(handled)[:-HANDLED_KEEP]:
            handled.pop(old, None)
    return todo

def capped(event: dict, session: str, state: dict) -> dict:
    """A Bash output over the cap: its head and its tail, the whole in a file (once per call)."""
    if not claim(state, event, "Bash", {"cap"}):
        return {}
    from . import bashcap
    config = load_config(session)
    new, cut = bashcap.apply(event, config, session)
    if new is None:
        return {}
    if cut:
        audit.log({"op": "cut", "session": session, "server": "Bash", "tool": "output", "cut": cut}, config)
    return {"updatedToolOutput": new}

def handle(event: dict, flags: list[str], session: str, server: str, tool: str, state: dict) -> dict:
    """The steps of this hook not done yet for this call (record, compress, remind); the answer of the hook."""
    response = event.get("tool_response")
    name = f"mcp__{server}__{tool}"
    todo = claim(state, event, name, {"record"} | {flag for flag in flags if flag in ("remind", "compress")})
    if not todo:
        return {}
    config = load_config(session)  # the thresholds of the priority of this session
    cwd = str(event.get("cwd") or os.getcwd())
    reach = reachable(server, cwd, config)
    text, media = response_text(response)
    failed = isinstance(response, dict) and bool(response.get("isError"))
    shown = media_parts(response)  # images and sounds: what the model pays to see them, not the length of their data
    seen = (len(response) if isinstance(response, str) else len(text)) + sum(sizes.media_chars(part) for part in shown)
    tokens = est_tokens(len(text))
    output: dict = {}
    cut = 0
    if "compress" in todo and not media and not failed and tokens > int(config["compress_over_tokens"]):
        path = sub("files", safe_name(session)) / f"direct-{int(time.time() * 1000)}-{safe_name(tool, 30)}.txt"
        with open(path, "w", encoding="utf-8") as file:
            file.write(text)
        preview = preview_of(text, config, str(path), reach)
        output["updatedToolOutput"] = replaced(response, preview)
        cut = seen - len(preview)
    elif "compress" in todo and isinstance(response, str) and not failed and len(text) < seen:
        output["updatedToolOutput"] = text  # unwrapped: the same text without its escaped copy, always a gain
        cut = seen - len(text)
    streak = state.setdefault("streak", {})
    entry = streak.setdefault(server, {"n": 0, "chars": 0})
    if "record" in todo:
        sizes.record(f"{server}.{tool}", seen, bool(shown))
        entry["n"] += 1
        entry["chars"] += seen - cut
        audit.log({"op": "direct", "session": session, "server": server, "tool": tool, "chars": seen, "cut": cut, "reach": reach,
                   **({"failed": True} if failed else {})}, config)
    elif cut:
        entry["chars"] = max(0, entry["chars"] - cut)
        audit.log({"op": "cut", "session": session, "server": server, "tool": tool, "cut": cut}, config)
    notes: list[str] = []
    told = state.setdefault("told", {})
    if "remind" in todo and reach:
        after = int(config["remind_after"])
        if entry["n"] in (after, after * 4) and told.get(server, 0) < entry["n"]:
            told[server] = entry["n"]
            notes.append(f"[codemode] {entry['n']} direct calls to {server} in a row ({tokens_label(entry['chars'])} of results in the context). "
                         f"For a loop, a chain of calls or results to filter, run one script instead: codemode `execute` "
                         f"(tool mcp__codemode__execute, or the code-mode skill command line); only what it prints comes back.")
        elif not cut and tokens > int(config["big_result_tokens"]) and not told.get(f"big:{name}"):
            told[f"big:{name}"] = 1
            notes.append(f"[codemode] {server}.{tool} returned {tokens_label(len(text))}. Next time get only what matters: codemode `call` "
                         f"with pick, or `execute` and print the fields you need.")
    if notes:
        output["additionalContext"] = " ".join(notes)
    return output
