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
##  Renders the scenes of a game folder to PNG in headless Chrome (WebGL2 through SwiftShader):
##  python3 shoot.py <game folder> [scene...] [--w 1920 --h 1080]; the images go to <game folder>/out/
"""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
import os # Used for environ, path
import pathlib # Used for Path
import re # Used for findall
import sys # Used for argv, exit
import time # Used for time
from playwright.sync_api import sync_playwright # Used for sync_playwright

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

def chrome() -> str | None:
    """Path of the browser to use, None for the Chromium of Playwright."""
    if os.environ.get("CHROME_PATH"):
        return os.environ["CHROME_PATH"]
    return next((path for path in CHROME_PATHS if os.path.exists(path)), None)

def take_size(args: list[str], flag: str, default: int) -> int:
    """Removes `flag VALUE` from args and returns VALUE (default when absent)."""
    if flag not in args:
        return default
    i = args.index(flag)
    value = int(args[i + 1])
    del args[i:i + 2]
    return value

def shoot(folder: pathlib.Path, scenes: list[str], width: int, height: int) -> int:
    """Renders each scene, prints its time or its JavaScript error; returns the number of failed scenes."""
    failed = 0
    (folder / "out").mkdir(exist_ok=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=chrome(), args=GL_ARGS)
        for scene in scenes:
            page = browser.new_page(viewport={"width": width, "height": height})
            logs: list[str] = []
            page.on("console", lambda msg: logs.append(msg.text))
            page.on("pageerror", lambda err: logs.append("ERROR " + str(err)))
            start = time.time()
            page.goto((folder / "render.html").as_uri() + f"?s={scene}&w={width}&h={height}")
            page.wait_for_function("window.__done===true", timeout=900000)
            error = page.evaluate("window.__err||null")
            if error:
                failed += 1
                print(f"[{scene}] ERROR\n{error[:3000]}")
            else:
                page.wait_for_timeout(250)
                out = folder / "out" / f"{scene}.png"
                page.screenshot(path=str(out))
                print(f"[{scene}] ok {time.time() - start:.1f}s {page.evaluate('window.__info')} -> {out}")
            for line in logs[:8]:
                if "GPU stall" not in line:
                    print("   log:", line[:400])
            page.close()
        browser.close()
    return failed

def main() -> int:
    args = sys.argv[1:]
    width = take_size(args, "--w", 1920)
    height = take_size(args, "--h", 1080)
    if not args:
        sys.stderr.write("usage: shoot.py <game folder> [scene...] [--w 1920 --h 1080]\n")
        return 2
    folder = pathlib.Path(args[0]).resolve()
    found = SCENE_KEY.findall((folder / "scenes.js").read_text(encoding="utf-8"))
    scenes = args[1:] or [key or name for key, name in found]
    if not scenes:
        sys.stderr.write(f"no scene in {folder / 'scenes.js'}\n")
        return 1
    return 1 if shoot(folder, scenes, width, height) else 0

if __name__ == "__main__":
    sys.exit(main())
