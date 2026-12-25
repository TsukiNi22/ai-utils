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
##  logo.py

File Description:
##  Makes a logo (emblem + lettering drawn from the outlines of a free font) in every variant: horizontal, stacked, icon,
##  wordmark, on light, on dark, one colour; clean SVG and transparent PNG when flat, 3D (the engine), forged, painted, drawn
##  (PNG: painted by the oil of media.js, drawn by strokes); 512 to 16 px icons and brand.js, the lockup that formats.js writes on banners and posters
"""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
from __future__ import annotations # Used for the Playwright type hints without importing it
import argparse # Used for ArgumentParser
import base64 # Used for b64decode
import json # Used for dumps
import math # Used for hypot, cos, sin, pi
import os # Used for environ
import pathlib # Used for Path
import re # Used for findall
import shutil # Used for copy, which
import subprocess # Used for run
import sys # Used for exit, stderr
import tempfile # Used for TemporaryDirectory
import typing # Used for TYPE_CHECKING
import unicodedata # Used for normalize

if typing.TYPE_CHECKING:
    from playwright.sync_api import Page

# fonts under a free licence only: family -> (fontconfig pattern, weight of a variable font, licence)
FONTS = {
    "anton": ("Anton", 400, "SIL OFL 1.1"),
    "montserrat": ("Montserrat:weight=extrabold", 800, "SIL OFL 1.1"),
    "playfair": ("Playfair Display:weight=bold", 700, "SIL OFL 1.1"),
    "comfortaa": ("Comfortaa:weight=bold", 700, "SIL OFL 1.1"),
    "inter": ("Inter:weight=extrabold", 800, "SIL OFL 1.1"),
    "mono": ("JetBrains Mono:weight=extrabold", 800, "SIL OFL 1.1"),
}

# emblems in a 100 x 100 box, absolute M L C Z only; [role, path]: a = primary, b = secondary (drawn over), holes by evenodd
EMBLEMS = {
    # a forge mouth: the flame and the anvil are cut out of one arch (negative space in one colour)
    "forge": [["a", "M10 96L10 46C10 20 28 4 50 4C72 4 90 20 90 46L90 96Z"],
              ["g", "M53 12C54 25 68 31 68 43C68 51 60 56 50 56C40 56 33 51 33 43C33 37 37 33 41 29C41 36 44 39 49 40C45 30 46 20 53 12Z"],
              ["b", "M19 62.5L81 62.5L81 72.5C71 73.5 64 76.5 62 80.5L62 83.5L71 87.5L71 93.5L29 93.5L29 87.5L38 83.5L38 80.5C35 73.5 27 71.5 19 62.5Z"]],
    "peak": [["a", "M2 90L38 22L55 52L66 36L98 90Z"], ["b", "M38 22L50 44L43 41L38 50L32 40L27 43Z"]],
    "shard": [["a", "M50 2L82 34L50 98L18 34Z"], ["b", "M50 2L62 36L50 98L38 36Z"]],
    "orbit": [["a", "M50 20C67 20 80 33 80 50C80 67 67 80 50 80C33 80 20 67 20 50C20 33 33 20 50 20Z"],
              ["b", "M6 66C2 58 22 45 50 36C76 28 96 28 96 36C96 40 90 44 84 48L82 42C86 39 86 37 82 37C76 37 66 39 52 43C28 51 10 61 14 65C16 68 24 67 34 65L34 71C20 74 9 73 6 66Z"]],
    "bolt": [["a", "M50 2L93 26L93 74L50 98L7 74L7 26Z"], ["b", "M58 14L26 55L46 55L40 86L74 43L53 43Z"]],
    "leaf": [["a", "M90 8C92 52 74 88 38 88C26 88 18 82 14 74C10 40 40 10 90 8Z"], ["b", "M8 96L14 86C30 62 48 44 70 30C52 50 34 70 20 94Z"]],
    "wave": [["a", "M2 62C14 30 40 14 64 22C80 28 86 42 80 52C74 60 60 56 62 46C56 40 40 46 40 62C40 76 54 86 70 82C82 79 92 70 98 58C96 80 76 96 52 96C28 96 6 82 2 62Z"],
             ["b", "M70 6C78 6 84 12 84 20C84 12 90 6 98 6C90 6 84 12 84 20C84 12 78 6 70 6Z"]],
    "crown": [["a", "M6 30L30 52L50 14L70 52L94 30L84 82L16 82Z"], ["b", "M16 88L84 88L84 97L16 97Z"]],
}
ROLES = ("a", "b", "g", "t", "s") # emblem primary / secondary / opening that glows when forged, title, sub title

FONT_FILES = (".ttf", ".otf", ".woff", ".woff2")

def font_file(name: str) -> tuple[str, int, str]:
    """The file of a font of FONTS (fontconfig), its weight and licence."""
    if name.lower().endswith(FONT_FILES):
        path = pathlib.Path(name).expanduser().resolve()
        if not path.is_file():
            raise SystemExit(f"font file '{path}' not found: give the path of your ttf, otf, woff or woff2")
        return str(path), 700, "yours: check that its licence allows a logo"
    if name not in FONTS:
        raise SystemExit(f"unknown font '{name}': write one of {' '.join(FONTS)}, or the path of a font file ({' '.join(FONT_FILES)})")
    pattern, weight, licence = FONTS[name]
    out = subprocess.run(["fc-match", "-f", "%{family}|%{file}", pattern], capture_output=True, text=True, check=True).stdout
    family, path = out.split("|", 1)
    if pattern.split(":")[0].lower() not in family.lower():
        raise SystemExit(f"font '{pattern.split(':')[0]}' is not installed (fontconfig gives {family}): pick another of {' '.join(FONTS)}")
    return path, weight, licence

# ---------- paths: [[(x, y), ...], ...] closed contours in the units of the lockup ----------
def parse_path(d: str, steps: int = 14) -> list[list[tuple[float, float]]]:
    """Flattens an absolute M L C Q Z path into contours."""
    contours, cur, pen = [], [], (0.0, 0.0)
    for cmd, args in re.findall(r"([MLCQZ])([^MLCQZ]*)", d):
        v = [float(x) for x in re.findall(r"-?\d+(?:\.\d+)?", args)]
        if cmd == "Z":
            if len(cur) > 2:
                contours.append(cur[:-1] if math.dist(cur[0], cur[-1]) < 1e-6 else cur)
            cur = []
            continue
        n = {"M": 2, "L": 2, "Q": 4, "C": 6}[cmd]
        for i in range(0, len(v), n):
            p = [(v[i + j], v[i + j + 1]) for j in range(0, n, 2)]
            if cmd in "ML":
                cur = [p[0]] if cmd == "M" else cur + [p[0]]
            else:
                pts = [pen] + p
                for s in range(1, steps + 1):
                    cur.append(bezier(pts, s / steps))
            pen = p[-1]
    return contours

def bezier(pts: list[tuple[float, float]], t: float) -> tuple[float, float]:
    """De Casteljau."""
    while len(pts) > 1:
        pts = [(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) for a, b in zip(pts, pts[1:])]
    return pts[0]

def clip_half(contour: list[tuple[float, float]], line: tuple[float, float, float], side: int) -> list[tuple[float, float]]:
    """Sutherland-Hodgman against the line a*x + b*y = c, keeping the side of the sign."""
    a, b, c = line
    out = []
    for p, q in zip(contour, contour[1:] + contour[:1]):
        dp, dq = side * (a * p[0] + b * p[1] - c), side * (a * q[0] + b * q[1] - c)
        if dp >= 0:
            out.append(p)
        if (dp >= 0) != (dq >= 0):
            k = dp / (dp - dq)
            out.append((p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k))
    return out

def to_d(contours: list[list[tuple[float, float]]]) -> str:
    """Contours back to path data."""
    return "".join("M" + "L".join(f"{x:.2f} {y:.2f}" for x, y in c) + "Z" for c in contours if len(c) > 2)

def moved(d: str, k: float, dx: float, dy: float) -> str:
    """A path scaled by k then translated (every number pair of M L C Q)."""
    def pair(m: re.Match[str]) -> str:
        return f"{float(m.group(1)) * k + dx:.2f} {float(m.group(2)) * k + dy:.2f}"
    return re.sub(r"(-?\d+(?:\.\d+)?)[ ,]+(-?\d+(?:\.\d+)?)", pair, d)

# ---------- kerning: the pairs of the GPOS table (or of the old kern table) ----------
def kerning(tt: object) -> typing.Callable[[str, str], int]:
    """(left glyph, right glyph) -> adjustment of the advance, in font units."""
    subtables = []
    if "GPOS" in tt and tt["GPOS"].table.FeatureList and tt["GPOS"].table.LookupList:
        table = tt["GPOS"].table
        used = sorted({i for f in table.FeatureList.FeatureRecord if f.FeatureTag == "kern" for i in f.Feature.LookupListIndex})
        for index in used:
            lookup = table.LookupList.Lookup[index]
            for sub in lookup.SubTable:
                kind = lookup.LookupType
                if kind == 9:
                    kind, sub = sub.ExtensionLookupType, sub.ExtSubTable
                if kind == 2:
                    subtables.append((index, sub))
    old = tt["kern"].kernTables[0].kernTable if "kern" in tt else {}

    def value(sub: object, left: str, right: str) -> int | None:
        if left not in sub.Coverage.glyphs:
            return None
        if sub.Format == 1:
            for record in sub.PairSet[sub.Coverage.glyphs.index(left)].PairValueRecord:
                if record.SecondGlyph == right:
                    return getattr(record.Value1, "XAdvance", 0) if record.Value1 else 0
            return None
        first, second = sub.ClassDef1.classDefs.get(left, 0), sub.ClassDef2.classDefs.get(right, 0)
        record = sub.Class1Record[first].Class2Record[second]
        return getattr(record.Value1, "XAdvance", 0) if record.Value1 else 0

    def pair(left: str, right: str) -> int:
        total, done = 0, set()
        for index, sub in subtables:
            found = None if index in done else value(sub, left, right)
            if found is not None: # the first subtable of a lookup that knows the pair wins
                total += found
                done.add(index)
        return total if subtables else old.get((left, right), 0)

    return pair

# ---------- lettering: the outlines of the font, spaced, slanted and cut ----------
def lettering(text: str, font: str, height: float, track: float, slant: float = 0.0) -> tuple[str, float]:
    """Path data of a line, capitals of the given height on the baseline y = height; returns (d, width)."""
    # pylint: disable=import-outside-toplevel
    from fontTools.pens.svgPathPen import SVGPathPen
    from fontTools.pens.transformPen import TransformPen
    from fontTools.ttLib import TTFont

    path, weight, _ = font_file(font)
    tt = TTFont(path, fontNumber=0)
    glyphs = tt.getGlyphSet(location={"wght": weight}) if "fvar" in tt else tt.getGlyphSet()
    cmap = tt.getBestCmap()
    cap = getattr(tt["OS/2"], "sCapHeight", 0) or tt["head"].unitsPerEm * 0.7
    k, x, parts, pair, last = height / cap, 0.0, [], kerning(tt), None
    for ch in unicodedata.normalize("NFC", text):
        name = cmap.get(ord(ch))
        if name is None:
            raise SystemExit(f"the font '{font}' has no glyph for '{ch}': pick another --font or change the word")
        if last:
            x += pair(last, name) * k
        last = name
        pen = SVGPathPen(glyphs, ntos=lambda v: f"{v:.2f}")
        # y up in the font, y down in SVG; the slant leans the top to the right
        glyphs[name].draw(TransformPen(pen, (k, 0, slant * k, -k, x, height)))
        parts.append(pen.getCommands())
        x += glyphs[name].width * k + track * height
    return expand("".join(parts)), max(x - track * height, 1.0)

def expand(d: str) -> str:
    """SVGPathPen writes H, V and implicit repeats: back to absolute M L C Q Z, one command per segment."""
    out, pen, start, cmd = [], (0.0, 0.0), (0.0, 0.0), ""
    for token, args in re.findall(r"([MLHVCQZ ])([^MLHVCQZ ]*(?: (?![MLHVCQZ])[^MLHVCQZ ]*)*)", d):
        if token != " ":
            cmd = token
        v = [float(x) for x in re.findall(r"-?\d+(?:\.\d+)?", args)]
        if cmd == "Z":
            out.append("Z")
            pen = start
            continue
        n = {"M": 2, "L": 2, "H": 1, "V": 1, "Q": 4, "C": 6}[cmd]
        for i in range(0, len(v), n):
            s = v[i:i + n]
            c = cmd
            if c == "H":
                c, s = "L", [s[0], pen[1]]
            elif c == "V":
                c, s = "L", [pen[0], s[0]]
            elif c == "M" and i:
                c = "L"
            out.append(c + " ".join(f"{x:.2f}" for x in s))
            pen = (s[-2], s[-1])
            if c == "M":
                start = pen
    return "".join(out)

def cut_lettering(d: str, height: float, gap: float, at: float, tilt: float) -> list[list[str]]:
    """The designed cut: a slanted slice through the letters, the lower piece in the colour of the emblem."""
    contours = parse_path(d, 10)
    xs = [p[0] for c in contours for p in c]
    mid, y = (min(xs) + max(xs)) / 2, height * at
    line = lambda off: (tilt, 1.0, y + off + tilt * mid) # y = y0 + off - tilt * (x - mid)
    top = [clip_half(c, line(-gap * height / 2), -1) for c in contours]
    low = [clip_half(c, line(gap * height / 2), 1) for c in contours]
    return [["t", to_d(top)], ["a", to_d(low)]]

# ---------- lockups ----------
def bounds(layers: list[list[str]]) -> tuple[float, float, float, float]:
    """Box of the paths."""
    pts = [p for _, d in layers for c in parse_path(d, 8) for p in c]
    return min(p[0] for p in pts), min(p[1] for p in pts), max(p[0] for p in pts), max(p[1] for p in pts)

def framed(layers: list[list[str]], pad: float) -> dict[str, object]:
    """Moves the layers to the origin with a margin: {w, h, layers}."""
    x0, y0, x1, y1 = bounds(layers)
    return {"w": round(x1 - x0 + 2 * pad, 2), "h": round(y1 - y0 + 2 * pad, 2),
            "layers": [[role, moved(d, 1.0, pad - x0, pad - y0)] for role, d in layers]}

def lockups(args: argparse.Namespace) -> dict[str, dict[str, object]]:
    """The four arrangements, each {w, h, layers: [[role, d]]}; emblem 100 high."""
    emblem = [[role, d] for role, d in EMBLEMS[args.emblem]]
    name = args.name.upper() if args.caps else args.name
    ember = [] # the forge emblem shares the slanted cut of the lettering, between the flame and the anvil
    if args.cut > 0 and args.emblem == "forge":
        arch = cut_lettering(emblem[0][1], 100.0, 0.032, 0.585, 0.05)
        emblem = [["a", d] for _, d in arch] + emblem[1:]
        ember = [["m", "M10 58.9L90 54.9L90 58.1L10 62.1Z"]] # the slit itself: it glows on forged metal
    d, width = lettering(name, args.font, 100.0, args.track, args.slant)
    word = cut_lettering(d, 100.0, args.cut, 0.64, 0.05) if args.cut > 0 else [["t", d]]
    sub = lettering(args.tagline.upper(), args.sub_font, 20.0, 0.32) if args.tagline else None

    def place(layers: list[list[str]], k: float, dx: float, dy: float) -> list[list[str]]:
        return [[role, moved(p, k, dx, dy)] for role, p in layers]

    def title(x: float, y: float, h: float, centred: bool) -> list[list[str]]:
        k = h / 100.0
        out = place(word, k, x - (width * k / 2 if centred else 0), y)
        whole = place([["x", d]], k, x - (width * k / 2 if centred else 0), y) # the uncut title: what glows in the cut
        if sub:
            # sized and placed on the ink, never wider than the title
            sx0, _, sx1, _ = bounds([["s", sub[0]]])
            wx0, _, wx1, _ = bounds(whole)
            sk = min(1.0, (wx1 - wx0) * 0.94 / (sx1 - sx0), h * 0.0042 + 0.55)
            left = (wx0 + wx1 - (sx1 - sx0) * sk) / 2 if centred else wx0
            out += place([["s", sub[0]]], sk, left - sx0 * sk, y + h + h * 0.22)
        return out + whole

    block = 100.0 if not sub else 100.0 * 0.66 + 100.0 * 0.66 * 0.22 + 20.0
    th = 62.0 if not sub else 66.0
    horizontal = place(emblem + ember, 1.0, 0, 0) + title(124, (100 - (th if not sub else block)) / 2, th, False)
    stacked = place(emblem + ember, 1.6, -80, 0) + title(0, 190, 84, True)
    out = {"horizontal": framed(horizontal, 10), "stacked": framed(stacked, 14), "wordmark": framed(title(0, 0, 100, False), 10),
           "icon": framed(emblem + ember, 4)}
    for lock in out.values():
        lock["full"] = "".join(p for role, p in lock["layers"] if role == "x")
        lock["ember"] = "".join(p for role, p in lock["layers"] if role == "m")
        lock["layers"] = [[role, p] for role, p in lock["layers"] if role not in "xm"]
    return out

def palettes(args: argparse.Namespace) -> dict[str, dict[str, str]]:
    """Colours per role for each background: on light, on dark, one colour."""
    a, b = args.colors.split(",")
    return {
        "light": {"a": a, "b": b, "g": b, "t": args.ink, "s": args.ink},
        "dark": {"a": a, "b": b, "g": b, "t": args.paper, "s": args.paper},
        "black": {r: "#111114" for r in ROLES},
        "white": {r: "#ffffff" for r in ROLES},
    }

def svg(lock: dict, colors: dict[str, str], title: str, mono: bool) -> str:
    """A flat lockup as a standalone SVG; in one colour the second emblem layer is cut out of the first (evenodd)."""
    layers = lock["layers"]
    if mono: # one colour: merge the emblem layers so the secondary shape reads as a hole
        emblem = "".join(d for role, d in layers if role in "abg")
        layers = ([["a", emblem]] if emblem else []) + [[r, d] for r, d in layers if r not in "abg"]
    body = "\n".join(f'  <path fill="{colors[role]}" fill-rule="{"evenodd" if mono and role == "a" else "nonzero"}" d="{d}"/>' for role, d in layers)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {lock["w"]} {lock["h"]}" width="{lock["w"]}" height="{lock["h"]}">\n'
            f"  <title>{title}</title>\n{body}\n</svg>\n")

# ---------- raster: flat through the SVG, drawn pixel by pixel on a canvas ----------
STROKES_JS = """
async ([lock, colors, w, seed]) => {
  const k = w / lock.w, h = Math.max(1, Math.round(lock.h * k)), N = w * h;
  const sheet = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const read = c => c.getContext('2d').getImageData(0, 0, w, h).data;
  const mask = d => { const c = sheet(), g = c.getContext('2d'); g.scale(k, k); g.fill(new Path2D(d)); const a = read(c), out = new Float32Array(N);
    for (let i = 0; i < N; i++) out[i] = a[i * 4 + 3] / 255; return out; };
  let s = seed >>> 0; const R = () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const hash = (x, y) => { let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + seed) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const noise = (x, y) => { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
  const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  // distance to the nearest pixel outside (two chamfer passes: enough for bevels and contour lines)
  const dist = m => { const D = new Float32Array(N); for (let i = 0; i < N; i++) D[i] = m[i] > 0.5 ? 1e6 : 0;
    const near = (i, j, c) => { if (D[j] + c < D[i]) D[i] = D[j] + c; };
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; near(i, i - 1, 1); near(i, i - w, 1); near(i, i - w - 1, 1.414); near(i, i - w + 1, 1.414); }
    for (let y = h - 2; y > 0; y--) for (let x = w - 2; x > 0; x--) { const i = y * w + x; near(i, i + 1, 1); near(i, i + w, 1); near(i, i + w + 1, 1.414); near(i, i + w - 1, 1.414); }
    return D; };
  // one mask per role in drawing order, the owner of each pixel, the union
  const owner = new Int8Array(N).fill(-1), all = new Float32Array(N), roles = lock.layers.map(l => l[0]);
  lock.layers.forEach(([, d], n) => { const m = mask(d); for (let i = 0; i < N; i++) if (m[i] > 0.4) { owner[i] = n; all[i] = Math.max(all[i], m[i]); } });
  const edge = new Float32Array(N); for (let i = 1; i < N; i++) edge[i] = owner[i] >= 0 && owner[i] === owner[i - 1] && owner[i] === owner[Math.max(i - w, 0)] ? 1 : 0;
  const D = dist(edge);
  let ty0 = h, ty1 = 0; if (lock.full) { const m = mask(lock.full); for (let i = 0; i < N; i++) if (m[i] > 0.5) { const y = (i / w) | 0; ty0 = Math.min(ty0, y); ty1 = Math.max(ty1, y); } }
  const cap = ty1 > ty0 ? ty1 - ty0 : h * 0.6, u = cap / 300, B = cap * 0.06;
  const box = lock.layers.map(() => [w, h, 0, 0]); for (let i = 0; i < N; i++) { const n = owner[i]; if (n < 0) continue; const x = i % w, y = (i / w) | 0, b = box[n];
    if (x < b[0]) b[0] = x; if (y < b[1]) b[1] = y; if (x > b[2]) b[2] = x; if (y > b[3]) b[3] = y; }
  // the silhouette pushed down and right: the thickness of the sign
  const depth = Math.round(B * 1.1), side = new Float32Array(N);
  const tiny = i => roles[owner[i]] === 's'; // the tagline: a third of the thickness, or its letters clog
  for (let t = depth; t > 0; t--) for (let y = t; y < h; y++) for (let x = t; x < w; x++) { const i = (y - t) * w + x - t;
    if (all[i] > 0.4 && (t <= depth / 3 || !tiny(i))) side[y * w + x] = t / depth; }
  const around = dist((() => { const m = new Float32Array(N); for (let i = 0; i < N; i++) m[i] = all[i] > 0.4 || side[i] > 0 ? 0 : 1; return m; })());
  const out = sheet(), og = out.getContext('2d'), img = og.createImageData(w, h);
  const put = (i, c, a) => { img.data[i * 4] = Math.max(0, Math.min(255, c[0])); img.data[i * 4 + 1] = Math.max(0, Math.min(255, c[1]));
    img.data[i * 4 + 2] = Math.max(0, Math.min(255, c[2])); img.data[i * 4 + 3] = 255 * a; };
  const size = n => { const b = box[n]; return Math.max(b[3] - b[1], 1); };
  // an engraving: washes, contour lines that thicken on the shaded side, cross hatching, inked thickness
    const ink = [33, 24, 30], paper = [244, 235, 214], lum3 = hex => rgb(hex).reduce((t, v) => t + v, 0) / 765;
    for (let y = 3; y < h - 3; y++) for (let x = 3; x < w - 3; x++) { const i = y * w + x, n = owner[i];
      const wx = x + (noise(x / (21 * u), y / (21 * u)) - 0.5) * 4 * u, wy = y + (noise(y / (19 * u), x / (19 * u)) - 0.5) * 4 * u;
      const line = (v, gap, part) => Math.max(0, Math.min(1, (part * gap / 2 - Math.abs(((v % gap) + gap) % gap - gap / 2)) + 0.5));
      if (n >= 0 && roles[n] === 's') { put(i, D[i] < 1.6 * u ? ink : lum3(colors.s) < 0.3 ? ink : paper, 1); }
      else if (n >= 0) { const role = roles[n], base = rgb(colors[role]), lum = lum3(colors[role]);
        const gx = D[i + 3] - D[i - 3], gy = D[i + 3 * w] - D[i - 3 * w], gl = Math.hypot(gx, gy) || 1;
        const away = (gx * 0.6 + gy * 0.8) / gl, fy = (y - box[n][1]) / size(n); // 1 on the lower right flanks
        const rim = Math.max(0, 1 - D[i] / (B * 1.5)), shade = Math.max(0, Math.min(1, rim * (0.45 + away * 0.75) + (fy - 0.62) * 0.9));
        const pen = lum < 0.3 ? paper : ink, wash = noise(x / (48 * u), y / (48 * u)) * 26 - 13 - (fy - 0.5) * 30;
        let c = base.map(v => v + wash + (lum > 0.75 ? 0 : (noise(x / (6 * u), y / (6 * u)) - 0.5) * 16));
        let a = 0;
        if (D[i] < B * 1.5) a = line(D[i], 6.2 * u, Math.max(0, 0.08 + away * 0.62)) * 0.9;           // contour lines of the bevel
        else if (Math.abs(D[i] - B * 1.75) < 1.3 * u) a = 0.85;                                       // the inner rule
        else if (D[i] > B * 2.2) a = line(wx * 0.55 + wy, 7.5 * u, 0.1 + fy * 0.3) * 0.55;            // tone of the flat
        a = Math.max(a, line(wx - wy, 5.6 * u, shade * 0.55), shade > 0.55 ? line(wx + wy, 6.4 * u, (shade - 0.55) * 1.1) : 0);
        if (D[i] > B * 2.4 && lum < 0.85) a = Math.max(a, Math.max(0, 1 - Math.hypot((wx % (15 * u)) - 7.5 * u, (wy % (15 * u)) - 7.5 * u) / (1.9 * u)) * 0.8);
        c = c.map((v, q) => v * (1 - a) + pen[q] * a);
        if (away < -0.35 && D[i] > 3.4 * u && D[i] < 7.5 * u) c = c.map((v, q) => v * 0.3 + paper[q] * 0.7); // lit lip left blank
        if (D[i] < 3 * u) c = ink;
        put(i, c, 1); }
      else if (side[i] > 0) { const a = Math.max(line(wx + wy, 5 * u, 0.25 + side[i] * 0.6), side[i] > 0.93 ? 1 : 0); put(i, paper.map((v, q) => (v * 0.62) * (1 - a) + ink[q] * a), 1); }
      else if (around[i] < 3 * u) put(i, ink, 1);
      else if (around[i] < 9 * u) put(i, paper, 1);
      else if (around[i] < 10.6 * u) put(i, ink, 0.9); }
  og.putImageData(img, 0, 0);
  const cv = sheet(), g = cv.getContext('2d'); g.shadowColor = 'rgba(0,0,0,0.4)'; g.shadowBlur = B; g.shadowOffsetY = B * 0.5; g.drawImage(out, 0, 0);
  return cv.toDataURL('image/png');
}
"""

# engraved and forged metal: a bevel from the distance to the edge, chasing, wear, embers behind the cuts
FORGED_JS = """
async ([lock, w, light, seed]) => {
  const k = w / lock.w, h = Math.round(lock.h * k), N = w * h;
  const sheet = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const alpha = paths => { const c = sheet(), g = c.getContext('2d'); g.scale(k, k); g.fillStyle = '#000';
    for (const d of paths) g.fill(new Path2D(d));
    const data = g.getImageData(0, 0, w, h).data, out = new Float32Array(N); for (let i = 0; i < N; i++) out[i] = data[i * 4 + 3] / 255; return out; };
  const of = role => lock.layers.filter(l => l[0] === role).map(l => l[1]);
  // metal of each pixel: 1 steel (title), 2 bronze (arch, lower cut), 3 brass (anvil), 4 silver (tagline)
  const kind = new Uint8Array(N), cover = new Float32Array(N);
  for (const [role, id] of [['a', 2], ['t', 1], ['s', 4], ['b', 3]]) {
    const m = alpha(of(role)); for (let i = 0; i < N; i++) if (m[i] > 0.01) { kind[i] = id; cover[i] = Math.max(cover[i], m[i]); } }
  const hole = alpha(of('g')); for (let i = 0; i < N; i++) cover[i] *= 1 - hole[i];
  const emblemAll = alpha(of('a')), ember = lock.ember ? alpha([lock.ember]) : new Float32Array(N), whole = lock.full ? alpha([lock.full]) : new Float32Array(N);
  let s = seed >>> 0; const R = () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const hash = (x, y) => { let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + seed) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const noise = (x, y) => { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
  // exact euclidean distance to the nearest pixel outside the metal (Felzenszwalb)
  const dist = inside => { const f = new Float64Array(Math.max(w, h)), v = new Int32Array(Math.max(w, h)), z = new Float64Array(Math.max(w, h) + 1);
    const g = new Float64Array(N); for (let i = 0; i < N; i++) g[i] = inside(i) ? 1e12 : 0;
    const line = (at, n) => { for (let q = 0; q < n; q++) f[q] = g[at(q)]; let j = 0; v[0] = 0; z[0] = -1e20; z[1] = 1e20;
      for (let q = 1; q < n; q++) { let x = ((f[q] + q * q) - (f[v[j]] + v[j] * v[j])) / (2 * q - 2 * v[j]);
        while (x <= z[j]) { j--; x = ((f[q] + q * q) - (f[v[j]] + v[j] * v[j])) / (2 * q - 2 * v[j]); } v[++j] = q; z[j] = x; z[j + 1] = 1e20; }
      j = 0; for (let q = 0; q < n; q++) { while (z[j + 1] < q) j++; g[at(q)] = (q - v[j]) * (q - v[j]) + f[v[j]]; } };
    for (let x = 0; x < w; x++) line(q => q * w + x, h); for (let y = 0; y < h; y++) line(q => y * w + q, w);
    for (let i = 0; i < N; i++) g[i] = Math.sqrt(g[i]); return g; };
  // cap height of the title in pixels gives the scale of every detail
  let ty0 = h, ty1 = 0; for (let i = 0; i < N; i++) if (whole[i] > 0.5) { const y = (i / w) | 0; ty0 = Math.min(ty0, y); ty1 = Math.max(ty1, y); }
  const cap = ty1 > ty0 ? ty1 - ty0 : h * 0.7, B = cap * 0.055, u = cap / 300;
  // each metal is its own piece: an edge between two metals is bevelled too
  const inside = i => cover[i] > 0.5 && kind[i] === kind[Math.max(i - 1, 0)] && kind[i] === kind[Math.max(i - w, 0)];
  const D = dist(inside), H = new Float32Array(N), groove = new Float32Array(N), wear = new Float32Array(N);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (cover[i] <= 0) continue;
    const small = kind[i] === 4, b = small ? Math.max(B * 0.3, 1.5) : B;
    // chipped edges
    const chip = Math.max(0, noise(x / (9 * u), y / (9 * u)) - 0.72) * b * 1.2 + Math.max(0, noise(x / (34 * u), y / (34 * u)) - 0.76) * b * 2.0;
    const d = D[i] - (small ? 0 : chip); if (d <= 0) { cover[i] *= 0.0; continue; }
    const t = Math.min(d / b, 1); let z = Math.sin(t * Math.PI / 2) * b * 0.9;
    if (!small) {
      z += (noise(x / (15 * u), y / (15 * u)) - 0.5) * 1.5 * u + (noise(x / (3 * u), y / (3 * u)) - 0.5) * 0.35 * u; // hammered skin
      const line = Math.abs(d - b * 1.38); // chased border line following the outline
      if (line < 2.3 * u) { const q = 1 - line / (2.3 * u); z -= q * 3.4 * u; groove[i] = q; }
      if (d > b * 1.75) { // chased scroll work: two vines and punched dots between them
        // dense on the emblem's wide fields, sparse on the letters so their shapes read first
        const field = emblemAll[i] > 0.5, P = (field ? 40 : 66) * u, vx = x + 0.35 * y, wave = Math.sin(vx / P * 2.1) * P * 0.55;
        const band = ((y + wave) % (P * 1.6) + P * 1.6) % (P * 1.6), e = Math.abs(band - P * 0.8);
        const curl = Math.abs(Math.hypot((vx % (P * 1.5)) - P * 0.75, band - P * 0.8) - P * 0.33);
        const carve = Math.max(0, 1 - e / (1.9 * u), (1 - curl / (1.7 * u)) * 0.85) * (field ? 1 : 0.6);
        if (carve > 0) { z -= carve * 2.6 * u; groove[i] = Math.max(groove[i], carve); }
        const dx = ((x % (13 * u)) + 13 * u) % (13 * u) - 6.5 * u, dy = ((y % (13 * u)) + 13 * u) % (13 * u) - 6.5 * u;
        const dot = 1 - Math.hypot(dx, dy) / (2.1 * u); if (field && dot > 0 && e > P * 0.45) { z -= dot * 1.8 * u; groove[i] = Math.max(groove[i], dot * 0.55); }
      }
    }
    H[i] = z; wear[i] = Math.max(0, 1 - Math.abs(t - 0.82) / 0.2) * Math.max(0, noise(x / (22 * u), y / (22 * u)) - 0.35) * 1.8;
  }
  // scratches
  for (let n = 0; n < 110; n++) { let x = R() * w, y = R() * h; const a = -0.5 + R() * 1.3, len = (8 + R() * 60) * u, deep = 0.4 + R();
    for (let q = 0; q < len; q++) { const i = (y | 0) * w + (x | 0); if (i >= 0 && i < N && cover[i] > 0) { H[i] -= deep * u * 0.8; wear[i] = Math.max(wear[i], 0.45); }
      x += Math.cos(a); y += Math.sin(a); } }
  // embers: in the flame opening and in the slice through the title
  const fire = new Float32Array(N); for (let i = 0; i < N; i++) fire[i] = Math.max(hole[i] * emblemAll[i], ember[i] * (1 - cover[i]), whole[i] * (1 - Math.min(cover[i] * 1.5, 1)) * (kind[i] ? 0 : 1));
  // chips are not cuts: only the opening that survives an erosion glows
  const DF = dist(i => fire[i] > 0.4), core = sheet(), cg = core.getContext('2d'), ci = cg.createImageData(w, h);
  const ramp = t => t < 0.5 ? [200 + 110 * t, 40 + 180 * t, 6 + 20 * t] : [255, 130 + 230 * (t - 0.5), 16 + 300 * (t - 0.5) * (t - 0.5)];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (fire[i] <= 0) continue;
    const coal = noise(x / (11 * u), y / (11 * u)) * 0.65 + noise(x / (4 * u), y / (4 * u)) * 0.35;
    const heat = Math.min(1, Math.max(0, DF[i] / (B * 1.1) * 0.55 + coal * 0.85 - 0.12)), c = ramp(heat);
    ci.data.set([c[0], c[1], c[2], 255 * fire[i]], i * 4); }
  cg.putImageData(ci, 0, 0);
  const spill = sheet(), sg = spill.getContext('2d'); sg.filter = `blur(${B * 1.5}px)`; sg.drawImage(core, 0, 0);
  const SP = sg.getImageData(0, 0, w, h).data;
  // metal: a studio reflected in the bevels (warm key top left, cool fill right, dark floor)
  const metals = [null, [128, 134, 146], [178, 104, 56], [222, 170, 82], light ? [96, 84, 76] : [200, 190, 172]];
  const out = sheet(), og = out.getContext('2d'), img = og.createImageData(w, h);
  const norm = v => { const l = Math.hypot(...v); return v.map(c => c / l); }, key = norm([-0.55, -0.7, 0.55]), fill = norm([0.85, 0.15, 0.45]);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; if (cover[i] <= 0) continue;
    const nx = -(H[i + 1] - H[i - 1]) * 0.75, ny = -(H[i + w] - H[i - w]) * 0.75, l = Math.hypot(nx, ny, 1), n = [nx / l, ny / l, 1 / l];
    const r = [2 * n[2] * n[0], 2 * n[2] * n[1], 2 * n[2] * n[2] - 1]; // reflection of the view
    const nk = Math.max(0, n[0] * key[0] + n[1] * key[1] + n[2] * key[2]);
    const rk = Math.max(0, r[0] * key[0] + r[1] * key[1] + r[2] * key[2]), rf = Math.max(0, r[0] * fill[0] + r[1] * fill[1] + r[2] * fill[2]);
    const sky = 0.5 - 0.5 * r[1], sweep = Math.max(0, Math.sin((x * 0.6 + y) / cap * 3.1 + 0.7)) ** 4 * 0.22; // banded reflection across flats
    const base = metals[kind[i]], tone = 0.86 + 0.28 * noise(x / (60 * u), y / (60 * u)), brush = 0.94 + 0.12 * noise(x / (38 * u), y / (1.6 * u));
    const lum = (0.16 + 0.62 * nk * nk + 0.34 * sky + sweep) * tone * brush, spec = rk ** 26 * 1.15 + rk ** 5 * 0.16;
    const grime = groove[i] * 0.62 + Math.max(0, noise(x / (27 * u), y / (27 * u)) - 0.55) * 0.55, hot = SP[i * 4 + 3] / 255;
    for (let c = 0; c < 3; c++) {
      const f0 = base[c] / 255; let v = f0 * lum * (1 - grime) + spec * (0.45 + 0.55 * f0) * (1 - grime * 0.8) + rf ** 7 * [0.16, 0.24, 0.36][c];
      v += wear[i] * 0.34 * (0.5 + f0);                                     // polished where hands and hammers wore it
      v += hot * [1.25, 0.42, 0.06][c] * (0.35 + 0.85 * (1 - n[2]) + groove[i]); // ember light on the edges and in the chasing
      img.data[i * 4 + c] = Math.max(0, Math.min(255, (v / (1 + Math.max(0, v - 0.8) * 0.55)) * 255));
    }
    img.data[i * 4 + 3] = cover[i] * 255;
  }
  og.putImageData(img, 0, 0);
  const cv = sheet(), g = cv.getContext('2d');
  // drop shadow, glow around the openings, coals, metal, sparks
  g.save(); g.shadowColor = light ? 'rgba(40,18,8,0.45)' : 'rgba(0,0,0,0.85)'; g.shadowBlur = B * 1.6; g.shadowOffsetY = B * 0.7; g.drawImage(out, 0, 0); g.restore();
  g.globalAlpha = light ? 0.45 : 0.9; g.drawImage(spill, 0, 0); g.globalAlpha = 1; g.drawImage(core, 0, 0); g.drawImage(out, 0, 0);
  g.globalCompositeOperation = light ? 'source-over' : 'lighter';
  const sparks = []; for (let i = 0; i < N; i += 97) if (fire[i] > 0.9) sparks.push(i);
  for (let n = 0; n < 70 && sparks.length; n++) { const i = sparks[(R() * sparks.length) | 0], x = i % w + (R() - 0.5) * 30 * u, y = ((i / w) | 0) - R() * R() * 90 * u;
    const size = (0.8 + R() * 2.2) * u, len = size * (2 + R() * 5);
    g.strokeStyle = `rgba(255,${120 + (R() * 110 | 0)},40,${0.35 + R() * 0.55})`; g.lineWidth = size; g.lineCap = 'round';
    g.shadowColor = '#ff7a18'; g.shadowBlur = 7 * u; g.beginPath(); g.moveTo(x, y); g.lineTo(x + len * 0.35, y - len); g.stroke(); }
  return cv.toDataURL('image/png');
}
"""

SVG_JS = """
async ([text, w, h]) => {
  const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(text); await img.decode();
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d');
  const k = Math.min(w / img.width, h / img.height), dw = img.width * k, dh = img.height * k;
  g.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh); return cv.toDataURL('image/png');
}
"""

def save_url(url: str, path: pathlib.Path) -> None:
    """Writes a data URL."""
    path.write_bytes(base64.b64decode(url.split(",", 1)[1]))

# ---------- 3D: the lockup as a bevelled solid in the engine ----------
# the front of each letter is a height field over a fine grid (rounded bevel, sunk groove, hammered face), its outline cut
# by marching squares on the anti-aliased raster, the walls hung on the same outline: watertight, no triangulation of glyphs.
# 'metal' is the 3d style (a studio of softboxes mirrored by the metals), 'paint' the model the painted style is made from
SCENE_3D = """
const SCENES={}; SCENES.logo=()=>{ seed(5); const S=new Builder(); const L=DATA, metal=L.mode==='metal';
  const tilt=metal?[-0.13,-0.2]:[-0.035,-0.06];
  const cam={pos:[L.dist*tilt[0], L.dist*tilt[1], L.dist], target:[0,0,0], fov:L.fov}; S.eye=cam.pos;
  const k=10/L.w, sheet=(w,h)=>{ const c=document.createElement('canvas'); c.width=w; c.height=h; return c; };
  // the cap height of the title sets the size of every detail
  let cap=L.h*0.5; if(L.full){ const c=sheet(Math.ceil(L.w/4), Math.ceil(L.h/4)), g=c.getContext('2d'); g.scale(0.25,0.25); g.fill(new Path2D(L.full));
    const d=g.getImageData(0,0,c.width,c.height).data; let y0=c.height, y1=0; for(let i=3;i<d.length;i+=4) if(d[i]>127){ const y=(i/4/c.width)|0; y0=Math.min(y0,y); y1=Math.max(y1,y); }
    if(y1>y0) cap=(y1-y0)*4; }
  const cell=Math.max(cap/120, L.w/2400), W=Math.ceil(L.w/cell)+4, H=Math.ceil(L.h/cell)+4;
  const hex=(c, f)=>'#'+[1,3,5].map(i=>Math.round(Math.min(255, parseInt(c.slice(i,i+2),16)*f)).toString(16).padStart(2,'0')).join('');
  const mix=(a, b, t)=>'#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t).toString(16).padStart(2,'0')).join('');
  // exact euclidean distance to the outline (Felzenszwalb): a chamfer distance steps on diagonals and beads the groove
  const edt=(f0, n0)=>{ const n=Math.max(W,H), f=new Float64Array(n), v=new Int32Array(n), z=new Float64Array(n+1), g=f0;
    const line=(at, m)=>{ for(let q=0;q<m;q++) f[q]=g[at(q)]; let j=0; v[0]=0; z[0]=-1e20; z[1]=1e20;
      for(let q=1;q<m;q++){ let x=((f[q]+q*q)-(f[v[j]]+v[j]*v[j]))/(2*q-2*v[j]); while(x<=z[j]){ j--; x=((f[q]+q*q)-(f[v[j]]+v[j]*v[j]))/(2*q-2*v[j]); } v[++j]=q; z[j]=x; z[j+1]=1e20; }
      j=0; for(let q=0;q<m;q++){ while(z[j+1]<q) j++; g[at(q)]=(q-v[j])*(q-v[j])+f[v[j]]; } };
    for(let x=0;x<W;x++) line(q=>q*W+x, H); for(let y=0;y<H;y++) line(q=>y*W+q, W); return g; };
  const cv=sheet(W,H), g=cv.getContext('2d', {willReadFrequently:true});
  L.layers.forEach((layer, n)=>{ const small=layer.role==='s', raised=layer.role==='b'||layer.role==='g';
    g.setTransform(1,0,0,1,0,0); g.clearRect(0,0,W,H); g.setTransform(1/cell,0,0,1/cell,2,2); g.fill(new Path2D(layer.d));
    const px=g.getImageData(0,0,W,H).data, A=new Float32Array(W*H), sq=new Float64Array(W*H);
    for(let i=0;i<W*H;i++){ A[i]=px[i*4+3]/255-0.5; sq[i]=A[i]>0?1e12:0; }
    edt(sq); const D=new Float32Array(W*H); for(let i=0;i<W*H;i++) D[i]=A[i]>0?Math.max(0, Math.sqrt(sq[i])-0.5+(A[i]-0.5)*0.5):0;
    for(let pass=0; pass<3; pass++){ const from=D.slice(); for(let y=1;y<H-1;y++) for(let x=1;x<W-1;x++){ const i=y*W+x; if(from[i]>0) D[i]=(from[i]*4+(from[i-1]+from[i+1]+from[i-W]+from[i+W])*2+from[i-W-1]+from[i-W+1]+from[i+W-1]+from[i+W+1])/16; } }
    // near the outline: the distance to the very segments that close the letter (the one to the pixel grid steps on
    // every slanted stroke, and the bevel shows it as teeth)
    const R=Math.ceil(cap*0.08/cell)+2, close=new Float32Array(W*H).fill(1e9);
    for(let y=1;y<H-2;y++) for(let x=1;x<W-2;x++){ const q=[[x,y+1],[x+1,y+1],[x+1,y],[x,y]], v=q.map(([a,b])=>A[b*W+a]), cross=[];
      for(let i=0;i<4;i++){ const j=(i+1)%4; if((v[i]>0)!==(v[j]>0)){ const t=v[i]/(v[i]-v[j]); cross.push([q[i][0]+(q[j][0]-q[i][0])*t, q[i][1]+(q[j][1]-q[i][1])*t]); } }
      for(let c=0;c+1<cross.length;c+=2){ const [ax,ay]=cross[c], [bx,by]=cross[c+1], dx=bx-ax, dy=by-ay, ll=dx*dx+dy*dy||1e-9;
        for(let ny=Math.max(0,y-R);ny<=Math.min(H-1,y+R);ny++) for(let nx=Math.max(0,x-R);nx<=Math.min(W-1,x+R);nx++){ const i=ny*W+nx; if(A[i]<=0) continue;
          const t=Math.max(0,Math.min(1,((nx-ax)*dx+(ny-ay)*dy)/ll)), d=Math.hypot(nx-ax-dx*t, ny-ay-dy*t); if(d<close[i]) close[i]=d; } } }
    for(let i=0;i<W*H;i++) if(A[i]>0) D[i]=close[i]<=R?close[i]:Math.max(D[i], R);
    const bw=cap*(small?0.022:0.034), front=cap*(small?0.04:raised?0.17:0.11)+n*0.002, back=small?0:-cap*0.14, rise=cap*(small?0.012:0.055), g0=bw*1.02, g1=bw*1.4;
    // the profile across a stroke, from the distance d to its outline: rounded bevel, groove, barely hammered face
    const height=(x,y,d)=>{ const t=Math.min(d/bw,1); let z=front+Math.sqrt(t*(2-t))*rise;
      if(metal&&!small){ if(d>g0&&d<g1) z-=Math.sin((d-g0)/(g1-g0)*Math.PI)*rise*0.7;
        if(d>g1) z+=Math.min(d-g1, cap*0.04)/(cap*0.04)*((vnoise(x*cell/cap*7, y*cell/cap*7, 1)-0.5)*rise*0.14+Math.min((d-g1)/cap, 0.1)*rise*3); }
      return z; };
    const at=(x,y,z)=>[((x-2)*cell-L.w/2)*k, (L.h/2-(y-2)*cell)*k, z*k];
    // materials: coloured metal faces worn and uneven, a polished gold bevel, a dark groove, burnished sides
    const face=(x,y,band)=>{ if(!metal){ // broken colour: what the brush has to follow, warm below, pale above
        const u=x*cell/cap, v=y*cell/cap, warm=vnoise(u*2.4+n*7, v*2.4, 7), tone=vnoise(u*6, v*6, 8), high=(vnoise(u*1.3, v*1.3, 9)-0.5)*0.3;
        return {c:hex(mix(layer.c, warm>0.5?'#e8a040':'#8a86b0', Math.abs(warm-0.5)*(small?0.2:0.9)), 0.9+(tone-0.5)*0.4+high+(y<H*0.4?0.06:-0.04)), r:0.8, m:0}; }
      const u=x*cell/cap, v=y*cell/cap, big=vnoise(u*2.1+n*7, v*2.1, 2), fine=vnoise(u*23, v*23, 3), brushed=vnoise(u*3, v*30, 4);
      if(small) return {c:mix(layer.c,'#d9c7a2',0.35), r:0.24+fine*0.12, m:0.85};
      if(band<3) return {c:mix('#c98f45','#ffe3a6',big*0.8), r:0.13+fine*0.14, m:1};
      if(band<5) return {c:'#3a2214', r:0.5+fine*0.2, m:0.8};
      // mottled metal: patches of tarnish, fine scratches that catch the light, grime held against the groove
      const patch=vnoise(u*9, v*9, 5), scratch=vnoise((u+v)*55, (u-v)*5, 6)>0.76, held=band===5?0.74:1;
      const tone=(0.8+big*0.34+(patch-0.5)*0.3+(brushed-0.5)*0.12+(scratch?0.14:0))*held;
      return {c:hex(mix(layer.c,'#7a5430',Math.max(0,0.52-patch)*0.8), tone), r:scratch?0.16:0.26+patch*0.3+(fine-0.5)*0.12, m:0.55}; };
    const side=metal?{c:mix(layer.c,'#5a3418',0.7), r:0.3, m:0.92}:{c:hex(layer.c, 0.5), r:0.85, m:0};
    // each cell is cut along the lines of equal distance: the borders between bevel, groove and face follow the letter,
    // not the grid (one material per cell draws saw teeth)
    const cuts=metal&&!small?[0, bw*0.3, bw*0.65, g0, (g0+g1)/2, g1, g1+cap*0.022, 1e9]:[0, bw*0.3, bw*0.65, bw, 1e9];
    const clip=(poly, level, above)=>{ const out=[]; for(let i=0;i<poly.length;i++){ const a=poly[i], b=poly[(i+1)%poly.length], ina=above?a.d>=level:a.d<=level, inb=above?b.d>=level:b.d<=level;
        if(ina) out.push(a); if(ina!==inb){ const t=(level-a.d)/(b.d-a.d); out.push({x:a.x+(b.x-a.x)*t, y:a.y+(b.y-a.y)*t, d:level}); } } return out; };
    const point=p=>at(p.x, p.y, height(p.x, p.y, p.d));
    for(let y=1;y<H-2;y++) for(let x=1;x<W-2;x++){
      const q=[[x,y+1],[x+1,y+1],[x+1,y],[x,y]], v=q.map(([a,b])=>A[b*W+a]); if(v.every(a=>a<=0)) continue;
      const P=[], rim=[];
      for(let i=0;i<4;i++){ const j=(i+1)%4;
        if(v[i]>0) P.push({x:q[i][0], y:q[i][1], d:D[q[i][1]*W+q[i][0]]*cell});
        if((v[i]>0)!==(v[j]>0)){ const t=v[i]/(v[i]-v[j]), cx=q[i][0]+(q[j][0]-q[i][0])*t, cy=q[i][1]+(q[j][1]-q[i][1])*t;
          rim.push({at:P.length, x:cx, y:cy, out:v[i]>0}); P.push({x:cx, y:cy, d:0}); } }
      let lo=1e9, hi=0; for(const p of P){ lo=Math.min(lo,p.d); hi=Math.max(hi,p.d); }
      for(let n=0;n+1<cuts.length;n++){ if(hi<cuts[n]||lo>cuts[n+1]||(hi===cuts[n]&&lo<hi)) continue;
        const part=clip(clip(P, cuts[n], true), cuts[n+1], false); if(part.length<3) continue;
        const skin=face(x, y, metal&&!small?n:0), pts=part.map(point);
        for(let i=1;i+1<pts.length;i++) S.poly([pts[0], pts[i], pts[i+1]], skin); }
      for(const r of rim){ if(!r.out) continue; const next=rim.find(o=>o.at===(r.at+1)%P.length); if(!next) continue;
        const a=at(r.x, r.y, front), b=at(next.x, next.y, front), c=at(next.x, next.y, back), d=at(r.x, r.y, back);
        S.poly([a,d,c], side); S.poly([a,c,b], side); } } });
  S.smoothNormals(50);
  const P={...LIGHT_PRESETS.studio, style:'real', cam, alpha:true, skyOn:false, shadow:{c:[0,0,0], r:7}, grade:{expo:1.0, con:1.12, vig:0, bloom:0}};
  if(metal){ // the studio the metals mirror: softboxes on a dark, warm room (+z, behind the camera, is at 3/4 of the width)
    const e=sheet(1024,512), x=e.getContext('2d'), room=x.createLinearGradient(0,0,0,512);
    room.addColorStop(0,'#77716e'); room.addColorStop(0.45,'#2e2a2c'); room.addColorStop(0.72,'#171314'); room.addColorStop(1,'#4a2a18'); x.fillStyle=room; x.fillRect(0,0,1024,512);
    const box=(cx,cy,w,h,col,blur)=>{ x.save(); x.filter=`blur(${blur}px)`; x.fillStyle=col; x.fillRect(cx-w/2,cy-h/2,w,h); x.restore(); };
    const glow=x.createLinearGradient(640,110,900,420); glow.addColorStop(0,'#ffffff'); glow.addColorStop(0.5,'#a8a09a'); glow.addColorStop(1,'#4a3f3a');
    box(768,250,250,230,glow,30); box(905,135,170,90,'#fff6e8',14); box(820,262,46,200,'#8d8078',24); box(585,230,30,250,'#b9d2ff',8);
    box(770,400,330,34,'#ff9a45',20); box(250,140,200,30,'#ffd2a0',12); box(15,240,40,220,'#ffb070',10); box(760,45,420,30,'#ffffff',18);
    P.hdri={img:e, k:1.25}; P.ibl=true; P.sunCol=[1.6,1.35,1.1]; P.sun=[-0.55,0.65,0.55]; P.sky=[0.2,0.2,0.24]; P.gnd=[0.14,0.09,0.06]; P.rim=0.25;
    // point lights, not glowing panels: a panel shows in the frame of a tall lockup
    S.light([-5,4,4],'#ffe2bd',18,26); S.light([6,-1,2.5],'#9fc2ff',12,22); S.light([0,-5,2],'#ff8a3d',10,18); }
  return {S, P, name:'logo'}; };
