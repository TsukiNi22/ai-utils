---
name: xsuite-style
description: Visual style of xsuite (green on near black in dark, on warm grey in light) for any target - HTML / web, Qt 6, C++ terminal / TUI, any other language or tool - palette w/ light+dark values & terminal colors, identity rules, sizes, states, components, templates & token generator from libx/design. Use when user names xsuite or one of its apps (xcluster, xdesk, xmouse, xnote, libx) for a look, or asks for this look - "xsuite style", "xsuite theme", "xsuite colors", "green and black theme", "make it look like xdesk", "le style de xsuite", "le theme xsuite", "vert et noir comme xcluster", "mets le style xsuite". Project docs & other pages w/o such request stay w/ html-style.
metadata:
  summary: 'The green and black look of xsuite for any target (web, Qt 6, C++ terminal, JSON tokens): palette light and dark, identity rules, components, templates, tokens regenerated from `libx/design`.'
---

# xsuite style

`SKILL_DIR` = folder of this file. Look of xsuite apps: **neutral surfaces, one green**, dense & flat.
Dark=near black, light=warm grey, both first class.

## 1. Which skill

|Need|Skill|
|---|---|
|xsuite look (named, or "green and black"), any target|`xsuite-style`|
|project page, docs, web tool w/o such request|`html-style` (stays default)|
|searchable doc site|`better-html-doc` + `better-html-style`|
|adding modes: questions, switch, persistence, live system change|`color-modes-project` / `color-modes-website`, w/ colors of this skill|
|choosing chart form & its interactions|`dataviz`, w/ colors of this skill|

"Green and black like xcluster" = this palette: themes built into xcluster are its own, don't copy them.

## 2. libx first

Project uses libx (`x/` headers, `find_package(x)`, `share/libx`): take `x::design` (values), `x::ui::Theme` (Qt), theme of `x::term::tui` (terminal) or `web/theme` + `web/components` (`x_web_pack`), copy no value. Names & signatures: read in headers of installed version. No libx -> templates below.

## 3. Identity

- **Green (`accent`)** only for what acts/is active: main button, link, focus ring, selected item (bar + `accent-soft`), active tab, checked control, value that matters. Never large bg or plain body text.
- All else **neutral** (`bg`, `sidebar`, `surface`, `code-bg`, `border`, `text`, `muted`).
- `ok`, `warn`, `danger` = **state**, always w/ word or shape, never color alone. `danger` also marks destructive action. Dark: `ok` = value of `accent`: success told by its word, not by being green.
- Flat: 1 px borders separate, radius 3 px (4 px cards & dialogs), shadow only on floating (menu, toast).
- Never: gradients, glow, 2nd brand color, blue links, emoji as icons, pill buttons, pure white page, raw color in component (always token), one mode w/o other.

## 4. Files

|File|For|
|---|---|
|`templates/palette.md`|every token: role, light, dark, 256 / 16 colors, contrast, sizes, fonts (generated)|
|`reference/components.md`|sizes, fonts, states, motion, each component once, every target|
|`reference/targets.md`|how to apply: web, Qt 6, terminal, other|
|`templates/tokens.css`, `templates/xsuite.css`, `templates/page.html`|web: tokens (generated), components, demo page|
|`templates/xsuite_qt.hpp`, `templates/xsuite.qss`|Qt 6: palette & style sheet|
|`templates/xsuite_tui.hpp`|C++ terminal: true color, 256, 16, none|
|`templates/xsuite_tokens.hpp`|C++ values used by both headers (generated)|
|`templates/tokens.json`|any other language/tool (generated)|

## 5. Values

Source: `libx/design/` (`colors.json`, `metrics.json`) = reference when an app differs. Generated files name libx commit they come from. libx may still move:
```bash
\python3 SKILL_DIR/scripts/gen_tokens.py --check      # differs from libx/design?
\python3 SKILL_DIR/scripts/gen_tokens.py              # regenerate (--design <folder> or LIBX_DIR)
```
Never edit generated file, never invent value: missing color = token to add in libx. libx read-only.

## 6. Check

Both modes looked at (screenshots), focus visible, every text pair >= 4.5 (pairs of `templates/palette.md`), no raw color outside token files. Web: `html-style/scripts/check_render.py <page> --themes light,dark` when installed.
