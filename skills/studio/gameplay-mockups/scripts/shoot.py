#!/usr/bin/env python3
"""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""

 ██╗  ██╗ █████╗ ██████╗ ████████╗ █████╗ ███╗   ██╗██╗ █████╗
 ╚██╗██╔╝██╔══██╗██╔══██╗╚══██╔══╝██╔══██╗████╗  ██║██║██╔══██╗
  ╚███╔╝ ███████║██████╔╝   ██║   ███████║██╔██╗ ██║██║███████║
  ██╔██╗ ██╔══██║██╔══██╗   ██║   ██╔══██║██║╚██╗██║██║██╔══██║
 ██╔╝ ██╗██║  ██║██║  ██║   ██║   ██║  ██║██║ ╚████║██║██║  ██║
 ╚═╝  ╚═╝╚═╝  ╚═╝╚═╝  ╚═╝   ╚═╝   ╚═╝  ╚═╝╚═╝  ╚═══╝╚═╝╚═╝  ╚═╝

Edition:
##  04/12/2026 by MaxPeix

File Name:
##  shoot.py

File Description:
##  Renders the scenes of a game folder to PNG in headless Chrome (WebGL2 through SwiftShader, or the GPU), all in one page:
##  stills, style x scene batches (--look), quality (--ss, --accum, --4k), turntables and animations (GIF / MP4), sprite sheets,
##  parallax layers, a render cache, image metrics (dark / washed out / flat warnings), --watch and a live preview (--serve).
##  One short line per image, the stack only on error; the images go to <game folder>/out/
"""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
from __future__ import annotations # Used for the Playwright type hints without importing it
import base64 # Used for the PNG sent by Chrome
import functools # Used for partial
import hashlib # Used for sha1
import http.server # Used for the live preview server
import itertools # Used for product
import json # Used for the cache file, the settings
import os # Used for environ, path
import pathlib # Used for Path
import re # Used for compile, sub
import shutil # Used for which
import subprocess # Used for ffmpeg
import sys # Used for argv, exit
import time # Used for time, sleep
import typing # Used for TYPE_CHECKING

# Playwright is imported where it runs, so --help works without it
if typing.TYPE_CHECKING:
    from playwright.sync_api import Browser, Page, Playwright

# Chrome / Chromium installed on Linux, Windows or macOS (else the Chromium of Playwright)
CHROME_PATHS = [
    "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser",
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
]
# The graphics card when there is one; else, or with --cpu, software WebGL2: slower, the same image on every computer
GL_ARGS = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist",
           "--allow-file-access-from-files"]
GPU_ARGS = ["--use-gl=angle", "--use-angle=default", "--enable-gpu", "--ignore-gpu-blocklist", "--enable-unsafe-swiftshader",
            "--allow-file-access-from-files"]
SOFTWARE = "software (SwiftShader)"
NVIDIA = pathlib.Path("/proc/driver/nvidia/version") # Linux laptop with two cards: ask for this one, not the processor's
NVIDIA_ENV = {"__NV_PRIME_RENDER_OFFLOAD": "1", "__GLX_VENDOR_LIBRARY_NAME": "nvidia"}
CARD_JS = """()=>{ const g=document.createElement('canvas').getContext('webgl2'), e=g&&g.getExtension('WEBGL_debug_renderer_info');
    const name=e?g.getParameter(e.UNMASKED_RENDERER_WEBGL):''; if(g) g.getExtension('WEBGL_lose_context')?.loseContext(); return name; }"""
LEVEL_TIME = {"draft": 1, "normal": 1, "standard": 1, "high": 4, "final": 20} # time limit of a level, times the one of --timeout
SCENE_KEY = re.compile(r"SCENES(?:\[['\"]?([\w-]+)['\"]?\]|\.(\w+))\s*=") # SCENES['01']= or SCENES.name=
SCENE_LABEL = re.compile(r"return\s*\{[^;]*?\bname:\s*['\"]([^'\"]+)['\"]") # the name: of the returned scene
NOISE = ("GPU stall", "Automatic fallback to software WebGL", "swiftshader") # console lines that say nothing
SHARED = ("engine.js", "noise.js", "materials.js", "build.js", "voxel.js", "models.js", "world.js", "assets.js", "hud.js", "text.js", "ui.js", "juice.js",
          "inspect.js", "flat2d.js", "media.js", "media_draw.js", "media_print.js", "formats.js", "game.js", "render.html") # files every scene depends on
