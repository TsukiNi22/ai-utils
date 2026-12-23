---
name: xsuite-style
description: The visual style of xsuite (green on near black in dark, on warm grey in light) for any target - HTML / web, Qt 6, C++ terminal / TUI, any other language or tool - palette with light and dark values and terminal colors, identity rules, sizes, states, components, templates and a token generator from libx/design. Use when the user names xsuite or one of its apps (xcluster, xdesk, xmouse, xnote, libx) for a look, or asks for this look - "xsuite style", "xsuite theme", "xsuite colors", "green and black theme", "make it look like xdesk", "le style de xsuite", "le theme xsuite", "vert et noir comme xcluster", "mets le style xsuite". Project docs and other pages with no such request stay with html-style.
metadata:
  summary: 'The green and black look of xsuite for any target (web, Qt 6, C++ terminal, JSON tokens): palette light and dark, identity rules, components, templates, tokens regenerated from `libx/design`.'
---

# xsuite style

`SKILL_DIR` = the folder of this file. The look of the xsuite apps: **neutral surfaces, one green**, dense and flat.
Dark is near black, light is warm grey, both are first class.

## 1. Which skill

|Need|Skill|
|---|---|
|the xsuite look (named, or "green and black"), any target|`xsuite-style`|
|a project page, docs, web tool with no such request|`html-style` (stays the default)|
|a searchable documentation site|`better-html-doc` + `better-html-style`|
|adding the modes: questions, switch, persistence, live system change|`color-modes-project` / `color-modes-website`, with the colors of this skill|
|choosing a chart form and its interactions|`dataviz`, with the colors of this skill|

"Green and black like xcluster" means this palette: the themes built into xcluster are its own, do not copy them.

## 2. libx first

The project uses libx (`x/` headers, `find_package(x)`, `share/libx`): take `x::design` (values), `x::ui::Theme`
(Qt), the theme of `x::term::tui` (terminal) or `web/theme` + `web/components` (`x_web_pack`), and copy no value.
Their names and signatures: read them in the headers of the installed version. No libx: the templates below.

## 3. Identity

- **Green (`accent`)** only for what acts or is active: main button, link, focus ring, selected item (bar +
  `accent-soft`), active tab, checked control, the value that matters. Never a large background or plain body text.
- Everything else is **neutral** (`bg`, `sidebar`, `surface`, `code-bg`, `border`, `text`, `muted`).
- `ok`, `warn`, `danger` say a **state**, always with a word or a shape, never the color alone. `danger` also marks a
  destructive action. In dark `ok` has the value of `accent`: a success is told by its word, not by being green.
- Flat: 1 px borders separate, radius 3 px (4 px cards and dialogs), a shadow only on what floats (menu, toast).
- Never: gradients, glow, a second brand color, blue links, emoji as icons, pill buttons, pure white page, a raw color
  in a component (always a token), a mode without the other.

## 4. Files

|File|For|
|---|---|
|`templates/palette.md`|every token: role, light, dark, 256 / 16 colors, contrast, sizes, fonts (generated)|
|`reference/components.md`|sizes, fonts, states, motion, each component once, for every target|
|`reference/targets.md`|how to apply it: web, Qt 6, terminal, other|
|`templates/tokens.css`, `templates/xsuite.css`, `templates/page.html`|web: tokens (generated), components, demo page|
|`templates/xsuite_qt.hpp`, `templates/xsuite.qss`|Qt 6: palette and style sheet|
|`templates/xsuite_tui.hpp`|C++ terminal: true color, 256, 16, none|
|`templates/xsuite_tokens.hpp`|C++ values used by both headers (generated)|
|`templates/tokens.json`|any other language or tool (generated)|

## 5. Values

Source: `libx/design/` (`colors.json`, `metrics.json`), the reference when an app differs. The generated files name
the libx commit they come from. libx may still move:
```bash
\python3 SKILL_DIR/scripts/gen_tokens.py --check      # differs from libx/design?
\python3 SKILL_DIR/scripts/gen_tokens.py              # regenerate (--design <folder> or LIBX_DIR)
```
Never edit a generated file, never invent a value: a missing color is a token to add in libx. libx is only read.

## 6. Check

Both modes looked at (screenshots), focus visible, every text pair >= 4.5 (the pairs of `templates/palette.md`), no
raw color outside the token files. Web: `html-style/scripts/check_render.py <page> --themes light,dark` when installed.
