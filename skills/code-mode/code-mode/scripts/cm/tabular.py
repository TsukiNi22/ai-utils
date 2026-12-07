"""JSON -> TSV for big tool outputs made of an array of flat, uniform objects (hook: Bash with `cap`, MCP with `compress`).

A table costs -25 to -64% of the tokens of its JSON, and the model answered better from it (8/8 against 6/8 in the
compression study of 2026-12-08). Only applied when it is lossless: every object has the same keys, each column one
type (str, num, bool, json for nested values written as inline JSON, null), no tab or line break in a text, and the TSV
read back gives the same JSON (checked at every use). The first line says how to read it back and where the JSON is:
`[TSV of a JSON array of 120 objects; columns: id:num name:str size:num? tags:json; ? = empty cell is null, json =
inline JSON, num = JSON number; original JSON: <file>]`. Any doubt: the JSON is left as it is.
"""
from __future__ import annotations

import json
import math
import re

KEY = re.compile(r"^[^\s:?;\[\]]+$")  # a key the header can name without quoting
JSON_SHARE = 0.5  # the share of the characters nested values (inline JSON) may hold; more: the JSON stays
HEADER = re.compile(r"^\[TSV of a JSON array of (\d+) objects(?: in the key (\S+) of an object)?; columns: (.*?); ")
INT = re.compile(r"-?\d+")

def kind(value: object) -> str:
    """The type of a JSON value as a column type."""
    if value is None:
        return "null"
    if isinstance(value, bool):
        return "bool"
    if isinstance(value, (int, float)):
        return "num"
    if isinstance(value, str):
        return "str"
    return "json"

def rows_of(data: object) -> tuple[list[dict], str] | None:
    """The objects of a table: a top-level array, or the only key of an object holding one ('' or that key)."""
    if isinstance(data, dict) and len(data) == 1:
        key, value = next(iter(data.items()))
        return (value, key) if isinstance(value, list) and KEY.match(str(key)) else None
    return (data, "") if isinstance(data, list) else None

def columns(rows: list[dict]) -> list[tuple[str, str, bool]] | None:
    """(key, type, nullable) of each column, or None when the objects are not a lossless table."""
    if len(rows) < 2 or not all(isinstance(row, dict) for row in rows):
        return None
    keys = list(rows[0])
    if not keys or any(not isinstance(key, str) or not KEY.match(key) for key in keys) or any(set(row) != set(keys) for row in rows):
        return None
    out = []
    for key in keys:
        kinds = {kind(row[key]) for row in rows}
        nullable = "null" in kinds
        kinds.discard("null")
        if len(kinds) > 1:
            return None  # mixed types: no single way to read the column back
        found = kinds.pop() if kinds else "null"
        values = [row[key] for row in rows]
        if found == "str" and any("\t" in value or "\n" in value or "\r" in value for value in values if isinstance(value, str)):
            return None
        if found == "str" and nullable and "" in values:
            return None  # an empty cell could not tell "" from null
        if found == "num" and any(isinstance(value, float) and not math.isfinite(value) for value in values):
            return None
        out.append((key, found, nullable))
    return out

def cell(value: object, found: str) -> str:
    if value is None:
        return ""
    if found == "bool":
        return "true" if value else "false"
    if found == "json":
        return json.dumps(value, separators=(",", ":"), ensure_ascii=False)
    if found == "num":
        return repr(value) if isinstance(value, float) else str(value)
    return str(value)

def read_cell(text: str, found: str, nullable: bool) -> object:
    if text == "" and (nullable or found == "null"):
        return None
    if found == "bool":
        return text == "true"
    if found == "num":
        return int(text) if INT.fullmatch(text) else float(text)
    if found == "json":
        return json.loads(text)
    return text

def encode(text: str, saved: str, min_chars: int = 2000, min_gain: float = 0.15) -> str | None:
    """The TSV of a big JSON table with its header line, or None when it is not one (or not lossless, or not worth it)."""
    if len(text) < min_chars or text.lstrip()[:1] not in ("[", "{"):
        return None
    try:
        data = json.loads(text)
    except ValueError:
        return None
    found = rows_of(data)
    shape = columns(found[0]) if found else None
    if not found or not shape:
        return None
    rows, wrapper = found
    where = f" in the key {wrapper} of an object" if wrapper else ""
    names = " ".join(f"{key}:{kind_}{'?' if nullable else ''}" for key, kind_, nullable in shape)
    header = (f"[TSV of a JSON array of {len(rows)} objects{where}; columns: {names}; ? = empty cell is null, json = inline JSON, "
              f"num = JSON number; original JSON: {saved}]")
    body = ["\t".join(key for key, _, _ in shape)] + ["\t".join(cell(row[key], kind_) for key, kind_, _ in shape) for row in rows]
    nested = sum(len(cell(row[key], kind_)) for row in rows for key, kind_, _ in shape if kind_ == "json")
    if sum(1 for _, kind_, _ in shape if kind_ == "json") * 3 > len(shape) or nested > JSON_SHARE * sum(len(line) for line in body[1:]):
        return None  # objects mostly nested: not the flat table the TSV is for
    out = header + "\n" + "\n".join(body)
    if len(out) > len(text) * (1 - min_gain):
        return None
    try:
        same = decode(out) == data
    except (ValueError, IndexError):
        same = False
    return out if same else None

def decode(text: str) -> object:
    """The JSON a TSV of encode() came from (the round trip)."""
    header, _, rest = text.partition("\n")
    match = HEADER.match(header)
    if not match:
        raise ValueError("not a TSV of codemode")
    shape = [(name.rstrip("?").split(":", 1)[0], name.rstrip("?").split(":", 1)[1], name.endswith("?")) for name in match.group(3).split(" ")]
    lines = rest.split("\n")
    rows = []
    for line in lines[1:int(match.group(1)) + 1]:
        cells = line.split("\t")
        if len(cells) != len(shape):
            raise ValueError("a row without every column")
        rows.append({key: read_cell(value, found, nullable) for (key, found, nullable), value in zip(shape, cells)})
    return {match.group(2): rows} if match.group(2) else rows