INSPECT_MS = 1000 # for one scene, before a draft
OPTIONAL = ("/noise.js", "/materials.js", "/build.js", "/voxel.js", "/text.js", "/ui.js", "/juice.js", "/inspect.js", "/flat2d.js",
            "/media.js", "/media_draw.js", "/media_print.js", "/formats.js", "/game.js") # may be missing: no warning
QUALITIES = ("draft", "normal", "standard", "high", "final")
FINAL_SOFTWARE = 16 # frames of `final` without a graphics card
USAGE = """usage: shoot.py <game folder> [scene...] [options]
  --w 1920 --h 1080      size             --4k            3840x2160 (print, wallpaper)
  --quality LEVEL        draft (half size), standard (= normal), high (8 frames averaged: anti-aliasing, soft sun, no
                         noise), final (64 frames: lens blur, soft lamp shadows, bounce light, glossy reflections, motion blur; to deliver);
                         without it: high on a graphics card, standard in software
  --ss N                 supersample      --accum N       N jittered frames averaged (both win over the level)
  --tiles                draws the picture in parts (by itself above 10 million pixels)
  --look a,b             each scene in each LOOKS style (style x scene batch: name_look.png)
  --medium a,b           drawn by a MEDIA technique (media.js), --set key=value,...: its settings (value u: 0..1 over the frames)
  --format a,b           size, crop and overlay of a FORMATS entry (formats.js)         --safe  draws its safe zones
  --transparent          alpha instead of the sky (no HUD)
  --buffer a,b           debug view of a buffer: depth normal albedo id light sun shadow cover
  --turntable [N]        N frames around the target (24)    --frames N   N frames over time (--fps 12)
  --gif / --mp4          assemble the frames (ffmpeg, else Pillow for the GIF)
  --sheet [COLS]         the frames tiled into one sprite sheet (no HUD)
  --variants N           N versions of the scene (other seeds) on one numbered contact sheet, draft unless --quality
  --variant K            the version K of the sheet, alone, at full quality (0: as written)
  --layers a-b,b-c,c-    parallax layers by distance (alpha PNG each, the last one with the sky)
  --cpu                  software renderer, the same picture on every computer (else the graphics card when there is one)
  --gpu                  warns when no card is found      --timeout S     per image at 1080p, standard (180; more for bigger or finer)
  --name                 NN_name file names                --preview [W]   small jpg in out/preview/ (640)
  --force                ignore the render cache           --no-hud        without the HUD
  --no-inspect           renders without the check of the scene (inspect_scene.py), or a scene it stopped
  --watch                render again on every save        --serve [PORT]  live preview in the browser (8765)
"""

def chrome() -> str | None:
    """Path of the browser to use, None for the Chromium of Playwright."""
    if os.environ.get("CHROME_PATH"):
        return os.environ["CHROME_PATH"]
    return next((path for path in CHROME_PATHS if os.path.exists(path)), None)

def take_value(args: list[str], flag: str, default: int, optional: bool = False) -> int:
    """Removes `flag VALUE` from args and returns VALUE (default when absent, or when VALUE is optional and missing)."""
    if flag not in args:
        return 0 if optional else default
    i = args.index(flag)
    if i + 1 < len(args) and args[i + 1].isdigit():
        value = int(args[i + 1])
        del args[i:i + 2]
        return value
    if not optional:
        raise ValueError(f"{flag} needs a number")
    del args[i]
    return default

def take_text(args: list[str], flag: str) -> str | None:
    """Removes `flag TEXT` from args and returns TEXT (None when absent)."""
    if flag not in args:
        return None
    i = args.index(flag)
    if i + 1 >= len(args) or args[i + 1].startswith("--"):
        raise ValueError(f"{flag} needs a value")
    value = args[i + 1]
    del args[i:i + 2]
    return value

