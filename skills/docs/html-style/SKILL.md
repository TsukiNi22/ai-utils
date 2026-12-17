---
name: html-style
description: User's visual style for any HTML page (from html-doc - R-Type doc colors + context-forge layout) - color tokens light & dark themes, system font stacks & type scale, spacing / radius / breakpoints, components (top bar, cards, callouts, tables, code blocks w/ copy, tabs, sidebar, pager, SVG diagram classes, theme switch, EN/FR switch), rules (responsive on phone, tablet, TV & touch, self-contained, no CDN / web font / gradient / emoji, WCAG contrast in both themes) - w/ scripts to build a page (new_page.py) & check a page or palette (check_style.py). Use whenever creating or restyling an HTML page, small web tool, dashboard or component for the user, or defining a palette, color, font or theme, unless user asks for another style: "make a web page", "style this page", "fais une page html", "change les couleurs", "mets mon style". Docs-site look w/ search (xcluster docs) -> better-html-style.
metadata:
  summary: 'My visual style for any HTML page (from `html-doc`): light / dark color tokens, system fonts and type scale, layout, components, SVG diagram classes, sun/moon and EN/FR switches, rules (self-contained, WCAG contrast, **responsive on phones / tablets / TV / touch**: viewport, safe areas, 44px targets, no hover-only content, print); `scripts/new_page.py` builds a self-contained page, `scripts/check_style.py` checks a page or a palette (tokens, contrast, unreadable inherited colors, external resources).'
---

# HTML style

`SKILL_DIR` = dir of this file. Style source = `templates/style.css` (CSS) + `templates/base.js` (behaviour), extracted from `html-doc/templates/technical.html`. `html-doc` (doc pages) & `explain-doc` (explanation pages) built on it; any other HTML page of user uses it too.

## 1. New page
```bash
\python3 SKILL_DIR/scripts/new_page.py <body.html> -o <out.html> [--css extra.css] [--js extra.js] \
    [--actions actions.html] [--lang-switch] --set PROJECT="Name" TITLE="Page title" FOOTER="..."
```
`<body.html>` = content of `.layout`: optional `<aside class="sidebar" id="sidebar">` (contents list) + `<main>` (`<header>` w/ `.page-eyebrow`, `h1`, `p.lead`, then one `<section id>` card/topic). Script inlines `style.css` + `base.js` (+ extra files, after them) into `templates/page.html` -> **one self-contained file**, works offline & from `file://`. `--attr NAME=VALUE` adds attrs to `<html>` (`data-page`, `data-nav-title`, `data-default-level`). Several pages in one folder: `scripts/sync_nav.py <folder>` fills top tabs / prev-next cards of every page (`html-doc` & `explain-doc` pages together), gives same brand & shared top bar controls (GitHub link, EN / FR switch), reports page w/o French. No sidebar -> add `.layout { grid-template-columns: minmax(0, 1fr); max-width: 880px; }` in extra CSS.

## 2. Tokens (never a raw color in a component: always `var(--x)`)
|Token|Light|Dark|Use|
|`--bg`|`#efede8`|`#15171b`|page bg (light: warm grey, never pure white - easier on eyes)|
|`--surface`|`#f7f5f0`|`#1d2025`|cards, top bar, buttons|
|`--text`|`#1d1f23`|`#e6e7ea`|text|
|`--muted`|`#5d636e`|`#9aa0ab`|secondary text, captions, table heads|
|`--border`|`#dad6cd`|`#30343b`|borders, separators|
|`--accent` / `--accent-soft`|`#2f5bd3` / `#e6ecfb`|`#7d9cf0` / `#232c45`|links, current tab, highlights / their bg|
|`--warn` / `--warn-soft`|`#a8540a` / `#fbefe3`|`#f0a868` / `#3a2a1b`|limits, risks|
|`--ok` / `--ok-soft`|`#1f7a4a` / `#e3f4ea`|`#6fcf97` / `#1b3326`|validated, good practice|
|`--code-bg`|`#e9e6df`|`#24272d`|inline code, code blocks, hover|
|`--node` / `--node-alt` / `--line`|`#f7f5f0` / `#eef1f8` / `#868c97`|`#23262c` / `#283043` / `#747a85`|SVG boxes / highlighted box / edges|

