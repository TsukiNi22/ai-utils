# Applying the xsuite style to a target

With libx in the project, use it instead (`SKILL.md`, "libx first").

## HTML / web

1. Copy `templates/tokens.css` and `templates/xsuite.css` (load them in this order); `templates/page.html` is the
   demo page to copy parts from, `{{TITLE}}` to replace.
2. Modes: no `data-theme` = the system (`prefers-color-scheme`); `<html data-theme="light|dark">` forces one. Set it
   in an inline script before the first paint (in `page.html`, choice kept in `localStorage` `x.theme`).
3. Components only use `var(--token)`. A new one goes in `xsuite.css`, built from the measures and states of
   `reference/components.md`.
4. One file asked (self-contained): inline both style sheets.

## Qt 6 (6.5 or newer)

1. Copy `templates/xsuite_qt.hpp`, `templates/xsuite_tokens.hpp` and `templates/xsuite.qss` (a Qt resource).
2. `xsuite::qt::apply(app, sheet)` follows the system live; `xsuite::qt::Mode::Light` / `Dark` forces one.
3. Variants by object name (`#sidebar`, `#card`, `#cardHead`, `#subtitle`, `#segmented`, `#toast`) and property
   (`kind` = `primary` / `danger` / `ghost`, `tone` = `ok` / `warn` / `danger` / `muted`): `setProperty` before the
   style applies.
4. Custom painting: `xsuite::qt::color(xsuite::qt::palette_of(mode).accent)`, never a literal color.
5. PyQt / PySide: same `xsuite.qss`, `@token` replaced from `tokens.json` (longest names first), same palette roles as
   `qpalette()`.

## C++ terminal / TUI

1. Copy `templates/xsuite_tui.hpp` and `templates/xsuite_tokens.hpp` (C++17, standard library only).
2. `xsuite::tui::Theme theme;`: dark palette and the depth read from the environment (`NO_COLOR`, `COLORTERM`,
   `TERM`). Give `Depth::None` when the output is not a terminal, `xsuite::LIGHT` when the user chose light.
3. `theme.paint(tone, text)`, `theme.selected(row)`, `theme.primary(label)`, `theme.badge(tone, word)`.
4. Keep the background of the terminal unless the application paints the whole screen. Frames use `border`, the
   selected row `accent` on `accent-soft` (inverted in 16 colors or without color).
5. 16 colors use the colors of the user's terminal: the index of a token is the meaning (green, yellow, red), not
   its exact value.
6. Another terminal library (Rust, Python `rich` / `textual`, Go): `tokens.json` gives `rgb`, `ansi256`, `ansi16`.

## Anything else (Android, Swing, LaTeX, plots, editor theme...)

`templates/tokens.json`: `colors.<name>.light|dark.hex|rgb|ansi256|ansi16`, `ansi.light|dark` (16), `sizes` (px),
`fonts` (families by preference). Map the tokens to the names of the target by their `role`, keep both modes, and
generate the theme from the file when the target has a build step rather than copying values by hand.