def take_flag(args: list[str], flag: str) -> bool:
    """Removes flag from args and tells if it was there."""
    if flag not in args:
        return False
    args.remove(flag)
    return True

def parse_set(text: str) -> dict[str, object]:
    """'progress=0.5,paper=laid' -> {"progress": 0.5, "paper": "laid"} (numbers, true / false, else text)."""
    out: dict[str, object] = {}
    for part in text.split(","):
        key, equal, value = part.partition("=")
        if not equal:
            raise ValueError(f"--set: '{part}' is not key=value")
        try:
            out[key.strip()] = json.loads(value)
        except ValueError:
            out[key.strip()] = value.strip()
    return out

def file_name(key: str, label: str | None, pos: int, numbered: bool) -> str:
    """out/ name of a scene: the key, or NN_name with --name (NN: the key when it is a number, else the position)."""
    if not numbered:
        return key
    prefix = key if key.isdigit() else f"{pos:02d}"
    slug = re.sub(r"[^\w-]+", "-", (label or ("" if key.isdigit() else key)).strip().lower()).strip("-")
    return f"{prefix}_{slug}" if slug else prefix

def parse_layers(text: str) -> list[list[float]]:
    """'0-30,30-120,120-' -> [[0, 30, 0], [30, 120, 0], [120, 1e9, 1]] (near, far, sky on the last layer)."""
    bands = []
    for part in text.split(","):
        near, _, far = part.partition("-")
        bands.append([float(near or 0), float(far) if far else 1e9, 0])
    bands[-1][2] = 1
    return bands

# ========== images ==========
def preview(png: pathlib.Path, width: int) -> None:
    """Small jpg of the image in out/preview/, to look at it for a few tokens."""
    try:
        from PIL import Image
    except ImportError:
        return
    folder = png.parent / "preview"
    folder.mkdir(exist_ok=True)
    with Image.open(png) as image:
        image.convert("RGB").resize((width, round(image.height * width / image.width))).save(folder / (png.stem + ".jpg"), quality=82)