Dark theme: same tokens in `@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) {...} }` **&** `:root[data-theme="dark"] {...}` (switch forces one or other). New token -> added in all 3 blocks.

## 3. Type, space, layout
- Fonts (no web font): text `system-ui, -apple-system, "Segoe UI", Roboto, sans-serif` 16px / 1.6; code `ui-monospace, SFMono-Regular, Menlo, Consolas, monospace` (0.9em inline, 13.5px blocks).
- Scale: `h1` 34px (27px mobile), `h2` 22px, `h3` 17px, lead 17px muted, body 16px, tables 14.5px, captions / footer 13px, eyebrow / table heads / sidebar title 12-13px uppercase w/ letter spacing (`.04em` - `.1em`).
- Text width max `75ch` (`70ch` lead). Radius: cards 10px, code blocks 8px, tabs / buttons 6px, inline code 4px, pills 999px. Card padding 28px 32px (20px 16px mobile), 24px between cards.
- Layout `.layout`: sidebar 250px + content, max 1180px; >=1340px content column (880px) centered, sidebar on its left. Breakpoints 480 / 600 / 860px (sidebar off-canvas, menu button, tabs hidden) / 1100 / 1340 / 1900px, see Responsive rule.
- **Brand logo** (one for whole site, never one/page): **always ask** (questions popup, French) when site has none chosen yet or user wants to change it - **"Quel logo pour la documentation ?"**:
  - `Logo du dépôt` (one option per logo found: `scripts/set_logo.py <docs dir> --list`, preview its path), only if repo has one;
  - `Logo personnalisé` - logo made for project as a whole (what it is / does, not topic of one page): inline SVG `viewBox="0 0 32 32"`, 2-3 simple shapes readable at 26px, `currentColor` (= accent) + max one token color, no text > 2 letters; describe it in option (& draw it in `preview`);
  - `Logo de documentation` (default of `templates/page.html`).
  Site already w/ logo keeps it w/o asking (`sync_nav.py` copies brand of html-doc pages). Apply answer on every page: `scripts/set_logo.py <docs dir> --file <logo>` (repo or custom SVG saved as `<docs dir>/logo.svg`) or `--default`. SVG inlined & cleaned (scripts, events, metadata removed, ids prefixed), raster image -> data URI.
- Top bar 56px sticky: `.brand` (inline SVG logo in `currentColor` = accent, name, `.ver` badge hidden when empty; same on every page of site, copied by `sync_nav.py`), `nav.tabs`, `.spacer`, `.top-actions` (icon buttons | divider | EN/FR pill, theme switch).

