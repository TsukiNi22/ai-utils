# Custom look and copied styles (presentation)

Read when the user picks `Sur mesure (sans template)` or gives a file / a description to copy.

**Custom look (`Sur mesure`)** - the free, bold option: it is NOT limited to colours, a neon or a catalogue mood; the
subject decides everything. Do not start from a catalogue row, start from an idea (a concept taken from the subject:
a poster, a notebook, a terminal, a map, a comic page, a museum label, a blueprint of something else...) and push it:
flashy colours or quiet ones, big type, hard shadows, full-colour section pages, giant numbers, tilted cards, gradients,
patterns, drawn shapes (inline SVG in `bgimg` as `url("data:image/svg+xml,...")`), an unusual layout per kind.
Two files in the deck folder, then `--theme-file theme.json`:
- `theme.json`: every key of `themes.json` (`label`, `dark`, `bg`, `paper`, `ink`, `ink2`, `tx`, `dim`, `code`, `codetx`,
  `warn`, `ok`, `font`, `head_font`, `mono`, `head_transform`, `head_spacing`, `head_weight`, `radius`, `bgimg`, `frame`,
  `inner_frame`, `cartouche`) + `"css_file": "theme.css"` (or `"css": "..."`). **Extra colour keys** are allowed and
  become variables everywhere: `"acc1": "#0d7a55"`, `"acc2_line": "#c4561a"` give `--acc1` / `--acc2-line` in the CSS
  and are resolved in the inline SVG of the PDF (two worlds in one deck: one accent per part, set per slide with `#sN`).
- `theme.css`: free CSS loaded after the layout (HTML and PDF): override anything (`.k-title`, `.k-section`, `.col`,
  `.flow > li`, `.k-quote`, `#hud`, `@font-face`, even transitions). Class names are in `templates/slides.css` (the stage, its scaling and the outline shell: `templates/deck-base.css`).
`templates/custom-example/` is a complete bold example ("Poster pop": cobalt, coral and yellow, hard shadows) to take
the level of boldness from, not to copy. Rules that stay: text readable (contrast on every background, checked on the
sheets), fonts that exist on the machine (`fc-list`), nothing leaving the slide (the selftest says it), no
`::marker { content }` (it crashes the PDF engine: use `list-style-type`). WeasyPrint (the PDF) also: drops a whole rule
that uses `:has()`, makes an absolute `::before` of a grid container a grid cell (use flex there), and the layout rules
`.slide ul` / `.slide ol` / `.slide li` beat a bare class (`.road`): write `.slide ol.road`. Every direct child of a slide
is `position: relative` (above the decor): a block placed with `position: absolute` against the slide needs its figure
set back to `position: static` (`#s9 figure { position: static; }`). The PPTX carries the colours, fonts and
background colour of the theme only (not the CSS), the `--canva` build ignores the CSS: say it. Offer to keep the
result with the user's own themes (`~/.claude/presentation/themes/`, `theme.css` next to it).

**Copy the style of a file** the user gives (or "le style de la présentation sur le repo C++"):
```bash
\python3 SKILL_DIR/scripts/extract_style.py <model.pptx|pdf|png|html|css> --name my-style [--save]
```
It prints a theme (colours and fonts read from the file). `--save` keeps it in `~/.claude/presentation/themes/` for the
next decks. It is a first guess: build the example (`templates/example.json`) with `--theme-file`, LOOK at the sheets
(section 5 of the SKILL.md) and adjust the JSON (`ink`, `bg`, `font`, `bgimg`, `frame`...) until it looks like the
model. Offer to **set up** a style once (`--save`) so that it is proposed in the next questions.
