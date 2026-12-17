#!/usr/bin/env python3
"""
Calls to Claude through `claude -p` (no API key): a minimal session (no tools, no MCP, no settings, no hooks), the
content sent as a stream-json user message. Every call is cached in an SQLite file (key: model + sha256 of the content),
so a step run again costs nothing.

Usage: python3 claude_cli.py [TEXT]    the Haiku tokens of TEXT (a test of the setup)

- count(text, model): the exact tokens of a text = the usage of the call minus the usage of an empty call (Haiku counts
  for the three models of a family: the same tokenizer);
- ask(blocks, question, model, system, effort): an answer, its usage and its cost;
- spent(since): the dollars of the calls made since a time.
The cache is $COMPRESS_CACHE, else ~/.cache/compress/calls.db. Standard library only.
"""

import hashlib
import json
import os
import sqlite3
import subprocess
import sys
import time
from pathlib import Path
from typing import Any

CACHE = Path(os.environ.get("COMPRESS_CACHE") or Path.home() / ".cache" / "compress" / "calls.db")
SUFFIX = "Reply with OK only."
BASE_ARGS = ["claude", "-p", "--tools", "", "--strict-mcp-config", "--setting-sources", "", "--disable-slash-commands",
             "--no-session-persistence", "--input-format", "stream-json", "--output-format", "stream-json", "--verbose"]
ALIASES = {"haiku": "haiku", "sonnet": "sonnet", "opus": "opus"}  # a full id (claude-opus-5-5) is passed as it is
REFUSED = "can't help with this"
TIMEOUT = 900  # seconds of one call (a long file converted by Opus)

def _db() -> sqlite3.Connection:
    CACHE.parent.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(CACHE, timeout=60)
    db.execute("CREATE TABLE IF NOT EXISTS tok (key TEXT PRIMARY KEY, model TEXT, tokens INT, raw TEXT, ts REAL)")
    db.execute("CREATE TABLE IF NOT EXISTS ask (key TEXT PRIMARY KEY, model TEXT, answer TEXT, usage TEXT, cost REAL, ts REAL)")
    return db

def _key(model: str, blocks: list[dict[str, Any]], extra: str = "") -> str:
    raw = json.dumps(blocks, sort_keys=True) + "|" + extra
    return model + ":" + hashlib.sha256(raw.encode()).hexdigest()

def text_block(text: str) -> dict[str, Any]:
    return {"type": "text", "text": text}

def _run(model: str, blocks: list[dict[str, Any]], system: str, effort: str = "") -> dict[str, Any]:
    """One claude -p call; the final result event (usage, cost, result text)."""
    line = json.dumps({"type": "user", "message": {"role": "user", "content": blocks}})
    args = BASE_ARGS + ["--model", ALIASES.get(model, model), "--system-prompt", system] + (["--effort", effort] if effort else [])
    done = None
    for attempt in range(3):
        done = subprocess.run(args, input=line + "\n", capture_output=True, text=True, timeout=TIMEOUT, cwd="/tmp",
                              env={**os.environ, "CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC": "1"}, check=False)
        result = None
        for out in done.stdout.splitlines():
            try:
                event = json.loads(out)
            except ValueError:
                continue
            if event.get("type") == "result":
                result = event
        if result and not result.get("is_error"):
            return result
        if result and REFUSED in str(result.get("result", "")):
            first = (result.get("usage", {}).get("iterations") or [result.get("usage", {})])[0]
            return {**result, "usage": {**first, "output_tokens": 0}, "refused": True}
        time.sleep(5 * (attempt + 1))
    detail = f"{done.stderr[-400:]} {done.stdout[-400:]}" if done else ""
    raise RuntimeError(f"claude -p failed: {detail}")

def total(usage: dict[str, Any]) -> int:
    return int(usage.get("input_tokens", 0) + usage.get("cache_creation_input_tokens", 0) + usage.get("cache_read_input_tokens", 0))

def baseline(model: str) -> int:
    """The input tokens of the call with the suffix alone."""
    db = _db()
    key = _key(model, [], "baseline")
    row = db.execute("SELECT tokens FROM tok WHERE key = ?", (key,)).fetchone()
    if row:
        return int(row[0])
    result = _run(model, [text_block(SUFFIX)], "Answer briefly.")
    tokens = total(result["usage"])
    db.execute("INSERT OR REPLACE INTO tok VALUES (?, ?, ?, ?, ?)",
               (key, model, tokens, json.dumps({"usage": result["usage"], "cost": result.get("total_cost_usd")}), time.time()))
    db.commit()
    return tokens

def count(text: str, model: str = "haiku") -> int:
    """The tokens of a text for this model (cached)."""
    blocks = [text_block(text)]
    db = _db()
    key = _key(model, blocks)
    row = db.execute("SELECT tokens FROM tok WHERE key = ?", (key,)).fetchone()
    if row:
        return int(row[0])
    base = baseline(model)
    result = _run(model, blocks + [text_block(SUFFIX)], "Answer briefly.")
    tokens = total(result["usage"]) - base
    db.execute("INSERT OR REPLACE INTO tok VALUES (?, ?, ?, ?, ?)",
               (key, model, tokens, json.dumps({"usage": result["usage"], "cost": result.get("total_cost_usd")}), time.time()))
    db.commit()
    return tokens

def ask(blocks: list[dict[str, Any]], question: str, model: str = "haiku", system: str = "Answer briefly.",
        effort: str = "") -> dict[str, Any]:
    """An answer about the content blocks: answer, usage, cost, cached (bool)."""
    db = _db()
    key = _key(model, blocks, "ask|" + system + "|" + question + "|" + effort)
    row = db.execute("SELECT answer, usage, cost FROM ask WHERE key = ?", (key,)).fetchone()
    if row:
        return {"answer": row[0], "usage": json.loads(row[1]), "cost": row[2], "cached": True}
    result = _run(model, blocks + [text_block(question)], system, effort)
    answer = "REFUSED (safety classifier)" if result.get("refused") else str(result.get("result", ""))
    cost = float(result.get("total_cost_usd") or 0.0)
    db.execute("INSERT OR REPLACE INTO ask VALUES (?, ?, ?, ?, ?, ?)", (key, model, answer, json.dumps(result["usage"]), cost, time.time()))
    db.commit()
    return {"answer": answer, "usage": result["usage"], "cost": cost, "cached": False}

def spent(since: float = 0.0) -> float:
    """The dollars of the calls made since this time (counts and answers)."""
    db = _db()
    out = sum(float(json.loads(raw).get("cost") or 0.0) for raw, in db.execute("SELECT raw FROM tok WHERE ts >= ?", (since,)))
    return out + sum(float(cost or 0.0) for cost, in db.execute("SELECT cost FROM ask WHERE ts >= ?", (since,)))

def main(argv: list[str]) -> int:
    if argv[1:2] in (["-h"], ["--help"]):
        sys.stdout.write(__doc__.strip() + "\n")
        return 0
    sys.stdout.write(f"{count(argv[1] if len(argv) > 1 else 'Hello world, this is a token test.')} tokens (haiku)\n")
    return 0

if __name__ == "__main__":
    sys.exit(main(sys.argv))
