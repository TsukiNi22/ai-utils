#!/usr/bin/env python3
"""
Split a Markdown / plain text file in units (the paragraph level of the compression) and find what must stay verbatim.

Usage: python3 units.py FILE    the units of a file (kind, lines, hash)

Kinds: `blank` (a run of empty lines), `keep` (frontmatter, heading, code fence, HTML comment, a line of the `keep`
patterns: copied as they are), `desc` (the `description:` line of a frontmatter), `text` (paragraph, top-level list
item with what is indented under it, table). Joining the units gives the file back exactly. Standard library only.
"""

import hashlib
import re
import sys
from collections.abc import Iterable
from dataclasses import dataclass
from pathlib import Path

FENCE_OPEN = re.compile(r"^(\s*)(`{3,}(?!.*`)|~{3,})")  # a backtick in the rest: inline code, not a fence
ITEM = re.compile(r"^(?:[-*+]|\d+[.)])\s+\S")
HEADING = re.compile(r"^#{1,6}\s")
CODE = re.compile(r"^[ \t]*(`{3,}|~{3,}).*?^[ \t]*\1[ \t]*$|`[^`\n]+(?:\n[^`\n]+)?`", re.S | re.M)
PROTECTED = re.compile(r"(?<![\w/.~-])(~?/?[\w.-]+(?:/[\w.*-]+)+/?)|(?<![\w-])(--?[a-zA-Z][\w-]+)|"
                       r"\b(\w+_\w+|[a-z]+[A-Z]\w*|[\w-]+\.(?:py|md|cpp|hpp|sh|json|toml|txt|pdf|yml|yaml|lua|rs|js|html|css))\b|"
                       r"(?<![\w.])(\d+(?:[.,:]\d+)*)|(https?://[^\s)>\]]+)|"
                       r"\b(\w+\([\w, ]+\): \w+)")  # a written format: type(scope): message
WORDS_SLASH = re.compile(r"[A-Za-z-]+(?:/[A-Za-z-]+)+$")  # "and/or", "audio/video": words, not a path
QUOTED = re.compile(r'"([^"]{2,})"')

@dataclass
class Unit:
    kind: str
    text: str

    @property
    def lines(self) -> int:
        return self.text.count("\n") + 1

    @property
    def hash(self) -> str:
        return digest(self.text)

def digest(text: str, size: int = 10) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()[:size]

def _front_matter(lines: list[str]) -> tuple[list[Unit], int]:
    """The units of the frontmatter (its one-line description apart) and the index of the first line after it."""
    if not lines or lines[0] != "---" or "---" not in lines[1:]:
        return [], 0
    end = lines.index("---", 1)
    for number in range(1, end):
        value = lines[number].partition(":")[2].strip()
        if lines[number].startswith("description:") and value[:1] not in ("", ">", "|") and not lines[number + 1].startswith(" "):
            return [Unit("keep", "\n".join(lines[:number])), Unit("desc", lines[number]),
                    Unit("keep", "\n".join(lines[number + 1:end + 1]))], end + 1
    return [Unit("keep", "\n".join(lines[:end + 1]))], end + 1

def _fence_end(lines: list[str], start: int) -> int:
    """The index after the fence opened at start (the end of the file when it is never closed)."""
    match = FENCE_OPEN.match(lines[start])
    mark = match.group(2) if match else "```"
    for number in range(start + 1, len(lines)):
        if lines[number].strip().startswith(mark) and not lines[number].strip().strip(mark[0]):
            return number + 1
    return len(lines)

def split(text: str, keep: Iterable[str] = ()) -> list[Unit]:
    """The units of a text; "\\n".join of their texts is the text."""
    lines = text.split("\n")
    patterns = [re.compile(pattern) for pattern in keep]
    units, i = _front_matter(lines)
    def kept(line: str) -> bool:
        return bool(HEADING.match(line) or re.match(r"(?:-{3,}|\*{3,})\s*$", line) or any(p.search(line) for p in patterns))
    def alone(line: str) -> bool:
        return not line.strip() or kept(line) or line.startswith("<!--") or bool(FENCE_OPEN.match(line) and line[0] in "`~")
    while i < len(lines):
        start, line = i, lines[i]
        if not line.strip():
            while i < len(lines) and not lines[i].strip():
                i += 1
            units.append(Unit("blank", "\n".join(lines[start:i])))
        elif line.startswith(("```", "~~~")) and FENCE_OPEN.match(line):
            i = _fence_end(lines, i)
            units.append(Unit("keep", "\n".join(lines[start:i])))
        elif line.startswith("<!--"):
            while i < len(lines) and "-->" not in lines[i]:
                i += 1
            i = min(i + 1, len(lines))
            units.append(Unit("keep", "\n".join(lines[start:i])))
        elif kept(line):
            i += 1
            units.append(Unit("keep", line))
        else:
            item = bool(ITEM.match(line))
            i += 1
            while i < len(lines):
                if FENCE_OPEN.match(lines[i]) and lines[i].startswith(" ") and item:
                    i = _fence_end(lines, i)
                    continue
                if item and not lines[i].strip():  # an item goes on after a blank line when the next text is indented
                    after = next((n for n in range(i, len(lines)) if lines[n].strip()), len(lines))
                    if after < len(lines) and lines[after].startswith("  "):
                        i = after
                        continue
                if alone(lines[i]) or ITEM.match(lines[i]) or lines[i].startswith("|") != line.startswith("|") and not item:
                    break
                i += 1
            units.append(Unit("text", "\n".join(lines[start:i])))
    return units

def join(parts: Iterable[str]) -> str:
    return "\n".join(parts)

def flat(text: str) -> str:
    return re.sub(r"\s+", " ", text)

def protected(text: str) -> set[str]:
    """What an equivalent text must hold as it is: code spans and blocks, quoted phrases, paths, flags, names, numbers, URLs."""
    found: set[str] = set()
    for match in CODE.finditer(text):
        found.add(match.group(0).strip() if "\n" in match.group(0).strip() and match.group(1) else flat(match.group(0)))
    prose = CODE.sub(" ", text)
    if prose.count('"') % 2 == 0:
        found |= {flat(match.group(0)) for match in QUOTED.finditer(prose)}
    for match in PROTECTED.finditer(prose):
        value = next(group for group in match.groups() if group).rstrip(".,:")
        if not WORDS_SLASH.match(value):
            found.add(value)
    return found

def missing(source: str, out: str) -> list[str]:
    """The protected strings of the source that the output does not hold (a code block: its lines, the indentation free)."""
    whole = flat(out)
    return sorted(value for value in protected(source) if value not in out and flat(value) not in whole)

def main(argv: list[str]) -> int:
    if len(argv) < 2 or argv[1] in ("-h", "--help"):
        sys.stdout.write(__doc__.strip() + "\n")
        return 0
    for unit in split(Path(argv[1]).read_text(encoding="utf-8")):
        sys.stdout.write(f"{unit.kind:5} {unit.lines:3} {unit.hash} {unit.text[:80]!r}\n")
    return 0

if __name__ == "__main__":
    sys.exit(main(sys.argv))
