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
##  check_env.py

File Description:
##  Checks that the render can run: Playwright, Chrome / Chromium, WebGL2 with float buffers (software), the graphics card,
##  Pillow (contact sheet, previews, sprite sheets), ffmpeg (turntable / animation GIF and MP4), fontTools and fc-match (logos)
"""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
import importlib.util # Used for find_spec
import os # Used for environ, path
import shutil # Used for which
import sys # Used for argv, exit
import typing # Used for Any
from shoot import GL_ARGS, GPU_ARGS, NVIDIA, NVIDIA_ENV # Same browser arguments as the renders

# Chrome / Chromium installed on Linux, Windows or macOS (else the Chromium of Playwright)
CHROME_PATHS = [
    os.environ.get("CHROME_PATH"), "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser",
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
]
WEBGL2_FLOAT = ("()=>{const g=document.getElementById('c').getContext('webgl2'); if(!g) return null;"
                " const d=g.getExtension('WEBGL_debug_renderer_info');"
                " return {float: !!g.getExtension('EXT_color_buffer_float'), gpu: d ? g.getParameter(d.UNMASKED_RENDERER_WEBGL) : '?'}}")
FFMPEG_HINT = {"linux": "sudo dnf install ffmpeg (Fedora, RPM Fusion) / sudo apt install ffmpeg", "darwin": "brew install ffmpeg",
               "win32": "winget install ffmpeg"}
FC_HINT = {"linux": "sudo dnf install fontconfig / sudo apt install fontconfig", "darwin": "brew install fontconfig",
           "win32": "from MSYS2: pacman -S mingw-w64-x86_64-fontconfig"}

def probe(pw: typing.Any, exe: str | None, args: list[str], env: dict[str, str] | None = None) -> dict | None:
    """WebGL2 of the browser started with args: {float, gpu renderer} or None."""
    browser = pw.chromium.launch(executable_path=exe, args=args, env={**os.environ, **(env or {})})
    page = browser.new_page()
    page.set_content("<canvas id=c></canvas>")
    result = page.evaluate(WEBGL2_FLOAT)
    browser.close()
    return result

def main() -> int:
    if "-h" in sys.argv or "--help" in sys.argv:
        print("usage: check_env.py\nChecks Playwright, Chrome / Chromium, WebGL2 (software and graphics card), Pillow, ffmpeg, and"
              " for the logos fontTools and fc-match.")
        return 0
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        print("Playwright missing: pip install playwright (then, without Chrome: python3 -m playwright install chromium)")
        return 1
    exe = next((path for path in CHROME_PATHS if path and os.path.exists(path)), None)
    from playwright.sync_api import Error as PwError
    try:
        with sync_playwright() as pw:
            soft = probe(pw, exe, GL_ARGS)
            try:
                gpu = probe(pw, exe, GPU_ARGS, NVIDIA_ENV if NVIDIA.exists() else None)
            except PwError:
                gpu = None
    except PwError as err:
        if exe or "Executable doesn't exist" not in str(err):
            print(f"Browser {exe or 'Chromium of Playwright'} does not start: {str(err).splitlines()[0][:300]}")
            return 1
        print("No Chrome / Chromium found and the Chromium of Playwright is not installed. Install it (about 150 MB):")
        print(f"  {sys.executable} -m playwright install --only-shell chromium")
        print("or set CHROME_PATH to an installed Chrome / Chromium.")
        return 1
    ok = bool(soft and soft["float"])
    print(f"Browser: {exe or 'Chromium of Playwright'} - WebGL2 + float: {'OK' if ok else 'FAILED'}")
    if gpu and gpu["float"] and "swiftshader" not in gpu["gpu"].lower():
        print(f"Graphics card: OK, {gpu['gpu'][:80]} (used by itself; --cpu for the software renderer)")
    else:
        print("Graphics card: not available here, the software renderer is used (slower)")
    if shutil.which("ffmpeg"):
        print("ffmpeg: OK (turntable / animation GIF and MP4)")
    else:
        print(f"ffmpeg missing: no MP4, GIF through Pillow ({FFMPEG_HINT.get(sys.platform, 'install ffmpeg')})")
    if importlib.util.find_spec("PIL"):
        print("Pillow: OK (contact sheet, previews, sprite sheets)")
    else:
        print("Pillow missing: no contact sheet (pip install pillow), the rest works")
    if importlib.util.find_spec("fontTools"):
        print("fontTools: OK (logos)")
    else:
        print("warning: fontTools missing, only the logos (logo.py) need it: pip install fonttools")
    if shutil.which("fc-match"):
        print("fc-match: OK (logos)")
    else:
        print(f"warning: fc-match missing, only the logos (logo.py) need it: {FC_HINT.get(sys.platform, 'install fontconfig')}")
    return 0 if ok else 1

if __name__ == "__main__":
    sys.exit(main())
