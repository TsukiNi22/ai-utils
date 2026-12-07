"""The lossless pass of the Bash outputs (hook flag `cap`, before the cap): the same content in fewer tokens.

From the compression study of 2026-12-08 (16/16 answers right with 76% of the tokens, about -7% over all Bash outputs):
- ANSI codes removed (colors, cursor moves: 1.5 characters a token, nothing the model reads);
- the common folder of the paths under the home written once, on a first line `[paths relative to <folder>/]`;
- a line repeated right after itself kept once with its count, `<line>  [x12]` (only runs in a row: the order is kept);
- trailing spaces and runs of blank lines dropped;
- leading spaces as tabs (4 a tab), told on a first line.
The output of a command showing a file as it is (cat, sed, head, tail, git diff / show...) only loses its ANSI codes: its
lines may be copied into an edit, so they must stay exact. Read results are never touched (their line numbers matter).
"""
from __future__ import annotations

import re
from pathlib import Path

ANSI = re.compile(r"\x1b\[[0-9;?]*[ -/]*[@-~]|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)|\x1b[()][0-9A-Za-z]")
EXACT = (r"(?:^|[;&(]\s*|\|\|\s*)(?:command\s+|\\|rtk\s+(?:proxy\s+)?)?(?:cat|read|bat|batcat|nl|head|tail|sed|awk|less|more|diff|xxd|od)\b",
         r"\bgit\s+(?:-C\s+\S+\s+)?(?:diff|show|blame|cat-file)\b")  # a file shown as it is (not after a pipe: grep | head)
PATHS_MIN = 3  # paths under the common folder before it is written once
TABS_HEADER = "[leading tabs = 4 spaces each]"
SAVED_MIN = 40  # characters a step must save to be kept (its header costs some)

def strip_ansi(text: str) -> str:
    return ANSI.sub("", text) if "\x1b" in text else text

def relative_paths(text: str, home: str) -> str:
    """The longest common folder of the paths under the home written once, then the paths without it."""
    found = re.findall(re.escape(home) + r"(?:/[\w.@+~-]+)+", text)
    if len(found) < PATHS_MIN:
        return text
    common = found[0].rsplit("/", 1)[0]
    for path in found[1:]:
        folder = path.rsplit("/", 1)[0]
        while not (folder == common or folder.startswith(common + "/")):
            common = common.rsplit("/", 1)[0]
            if len(common) < len(home):
                return text
    header = f"[paths relative to {common}/]\n"
    out = header + text.replace(common + "/", "")
    return out if len(text) - len(out) >= SAVED_MIN else text

def fold_runs(text: str) -> str:
    """A line repeated right after itself kept once with its count (blank lines are handled by trim)."""
    lines = text.split("\n")
    out: list[str] = []
    at = 0
    while at < len(lines):
        end = at
        while end + 1 < len(lines) and lines[end + 1] == lines[at] and lines[at].strip():
            end += 1
        out.append(f"{lines[at]}  [x{end - at + 1}]" if end > at else lines[at])
        at = end + 1
    return "\n".join(out)

def trim(text: str) -> str:
    """Trailing spaces and runs of blank lines."""
    out: list[str] = []
    for line in text.split("\n"):
        line = line.rstrip()
        if not line and out and not out[-1]:
            continue
        out.append(line)
    return "\n".join(out)

def tabs(text: str) -> str:
    """Each group of 4 leading spaces as a tab, said on a first line (kept only when it saves enough)."""
    def fix(line: str) -> str:
        spaces = len(line) - len(line.lstrip(" "))
        return "\t" * (spaces // 4) + line[spaces - spaces % 4:] if spaces >= 4 else line
    out = "\n".join(fix(line) for line in text.split("\n"))
    return f"{TABS_HEADER}\n{out}" if len(text) - len(out) - len(TABS_HEADER) - 1 >= SAVED_MIN else text

def exact(command: str, settings: dict) -> bool:
    """Whether the command shows a file as it is (its lines kept exact)."""
    given = settings.get("exact")
    for pattern in given if isinstance(given, list) else EXACT:
        try:
            if re.search(str(pattern), command):
                return True
        except re.error:
            continue  # a broken pattern of the user matches nothing
    return False

def apply(text: str, command: str, settings: dict) -> str:
    """The lossless pass on one output (settings: the `lossless` section of the config)."""
    if not settings.get("enabled", True) or not text:
        return text
    out = strip_ansi(text)
    if exact(command, settings):
        return out
    out = relative_paths(out, str(Path.home()))
    out = trim(fold_runs(out))
    if settings.get("tabs", True):
        out = tabs(out)
    return out
