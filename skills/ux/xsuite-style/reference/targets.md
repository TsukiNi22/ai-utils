# Applying the xsuite style to a target

libx in project -> use it instead (`SKILL.md`, "libx first").

## HTML / web

1. Copy `templates/tokens.css` + `templates/xsuite.css` (load in this order); `templates/page.html` = demo page to copy parts from, replace `{{TITLE}}`.
2. Modes: no `data-theme` = system (`prefers-color-scheme`); `<html data-theme="light|dark">` forces one. Set in inline script before first paint (in `page.html`, choice kept in `localStorage` `x.theme`).
3. Components only use `var(--token)`. New one -> `xsuite.css`, built from measures & states of `reference/components.md`.
4. One file asked (self-contained): inline both style sheets.

## Qt 6 (6.5 or newer)

1. Copy `templates/xsuite_qt.hpp`, `templates/xsuite_tokens.hpp`, `templates/xsuite.qss` (Qt resource).
2. `xsuite::qt::apply(app, sheet)` follows system live; `xsuite::qt::Mode::Light` / `Dark` forces one.
3. Variants by object name (`#sidebar`, `#card`, `#cardHead`, `#subtitle`, `#segmented`, `#toast`) & property (`kind` = `primary` / `danger` / `ghost`, `tone` = `ok` / `warn` / `danger` / `muted`): `setProperty` before style applies.
4. Custom painting: `xsuite::qt::color(xsuite::qt::palette_of(mode).accent)`, never literal color.
5. PyQt / PySide: same `xsuite.qss`, `@token` replaced from `tokens.json` (longest names first), same palette roles as `qpalette()`.

## C++ terminal / TUI

1. Copy `templates/xsuite_tui.hpp` + `templates/xsuite_tokens.hpp` (C++17, std lib only).
2. `xsuite::tui::Theme theme;`: dark palette, depth read from env (`NO_COLOR`, `COLORTERM`, `TERM`). Give `Depth::None` when output != terminal, `xsuite::LIGHT` when user chose light.
3. `theme.paint(tone, text)`, `theme.selected(row)`, `theme.primary(label)`, `theme.badge(tone, word)`.
4. Keep terminal background unless app paints whole screen. Frames use `border`, selected row `accent` on `accent-soft` (inverted in 16 colors or no color).
5. 16 colors use user's terminal colors: token index = meaning (green, yellow, red), not exact value.
6. Other terminal lib (Rust, Python `rich` / `textual`, Go): `tokens.json` gives `rgb`, `ansi256`, `ansi16`.

## Anything else (Android, Swing, LaTeX, plots, editor theme...)

`templates/tokens.json`: `colors.<name>.light|dark.hex|rgb|ansi256|ansi16`, `ansi.light|dark` (16), `sizes` (px), `fonts` (families by preference). Map tokens -> target names by `role`, keep both modes; target has build step -> generate theme from file rather than copying values by hand.