## 4. Components (classes of `style.css`)
|Need|Markup|
|card/topic|`<section id="x"><h2>N. Title</h2>...</section>` (anchor `#` added on hover)|
|page header|`<header><div class="page-eyebrow">Kind</div><h1>...</h1><p class="lead">...</p></header>`|
|remark / limit / validated|`<div class="callout">`, `.callout.warn`, `.callout.ok`|
|table|`<div class="table-wrap"><table><thead>...` (muted uppercase heads, row lines); `base.js` adds box if missing, keeps short cells on one line (never 3 words on 3 lines) while table fits, lets word >32 chars break, table scrolls in its box when nothing else fits (`.no-fit` on table to leave it alone; table added later: `docTables.watch(table)`)|
|anything else|`h4`-`h6`, `hr`, `blockquote`, `kbd`, `mark`, `samp`, `abbr`, `small`, `details` / `summary`, `dl`, `caption`, `fieldset` / `legend`, fields & plain buttons styled by template (`:where()` rules: any component rule wins); fields & scrollbars follow theme via `color-scheme`|
|code|`<code>` inline; `<pre data-title="File"><code>` block (1px `--border` outline so it shows on page, title bar, **Copy** button; `data-nocopy` to remove)|
|alternatives|`<div class="ctabs" data-tabs="g"><button data-tab="a">` + `<div class="ctab-panel" data-tabs="g" data-tab="a">`|
|contents list|`<aside class="sidebar" id="sidebar"><p>Contents</p><a href="#x">1. ...</a>` (visible section highlighted)|
|prev / next|`<nav class="pager"><a href="..."><span>Previous</span>Title</a><a class="next">`|
|diagram|`<figure><svg viewBox="0 0 760 H" role="img" aria-label="...">` + `<figcaption>Figure N: ...`|
|icon button|`<a class="icon-btn" aria-label="...">` + 16-18px inline SVG in `currentColor`|
- Figure never drawn above its `viewBox` width (`base.js` caps it: on wide screen labels would grow); draw at read size (`viewBox="0 0 760 H"`, labels 11.5-13px).
- **Arrows computed, not typed**: `<path class="edge" data-from="a" data-to="b" marker-end="url(#arr)"/>` (`a` / `b` = id of `rect` / `circle` / `ellipse`, or of `<g>` holding one); `data-from="a:right"` picks side (`top`, `bottom`, `left`, `right`), `data-bend="-0.2"` curves it (negative = above a left-to-right arrow), `data-gap` leaves space; label `<text data-label-for="<path id>" data-offset="-8">` put on its middle. `base.js` writes `d` from shapes -> arrow always starts & ends on them; several arrows reaching same side of a box (w/o `:side`) spread along it (never one point, never superposed). Hand-written arrow must start & end on shape border (`check_style.py` reports others; `data-free` for arrow pointing to nothing on purpose).
- Text: inside drawing (`viewBox`), either fully inside a box or fully outside (never across its border), `text-anchor="middle"` for centered labels.
- SVG classes: `box`, `box-alt` (accent border), `group` (dashed frame), `lbl`, `small`, `title`, `mono` / `mono-s` (values, code, file content monospace), `edge`, `edge-accent`, `dash`, `arrow`, `arrow-accent` (markers once in `<defs>`, their `fill` via `arrow` / `arrow-accent`, never left black). Follow theme by themselves; **only these classes** on texts & shapes (invented one has no colour of its own), never hard-coded `fill` / `stroke` colour - check drawing in both themes.
- Site-shared choices: theme, language & level saved under `<data-storage-key>-theme|lang|level` (one key/site, set by `sync_nav.py`) **&** carried by links between pages (`?lang=fr&theme=dark &level=technical`, read on arrival): choice on one page applies to all, also from `file://` where each page has own storage.
- Bilingual page: `--lang-switch`, content as `<span data-lang="en">..</span><span data-lang="fr">..</span>`, UI strings w/ `data-i18n` translated by `window.DOC_FR` (`html-doc` explains fully). English only by default.
- New component: built from tokens, same radius / spacing, hover w/ `--accent` border or `--code-bg` bg, visible `:focus-visible` (2px accent outline), works at 860px / 480px & both themes.

