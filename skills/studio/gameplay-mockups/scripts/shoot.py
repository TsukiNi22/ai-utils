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
import functools # Used for partial
import hashlib # Used for sha1
import http.server # Used for the live preview server
import json # Used for the cache file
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
# Software WebGL2, the same image on every computer; --gpu: the graphics card (faster, may differ a little)
GL_ARGS = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist",
           "--allow-file-access-from-files"]
GPU_ARGS = ["--use-gl=angle", "--use-angle=default", "--enable-gpu", "--ignore-gpu-blocklist", "--enable-unsafe-swiftshader",
            "--allow-file-access-from-files"]
SCENE_KEY = re.compile(r"SCENES(?:\[['\"]?([\w-]+)['\"]?\]|\.(\w+))\s*=") # SCENES['01']= or SCENES.name=
SCENE_LABEL = re.compile(r"return\s*\{[^;]*?\bname:\s*['\"]([^'\"]+)['\"]") # the name: of the returned scene
NOISE = ("GPU stall", "Automatic fallback to software WebGL", "swiftshader") # console lines that say nothing
SHARED = ("engine.js", "models.js", "world.js", "assets.js", "hud.js", "game.js", "render.html") # files every scene depends on
USAGE = """usage: shoot.py <game folder> [scene...] [options]
  --w 1920 --h 1080      size             --4k            3840x2160 (print, wallpaper)
  --ss N                 supersample      --accum N       N jittered frames averaged (anti-aliasing)
  --look a,b             each scene in each LOOKS style (style x scene batch: name_look.png)
  --turntable [N]        N frames around the target (24)    --frames N   N frames over time (--fps 12)
  --gif / --mp4          assemble the frames (ffmpeg, else Pillow for the GIF)
  --sheet [COLS]         the frames tiled into one sprite sheet (no HUD)
  --layers a-b,b-c,c-    parallax layers by distance (alpha PNG each, the last one with the sky)
  --gpu                  render on the graphics card       --timeout S     per image (180)
  --name                 NN_name file names                --preview [W]   small jpg in out/preview/ (640)
  --force                ignore the render cache           --no-hud        without the HUD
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
    page.on("console", lambda msg: logs.append(msg.text) if msg.type in ("warning", "error") else None)
    page.on("pageerror", lambda err: logs.append(str(err)))
    page.goto(url)
    page.wait_for_function("typeof __run==='function'")
    return page

def jobs_of(opts: dict) -> list[dict]:
    """The images to make for each scene: [{suffix, frame (or None), run options of __run}]."""
    out = []
    for look in opts["looks"] or [None]:
        base = {"look": look, "ss": opts["ss"], "accum": opts["accum"], "metrics": True}
        suffix = f"_{look}" if look else ""
        if opts["layers"]:
            out += [{"suffix": f"{suffix}_layer{i}", "frame": None, "run": {**base, "layer": band, "hud": False}}
                    for i, band in enumerate(opts["layers"])]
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

class Shooter:
    """One browser and one page for the whole batch, opened at the first image that is not in the cache."""

    def __init__(self, pw: Playwright, folder: pathlib.Path, opts: dict) -> None:
        self.opts, self.logs = opts, []
        self.url = (folder / "render.html").as_uri() + f"?w={opts['w']}&h={opts['h']}"
        self.browser = pw.chromium.launch(executable_path=chrome(), args=GPU_ARGS if opts["gpu"] else GL_ARGS)
        self.page = new_page(self.browser, self.url, opts["w"], opts["h"], self.logs)

    def image(self, scene: str, run: dict, png: pathlib.Path) -> tuple[str | None, dict | None, list[str]]:
        """Renders one image to png; returns (error, info, console warnings)."""
        from playwright.sync_api import Error as PwError # pylint: disable=import-outside-toplevel
        self.logs.clear()
        self.page.evaluate("([n,o])=>setTimeout(()=>__run(n,o),0)", [scene, run])
        try:
            self.page.wait_for_function("window.__done===true", timeout=self.opts["timeout"] * 1000, polling=100)
        except PwError:
            self.page.close(run_before_unload=False)
            self.page = new_page(self.browser, self.url, self.opts["w"], self.opts["h"], self.logs)
            return f"no image after {self.opts['timeout']}s (an endless loop or too many triangles?)", None, []
        error = self.page.evaluate("window.__err")
        warns = [line[:200] for line in dict.fromkeys(self.logs) if not any(n in line for n in NOISE)]
        if error:
            return error, None, warns
        info = self.page.evaluate("window.__info")
        self.page.screenshot(path=str(png), omit_background=bool(run.get("layer")))
        return None, info, warns

def shoot(folder: pathlib.Path, scenes: list[tuple[int, str]], opts: dict) -> int:
    """Renders every job of every scene, one line per image (one per animation); returns the number of failed images."""
    failed, count, skipped, total = 0, 0, 0, time.time()
    out_dir = folder / "out"
    out_dir.mkdir(exist_ok=True)
    cache_path = out_dir / ".cache.json"
    cache = json.loads(cache_path.read_text()) if cache_path.exists() and not opts["force"] else {}
    sources = scene_sources((folder / "scenes.js").read_text(encoding="utf-8"))
    from playwright.sync_api import sync_playwright # pylint: disable=import-outside-toplevel
    with sync_playwright() as pw:
        shooter = None
        for pos, scene in scenes:
            source = sources.get(scene, "")
            labels = SCENE_LABEL.findall(source)
            groups: dict[str, list[pathlib.Path]] = {}
            for job in jobs_of(opts):
                stem = file_name(scene, labels[-1] if labels else None, pos, opts["name"]) + job["suffix"]
                frame = job["frame"]
                png = out_dir / (f"{stem}_frames/{frame:03d}.png" if frame is not None else f"{stem}.png")
                png.parent.mkdir(exist_ok=True)
                if frame is not None:
                    groups.setdefault(stem, []).append(png)
                key = cache_key(folder, source, {**job["run"], "w": opts["w"], "h": opts["h"], "gpu": opts["gpu"]})
                if cache.get(str(png)) == key and png.exists():
                    skipped += 1
                    continue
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
            for stem, frames in groups.items():
                if any(opts[k] for k in ("gif", "mp4", "sheet")) and all(f.exists() for f in frames):
                    made = assemble(frames, out_dir / stem, opts)
                    print(f"ok {stem}: {len(frames)} frames -> {', '.join(made)}")
        if shooter is not None:
            shooter.browser.close()
    cache_path.write_text(json.dumps(cache))
    cached = f", {skipped} from the cache (--force to redo)" if skipped else ""
    print(f"{count - failed}/{count} rendered in {time.time() - total:.1f}s{cached}")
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
        opts = {"w": take_value(args, "--w", 3840 if big else 1920), "h": take_value(args, "--h", 2160 if big else 1080),
                "timeout": take_value(args, "--timeout", 180), "preview": take_value(args, "--preview", 640, optional=True),
                "name": take_flag(args, "--name"), "ss": take_value(args, "--ss", 1), "accum": take_value(args, "--accum", 1),
                "turntable": take_value(args, "--turntable", 24, optional=True), "frames": take_value(args, "--frames", 0),
                "fps": take_value(args, "--fps", 12), "gif": take_flag(args, "--gif"), "mp4": take_flag(args, "--mp4"),
                "sheet": take_value(args, "--sheet", 1, optional=True), "gpu": take_flag(args, "--gpu"), "force": take_flag(args, "--force"),
                "no_hud": take_flag(args, "--no-hud"), "watch": take_flag(args, "--watch"),
                "serve": take_value(args, "--serve", 8765, optional=True)}
        looks = take_text(args, "--look")
        layers = take_text(args, "--layers")
    except ValueError as err:
        sys.stderr.write(f"{err}\n{USAGE}")
        return 2
    if not args or any(arg.startswith("--") for arg in args):
        sys.stderr.write(USAGE)
        return 2
    opts["looks"] = looks.split(",") if looks else []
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
