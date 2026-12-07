"""The cap of the Bash outputs (hook flag `cap`, PostToolUse on Bash): a long output is cut to its head and its tail.

An output over `bash_cap.chars` (stdout + stderr) keeps its first `bash_cap.head_chars` and its end, with one line in the
middle, where the cut is: `[full output: <file> - lines A-B of N cut (~Nk tok); ...]`. The whole output is in that file
(the one Claude Code already wrote for an output too large to show, else a file of codemode), read only when the cut part
is needed (Read with offset / limit, Grep): nothing more is spent when it is not.
Left as it is: an output already holding a `[full output: ...]` line (rtk, xcluster-run or this cap: its producer kept the
whole), a command matching `bash_cap.exclude`, a command reading back a saved output, an image, and a command or a
session with `CODEMODE_CAP=0` (`CODEMODE_CAP=<chars>` sets another cap: in the command for one call, in the environment
of Claude Code for the session). A failed command never reaches this hook: Claude Code cuts it itself (~10k characters).
"""
from __future__ import annotations

import os
import re
import time
from pathlib import Path

from .paths import home, safe_name, sub, tokens_label

MARKER = re.compile(r"^\[full output: ", re.M)  # the line of a producer that kept the whole output elsewhere
OVERRIDE = re.compile(r"\bCODEMODE_CAP=(\d+)\b")
READ_BACK = ("/tool-results/",)  # a command reading a saved output (of Claude Code, of this cap) is never cut again
MAX_READ = 64 * 1024 * 1024  # a saved output bigger than this is not read back to cut it (left as Claude Code shows it)

def options(config: dict) -> dict:
    """The `bash_cap` settings of the config."""
    value = config.get("bash_cap")
    return value if isinstance(value, dict) else {}

def limit(command: str, config: dict) -> int:
    """The cap for this command (0 = left whole): a read back never cut, then the command, the exclusions, the environment
    of the session, the config."""
    if any(part in command for part in (*READ_BACK, str(home() / "bash"))):
        return 0
    found = OVERRIDE.search(command)
    if found:
        return int(found.group(1))
    settings = options(config)
    for pattern in settings.get("exclude") or []:
        try:
            if re.search(str(pattern), command):
                return 0
        except re.error:
            continue  # a broken pattern of the user matches nothing
    session = os.environ.get("CODEMODE_CAP", "").strip()
    return int(session) if session.isdigit() else int(settings.get("chars") or 0)

def full_text(response: dict) -> tuple[str, str]:
    """The whole stdout (read back from the file of Claude Code when it saved it) and where it already is ('' = nowhere)."""
    saved = str(response.get("persistedOutputPath") or "")
    if saved:
        try:
            if Path(saved).stat().st_size <= MAX_READ:
                with open(saved, "r", encoding="utf-8", errors="replace") as file:
                    return file.read(), saved
        except OSError:
            pass  # gone or unreadable: only the part Claude Code handed over can be cut
        return "", ""
    return str(response.get("stdout") or ""), ""

def save(text: str, session: str) -> str:
    """Keep a whole output in a file of codemode (the oldest ones removed past `keep`)."""
    folder = sub("bash")
    path = folder / f"{safe_name(session, 8)}-{int(time.time() * 1000)}.txt"
    with open(path, "w", encoding="utf-8") as file:
        file.write(text)
    return str(path)

def prune(keep: int) -> None:
    """The bash outputs kept: the newest `keep` files."""
    try:
        files = sorted(sub("bash").glob("*.txt"), key=lambda item: item.stat().st_mtime)
    except OSError:
        return
    for old in files[:-keep] if keep > 0 else []:
        try:
            old.unlink()
        except OSError:
            pass  # removed by another hook at the same time

def cut(text: str, cap: int, head_chars: int, where: str) -> str:
    """The head and the tail of a text (on line ends when one is near), the line telling what was cut in between."""
    head = text[:max(0, min(head_chars, cap))]
    end = head.rfind("\n")
    head = head[:end + 1] if end >= len(head) // 2 else head
    tail = text[len(text) - max(0, cap - len(head)):] if cap > len(head) else ""
    start = tail.find("\n")
    tail = tail[start + 1:] if 0 <= start < len(tail) // 2 else tail
    first = text.count("\n", 0, len(head)) + 1
    last = text.count("\n", 0, max(len(head), len(text) - len(tail) - 1)) + 1
    total = text.count("\n") + (0 if text.endswith("\n") else 1)
    hidden = len(text) - len(head) - len(tail)
    note = (f"[full output: {where} - lines {first}-{last} of {total} cut here ({tokens_label(hidden)}); read only the part you "
            f"need (Read with offset / limit, Grep)]")
    return f"{head}{'' if head.endswith(chr(10)) or not head else chr(10)}{note}\n{tail}"

def needed(event: dict, config: dict) -> int:
    """The cap when this Bash result may be over it (checked before any lock or state: most outputs are small), else 0."""
    response = event.get("tool_response")
    given = event.get("tool_input")
    command = str(given.get("command") or "") if isinstance(given, dict) else ""
    if not isinstance(response, dict) or response.get("isImage") or not isinstance(response.get("stdout"), str):
        return 0
    cap = limit(command, config)
    shown = len(response["stdout"]) + len(str(response.get("stderr") or ""))
    return cap if cap > 0 and (shown > cap or response.get("persistedOutputPath")) else 0

def apply(event: dict, config: dict, session: str) -> tuple[dict | None, int]:
    """The Bash result with its long output cut (None: left as it is) and the characters kept out of the context."""
    cap = needed(event, config)
    if not cap:
        return None, 0
    response = event["tool_response"]
    stderr = str(response.get("stderr") or "")
    shown = len(response["stdout"]) + len(stderr)
    stdout, saved = full_text(response)
    if not stdout or len(stdout) + len(stderr) <= cap or MARKER.search(stdout) or MARKER.search(stderr):
        return None, 0
    settings = options(config)
    head_chars = int(settings.get("head_chars") or cap // 3)
    err_cap = min(len(stderr), cap // 3)
    out_cap = cap - err_cap
    new = {key: value for key, value in response.items() if not key.startswith("persisted")}
    if len(stdout) > out_cap:
        new["stdout"] = cut(stdout, out_cap, head_chars, saved or save(stdout, session))
    else:
        new["stdout"] = stdout
    if len(stderr) > err_cap:
        new["stderr"] = cut(stderr, err_cap, min(head_chars, err_cap // 3), save(stderr, session))
    prune(int(settings.get("keep_files") or 200))
    if saved:  # Claude Code would have shown a 2 KB preview without the end: the tail is the gain, not the size
        return new, 0
    return new, max(0, shown - len(new["stdout"]) - len(str(new.get("stderr") or "")))