"""

# a rendered lockup cut to what it shows, at its final width, on its own soft shadow; `mask` (the painted style) gives
# the letters back the sharp edges and the dark rim that the strokes blur
FINISH_JS = """
async ([url, width, mask]) => {
  const img = new Image(); img.src = url; await img.decode();
  const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const src = sheet(img.width, img.height), s = src.getContext('2d', {willReadFrequently: true}); s.drawImage(img, 0, 0);
  if (mask) {
    const m = new Image(); m.src = mask; await m.decode();
    s.globalCompositeOperation = 'destination-in'; s.drawImage(m, 0, 0); s.globalCompositeOperation = 'destination-over';
    const rim = sheet(img.width, img.height), r = rim.getContext('2d'), u = img.width / 700;
    for (let a = 0; a < 16; a++) r.drawImage(m, Math.cos(a * Math.PI / 8) * u, Math.sin(a * Math.PI / 8) * u);
    r.globalCompositeOperation = 'source-in'; r.fillStyle = '#24121a'; r.fillRect(0, 0, img.width, img.height); s.drawImage(rim, 0, 0); s.globalCompositeOperation = 'source-over';
  }
  const d = s.getImageData(0, 0, img.width, img.height).data; let x0 = img.width, y0 = img.height, x1 = 0, y1 = 0;
  for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) if (d[(y * img.width + x) * 4 + 3] > 24) {
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1, pad = Math.round(width * 0.025), k = (width - 2 * pad) / bw;
  const out = sheet(width, Math.round(bh * k) + 2 * pad), g = out.getContext('2d'); g.imageSmoothingQuality = 'high';
  g.shadowColor = 'rgba(0,0,0,0.55)'; g.shadowBlur = pad * 0.8; g.shadowOffsetY = pad * 0.45;
  g.drawImage(src, x0, y0, bw, bh, pad, pad, bw * k, bh * k);
  return out.toDataURL('image/png');
}
"""

def scene_3d(lock: dict, colors: dict[str, str], width: int, height: int, mode: str) -> str:
    """A scene that builds the lockup as a bevelled solid and frames it on a transparent background."""
    fov = 20.0
    dist = max(10.0 * height / width, lock["h"] * 10.0 / lock["w"]) * 1.2 / (2 * math.tan(math.radians(fov) / 2))
    data = {"w": lock["w"], "h": lock["h"], "dist": round(dist, 3), "fov": fov, "mode": mode, "full": lock.get("full"),
            "layers": [{"role": role, "c": colors[role], "d": d} for role, d in lock["layers"]]}
    return SCENE_3D.replace("DATA", json.dumps(data))

# the painted style: the lockup modelled in the engine, then painted by the oil of media.js (the strokes of the skill, no
# second engine); size and looseness keep the strokes small enough for the letters to stay letters
PAINT_SET = {"size": 0.8, "looseness": 0.3, "detail": 1.9, "key": 0, "contrast": 1.04, "sat": 1.12, "split": 0.35,
             "palette": "free", "relief": 1.5, "body": 1.3, "wet": 0.7, "sketch": 0, "ground": "#3b1a14", "focal": "0.5x0.5x1"}

def render_model(page: Page, lock: dict, colors: dict[str, str], width: int, png: pathlib.Path, work: pathlib.Path, style: str, seed: int) -> None:
    """Renders the '3d' or 'painted' lockup with the templates of the skill."""
    wide = round(width * 1.15)
    height = max(64, round(wide * lock["h"] / lock["w"] * 1.35))
    from check_export import template_file # pylint: disable=import-outside-toplevel

    page_file = template_file("render.html")
    template_file("engine.js") # the clear error when only the page was copied
    for path in (*page_file.parent.glob("*.js"), page_file):
        shutil.copy(path, work / path.name)
    (work / "game.js").write_text("", encoding="utf-8")
    (work / "scenes.js").write_text(scene_3d(lock, colors, wide, height, "paint" if style == "painted" else "metal"), encoding="utf-8")
    page.set_viewport_size({"width": wide, "height": height})
    page.goto((work / "render.html").as_uri() + f"?w={wide}&h={height}")
    page.wait_for_function("typeof __run==='function'")

    def shot(extra: dict) -> str:
        options = {"quality": "high", "ss": 2, "hud": False, "transparent": True, "w": wide, "h": height, **extra}
        page.evaluate("o=>{ window.__done=false; setTimeout(()=>__run('logo',o),0); }", options)
        page.wait_for_function("window.__done===true", timeout=600000, polling=200)
        if error := page.evaluate("window.__err"):
            raise SystemExit(f"{style} logo: {error}")
        return page.evaluate("()=>cv.toDataURL('image/png')")

    url, mask = shot({}), None
    if style == "painted": # the plain render gives the exact outline back to the painted one
        url, mask = shot({"medium": "oil", "set": {**PAINT_SET, "seed": seed}, "ss": 1}), url
    page.goto("about:blank")
    save_url(page.evaluate(FINISH_JS, [url, width, mask]), png)

# ---------- export ----------
def brand_js(args: argparse.Namespace, locks: dict, pals: dict, art: dict | None = None) -> str:
    """The lockups for formats.js: paste it in game.js (or load it) to write the logo on banners, posters and capsules."""
    brand = {"name": args.name, "tagline": args.tagline, "colors": pals, "lockups": locks}
    if art: # a rendered style: formats.js draws these pictures instead of the flat paths
        brand["art"] = art
    return f"window.BRAND={json.dumps(brand, separators=(',', ':'))};\n"

# a picture of the user (PNG with alpha, or on a plain background, or SVG) traced by TEXT.image into a path of the 100 x 100 box
TRACE_JS = """async url=>{ const L=await TEXT.image(url,{height:1}), k=92/Math.max(L.w,1);
  const ring=r=>r.map(([x,y],i)=>(i?'L':'M')+(50+x*k).toFixed(2)+' '+(50-y*k).toFixed(2)).join('')+'Z';
  return L.shapes.map(s=>[s.pts,...s.holes].map(ring).join('')).join(''); }"""
EMBLEM_FILES = (".png", ".jpg", ".jpeg", ".webp", ".svg")

def trace_emblem(path: pathlib.Path, work: pathlib.Path) -> str:
    """The outlines of the picture at 'path' as the path data of an emblem; the file is read, never copied."""
    # pylint: disable=import-outside-toplevel
    from playwright.sync_api import sync_playwright
    from check_export import template_file
    from shoot import GL_ARGS, chrome

    if not path.is_file():
        raise SystemExit(f"--emblem: no file '{path}' (write one of {' '.join(sorted(EMBLEMS))}, or a {' '.join(EMBLEM_FILES)} file)")
    page_file = work / "trace.html"
    scripts = "".join(f'<script src="{template_file(n).as_uri()}"></script>' for n in ("engine.js", "assets.js", "text.js"))
    page_file.write_text(f'<!doctype html><meta charset="utf-8">{scripts}', encoding="utf-8")
    kind = {"svg": "svg+xml", "jpg": "jpeg"}.get(path.suffix[1:].lower(), path.suffix[1:].lower())
    url = f"data:image/{kind};base64,{base64.b64encode(path.read_bytes()).decode()}"
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=chrome(), args=GL_ARGS)
        page = browser.new_page()
        page.goto(page_file.as_uri())
        outline = page.evaluate(TRACE_JS, url)
        browser.close()
    return outline

def export(args: argparse.Namespace) -> int:
    """Writes every variant of the logo into --out."""
    # pylint: disable=import-outside-toplevel
    from playwright.sync_api import sync_playwright

    out = pathlib.Path(args.out).resolve()
    out.mkdir(parents=True, exist_ok=True)
    sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
    if args.emblem not in EMBLEMS:
        source = pathlib.Path(args.emblem).expanduser().resolve()
        with tempfile.TemporaryDirectory(dir=out) as tmp:
            EMBLEMS[args.emblem] = [("a", trace_emblem(source, pathlib.Path(tmp)))]
    locks, pals = lockups(args), palettes(args)
    licences = {f: font_file(f)[2] for f in (args.font, args.sub_font)}
    (out / "brand.js").write_text(brand_js(args, locks, pals), encoding="utf-8")
    done = []
    from shoot import GL_ARGS, GPU_ARGS, NVIDIA, NVIDIA_ENV, chrome

    with sync_playwright() as pw, tempfile.TemporaryDirectory(dir=out) as tmp:
        browser = pw.chromium.launch(executable_path=chrome(), args=GPU_ARGS if args.gpu else GL_ARGS,
                                     env={**os.environ, **(NVIDIA_ENV if args.gpu and NVIDIA.exists() else {})})
        page = browser.new_page(viewport={"width": 800, "height": 600})

        def raster(lock: dict, pal: str, mono: bool, width: int, height: int, path: pathlib.Path) -> None:
            page.goto("about:blank")
            save_url(page.evaluate(SVG_JS, [svg(lock, pals[pal], args.name, mono), width, height]), path)

        for layout, lock in locks.items():
            if args.only and layout not in args.only.split(","):
                continue
            for pal in ("light", "dark", "black", "white"):
                mono = pal in ("black", "white")
                stem = f"{layout}_{pal}"
                width = args.width if layout in ("horizontal", "wordmark") else args.width // 2
                height = round(width * lock["h"] / lock["w"])
                if args.style == "flat":
                    (out / f"{stem}.svg").write_text(svg(lock, pals[pal], args.name, mono), encoding="utf-8")
                    raster(lock, pal, mono, width, height, out / f"{stem}.png")
                elif mono:
                    continue
                elif args.style == "forged":
                    page.goto("about:blank")
                    save_url(page.evaluate(FORGED_JS, [lock, width, pal == "light", args.seed]), out / f"{stem}.png")
                elif args.style in ("3d", "painted"):
                    render_model(page, lock, pals[pal], width, out / f"{stem}.png", pathlib.Path(tmp), args.style, args.seed)
                else:
                    page.goto("about:blank")
                    save_url(page.evaluate(STROKES_JS, [lock, pals[pal], width, args.seed]), out / f"{stem}.png")
                done.append(stem)
        for size in (1024, 512, 256, 180, 32, 16): # square icons; the small ones are always flat, the only readable ones
            raster(locks["icon"], "light", False, size, size, out / f"icon_{size}.png")
        browser.close()
    if args.style != "flat":
        art = {s: "data:image/png;base64," + base64.b64encode((out / f"{s}.png").read_bytes()).decode()
               for s in done if s.startswith(("horizontal", "stacked", "wordmark"))}
        (out / "brand.js").write_text(brand_js(args, locks, pals, art), encoding="utf-8")
    print(f"ok {out}: {len(done)} variants ({args.style}), icons 1024..16, brand.js; fonts "
          + ", ".join(f"{k} ({v})" for k, v in licences.items()))
    return 0

def main() -> int:
    """Command line."""
    parser = argparse.ArgumentParser(description="Logo maker: emblem + lettering from a free font, every variant.")
    parser.add_argument("--name", required=True, help="the invented name of the logo")
    parser.add_argument("--tagline", default="", help="a small second line")
    parser.add_argument("--emblem", default="forge", help=f"{' '.join(sorted(EMBLEMS))}, or your own logo ({' '.join(EMBLEM_FILES)})")
    parser.add_argument("--style", default="flat", choices=["flat", "forged", "3d", "painted", "drawn"])
    parser.add_argument("--font", default="anton", help=f"{' '.join(sorted(FONTS))}, or the path of your font file")
    parser.add_argument("--sub-font", default="montserrat", help=f"{' '.join(sorted(FONTS))}, or the path of your font file")
    parser.add_argument("--colors", default="#e8492b,#ffc14d", help="primary,secondary")
    parser.add_argument("--ink", default="#1b1620", help="title on light backgrounds")
    parser.add_argument("--paper", default="#f7efe2", help="title on dark backgrounds")
    parser.add_argument("--track", type=float, default=0.06, help="letter spacing, in cap heights")
    parser.add_argument("--slant", type=float, default=0.0, help="lean of the letters, 0.2 = italic")
    parser.add_argument("--cut", type=float, help="width of the slice through the title, 0 = none (0.075 with --emblem forge, else 0)")
    parser.add_argument("--no-caps", dest="caps", action="store_false", help="keep the case of --name")
    parser.add_argument("--width", type=int, default=2400, help="width of the horizontal PNG")
    parser.add_argument("--seed", type=int, default=7, help="strokes of painted, wobble of drawn")
    parser.add_argument("--only", default="", help="layouts to make: horizontal,stacked,wordmark,icon (default all)")
    parser.add_argument("--gpu", action="store_true", help="3d and painted on the graphics card")
    parser.add_argument("--out", required=True, help="output folder")
    args = parser.parse_args()
    if args.emblem not in EMBLEMS and not args.emblem.lower().endswith(EMBLEM_FILES):
        parser.error(f"--emblem: write one of {' '.join(sorted(EMBLEMS))}, or a {' '.join(EMBLEM_FILES)} file")
    if len(args.colors.split(",")) != 2:
        parser.error("--colors takes two colours: primary,secondary")
    if args.cut is None: # the slice echoes the forge: under another mark it reads as broken letters
        args.cut = 0.075 if args.emblem == "forge" else 0.0
    return export(args)

if __name__ == "__main__":
    sys.exit(main())
