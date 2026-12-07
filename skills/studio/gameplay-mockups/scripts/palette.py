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
##  palette.py

File Description:
##  Dominant colors of reference images, to set the palette: python3 palette.py image1.png [image2.jpg...]
"""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
import sys # Used for argv, exit

COLORS = 10

def main() -> int:
    if "-h" in sys.argv or "--help" in sys.argv:
        print("usage: palette.py image1.png [image2.jpg...]\n", end="")
        return 0
    if len(sys.argv) < 2:
        sys.stderr.write("usage: palette.py image1.png [image2.jpg...]\n")
        return 2
    from PIL import Image # pylint: disable=import-outside-toplevel
    for path in sys.argv[1:]:
        image = Image.open(path).convert("RGB")
        image.thumbnail((320, 320))
        quantized = image.quantize(colors=COLORS, method=0)
        palette = quantized.getpalette() or []
        total = image.width * image.height
        print(path)
        for count, index in sorted(quantized.getcolors() or [], reverse=True):
            if not isinstance(index, int): # a "P" image gives palette indexes
                continue
            red, green, blue = palette[index * 3:index * 3 + 3]
            print(f"  #{red:02x}{green:02x}{blue:02x}  {count * 100 / total:4.1f} %")
    return 0

if __name__ == "__main__":
    sys.exit(main())
