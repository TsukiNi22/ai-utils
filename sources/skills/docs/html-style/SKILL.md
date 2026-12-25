---
name: html-style
description: The user's visual style for any HTML page (from html-doc - R-Type doc colors + context-forge layout) - color tokens for the light and dark themes, system font stacks and type scale, spacing / radius / breakpoints, components (top bar, cards, callouts, tables, code blocks with copy, tabs, sidebar, pager, SVG diagram classes, theme switch, EN/FR switch), rules (responsive on phone, tablet, TV and touch, self-contained, no CDN / web font / gradient / emoji, WCAG contrast in both themes) - with scripts to build a page (new_page.py) and check a page or a palette (check_style.py). Use whenever creating or restyling an HTML page, a small web tool, a dashboard or a component for the user, or defining a palette, color, font or theme, unless the user asks for another style: "make a web page", "style this page", "fais une page html", "change les couleurs", "mets mon style". The docs-site look with search (xcluster docs): better-html-style.
metadata:
  summary: 'My visual style for any HTML page (from `html-doc`): light / dark color tokens, system fonts and type scale, layout, components, SVG diagram classes, sun/moon and EN/FR switches, rules (self-contained, WCAG contrast, **responsive on phones / tablets / TV / touch**: viewport, safe areas, 44px targets, no hover-only content, print); `scripts/new_page.py` builds a self-contained page, `scripts/check_style.py` checks a page or a palette (tokens, contrast, unreadable inherited colors, external resources).'
---

# HTML style

`SKILL_DIR` = directory of this file. Source: `templates/style.css` + `templates/base.js`; `html-doc`, `explain-doc` and
any other HTML page of the user are built on it.

## 1. New page
```bash
\python3 SKILL_DIR/scripts/new_page.py <body.html> -o <out.html> [--css extra.css] [--js extra.js] \
    [--actions actions.html] [--lang-switch] --set PROJECT="Name" TITLE="Page title" FOOTER="..."
```
- Body = content of `.layout`: optional `<aside class="sidebar" id="sidebar">` + `<main>` (`<header>`, then one
  `<section id>` card per topic). Output: one self-contained file, works from `file://`.
- `--attr NAME=VALUE` on `<html>` (`data-page`, `data-nav-title`, `data-default-level`).
- Several pages in a folder: `scripts/sync_nav.py <folder>` (tabs, previous / next, brand, top bar; reports a page
  without French).
- No sidebar: extra CSS `.layout { grid-template-columns: minmax(0, 1fr); max-width: 880px; }`.

## 2. Tokens (components use only `var(--x)`, never a raw color)
| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg` | `#efede8` | `#15171b` | page (never pure white) |
| `--surface` | `#f7f5f0` | `#1d2025` | cards, top bar, buttons |
| `--text` | `#1d1f23` | `#e6e7ea` | text |
| `--muted` | `#5d636e` | `#9aa0ab` | secondary, captions, table heads |
| `--border` | `#dad6cd` | `#30343b` | borders |
| `--accent` / `--accent-soft` | `#2f5bd3` / `#e6ecfb` | `#7d9cf0` / `#232c45` | links, highlights / their background |
| `--warn` / `--warn-soft` | `#a8540a` / `#fbefe3` | `#f0a868` / `#3a2a1b` | limits, risks |
| `--ok` / `--ok-soft` | `#1f7a4a` / `#e3f4ea` | `#6fcf97` / `#1b3326` | validated |
| `--code-bg` | `#e9e6df` | `#24272d` | code, hover |
| `--node` / `--node-alt` / `--line` | `#f7f5f0` / `#eef1f8` / `#868c97` | `#23262c` / `#283043` / `#747a85` | SVG box / highlight / edge |

Dark tokens go in `@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) {...} }` **and**
`:root[data-theme="dark"] {...}`; a new token goes in all 3 blocks.

## 3. Type, layout, brand
- Fonts: `system-ui, -apple-system, "Segoe UI", Roboto, sans-serif` 16px / 1.6; code
  `ui-monospace, SFMono-Regular, Menlo, Consolas, monospace` (0.9em inline, 13.5px blocks).
- `h1` 34px (27 mobile), `h2` 22, `h3` 17, lead 17 muted, tables 14.5, captions / footer 13, eyebrow / table heads 12-13
  uppercase spaced. Text max `75ch` (lead `70ch`). Radius: card 10, pre 8, button 6, inline code 4, pill 999. Card
  padding 28/32 (20/16 mobile), gap 24.
- Sidebar 250px, max 1180px (from 1340px: 880px content centered). Top bar 56px sticky: `.brand` (logo, name, `.ver`),
  `nav.tabs`, `.spacer`, `.top-actions`.
- **Logo of the brand** (one per site): none chosen or a change wanted: **always ask** (popup, French)
  **"Quel logo pour la documentation ?"**:
  - `Logo du dépôt`, one per logo found by `scripts/set_logo.py <docs dir> --list` (only if any);
  - `Logo personnalisé`, for the whole project: inline SVG `viewBox="0 0 32 32"`, 2-3 shapes readable at 26px,
    `currentColor` + at most one token color, 2 letters at most; describe and `preview` it;
  - `Logo de documentation` (default).

  An existing site logo is kept without asking. Apply to all pages: `scripts/set_logo.py <docs dir> --file <logo>`
  (custom: saved as `<docs dir>/logo.svg`) or `--default`.

