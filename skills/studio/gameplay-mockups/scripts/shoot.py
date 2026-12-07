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
##  Renders the scenes of a game folder to PNG in headless Chrome (WebGL2 through SwiftShader), all in one page:
##  python3 shoot.py <game folder> [scene...] [--w 1920 --h 1080] [--name] [--preview [W]] [--timeout S];
##  the images go to <game folder>/out/, one short line per scene, the stack only on error
"""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
import os # Used for environ, path
import pathlib # Used for Path
import re # Used for compile, sub
import sys # Used for argv, exit
import time # Used for time
from playwright.sync_api import Error as PwError # Used for the per-scene timeout
from playwright.sync_api import sync_playwright # Used for sync_playwright
from playwright.sync_api import Browser, Page # Used for the type hints

# Chrome / Chromium installed on Linux, Windows or macOS (else the Chromium of Playwright)
CHROME_PATHS = [
    "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser",
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
]
# Software WebGL2, the same image on every computer
GL_ARGS = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist",
           "--allow-file-access-from-files"]
SCENE_KEY = re.compile(r"SCENES(?:\[['\"]?([\w-]+)['\"]?\]|\.(\w+))\s*=") # SCENES['01']= or SCENES.name=
NOISE = ("GPU stall", "Automatic fallback to software WebGL", "swiftshader") # console lines that say nothing
USAGE = "usage: shoot.py <game folder> [scene...] [--w 1920 --h 1080] [--name] [--preview [W]] [--timeout S]\n"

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

def new_page(browser: Browser, url: str, width: int, height: int, logs: list[str]) -> Page:
    """Opens the render page once; its console lines go to logs."""
    page = browser.new_page(viewport={"width": width, "height": height})
    page.on("console", lambda msg: logs.append(msg.text) if msg.type in ("warning", "error") else None)
    page.on("pageerror", lambda err: logs.append(str(err)))
    page.goto(url)
    page.wait_for_function("typeof __run==='function'")
    return page

def shoot(folder: pathlib.Path, scenes: list[tuple[int, str]], opts: dict) -> int:
    """Renders the scenes in one page, one line each; returns the number of failed scenes."""
    failed, total = 0, time.time()
    out_dir = folder / "out"
    out_dir.mkdir(exist_ok=True)
    url = (folder / "render.html").as_uri() + f"?w={opts['w']}&h={opts['h']}"
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=chrome(), args=GL_ARGS)
        logs: list[str] = []
        page = new_page(browser, url, opts["w"], opts["h"], logs)
        for pos, scene in scenes:
            logs.clear()
            start = time.time()
            page.evaluate("n=>setTimeout(()=>__run(n),0)", scene)
            try:
                page.wait_for_function("window.__done===true", timeout=opts["timeout"] * 1000, polling=100)
            except PwError:
                failed += 1
                print(f"FAIL {scene}: no image after {opts['timeout']}s (an endless loop or too many triangles?)")
                page.close(run_before_unload=False)
                page = new_page(browser, url, opts["w"], opts["h"], logs)
                continue
            error = page.evaluate("window.__err")
            warns = [line[:200] for line in dict.fromkeys(logs) if not any(n in line for n in NOISE)]
            if error:
                failed += 1
                print(f"FAIL {scene}: {error.splitlines()[0][:300]}")
                print("\n".join("  " + line for line in error.splitlines()[1:12]))
            else:
                info = page.evaluate("window.__info")
                png = out_dir / (file_name(scene, info.get("name"), pos, opts["name"]) + ".png")
                page.screenshot(path=str(png))
                if opts["preview"]:
                    preview(png, opts["preview"])
                print(f"ok {scene} {time.time() - start:.1f}s {info['tris'] // 1000}k tris -> out/{png.name}")
            for line in warns[:4]:
                print("  warn:", line)
        browser.close()
    print(f"{len(scenes) - failed}/{len(scenes)} ok in {time.time() - total:.1f}s")
    return failed

def main() -> int:
    args = sys.argv[1:]
    try:
        opts = {"w": take_value(args, "--w", 1920), "h": take_value(args, "--h", 1080), "timeout": take_value(args, "--timeout", 180),
                "preview": take_value(args, "--preview", 640, optional=True), "name": take_flag(args, "--name")}
    except ValueError as err:
        sys.stderr.write(f"{err}\n{USAGE}")
        return 2
    if not args or any(arg.startswith("--") for arg in args):
        sys.stderr.write(USAGE)
        return 2
    folder = pathlib.Path(args[0]).resolve()
    keys = [key or name for key, name in SCENE_KEY.findall((folder / "scenes.js").read_text(encoding="utf-8"))]
    wanted = args[1:] or keys
    if not wanted:
        sys.stderr.write(f"no scene in {folder / 'scenes.js'}\n")
        return 1
    scenes = [(keys.index(key) + 1 if key in keys else i + 1, key) for i, key in enumerate(wanted)]
    return 1 if shoot(folder, scenes, opts) else 0

if __name__ == "__main__":
    sys.exit(main())
