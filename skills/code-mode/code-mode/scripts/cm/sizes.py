"""The real size of the results of each tool, learned call after call (by the engine and by the Claude Code hook).

One short line is appended per call ("server.tool<TAB>chars", then "<TAB>m" when the result held an image or a sound);
the lines are folded into sizes.json when the log grows. search shows the average next to each tool, so the choice
between a direct call and code rests on measured numbers. An image counts as what the model pays to see it (about one
token per 28 x 28 pixels, read from the size of the image), never as the length of its base64 text.
"""
from __future__ import annotations

import base64
import binascii
import math
import os
import struct

from .paths import CHARS_PER_TOKEN, home, read_json, write_json

FOLD_OVER = 200000  # bytes of sizes.log before it is folded into sizes.json
IMAGE_PATCH = 28  # pixels of the side of one image token of the model
IMAGE_EDGE = 2576  # longest side the model takes: a bigger image is scaled down first
IMAGE_PIXELS = 3750000  # largest area the model takes
IMAGE_MAX_TOKENS = 4784  # what the largest image costs
IMAGE_UNKNOWN = 1600  # tokens of an image whose size cannot be read
AUDIO_TOKENS = 10  # the model gets no sound, only a mention of it
HEAD_CHARS = 262144  # base64 characters decoded to find the size (a JPEG may put it after its metadata)
SOF = {0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7, 0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF}  # JPEG frames, which hold the size

def record(full: str, chars: int, media: bool = False) -> None:
    """Note the size of one result of server.tool (media: it held an image or a sound, counted as the model pays)."""
    try:
        with open(home() / "sizes.log", "a", encoding="utf-8") as file:
            file.write(f"{full}\t{int(chars)}" + ("\tm" if media else "") + "\n")
    except OSError:
        pass  # a statistic is never worth failing a call

def load() -> dict[str, dict]:
    """server.tool -> {"n": calls, "sum": chars, "max": chars}, the log folded in when it is big."""
    path, log = home() / "sizes.json", home() / "sizes.log"
    known = read_json(path, {})
    known = known if isinstance(known, dict) else {}
    try:
        with open(log, "r", encoding="utf-8") as file:
            lines = file.read().splitlines()
    except OSError:
        return known
    for line in lines:
        full, _, rest = line.partition("\t")
        chars, _, flag = rest.partition("\t")
        if not full or not chars.isdigit():
            continue
        entry = known.setdefault(full, {"n": 0, "sum": 0, "max": 0})
        if flag == "m" and not entry.get("media"):  # before 1.2.1 the base64 text of the media was counted: forgotten
            entry.update({"n": 0, "sum": 0, "max": 0, "media": True})
        entry["n"] += 1
        entry["sum"] += int(chars)
        entry["max"] = max(entry["max"], int(chars))
    try:
        if os.path.getsize(log) > FOLD_OVER:
            write_json(path, known)
            with open(log, "w", encoding="utf-8"):
                pass  # emptied: its lines now live in sizes.json
    except OSError:
        pass  # folded at a next call
    return known

def average(known: dict[str, dict], full: str) -> int:
    """The average size in characters of the results of a tool, 0 when it was never measured."""
    entry = known.get(full)
    return int(entry["sum"] / entry["n"]) if entry and entry.get("n") else 0

def media_chars(part: dict) -> int:
    """What one media part of a result (an image or a sound, MCP or API shape) costs the model, in characters."""
    if part.get("type") != "image":
        return int(AUDIO_TOKENS * CHARS_PER_TOKEN)
    source = part.get("source")
    source = source if isinstance(source, dict) else {}
    size = image_size(str(part.get("data") or source.get("data") or ""))
    return int((image_tokens(*size) if size else IMAGE_UNKNOWN) * CHARS_PER_TOKEN)

def image_tokens(width: int, height: int) -> int:
    """The tokens the model pays to see an image of that size, scaled down to its limits first."""
    if width <= 0 or height <= 0:
        return IMAGE_UNKNOWN
    scale = min(1.0, IMAGE_EDGE / max(width, height), math.sqrt(IMAGE_PIXELS / (width * height)))
    columns, rows = max(1, round(width * scale)), max(1, round(height * scale))
    return min(IMAGE_MAX_TOKENS, -(-columns // IMAGE_PATCH) * -(-rows // IMAGE_PATCH))

def image_size(data: str) -> tuple[int, int] | None:
    """Width and height of a base64 PNG, JPEG, GIF or WebP image, read from its first bytes; None when unknown."""
    if data.startswith("data:"):
        data = data.partition(",")[2]
    head = "".join(data[:HEAD_CHARS + 4096].split())[:HEAD_CHARS]
    try:
        blob = base64.b64decode(head[:len(head) - len(head) % 4])
        if blob[:8] == b"\x89PNG\r\n\x1a\n" and blob[12:16] == b"IHDR":
            return struct.unpack(">II", blob[16:24])
        if blob[:6] in (b"GIF87a", b"GIF89a"):
            return struct.unpack("<HH", blob[6:10])
        if blob[:4] == b"RIFF" and blob[8:12] == b"WEBP":
            return webp_size(blob)
        if blob[:2] == b"\xff\xd8":
            return jpeg_size(blob)
    except (binascii.Error, ValueError, struct.error):
        return None
    return None

def webp_size(blob: bytes) -> tuple[int, int] | None:
    """Width and height of a WebP image: extended, lossless or lossy."""
    chunk = blob[12:16]
    if chunk == b"VP8X" and len(blob) >= 30:
        return 1 + int.from_bytes(blob[24:27], "little"), 1 + int.from_bytes(blob[27:30], "little")
    if chunk == b"VP8L" and blob[20:21] == b"\x2f" and len(blob) >= 25:
        bits = int.from_bytes(blob[21:25], "little")
        return 1 + (bits & 0x3FFF), 1 + ((bits >> 14) & 0x3FFF)
    if chunk == b"VP8 " and blob[23:26] == b"\x9d\x01\x2a":
        width, height = struct.unpack("<HH", blob[26:30])
        return width & 0x3FFF, height & 0x3FFF
    return None

def jpeg_size(blob: bytes) -> tuple[int, int] | None:
    """Width and height of a JPEG image: its segments walked up to the frame header."""
    at = 2
    while at + 9 <= len(blob):
        if blob[at] != 0xFF:
            return None  # not a segment: the data is not what it claims
        marker = blob[at + 1]
        if marker == 0xFF:  # a fill byte before a marker
            at += 1
        elif marker == 0x01 or 0xD0 <= marker <= 0xD8:  # the markers without a length
            at += 2
        elif marker in SOF:
            height, width = struct.unpack(">HH", blob[at + 5:at + 9])
            return width, height
        else:
            at += 2 + int.from_bytes(blob[at + 2:at + 4], "big")
    return None
