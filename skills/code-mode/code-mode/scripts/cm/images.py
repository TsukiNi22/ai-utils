"""Images read by the model, downscaled (hook flag `images`: PostToolUse on Read, PreToolUse on Read for `#full`).

An image costs ceil(w/28) x ceil(h/28) + 3 tokens; at 1,024 px wide a 1792x1008 screenshot costs 780 tokens instead of
2,307 (-66%, every answer of the compression study kept). Format, JPEG / WebP quality and grayscale change nothing:
only the size counts. The Read result is replaced after the read (the permission of the file is the one of the read
itself; a PreToolUse redirect to a cached copy would need a permission on the cache instead), the copies cached by path,
date, size and width. Wider than `images.max_width` only, the ratio kept. `Read <file>#full` gives the image as it is;
`CODEMODE_IMAGE_MAX=0` in the environment of Claude Code turns it off for a session (another number: that width).
Pillow does the resize, else ImageMagick (`magick` / `convert`); without them the image is left as it is.
"""
from __future__ import annotations

import base64
import hashlib
import io
import os
import shutil
import subprocess
import time
from pathlib import Path

from .paths import sub
from .sizes import image_size, image_tokens

EXTENSIONS = (".png", ".jpg", ".jpeg", ".webp", ".gif")
FULL = "#full"  # a Read of <file>#full gets the image as it is
FULL_WINDOW = 120.0  # seconds a #full asked in PreToolUse is waited for by the PostToolUse of the same read
SAVED = {"image/png": "PNG", "image/jpeg": "JPEG", "image/webp": "WEBP"}  # a GIF comes back as a PNG of its first frame

def max_width(config: dict) -> int:
    """The width an image is brought down to (0 = off): the environment of the session, else the config."""
    given = os.environ.get("CODEMODE_IMAGE_MAX", "").strip()
    if given.isdigit():
        return int(given)
    settings = config.get("images")
    return int(settings.get("max_width") or 0) if isinstance(settings, dict) else 0

def wants_full(path: str) -> str:
    """The marker file of a #full read of this path."""
    return str(sub("run") / f"full-{hashlib.sha1(path.encode('utf-8')).hexdigest()[:16]}")

def pre(event: dict) -> dict:
    """PreToolUse on Read: `<file>#full` read as `<file>`, and remembered so that the result is left whole."""
    given = event.get("tool_input")
    if not isinstance(given, dict):
        return {}
    path = str(given.get("file_path") or "")
    if not path.endswith(FULL) or not path[:-len(FULL)].lower().endswith(EXTENSIONS):
        return {}
    clean = path[:-len(FULL)]
    Path(wants_full(clean)).write_text(str(time.time()), encoding="utf-8")
    return {"updatedInput": {**given, "file_path": clean}}

def full_asked(path: str) -> bool:
    """Whether a #full read of this path was asked just before (the marker is used once)."""
    marker = Path(wants_full(path))
    try:
        asked = float(marker.read_text(encoding="utf-8") or 0)
        marker.unlink()
    except (OSError, ValueError):
        return False
    return time.time() - asked < FULL_WINDOW

def resized(blob: bytes, mime: str, width: int, height: int, limit: int, source: str) -> tuple[bytes, str] | None:
    """The image brought down to `limit` px wide (ratio kept), in its format (a GIF as PNG); None without a tool."""
    target = (limit, max(1, round(height * limit / width)))
    form = SAVED.get(mime, "PNG")
    try:
        from PIL import Image  # optional: the standard library cannot resize an image
        with Image.open(io.BytesIO(blob)) as image:
            image.seek(0)
            small = image.convert("RGBA" if image.mode in ("P", "LA", "RGBA") or "transparency" in image.info else "RGB").resize(target, getattr(getattr(Image, "Resampling", Image), "LANCZOS"))
            if form == "JPEG":
                small = small.convert("RGB")
            out = io.BytesIO()
            small.save(out, form, **({"quality": 90} if form in ("JPEG", "WEBP") else {}))
            return out.getvalue(), f"image/{form.lower()}"
    except ImportError:
        pass  # no Pillow: ImageMagick below
    except (OSError, ValueError):
        return None
    tool = shutil.which("magick") or shutil.which("convert")
    if not tool or not Path(source).is_file():
        return None
    try:
        done = subprocess.run([tool, f"{source}[0]", "-resize", f"{target[0]}x{target[1]}!", f"{form.lower()}:-"], capture_output=True, timeout=20,
                              check=False)
    except (OSError, subprocess.TimeoutExpired):
        return None
    return (done.stdout, f"image/{form.lower()}") if done.returncode == 0 and done.stdout else None

def cached(path: str, limit: int) -> Path | None:
    """Where the copy of this image at this width is kept (named by path, date, size and width); None if unreadable."""
    try:
        stat = os.stat(path)
    except OSError:
        return None
    key = hashlib.sha1(f"{path}\0{stat.st_mtime_ns}\0{stat.st_size}\0{limit}".encode("utf-8")).hexdigest()[:24]
    return sub("images") / f"{key}.img"

def prune(keep: int) -> None:
    try:
        files = sorted(sub("images").glob("*.img"), key=lambda item: item.stat().st_mtime)
    except OSError:
        return
    for old in files[:-keep] if keep > 0 else []:
        try:
            old.unlink()
        except OSError:
            pass  # removed at the same time by another hook

def post(event: dict, config: dict) -> tuple[dict, int]:
    """PostToolUse on Read: an image wider than the limit replaced by its downscaled copy; the tokens saved."""
    response = event.get("tool_response")
    given = event.get("tool_input")
    path = str(given.get("file_path") or "") if isinstance(given, dict) else ""
    if not isinstance(response, dict) or response.get("type") != "image":
        return {}, 0
    data = response.get("file")
    limit = max_width(config)
    if not isinstance(data, dict) or not isinstance(data.get("base64"), str) or limit <= 0 or full_asked(path):
        return {}, 0
    size = image_size(data["base64"])
    if not size or size[0] <= limit:
        return {}, 0
    width, height = size
    keep = cached(path, limit)
    mime = str(data.get("type") or "image/png")
    small: tuple[bytes, str] | None = None
    if keep and keep.is_file():
        blob = keep.read_bytes()
        small = (blob[blob.index(b"\n") + 1:], blob[:blob.index(b"\n")].decode("ascii")) if b"\n" in blob[:40] else None
    if small is None:
        small = resized(base64.b64decode(data["base64"]), mime, width, height, limit, path)
        if small is None:
            return {}, 0
        if keep:
            keep.write_bytes(small[1].encode("ascii") + b"\n" + small[0])
            settings = config.get("images")
            prune(int(settings.get("keep_files") or 300) if isinstance(settings, dict) else 300)
    new_height = max(1, round(height * limit / width))
    given_dimensions = data.get("dimensions")
    dimensions: dict = given_dimensions if isinstance(given_dimensions, dict) else {}
    file = {**data, "base64": base64.b64encode(small[0]).decode("ascii"), "type": small[1],
            "dimensions": {**dimensions, "originalWidth": dimensions.get("originalWidth", width), "originalHeight": dimensions.get("originalHeight", height),
                           "displayWidth": limit, "displayHeight": new_height}}
    note = (f"[codemode: image downscaled {width}x{height} -> {limit}x{new_height} (x{width / limit:.2f} for the original pixel coordinates); "
            f"Read {path}{FULL} for the full size]")
    saved = image_tokens(width, height) - image_tokens(limit, new_height)
    return {"updatedToolOutput": {**response, "file": file}, "additionalContext": note}, saved
