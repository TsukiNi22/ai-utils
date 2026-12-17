---
name: better-html-style
description: Documentation-site look of user's HTML (from xcluster docs site) on top of html-style - search box in top bar + big one on home (typo tolerant, ranked on titles / descriptions / text, / or Ctrl+K, arrows + Enter, results w/ kind pill, works from site index, server endpoint or sections of page itself), home hero w/ version badge, section tiles w/ page counts, sidebar grouped by section w/ current page, page meta (updated, edit link), changelog list, collapsible details, kbd keys, embed mode (?embed=1) and ?q= / ?lang= / ?theme= in address, phone layout (search under bar, 44px targets, 16px fields), print. Use for any page or small tool that should look like xcluster docs: "like the xcluster docs", "with a search", "le style de la doc de xcluster", "style better", "avec recherche"; whole documentation site -> better-html-doc.
metadata:
  summary: 'The look of the xcluster docs site on top of `html-style`: a typo-tolerant search (top bar + big home search, `/` or Ctrl+K, a site index, a server endpoint or the sections of the page itself), home hero, section tiles, sidebar by section, page meta, changelog, embed mode, phone layout.'
---

# Better HTML style (the xcluster docs look)

`SKILL_DIR` = dir of this file. **Layer on `html-style`** (`../html-style`: tokens, components, rules, responsive, `check_style.py` - load it first, all it says stays true). Adds `templates/site.css` + `templates/site.js` (search, home, site nav) & `templates/search.html` (top-bar search box). Whole-site engine = `better-html-doc`; explanation & protocol pages in that site: `better-explain-doc`, `better-protocol-doc`.

## 1. One page
```bash
\python3 SKILL_DIR/scripts/new_page.py <body.html> -o <out.html> [--lang-switch] [--css extra.css] [--js extra.js] \
    [--actions more.html] [--no-search] --set PROJECT="Name" TITLE="Page title" FOOTER="..." [VERSION=1.2.0]
```
Same body as `html-style` (`<aside class="sidebar" id="sidebar">` + `<main>` w/ `<section id>` cards). Top-bar search searches **page sections** (h2 & h3 w/ id) when no site index: long page searchable for free. Body w/o sidebar (home, small tool) gets whole column: `new_page.py` writes `.layout.wide` (menu button, nothing to open, hidden). Self-contained, offline, `file://`.

## 2. Components (on top of the `html-style` ones)
| Need | Markup |
|---|---|
| home hero | `<header class="hero"><div class="page-eyebrow">Name <span class="badge">v1.2</span></div><h1>…</h1><p class="lead">…</p><div class="sbox">…</div></header>`, in body w/o sidebar |
| big search | `<div class="sbox"><svg>…</svg><input type="search" placeholder="Search…  ( / )" data-ph-fr="Rechercher…"><ul class="results" hidden></ul></div>` |
| section tiles | `<div class="grid"><a class="tile" href><svg>icon</svg><span class="count">3 pages</span><h2>…</h2><p>…</p></a></div>` (h2: tile = home section, no level skipped under h1) |
| two cols (stack <860px) | `<div class="two">…</div>` |
| changelog | `<ul class="cl"><li><b>1.2.0</b><span>what changed</span></li></ul>` |
| row of links | `<div class="links"><a href>FAQ</a>…</div>` |
| sidebar groups | `<div class="grp">Section</div><a href class="cur" aria-current="page">Page</a>`, `<hr>` between contents & groups |
| page meta | `<div class="page-meta"><span>Updated 2026-10-24</span></div>` in header (`<a class="edit" href="<real URL>">Edit this page</a>` only when user asks, never empty link) |
| collapsed block | `<details class="more"><summary>Every option</summary><div>…</div></details>` |
| keys | `<kbd>Ctrl</kbd>+<kbd>K</kbd>` |
| pill / kind | `<span class="pill">beta</span>`, `<span class="kind docs">docs</span>` (`docs`, `page`, `settings`, `config`, `tools`, `api`, `message`, `protocol`, `keys`, `explain`; other: grey) |

## 3. Search (`site.js`)
- **Index**: `window.DOCS_INDEX = {entries: [{k, l, t, d, u, x}]}` (site's `search-index.js`: kind, lang, title, description, url, text), else server endpoint (`<meta name="docs-search" content="/docs/search">`, answers `{results: [...]}` for `?q=&lang=`), else page sections.
- **Ranking**: every query word must match; prefix > word start > inside > 1/2 typos (missing, doubled, wrong or swapped letter) > letters in order (`sesend` finds `session_send`); title > description > text. Accents kept.
- Keys: <kbd>/</kbd> or <kbd>Ctrl</kbd>+<kbd>K</kbd> focus search (big one on home); <kbd>/</kbd> = 1-char shortcut -> (RGAA 12.10) footer checkbox turns it off (kept per site, its hint in search box disappears), <kbd>Ctrl</kbd>+<kbd>K</kbd> stays; <kbd>↑</kbd> <kbd>↓</kbd> move, <kbd>Enter</kbd> opens, <kbd>Esc</kbd> closes; query words marked in results; `?q=text` opens w/ results.
- Phone (≤ 480px, ≤ 640px when bar also holds level switch): small search leaves bar -> sticky row under it, on home too (its big one hidden there: one box, never two, never none). 481-1100px: its results hold to screen, not box. Bar stays one line: name gives way first, then search (≥110px).
- `?embed=1` hides top bar & footer, kept on every link (docs in app panel); phone search row sticks at very top; explanation page level switch moves to page header; `postMessage({docsLang, docsTheme})` from host switches lang / theme.

## 4. Rules
`html-style` rules (tokens only, both themes, contrast, self-contained, responsive phone / tablet / TV / touch, print, reduced motion) + : search works w/o server & w/o index (never empty box); whatever content (long title, 100-char word, long version, kind or key) stays in its box, wide table or code scrolls in own box (`.two` incl.), link target stays visible under bar & search row; every interactive element has visible `:focus-visible`; results & tiles 44px tall on touch; UI words translated by `DOC_FR` (`site.js` adds own: Search, Home, Edit this page, Updated, Changelog...).

## 4b. Accessibility built in (RGAA 4.1, no script needed)
Page template & generator write what RGAA asks -> every page compliant by construction: **skip link** (`a.skip-link` -> `<main id="main">`, 12.7), `<th scope>` on every header cell (5.7), `tabindex="0"` + `role="region"` + name on every scrolling block (`pre`, `.table-wrap`, 7.3), headings w/o skipped level (9.1), `lang` on `<html>` (8.3), 1-char shortcut controllable (12.10), visible `:focus-visible` everywhere. `check_site.py` of `better-html-doc` fails site breaking any.

## 5. Check
`\python3 ../html-style/scripts/check_style.py <page.html>` & `\python3 ../html-style/scripts/check_render.py <page.html> --shots DIR` (0 error, `html-style` §7: both themes, 1280 / 768 / 375 px), look at screenshots, type query w/ typo in search (`?q=word` in address opens results): right section first.
