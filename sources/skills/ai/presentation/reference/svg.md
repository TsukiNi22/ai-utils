# Colours in the inline SVG of a deck (presentation)

Read before writing an `svg` slide or an inline SVG icon by hand.

Colours in inline SVG (the bugs met, the builder fixes the first, `check_deck.py` warns on the others):
- A theme colour goes in `style`, never in a presentation attribute: `style="fill:var(--paper)"`, not
  `fill="var(--paper)"` (a browser paints it black). `build_deck.py` moves `fill` / `stroke` / `stop-color` / `color`
  attributes holding a `var()` into `style`, and merges two `style` attributes on one tag (the second would be dropped).
- No `opacity` on a `<text>`: WeasyPrint cuts or shifts it in the PDF. Use a dim fill (`style="fill:var(--dim)"`).
- A point on a curve (a station on a line) is computed from the curve (`B(t)` of the cubic, or a segment end), never
  placed by eye.
