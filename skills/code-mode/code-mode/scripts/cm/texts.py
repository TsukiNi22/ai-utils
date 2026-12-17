"""The texts sent to the model (instructions, tool descriptions, reminders, priorities), read from texts.md: one per heading.

texts.md is generated: in the ai-utils repository its readable source is in sources/ (scripts/compress/compress.py build).
"""
from __future__ import annotations

import re
from functools import lru_cache
from pathlib import Path

SECTION = re.compile(r"^## ([\w-]+)\n(.*?)(?=\n+## |\s*\Z)", re.M | re.S)

@lru_cache(maxsize=1)
def _all() -> dict[str, str]:
    raw = Path(__file__).with_name("texts.md").read_text(encoding="utf-8")
    return {match.group(1): match.group(2).strip() for match in SECTION.finditer(raw)}

def text(name: str, **values: object) -> str:
    """A text by its name, its {placeholders} given in values filled in (the others stay)."""
    out = _all()[name]
    for key, value in values.items():
        out = out.replace("{" + key + "}", str(value))
    return out
