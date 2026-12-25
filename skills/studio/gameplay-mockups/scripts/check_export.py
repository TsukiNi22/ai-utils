#!/usr/bin/env python3
"""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""

 ██╗  ██╗ █████╗ ██████╗ ████████╗ █████╗ ███╗   ██╗██╗ █████╗
 ╚██╗██╔╝██╔══██╗██╔══██╗╚══██╔══╝██╔══██╗████╗  ██║██║██╔══██╗
  ╚███╔╝ ███████║██████╔╝   ██║   ███████║██╔██╗ ██║██║███████║
  ██╔██╗ ██╔══██║██╔══██╗   ██║   ██╔══██║██║╚██╗██║██║██╔══██║
 ██╔╝ ██╗██║  ██║██║  ██║   ██║   ██║  ██║██║ ╚████║██║██║  ██║
 ╚═╝  ╚═╝╚═╝  ╚═╝╚═╝  ╚═╝   ╚═╝   ╚═╝  ╚═╝╚═╝  ╚═══╝╚═╝╚═╝  ╚═╝

Edition:
##  24/12/2026 by MaxPeix

File Name:
##  check_export.py

File Description:
##  Checks exported files: the exact size of each format of formats.js (read from the file name), alpha where the kind
##  asks for it, valid self-contained SVG (no text element, no outside link), and small icons that are not empty.
##  One line per problem, then a summary; exit 1 when something is wrong
"""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
import argparse # Used for ArgumentParser
import pathlib # Used for Path
import re # Used for findall, search
import struct # Used for unpack
import sys # Used for exit
import xml.etree.ElementTree as ElementTree # Used for fromstring

HERE = pathlib.Path(__file__).resolve().parent

def template_file(name: str) -> pathlib.Path:
    """A file of the templates: in ../templates/ (the skill), else beside the scripts (a copied game folder)."""
    places = (HERE.parent / "templates", HERE)
    for place in places:
        if (place / name).is_file():
            return place / name
    raise SystemExit(f"{name} not found: neither in {places[0]} nor in {places[1]}")

def format_sizes() -> dict[str, tuple[int, int]]:
    """name -> (width, height) of every entry of the KINDS table of formats.js."""
    found = re.findall(r"^\s+(\w+):\[(\d+),(\d+),", template_file("formats.js").read_text(encoding="utf-8"), re.M)
    return {name: (int(w), int(h)) for name, w, h in found}

def png_header(path: pathlib.Path) -> tuple[int, int, bool]:
    """(width, height, has an alpha channel) from the PNG header."""
    head = path.read_bytes()[:33]
    if head[:8] != b"\x89PNG\r\n\x1a\n":
        raise ValueError("not a PNG")
    width, height = struct.unpack(">II", head[16:24])
    return width, height, head[25] in (4, 6)

def check_png(path: pathlib.Path, sizes: dict[str, tuple[int, int]]) -> list[str]:
    """Size from the format in the name, alpha and visibility for logos, icons and assets."""
    try:
        width, height, alpha = png_header(path)
    except (ValueError, struct.error) as err:
        return [str(err)]
    out = []
    # the longest format name in the file name: banner_steam_small before banner_steam
    name = max((n for n in sizes if re.search(rf"(^|_){n}(_|$)", path.stem)), key=len, default=None)
    if name and (width, height) != sizes[name]:
        out.append(f"{width}x{height}, {name} is {sizes[name][0]}x{sizes[name][1]}")
    icon = re.match(r"icon_(\d+)$", path.stem)
    if icon and (width, height) != (int(icon[1]), int(icon[1])):
        out.append(f"{width}x{height}, expected {icon[1]}x{icon[1]}")
    cut_out = name == "asset" or bool(icon) or re.match(r"(horizontal|stacked|wordmark|icon)_(light|dark|black|white)$", path.stem)
    if not cut_out:
        return out
    if not alpha:
        return out + ["no alpha channel"]
    try:
        from PIL import Image # pylint: disable=import-outside-toplevel
    except ImportError:
        return out
    with Image.open(path) as img:
        low, high = img.convert("RGBA").getchannel("A").getextrema()
    if high < 128:
        out.append("empty (nothing opaque)")
    elif low > 0:
        out.append("no transparent pixel")
    return out

def check_svg(path: pathlib.Path) -> list[str]:
    """Parses, has a viewBox and paths, needs no font and no outside file."""
    text = path.read_text(encoding="utf-8")
    try:
        root = ElementTree.fromstring(text)
    except ElementTree.ParseError as err:
        return [f"invalid XML: {err}"]
    tags = [el.tag.split("}")[-1] for el in root.iter()]
    out = []
    if "viewBox" not in root.attrib:
        out.append("no viewBox")
    if "path" not in tags:
        out.append("no path")
    if {"text", "image", "script", "foreignObject"} & set(tags):
        out.append("holds text, image or script elements")
    if re.search(r"(href|url\()\s*=?\s*[\"']?https?:", text):
        out.append("links outside")
    return out

def main() -> int:
    """Checks every PNG and SVG of the paths."""
    parser = argparse.ArgumentParser(description="Checks exported logos, icons, banners and posters.")
    parser.add_argument("paths", nargs="+", help="files or folders (read with their sub-folders)")
    args = parser.parse_args()
    sizes, count, bad = format_sizes(), 0, 0
    for given in map(pathlib.Path, args.paths):
        if not given.exists():
            print(f"{given}: missing")
            bad += 1
            continue
        for path in sorted(given.rglob("*")) if given.is_dir() else [given]:
            if path.suffix.lower() not in (".png", ".svg"):
                continue
            problems = check_svg(path) if path.suffix.lower() == ".svg" else check_png(path, sizes)
            count += 1
            bad += bool(problems)
            for problem in problems:
                print(f"{path}: {problem}")
    print(f"{count} files checked, {bad} with problems")
    return 1 if bad or not count else 0

if __name__ == "__main__":
    sys.exit(main())