## 5. Rules
- Self-contained: inline CSS / JS / SVG, no CDN, no framework, no web font, no external image (inline SVG or `data:` URI); no gradient, no emoji, no shadow except floating ones (open menu, popovers).
- Accessible via template (RGAA 4.1): `page.html` starts w/ skip link to `<main id="main">` (`new_page.py` writes id), `lang` on `<html>`, visible `:focus-visible`; your body markup gives every `th` a `scope`, every scrolling block (`pre`, wide table) `tabindex="0"` + `role="region"` + a name, never skips a heading level.
- Contrast WCAG AA in **both** themes: text >= 4.5:1, lines / meaningful graphics >= 3:1.
- Scrollbars: thin, transparent track, rounded thumb from `--line` (stronger on hover), never browser default bar (on Linux wide grey track appears on hover): "scrollbars" block of `templates/style.css`, keep it.
- Element w/ own bg (`code`, `kbd`, `mark`, badge) inside element setting light text color (accent button, dark table head, colored banner) gets explicit override (`th code { background: rgba(255,255,255,.18); color: #fff; }`): never inherits color unreadable on own bg (`check_style.py` finds them).
- **Responsive (every page, every platform)**: pages must work as well on phone, tablet, TV, foldable or touch laptop as desktop (`templates/style.css`, "Responsive" block, already in templates - keep it):
  - `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">`, never `user-scalable=no` / `maximum-scale=1`; `text-size-adjust: 100%`; safe-area insets (`env(safe-area-inset-*)`) on bar, layout & footer (notches, rounded corners, landscape);
  - mobile-first, breakpoints 480 / 600 / 860 / 1100 / 1340 / 1900px (phone, large phone, tablet & off-canvas menu, small laptop, centered column, TV / 4K bigger base font) + short landscape screens (`max-height: 480px`); no fixed width beyond `min(..., 100%)`, tables / code / formulas / wide drawings scroll inside own box (`.table-wrap`, `pre`, `.formula`), long words / paths wrap (`overflow-wrap`);
  - **touch**: nothing needing hover - `@media (hover: none)` shows copy buttons / anchors, no hover-only tooltip (`dfn` opens on tap / focus), `@media (pointer: coarse)` -> targets >= 44px; form fields 16px on small screens (iOS zooms under that); sidebar menu closes on tapped entry, outside tap & Escape; 100dvh (not only 100vh) for full-height panels;
  - interactions have touch equivalent (drag = one finger, zoom = pinch, pan = two fingers, tap = click; right click / Shift / keyboard = shortcuts only), `touch-action` set on canvases;
  - `prefers-reduced-motion`, `forced-colors`, & print style (no bar / sidebar / buttons, cards w/o border).
- Motion: transitions 0.15-0.3s; animations stop under `@media (prefers-reduced-motion: reduce)`.
- `localStorage` (theme, language, view state) always in `try / catch` under `<storage-key>-<name>`.

## 6. Define or change a style (palette, color, font)
1. Ask (questions popup, French) when not given: **"Quelle palette ?"** - `Style par défaut (Recommandé)` · `Couleur du projet / de la marque` (hex or logo given) · `Palette personnalisée`. Font: system stacks unless user asks (then local / system font, never downloaded).
2. Change only tokens, never components: project color -> set `--accent` (light: dark enough for 4.5:1 on `--surface`; dark: lighter tint of same hue), `--accent-soft` (accent ~10% on `--surface`, light; ~20% on `--bg`, dark), keep neutrals. Full palette defines every token of §2 in both themes.
3. Write as `:root` override in page extra CSS (or in `templates/style.css` when default itself changes, then same values in `<style>` of `html-doc` templates).
4. `\python3 SKILL_DIR/scripts/check_style.py <page.html|css> [--compare SKILL_DIR/templates/style.css]`: 0 error (tokens of both themes, contrast, inherited colors, self-contained, diagrams: arrows touching their shapes, text inside drawing & not across box border); `--compare` lists diffs from default.

## 7. Check before delivering
- `check_style.py` on page: 0 error (sources: tokens, token contrast, `var()` defined nowhere, invalid colour, tag or class nothing styles, viewport, fixed widths).
- `check_render.py <page.html[?query]> [--widths 1280,768,375] [--themes light,dark] [--click SELECTOR ...] [--shots DIR]`: 0 error (`--click` re-measures after a click: menu, popover, next step; `?q=word` gives page its state: search open, embed mode). Headless Firefox measures what's really drawn, both themes, each width, each language & level page offers, tab panels & `<details>` opened: every text vs what's really behind it (black on black, chip in banner, SVG text on its box), page scrolling sideways, what sticks out or starts off left of screen, text past edge of its card or cell, word cut by too-narrow column, 3 words of a cell on 3 lines in column < 150 px; as warnings: sentence squeezed in a column, column 2x too wide, SVG text drawn < 8 px.
- Look at it: `--shots DIR` writes screenshot per theme & width: every text readable, tap targets usable, switches & menu working. Long or crowded content worth a try: table of 20 columns, word of 100 chars, very long title, long project name.
- No `{{...}}` left (`new_page.py` reports them).