def assemble(frames: list[pathlib.Path], base: pathlib.Path, opts: dict) -> list[str]:
    """GIF / MP4 / sprite sheet from the frames; returns the names written."""
    done, fps = [], opts["fps"]
    pattern = str(frames[0].parent / "%03d.png")
    ffmpeg = shutil.which("ffmpeg")
    if opts["gif"]:
        gif = base.with_suffix(".gif")
        width = min(opts["w"], 960)
        if ffmpeg:
            flt = f"scale={width}:-1:flags=lanczos,split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=sierra2_4a"
            subprocess.run([ffmpeg, "-loglevel", "error", "-y", "-framerate", str(fps), "-i", pattern, "-vf", flt, "-loop", "0", str(gif)], check=True)
        else:
            from PIL import Image
            images = [Image.open(f).convert("RGB").resize((width, round(opts["h"] * width / opts["w"]))) for f in frames]
            images[0].save(gif, save_all=True, append_images=images[1:], duration=round(1000 / fps), loop=0)
        done.append(gif.name)
    if opts["mp4"]:
        if not ffmpeg:
            print("  mp4 skipped: ffmpeg missing (check_env.py gives the install command)")
        else:
            mp4 = base.with_suffix(".mp4")
            subprocess.run([ffmpeg, "-loglevel", "error", "-y", "-framerate", str(fps), "-i", pattern, "-c:v", "libx264", "-pix_fmt", "yuv420p",
                            "-crf", "18", "-vf", "pad=ceil(iw/2)*2:ceil(ih/2)*2", str(mp4)], check=True)
            done.append(mp4.name)
    if opts["sheet"]:
        from PIL import Image
        cols = opts["sheet"] if opts["sheet"] > 1 else min(len(frames), 8)
        rows = -(-len(frames) // cols)
        with Image.open(frames[0]) as first:
            cw, ch = first.size
        sheet = Image.new("RGBA", (cw * cols, ch * rows), (0, 0, 0, 0))
        for i, frame in enumerate(frames):
            with Image.open(frame) as image:
                sheet.paste(image.convert("RGBA"), ((i % cols) * cw, (i // cols) * ch))
        path = base.parent / (base.name + "_sheet.png")
        sheet.save(path)
        done.append(path.name)
    return done

def contact_sheet(images: list[pathlib.Path], path: pathlib.Path) -> None:
    """Numbered contact sheet of the variants, at most 2560 pixels wide; the numbers are the ones of --variant."""
    from PIL import Image, ImageDraw, ImageFont
    cols = next(n for n in range(1, len(images) + 1) if n * n >= len(images))
    with Image.open(images[0]) as first:
        cw = min(first.width, 2560 // cols)
        ch = round(first.height * cw / first.width)
    sheet = Image.new("RGB", (cw * cols, ch * -(-len(images) // cols)), (18, 18, 20))
    draw, font = ImageDraw.Draw(sheet), ImageFont.load_default(max(16, cw // 26))
    for i, file in enumerate(images):
        x, y = (i % cols) * cw, (i // cols) * ch
        with Image.open(file) as image:
            sheet.paste(image.convert("RGB").resize((cw, ch), Image.Resampling.LANCZOS), (x, y))
        box = draw.textbbox((x + 14, y + 10), str(i), font=font)
        draw.rectangle((box[0] - 8, box[1] - 6, box[2] + 8, box[3] + 6), fill=(18, 18, 20))
        draw.text((x + 14, y + 10), str(i), font=font, fill=(255, 255, 255))
    sheet.save(path)

# ========== cache ==========
def scene_sources(text: str) -> dict[str, str]:
    """Source text of each scene of scenes.js (the head of the file + its own block up to the next SCENES key)."""
    marks = [(m.start(), m.group(1) or m.group(2)) for m in SCENE_KEY.finditer(text)]
    head = text[:marks[0][0]] if marks else text
    return {key: head + text[start:(marks[i + 1][0] if i + 1 < len(marks) else len(text))] for i, (start, key) in enumerate(marks)}

def cache_key(folder: pathlib.Path, source: str, job: dict) -> str:
    """Hash of everything an image depends on: the shared files, the assets, the scene source, the job options."""
    digest = hashlib.sha1(source.encode())
    for name in SHARED:
        path = folder / name
        if path.exists():
            digest.update(path.read_bytes())
    assets = folder / "assets"
    for path in sorted(assets.rglob("*")) if assets.is_dir() else []:
        digest.update(f"{path}{path.stat().st_mtime_ns}".encode())
    digest.update(json.dumps(job, sort_keys=True).encode())
    return digest.hexdigest()

# ========== render ==========
def new_page(browser: Browser, url: str, width: int, height: int, logs: list[str]) -> Page:
    """Opens the render page once; its console lines go to logs."""
    page = browser.new_page(viewport={"width": width, "height": height})
    page.on("console", lambda msg: logs.append(msg.text) if msg.type in ("warning", "error") and not (
        msg.text.startswith("Failed to load") and msg.location.get("url", "").endswith(OPTIONAL)) else None)
    page.on("pageerror", lambda err: logs.append(str(err)))
    page.goto(url)
    page.wait_for_function("typeof __run==='function'")
    return page

def jobs_of(opts: dict) -> list[dict]:
    """The images to make for each scene: [{suffix, frame (or None), run options of __run}]."""
    out = []
    kinds = itertools.product(opts["looks"] or [None], opts["media"] or [None], opts["formats"] or [None], opts["buffers"] or [None])
    for look, medium, output, buffer in kinds:
        base = {"look": look, "metrics": True}
        extra = {"medium": medium, "format": output, "buffer": buffer, "set": opts["set"], "transparent": opts["transparent"], "safe": opts["safe"],
                 "quality": opts["quality"], "ss": opts["ss"], "accum": opts["accum"], "tiles": opts["tiles"], "variant": opts["variant"], **opts["size"]}
        base.update({key: value for key, value in extra.items() if value})
        suffix = "".join(f"_{part}" for part in (look, medium, output, buffer, "alpha" if opts["transparent"] else None,
                                                  f"v{opts['variant']}" if opts["variant"] else None) if part)
        if opts["layers"]:
            out += [{"suffix": f"{suffix}_layer{i}", "frame": None, "run": {**base, "layer": band, "hud": False}}
                    for i, band in enumerate(opts["layers"])]
        elif opts["variants"]:
            out += [{"suffix": f"{suffix}_variants", "frame": i, "run": {**base, "variant": i, "hud": not opts["no_hud"]}} for i in range(opts["variants"])]
        elif opts["count"]:
            n = opts["count"]
            for i in range(n):
                run = {**base, "frame": {"i": i, "n": n}, "t": i / opts["fps"], "hud": not opts["no_hud"]}
                if opts["turntable"]:
                    run["orbit"] = 360 * i / n
                out.append({"suffix": suffix, "frame": i, "run": run})
        else:
            out.append({"suffix": suffix, "frame": None, "run": {**base, "hud": not opts["no_hud"]}})
    return out

def card_name(renderer: str) -> str:
    """'ANGLE (NVIDIA Corporation, NVIDIA GeForce RTX 3050/PCIe/SSE2, OpenGL ES 3.2)' -> 'NVIDIA GeForce RTX 3050'."""
    if not renderer or any(n in renderer for n in ("SwiftShader", "llvmpipe", "softpipe", "Basic Render")):
        return SOFTWARE
    parts = renderer.split(", ")
    return parts[1].split("/")[0] if len(parts) > 1 else renderer

def lint_lines(scene: str, lints: list[dict]) -> list[str]:
    """What the page found wrong in a scene: 'lint: <scene> <code>: <what> -> <fix>'."""
    return [f"lint: {scene} {entry['code']}: {entry['what']}" + (f" -> {entry['fix']}" if entry["fix"] else "") for entry in lints]

class Shooter:
    """One browser and one page for the whole batch, opened at the first image that is not in the cache."""

    def __init__(self, pw: Playwright, folder: pathlib.Path, opts: dict) -> None:
        self.opts, self.logs = opts, []
        self.lints: list[dict] = [] # of the last image
        self.url = (folder / "render.html").as_uri() + f"?w={opts['w']}&h={opts['h']}"
        self.card = SOFTWARE
        for args in ([] if opts["cpu"] else [GPU_ARGS]) + [GL_ARGS]: # no card: the software renderer, the same on every computer
            env = {**os.environ, **(NVIDIA_ENV if args is GPU_ARGS and NVIDIA.exists() else {})}
            self.browser = pw.chromium.launch(executable_path=chrome(), args=args, env=env)
            self.page = new_page(self.browser, self.url, opts["w"], opts["h"], self.logs)
            self.card = card_name(self.page.evaluate(CARD_JS))
            if self.card != SOFTWARE or args is GL_ARGS:
                break
            self.browser.close()
        self.level = opts["quality"] or ("standard" if self.card == SOFTWARE else "high")
        self.size, self.cdp = (opts["w"], opts["h"]), None

    def save(self, png: pathlib.Path) -> None:
        """PNG of the page with its alpha; the fast compression of Chrome (a little bigger, several times quicker to write)."""
        if self.cdp is None:
            self.cdp = self.page.context.new_cdp_session(self.page)
            self.cdp.send("Emulation.setDefaultBackgroundColorOverride", {"color": {"r": 0, "g": 0, "b": 0, "a": 0}})
        shot = self.cdp.send("Page.captureScreenshot", {"format": "png", "optimizeForSpeed": True})
        png.write_bytes(base64.b64decode(shot["data"]))

    def image(self, scene: str, run: dict, png: pathlib.Path) -> tuple[str | None, dict | None, list[str]]:
        """Renders one image to png; returns (error, info, console warnings)."""
        from playwright.sync_api import Error as PwError # pylint: disable=import-outside-toplevel
        run, self.lints = {**run, "quality": self.level}, []
        if self.level == "final" and self.card == SOFTWARE:
            run.setdefault("accum", FINAL_SOFTWARE)
        width, height = self.page.evaluate("o=>__size(o)", run)
        if self.size != (width, height):
            self.page.set_viewport_size({"width": width, "height": height})
            self.size = (width, height)
        self.page.evaluate("([n,o])=>{ window.__done=false; setTimeout(()=>__run(n,o),0); }", [scene, run])
        limit = round(self.opts["timeout"] * max(1, width * height / (1920 * 1080)) * LEVEL_TIME[self.level])
        what = f"{width}x{height}, {self.level}, {self.card}"
        try:
            self.page.wait_for_function("window.__done===true", timeout=limit * 1000, polling=25)
        except PwError as err:
            cause = f"not drawn after {limit}s" if "Timeout" in str(err) else "the page stopped: " + str(err).splitlines()[0]
            self.page.close(run_before_unload=False)
            self.logs.clear()
            self.page, self.cdp = new_page(self.browser, self.url, *self.size, self.logs), None
            return f"{cause} ({what}): endless loop, too many triangles, or a lower --quality / a longer --timeout", None, []
        error = self.page.evaluate("window.__err")
        self.lints = self.page.evaluate("window.__lints||[]")
        warns = [line[:200] for line in dict.fromkeys(self.logs) if not any(n in line for n in NOISE)]
        self.logs.clear() # cleared here, not before the image: the first one also tells the errors of the page load (a broken file)
        if error:
            return error, None, warns
        info = self.page.evaluate("window.__info")
        try:
            self.save(png)
        except PwError as err:
            return f"drawn, but its PNG was not written ({what}): {str(err).splitlines()[0]}", None, warns
        return None, info, warns

def tell(lines: list[str], told: set[str]) -> None:
    """Prints the lint lines not printed yet."""
    for line in lines:
        if line not in told:
            told.add(line)
            print(line)

def inspect(folder: pathlib.Path, scenes: list[str], opts: dict) -> dict[str, dict]:
    """Checks the scenes before their render (inspect_scene.py, in node); without node, says it once and checks nothing.
    A draft waits INSPECT_MS for each scene at most: what is left out is said, and checked before the next better render."""
    import inspect_scene # pylint: disable=import-outside-toplevel,cyclic-import
    try:
        return inspect_scene.check(folder, scenes, budget=INSPECT_MS if opts["quality"] == "draft" else 0, media=[*opts["media"], *opts["looks"]])
    except (OSError, RuntimeError, ValueError) as err:
        print(f"  warn: scenes not checked before the render: {str(err)[:200]}")
        return {}

def stopped(scene: str, entry: dict | None) -> bool:
    """Prints the problems found in a scene, the worst 5; True when one is an error: not rendered."""
    lines = [find["line"] for find in (entry or {}).get("finds", []) if find["level"] != "info"]
    for line in lines[:5]:
        print(line[:300])
    if len(lines) > 5:
        print(f"  {len(lines) - 5} more: inspect_scene.py")
    if (entry or {}).get("left"):
        print(f"  {scene}: not checked in the time of a draft: {', '.join(entry['left'])} (inspect_scene.py does all)")
    if not any(line.startswith("error") for line in lines):
        return False
    print(f"FAIL {scene}: not rendered, errors above (--no-inspect renders it as it is)")
    return True

def shoot(folder: pathlib.Path, scenes: list[tuple[int, str]], opts: dict) -> int:
    """Renders every job of every scene, one line per image (one per animation); returns the number of failed images."""
    failed, count, skipped, total, card = 0, 0, 0, time.time(), ""
    out_dir = folder / "out"
    out_dir.mkdir(exist_ok=True)
    cache_path = out_dir / ".cache.json"
    cache = json.loads(cache_path.read_text()) if cache_path.exists() and not opts["force"] else {}
    sources = scene_sources((folder / "scenes.js").read_text(encoding="utf-8"))
    checked: dict[str, dict] | None = {} if opts["no_inspect"] else None # filled at the first image that is not in the cache
    told: set[str] = set() # a lint line is printed once for a scene, whatever its looks and frames
    from playwright.sync_api import sync_playwright # pylint: disable=import-outside-toplevel
    with sync_playwright() as pw:
        shooter = None
        for pos, scene in scenes:
            source = sources.get(scene, "")
            labels = SCENE_LABEL.findall(source)
            groups: dict[str, list[pathlib.Path]] = {}
            seen = False # the scene was checked in this run
            for job in jobs_of(opts):
                stem = file_name(scene, labels[-1] if labels else None, pos, opts["name"]) + job["suffix"]
                frame = job["frame"]
                png = out_dir / (f"{stem}_frames/{frame:03d}.png" if frame is not None else f"{stem}.png")
                png.parent.mkdir(exist_ok=True)
                if frame is not None:
                    groups.setdefault(stem, []).append(png)
                key = cache_key(folder, source, {**job["run"], "w": opts["w"], "h": opts["h"], "cpu": opts["cpu"]})
                if cache.get(str(png)) == key and png.exists():
                    skipped += 1
                    tell(cache.get(f"lint {png}", []), told)
                    continue
                if checked is None:
                    checked = inspect(folder, [name for _, name in scenes[[key for _, key in scenes].index(scene):]], opts)
                if not seen:
                    seen = True
                    if stopped(scene, checked.get(scene)):
                        failed, count = failed + 1, count + 1
                        groups.clear()
                        break
                if shooter is None:
                    shooter = Shooter(pw, folder, opts)
                start = time.time()
                error, info, warns = shooter.image(scene, job["run"], png)
                count += 1
                if error:
                    failed += 1
                    cache.pop(str(png), None)
                    print(f"FAIL {scene}{job['suffix']}: {error.splitlines()[0][:300]}")
                    print("\n".join("  " + line for line in error.splitlines()[1:12]))
                else:
                    info = info or {}
                    cache[str(png)] = key
                    if opts["preview"] and frame is None:
                        preview(png, opts["preview"])
                    metric = info.get("metrics") or {}
                    flags = f" [{', '.join(metric['warn'])}]" if metric.get("warn") else ""
                    if frame is None or frame == 0:
                        print(f"ok {scene}{job['suffix']} {time.time() - start:.1f}s {info.get('tris', 0) // 1000}k tris -> {png.relative_to(folder)}{flags}")
                for line in warns[:4]:
                    print("  warn:", line)
                lines = lint_lines(scene, shooter.lints)
                cache.pop(f"lint {png}", None)
                if lines: # kept with the image: a cached one says it again
                    cache[f"lint {png}"] = lines
                tell(lines, told)
            for stem, frames in groups.items():
                if opts["variants"] and all(f.exists() for f in frames):
                    contact_sheet(frames, out_dir / f"{stem}.png")
                    print(f"ok {stem}: {len(frames)} variants -> out/{stem}.png (--variant K draws one alone)")
                if any(opts[k] for k in ("gif", "mp4", "sheet")) and all(f.exists() for f in frames):
                    made = assemble(frames, out_dir / stem, opts)
                    print(f"ok {stem}: {len(frames)} frames -> {', '.join(made)}")
        if shooter is not None:
            card = f" on {shooter.card}, {shooter.level}"
            if opts["gpu"] and "software" in card:
                print("  warn: --gpu found no graphics card, drawn by the processor")
            shooter.browser.close()
    cache_path.write_text(json.dumps(cache))
    cached = f", {skipped} from the cache (--force to redo)" if skipped else ""
    print(f"{count - failed}/{count} rendered in {time.time() - total:.1f}s{card}{cached}")
    return failed

# ========== watch / serve ==========
def watch(folder: pathlib.Path, scenes: list[tuple[int, str]], opts: dict) -> int:
    """Renders again each time a file of the game changes (the cache keeps the scenes that did not change); Ctrl+C to stop."""
    def stamp() -> list[float]:
        return [p.stat().st_mtime for p in sorted(folder.glob("*.js")) + sorted(folder.glob("assets/*"))]
    last = None
    try:
        while True:
            now = stamp()
            if now != last:
                last = now
                shoot(folder, scenes, opts)
                print("watching (Ctrl+C to stop)...")
            time.sleep(1)
    except KeyboardInterrupt:
        return 0

def serve(folder: pathlib.Path, port: int, scene: str) -> int:
    """Serves the game folder on localhost for the live preview (render.html?live=1)."""
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, format: str, *args: object) -> None: # pylint: disable=redefined-builtin
            del format, args # silent server
    handler = functools.partial(Quiet, directory=str(folder))
    with http.server.ThreadingHTTPServer(("127.0.0.1", port), handler) as server:
        print(f"live preview: http://127.0.0.1:{port}/render.html?live=1&s={scene} (drag: orbit, wheel: zoom, R: reset; Ctrl+C to stop)", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
    return 0

def main() -> int:
    args = sys.argv[1:]
    if "-h" in args or "--help" in args:
        print(USAGE, end="")
        return 0
    try:
        big = take_flag(args, "--4k")
        size = [key for key, opt in (("w", "--w"), ("h", "--h")) if opt in args]
        opts = {"w": take_value(args, "--w", 3840 if big else 1920), "h": take_value(args, "--h", 2160 if big else 1080),
                "timeout": take_value(args, "--timeout", 180), "preview": take_value(args, "--preview", 640, optional=True),
                "name": take_flag(args, "--name"), "ss": take_value(args, "--ss", 0), "accum": take_value(args, "--accum", 0),
                "variants": take_value(args, "--variants", 9, optional=True), "variant": take_value(args, "--variant", 0),
                "tiles": take_flag(args, "--tiles"), "quality": take_text(args, "--quality") or "",
                "turntable": take_value(args, "--turntable", 24, optional=True), "frames": take_value(args, "--frames", 0),
                "fps": take_value(args, "--fps", 12), "gif": take_flag(args, "--gif"), "mp4": take_flag(args, "--mp4"),
                "sheet": take_value(args, "--sheet", 1, optional=True), "gpu": take_flag(args, "--gpu"), "cpu": take_flag(args, "--cpu"), "force": take_flag(args, "--force"),
                "no_hud": take_flag(args, "--no-hud"), "no_inspect": take_flag(args, "--no-inspect"), "watch": take_flag(args, "--watch"),
                "serve": take_value(args, "--serve", 8765, optional=True)}
        for name, flag in (("looks", "--look"), ("media", "--medium"), ("formats", "--format"), ("buffers", "--buffer")):
            text = take_text(args, flag)
            opts[name] = text.split(",") if text else []
        settings = take_text(args, "--set")
        opts["set"] = parse_set(settings) if settings else {}
        opts["transparent"], opts["safe"] = take_flag(args, "--transparent"), take_flag(args, "--safe")
        if opts["quality"] and opts["quality"] not in QUALITIES:
            raise ValueError(f"--quality: {' '.join(QUALITIES)}")
        opts["size"] = {key: opts[key] for key in size}
        layers = take_text(args, "--layers")
        if opts["variants"]:
            if layers or opts["turntable"] or opts["frames"] or opts["variant"]:
                raise ValueError("--variants: alone, without --variant, --layers, --turntable, --frames")
            opts["quality"] = opts["quality"] or "draft"
    except ValueError as err:
        sys.stderr.write(f"{err}\n{USAGE}")
        return 2
    if not args or any(arg.startswith("--") for arg in args):
        sys.stderr.write(USAGE)
        return 2
    opts["layers"] = parse_layers(layers) if layers else []
    opts["count"] = opts["turntable"] or opts["frames"]
    opts["no_hud"] = opts["no_hud"] or bool(opts["sheet"] or opts["turntable"])
    folder = pathlib.Path(args[0]).resolve()
    keys = [key or name for key, name in SCENE_KEY.findall((folder / "scenes.js").read_text(encoding="utf-8"))]
    wanted = args[1:] or keys
    if not wanted:
        sys.stderr.write(f"no scene in {folder / 'scenes.js'}\n")
        return 1
    if opts["serve"]:
        return serve(folder, opts["serve"], wanted[0])
    if (opts["gif"] or opts["mp4"] or opts["sheet"]) and not opts["count"]:
        sys.stderr.write("--gif / --mp4 / --sheet need --turntable or --frames\n")
        return 2
    scenes = [(keys.index(key) + 1 if key in keys else i + 1, key) for i, key in enumerate(wanted)]
    if opts["watch"]:
        return watch(folder, scenes, opts)
    return 1 if shoot(folder, scenes, opts) else 0

if __name__ == "__main__":
    sys.exit(main())
