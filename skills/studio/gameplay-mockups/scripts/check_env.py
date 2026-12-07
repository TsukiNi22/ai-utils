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
##  Checks that the render can run: Playwright, Chrome / Chromium, WebGL2 with float buffers, Pillow (contact sheet)
"""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
import importlib.util # Used for find_spec
import os # Used for environ, path
import sys # Used for exit

# Chrome / Chromium installed on Linux, Windows or macOS (else the Chromium of Playwright)
CHROME_PATHS = [
    os.environ.get("CHROME_PATH"), "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser",
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
]
GL_ARGS = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
WEBGL2_FLOAT = ("()=>{const g=document.getElementById('c').getContext('webgl2');"
                " return !!g && !!g.getExtension('EXT_color_buffer_float')}")

def main() -> int:
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        print("Playwright missing: pip install playwright (then, without Chrome: python3 -m playwright install chromium)")
        return 1
    exe = next((path for path in CHROME_PATHS if path and os.path.exists(path)), None)
    from playwright.sync_api import Error as PwError
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=exe, args=GL_ARGS)
            page = browser.new_page()
            page.set_content("<canvas id=c></canvas>")
            ok = page.evaluate(WEBGL2_FLOAT)
            browser.close()
    except PwError as err:
        if exe or "Executable doesn't exist" not in str(err):
            print(f"Browser {exe or 'Chromium of Playwright'} does not start: {str(err).splitlines()[0][:300]}")
            return 1
        print("No Chrome / Chromium found and the Chromium of Playwright is not installed. Install it (about 150 MB):")
        print(f"  {sys.executable} -m playwright install --only-shell chromium")
        print("or set CHROME_PATH to an installed Chrome / Chromium.")
        return 1
    print(f"Browser: {exe or 'Chromium of Playwright'} - WebGL2 + float: {'OK' if ok else 'FAILED'}")
    if importlib.util.find_spec("PIL"):
        print("Pillow: OK (contact sheet)")
    else:
        print("Pillow missing: no contact sheet (pip install pillow), the rest works")
    return 0 if ok else 1

if __name__ == "__main__":
    sys.exit(main())