## 4. Components
| Need | Markup |
|---|---|
| card | `<section id="x"><h2>N. Title</h2>` |
| header | `<header><div class="page-eyebrow">Kind</div><h1>...</h1><p class="lead">...</p></header>` |
| callout | `.callout`, `.callout.warn`, `.callout.ok` |
| table | `<div class="table-wrap"><table><thead>` (`.no-fit`: no auto fit; added later: `docTables.watch(table)`) |
| code | `<pre data-title="File"><code>` (Copy button; `data-nocopy` removes it) |
| tabs | `<div class="ctabs" data-tabs="g"><button data-tab="a">` + `<div class="ctab-panel" data-tabs="g" data-tab="a">` |
| contents | `<aside class="sidebar" id="sidebar"><p>Contents</p><a href="#x">` |
| pager | `<nav class="pager"><a href="..."><span>Previous</span>Title</a><a class="next">` |
| diagram | `<figure><svg viewBox="0 0 760 H" role="img" aria-label="...">` + `<figcaption>Figure N: ...` |
| icon button | `<a class="icon-btn" aria-label="...">` + 16-18px SVG in `currentColor` |

Other native elements are already styled.
- Diagrams: draw at the size read, labels 11.5-13px; a text is fully inside or outside a box, centered ones
  `text-anchor="middle"`.
- **Arrows are computed**: `<path class="edge" data-from="a" data-to="b" marker-end="url(#arr)"/>` (ids of a shape or
  `<g>`); `data-from="a:right"` picks a side, `data-bend="-0.2"` curves, `data-gap` spaces; label
  `<text data-label-for="<path id>" data-offset="-8">`. A hand-written arrow touches both shape borders (`data-free` when
  it points at nothing on purpose).
- SVG classes, **only these**: `box`, `box-alt`, `group`, `lbl`, `small`, `title`, `mono`, `mono-s`, `edge`,
  `edge-accent`, `dash`, `arrow`, `arrow-accent` (markers once in `<defs>`, filled by `arrow` / `arrow-accent`); no
  hard-coded `fill` / `stroke`.
- Theme, language, level: saved as `<data-storage-key>-theme|lang|level`, carried in links
  (`?lang=fr&theme=dark&level=technical`).
- English only by default. Bilingual: `--lang-switch`, `<span data-lang="en">..</span><span data-lang="fr">..</span>`,
  UI strings `data-i18n` + `window.DOC_FR` (see `html-doc`).
- New component: tokens, same radius / spacing, hover `--accent` border or `--code-bg`, `:focus-visible` 2px accent,
  works at 860 / 480px and in both themes.

## 5. Rules
- Self-contained: inline CSS / JS / SVG; no CDN, framework, web font, external image (`data:` URI), gradient, emoji;
  shadows only on floating elements.
- RGAA 4.1: keep the skip link, `<main id="main">`, `lang`; every `th` a `scope`; scrolling blocks `tabindex="0"`
  `role="region"` + name; no skipped heading level.
- Contrast WCAG AA, **both** themes: text >= 4.5:1, lines / graphics >= 3:1. An element with its own background (`code`,
  `kbd`, badge) inside a light-text area gets an explicit override, e.g. `th code`.
- Keep the template's "scrollbars" and "Responsive" blocks.
- **Responsive** (phone, tablet, TV, foldable, touch): viewport
  `width=device-width, initial-scale=1, viewport-fit=cover`, zoom never blocked; safe-area insets
  (`env(safe-area-inset-*)`); breakpoints 480 / 600 / 860 (menu off-canvas) / 1100 / 1340 / 1900px +
  `max-height: 480px`; no fixed width beyond `min(..., 100%)`; wide content scrolls in its own box, long words wrap;
  `100dvh` for full height.
- Touch: nothing hover-only; targets >= 44px; fields 16px on small screens; menu closes on entry, outside tap, Escape;
  every interaction has a touch gesture, `touch-action` on canvases.
- `prefers-reduced-motion`, `forced-colors`, print style; transitions 0.15-0.3s.
- `localStorage` always in `try / catch`, key `<storage-key>-<name>`.

## 6. Define or change a style (palette, color, font)
1. Not given: ask (popup, French) **"Quelle palette ?"**: `Style par défaut (Recommandé)` · `Couleur du projet / de la
   marque` · `Palette personnalisée`. System / local fonts only, never downloaded.
2. Tokens only, never components. Project color: `--accent` (light: 4.5:1 on `--surface`; dark: lighter tint),
   `--accent-soft` (~10% on `--surface` light, ~20% on `--bg` dark), neutrals kept. Full palette: all of §2, both themes.
3. A `:root` override in the extra CSS; changing the default: `templates/style.css` and the `<style>` of the `html-doc`
   templates.
4. Run `check_style.py` (§7).

## 7. Check before delivering (0 error)
- `\python3 SKILL_DIR/scripts/check_style.py <page.html|css> [--compare SKILL_DIR/templates/style.css]`
- `\python3 SKILL_DIR/scripts/check_render.py <page.html[?query]> [--widths 1280,768,375] [--themes light,dark]
  [--click SELECTOR ...] [--shots DIR]`: headless Firefox (`--click` measures again after a click; `?q=word` sets a
  state).
- Look at the `--shots` screenshots; try long or crowded content. No `{{...}}` left.
