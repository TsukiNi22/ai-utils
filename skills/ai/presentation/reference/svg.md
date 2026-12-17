# Colours in the inline SVG of a deck (presentation)

Read before writing `svg` slide | inline SVG icon by hand.

Colours in inline SVG (bugs met; builder fixes 1st, `check_deck.py` warns on others):
- Theme colour -> `style`, never presentation attr: `style="fill:var(--paper)"`, not `fill="var(--paper)"` (browser paints black). `build_deck.py` moves `fill` / `stroke` / `stop-color` / `color` attrs holding `var()` into `style`, & merges 2 `style` attrs on one tag (2nd would be dropped).
- No `opacity` on `<text>`: WeasyPrint cuts|shifts it in PDF. Use dim fill (`style="fill:var(--dim)"`).
- Point on curve (station on line) computed from curve (`B(t)` of cubic, or segment end), never placed by eye.
