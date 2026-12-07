"""The Claude Code hook (PostToolUse on the MCP tools, Bash and Read; PreToolUse on Read): sizes, reminder, compressor, Bash pass, images.

`codemode.py hook [remind] [compress] [cap] [images]` reads the hook event on stdin and answers on stdout:
- always: the size of the direct result is recorded (search shows it next to the tool) and counted for the stats;
- remind: at the Nth direct call in a row on a server codemode can reach, or after one big result, one line tells to use
  codemode (a server it cannot reach - a claude.ai connector, a plugin server - gets no reminder, only its record);
- compress: a direct result over the threshold is replaced by a preview, its shape and the path of the full text; a
  result that Claude Code hands over as `{"result": "<the text, escaped again>"}` is given back as the text itself
  (the same content, 5 to 25% fewer tokens), and a big JSON table as TSV when `tsv.enabled` (tabular);
- cap: every Bash output gets the lossless pass (or its TSV), then one over `bash_cap.chars` keeps its head and its
  tail, the whole kept in a file (bashcap, lossless);
- images: an image read wider than `images.max_width` comes back downscaled; `<file>#full` reads it whole (images).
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
from .paths import (CHARS_PER_TOKEN, claude_json, compact, est_tokens, load_config, locked, read_json, safe_name, shape, source_stamp, sub, tokens_label,
                    write_json)

OWN = ("codemode", "plugin_code-mode-skills_codemode")  # the servers that are codemode itself
HANDLED_KEEP = 64  # calls remembered per session, to apply each flag once when two hooks get the same event
HANDLED_WINDOW = 120.0  # seconds: an event without an id is the same call only this close in time
REACH_TTL = 600.0  # seconds the list of the servers codemode reaches is kept (~/.claude.json changes at every turn)
LOGGED_MIN = 50  # characters a step of the Bash pass must save to be counted in the stats (not one record per small output)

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

def run(flags: list[str], raw: str | None = None) -> int:
    """Handle one hook event (JSON on stdin, or already read); print the answer of the hook when there is one."""
    try:
        text = sys.stdin.read() if raw is None else raw
        event = json.loads(text)
    except ValueError:
        return 0
    if os.environ.get("CODEMODE_HOOK_DEBUG"):  # keep the events as received, to check the shape a client sends
        with open(os.environ["CODEMODE_HOOK_DEBUG"], "a", encoding="utf-8") as file:
            file.write(text.strip() + "\n")
    if not isinstance(event, dict):
        return 0
    name = str(event.get("tool_name") or "")
    kind = event.get("hook_event_name")
    session = str(event.get("session_id") or "default")
    if name == "Read" and "images" in flags:
        return emit(str(kind), read_image(event, session, kind == "PreToolUse"))
    if kind != "PostToolUse":
        return 0
    if name == "Bash" and "cap" in flags:
        return emit(str(kind), bash_output(event, session))
    if not name.startswith("mcp__"):
        return 0
    server, tool = split(name)
    state_path = sub("run") / f"hook-{safe_name(session)}.json"
    with locked(sub("run") / f"hook-{safe_name(session)}.lock"):
        state = read_json(state_path, {})
        state = state if isinstance(state, dict) else {}
        if server in OWN or server.endswith("_codemode"):
            if state.get("streak"):
                state["streak"] = {}
                write_json(state_path, state)
            return 0
        output = handle(event, flags, session, server, tool, state)
        write_json(state_path, state)
    return emit(str(kind), output)

def emit(kind: str, output: dict) -> int:
    """Print the answer of the hook (nothing when there is none)."""
    if output:
        sys.stdout.write(json.dumps({"hookSpecificOutput": {"hookEventName": kind, **output}}, ensure_ascii=False) + "\n")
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

def claimed(event: dict, session: str, name: str, step: str) -> bool:
    """Whether this hook is the first to do this step of this call (under the lock of the session)."""
    state_path = sub("run") / f"hook-{safe_name(session)}.json"
    with locked(sub("run") / f"hook-{safe_name(session)}.lock"):
        state = read_json(state_path, {})
        state = state if isinstance(state, dict) else {}
        todo = claim(state, event, name, {step})
        if todo:
            write_json(state_path, state)
    return bool(todo)

def bash_output(event: dict, session: str) -> dict:
    """A Bash output after the lossless pass (or its TSV) and the cap, once per call."""
    from . import bashcap  # only for Bash: the MCP path stays as light as it was
    config = load_config(session)
    new, gains = bashcap.apply(event, config, session, lambda: claimed(event, session, "Bash", "cap"))
    if new is None:
        return {}
    for step, value in gains.items():
        if value >= LOGGED_MIN:
            audit.log({"op": "cut", "session": session, "server": "Bash", "tool": step, "cut": value}, config)
    return {"updatedToolOutput": new}

def read_image(event: dict, session: str, before: bool) -> dict:
    """Read of an image: `#full` taken off before the read, the image downscaled after it."""
    from . import images
    if before:
        return images.pre(event)
    config = load_config(session)
    output, saved = images.post(event, config)
    if saved > 0:
        audit.log({"op": "cut", "session": session, "server": "Read", "tool": "image", "cut": int(saved * CHARS_PER_TOKEN)}, config)
    return output

def tsv_of(text: str, config: dict, session: str, tool: str) -> str:
    """The TSV of a big JSON table returned by a tool, the JSON kept in a file ('' when it is not one)."""
    from . import tabular
    settings = config.get("tsv")
    if not isinstance(settings, dict) or not settings.get("enabled"):
        return ""
    encoded = tabular.encode(text, "\0", int(settings.get("min_chars") or 2000), float(settings.get("min_gain") or 0.15))
    if not encoded:
        return ""
    path = sub("files", safe_name(session)) / f"direct-{int(time.time() * 1000)}-{safe_name(tool, 30)}.json"
    with open(path, "w", encoding="utf-8") as file:
        file.write(text)
    return encoded.replace("\0", str(path), 1)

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
    table = tsv_of(text, config, session, tool) if "compress" in todo and not media and not failed else ""
    text = table or text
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
    elif table:
        output["updatedToolOutput"] = replaced(response, table)
        cut = seen - len(table)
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
