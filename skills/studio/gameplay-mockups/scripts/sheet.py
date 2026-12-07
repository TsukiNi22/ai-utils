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
##  sheet.py

File Description:
##  Contact sheet of every image of <game folder>/out on 2 columns: python3 sheet.py <game folder>
##  -> <game folder>/out/sheet.jpg
"""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
import pathlib # Used for Path
import sys # Used for argv, exit

CELL_W, CELL_H = 960, 540

def main() -> int:
    if "-h" in sys.argv or "--help" in sys.argv:
        print("usage: sheet.py <game folder>\n", end="")
        return 0
    if len(sys.argv) != 2:
        sys.stderr.write("usage: sheet.py <game folder>\n")
        return 2
    from PIL import Image # pylint: disable=import-outside-toplevel
    out = pathlib.Path(sys.argv[1]) / "out"
    images = [Image.open(path).convert("RGB") for path in sorted(out.glob("*.png"))]
    if not images:
        sys.stderr.write(f"no image in {out}\n")
        return 1
    rows = (len(images) + 1) // 2
    sheet = Image.new("RGB", (CELL_W * 2, CELL_H * rows), (20, 20, 24))
    for i, image in enumerate(images):
        sheet.paste(image.resize((CELL_W, CELL_H)), ((i % 2) * CELL_W, (i // 2) * CELL_H))
    sheet.save(out / "sheet.jpg", quality=85)
    print(out / "sheet.jpg")
    return 0

if __name__ == "__main__":
    sys.exit(main())
