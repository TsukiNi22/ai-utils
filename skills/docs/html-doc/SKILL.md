---
name: html-doc
description: Uniform HTML doc of user's projects (docs/ folder, GitHub Pages) - up to 3 static self-contained pages sharing one style based on R-Type architecture doc - optional user guide for non-technical users, technical doc (sticky summary, numbered cards, tables, callouts, SVG diagrams) and interactive 2D/3D project graph of common languages (C / C++, Python, JS / TS, Java, C#, Go, Rust, shell and more; files, classes, functions, calls, tests, build targets, externals; filters; update button fetching GitHub repo) - with light/dark toggle. Use whenever creating, updating or restyling HTML doc of a project, "HTML docs", "the project graph", "fais la doc html", "la doc technique", "le graphe du projet", unless user asks for another style. Searchable multi-page site -> better-html-doc.
metadata:
  summary: 'One uniform style for the HTML documentation: an optional user guide, the technical documentation and an interactive 2D/3D project graph of any common stack (C / C++, Python, JS / TS / web, Java, C#, Go, Rust, PHP, Ruby) with execution / inheritance / flame diagrams (filters by category/group/relation, rebuilt from the GitHub repository with an update button), all static self-contained pages with a sun/moon theme button.'
---

# Uniform HTML documentation

Up to **3 pages**, each single static self-contained `.html` (inline CSS/JS, no CDN, no web font, no framework, works offline & from `file://`), in `docs/`:

|Page|File|When|Template|
|Guide (user doc)|`index.html`|**only if** tool meant for non-technical users|`templates/user.html`|
|Technical doc|`technical.html` (`index.html` if no guide)|always|`templates/technical.html`|
|Project graph|`graph.html`|always (any supported language)|`templates/graph.html` + `scripts/build_graph.mjs`|

Keep templates' CSS **as is** (style of `r-type/docs/architecture.html`, defined in `html-style` skill: tokens, components, rules, `check_style.py`), unless user explicitly asks another style; style change made in `html-style/templates/style.css` & `base.js`, then in these templates: `technical.html` & `user.html` hold both word for word (their own additions sit between `Additions of this page` comments of `<style>`, & in scripts after `base.js`: small-screen drawings, repo data, tabs of missing pages), `graph.html` same tokens + own CSS. Only content changes. Ask (questions popup) whether guide page needed when tool's audience not obvious.

## Common to the 3 pages
- Style: R-Type doc colors (CSS variables, never changed) merged w/ layout of context-forge site.
- Top bar: mobile menu button (guide / technical), **logo** + project name + **version badge** (`{{VERSION}}`), page tabs (`<nav class="tabs">`, hidden on mobile where menu replaces them), then grouped actions `.top-actions`: GitHub icon (`{{REPO_URL}}`) | divider | language switch, theme switch (same height).
- Logo: chosen by user, **always asked** for new site (repo logo if any, custom logo made for project, or doc logo), then applied to every page w/ `set_logo.py`: see "Logo of the brand" in `html-style`.
- **Repo data fetched**: `<html data-repo="{{GITHUB_REPO}}">` (`owner/repo`); at load page asks GitHub API (cached 1 h) for repo name, latest release (or tag), license & URL, replaces written values in `.repo-name` (brand, footer, page title), `.repo-version`, `.repo-license`, `a.repo-link`. Offline / private / API limit -> written placeholders stay, so still fill them correctly.
- No scroll beyond page (`overscroll-behavior: none`); wide screens: content column centered on page, contents list on its left.
- **Pages independent**: each declares its kind (`<html data-page="guide|technical|graph">`). After creating/removing a page, run `\python3 SKILL_DIR/scripts/sync_nav.py docs` (shared w/ `explain-doc`, in `html-style`): rebuilds tabs of every page from pages present (Guide, Technical, Graph, then `explain-doc` explanation pages in same folder, which get same tabs, brand, GitHub link & EN / FR switch: both sides linked whichever generated last), marks current one & **hides tabs when single page** (`build_graph.mjs` runs it itself). At load each page also checks other tabs (online: `HEAD` request; `file://`: page loaded as hidden script) & removes tab of missing page, & whole bar when single page remains. File names: guide = `index.html`; technical = `index.html` if no guide, else `technical.html`; graph = `graph.html`. Generate technical page + graph by default (linked to each other).
- **Language switch EN | FR** (pill top right, before theme switch), **English default**, choice saved under `{{STORAGE_KEY}}-lang` & shared by pages (also theme, & level of `explain-doc` pages): links between pages carry it (`?lang=fr&theme=dark`), so applies to every page even from `file://` where each page has own storage:
  - content written in **both languages**: every text node (summary links, titles, paragraphs, table cells, captions, `{{TITLE}}` / `{{SUBTITLE}}`) as pair `<span data-lang="en">...</span><span data-lang="fr">...</span>` (or block `<div data-lang="en">` + `<div data-lang="fr">` for long parts); only active language displayed;
  - UI strings carry `data-i18n` (text) / `data-i18n-title|aria-label|placeholder` (attributes), translated by `window.DOC_FR` (English text -> French text) at page top: add new UI strings there;
  - scripts translate generated texts w/ `window.docI18n.tr()` & re-render on `docI18n.onChange()` (graph does it for legends, status, details, hint, help: `HELP` / `HELP_FR`).
  Other language than EN/FR only on request (add button + dictionary).
- **Theme switch** top right: sliding toggle, blue track w/ white sun (light), black track w/ yellow moon + stars (dark), `role="switch"` + `aria-checked`; choice saved under `{{STORAGE_KEY}}-theme`, default = system preference.
- Placeholders: `{{PROJECT}}`, `{{VERSION}}` (`vX.Y.Z`), `{{REPO_URL}}`, `{{STORAGE_KEY}}` (project slug), `{{TITLE}}`, `{{SUBTITLE}}`, `{{LICENSE}}` (SPDX id, footer), `{{GITHUB_REPO}}` (`owner/repo`).
- Page header: `.page-eyebrow` (small accent uppercase label: "User guide", "Technical documentation", "Architecture"), `h1`, `p.lead` (muted intro).
- Footer `footer.site` (guide / technical): "<project> documentation · generated from the repository (version, license)" in both languages; prev/next page cards `nav.pager` above it (generated by `sync_nav.py`).
- Before delivering: valid HTML, every tab/summary link -> existing page/`id`, readable in both themes & at phone width (860px breakpoint, no horizontal scroll): `\python3 ../html-style/scripts/check_style.py docs/*.html` & `check_render.py docs/*.html` (section 7 of `html-style`): 0 error, then look at it (`--shots`, open menu & graph panels too).

- **Responsive on every platform** (phone, tablet, TV, touch laptop; rules in `html-style`, already in 3 templates - keep when editing): viewport w/ `viewport-fit=cover`, safe areas, off-canvas menu closing on tap / outside / Escape, no hover-only feature, 44px tap targets, 16px fields. Graph page works by touch: one finger drags / orbits / taps node, **two fingers pinch to zoom & pan** (no mouse, Shift or wheel needed), filter panel = drawer (closed by own button, touch on graph or Escape; on phone covers whole screen), details card = bottom sheet over graph buttons. Check each page at 375, 768, 1280px.

## 1. Guide (`templates/user.html`, optional)
For people who just want to **use** the tool: no jargon, no internal detail, task oriented.
- Sections: About, Installation, First steps, Usage (one sub-part per task, "I want to… / I do…" table), FAQ. Adapt titles, keep 4-6 sections.
- Components: numbered steps `<ol class="steps">` (each `<li><strong>Action</strong> detail`), `<kbd>` keys, commands to copy in `<pre><code>`, FAQ `<details class="faq"><summary>`, callouts for warnings/results, `p.lead` for intro sentence.
- Say what user sees when it works; one action per step.

## 2. Technical documentation (`templates/technical.html`)
- **Contents list** `<aside class="sidebar">` on left (sticky, off-canvas menu on mobile): title "Contents", one link per page section (same numbering, left border), visible section highlighted. Pages reached by top tabs & prev/next cards.
- `h2` / `h3` w/ `id` (or in `section[id]`) get `#` anchor link on hover.
- One `<section id="...">` card per topic, preceded by `<!-- N -->`, `<h2>N. Title</h2>`, sub-parts `<h3>N.M</h3>`. Usual order: overview, split into libraries/modules, each module, network/protocol (`protocol-doc` sections: frames, types, codes, handshake sequence diagram, commands, storage), build. 5-9 sections.
- Components:

  |Need|Component|
  |list of elements w/ attributes|`<div class="table-wrap"><table>` w/ `<thead>` & `scope` on each `th` (`window.docTables` of `base.js`: short cells on one line, scrolls in its box when nothing else fits)|
  |remark / info|`<div class="callout">`|
  |limit, risk, planned-not-done|`<div class="callout warn">`|
  |validated / good practice|`<div class="callout ok">`|
  |code, command, path, type|`<code>` inline, `<pre><code>` block (**Copy** button added on hover)|
  |titled code block (file name, command role)|`<pre data-title="Install"><code>...</code></pre>`|
  |alternatives (OS, package manager, language)|content tabs `<div class="ctabs" data-tabs="g"><button data-tab="a">` + `<div class="ctab-panel" data-tabs="g" data-tab="a">`|
  |architecture, flow, tree, loop|inline `<svg>` in `<figure>` + `<figcaption>Figure N: ...` (small screen: drawing keeps 72 % of size, labels stay readable, scrolls in its box)|
- SVG arrows: computed w/ `data-from` / `data-to` (see `html-style`; `base.js` w/ engine `window.docDiagram` inlined whole in templates: keep in sync after `base.js` change), never typed coordinates; run `\python3 ../html-style/scripts/check_style.py docs/*.html` (0 error: arrows on their shapes, text inside).
- SVG: `viewBox="0 0 760 H"`, `role="img"` + `aria-label`, only template classes (`box`, `box-alt`, `group`, `lbl`, `small`, `title`, `edge`, `edge-accent`, `dash`, `arrow`, `arrow-accent`), markers once in `<defs>`. Draw real mechanism, not decoration. Link to graph page for full dependency view.
- Short factual paragraphs, present tense, explicit **planned** vs **implemented**; every identifier in `<code>`; no emoji, no gradient, only CSS variables.

## 3. Project graph (`templates/graph.html`)
Interactive project graph drawn on canvas by embedded engine (no library): 2D, 3D & diagram modes (execution, inheritance, flame graph), two-column legends & filters by category / group / relation, search, presets, details panel, "?" help card & tooltip + help card on every control (page's `HELP` / `EX` tables: add entry of new category, relation or option there). All page does, its controls & limits: `reference/graph.md` (read before changing template or scripts).

Generation (never fill snapshot by hand):
```bash
\node SKILL_DIR/scripts/build_graph.mjs --repo <project> [--out <project>/docs/graph.html] [--ref HEAD] \
     [--github owner/repo] [--branch main] [--project name] [--version vX.Y.Z]
```
- `--repo`: root of git repo or one of its folders (then only that folder read). Reads sources **from git commit** (`--ref`), extracts graph w/ page's `extractGraph()` (single source of truth, between `// <extractor>` markers), embeds snapshot (commit hash + date) & config (GitHub repo from `origin`, branch, version from `project(... VERSION)`).
- Re-running regenerates page from template (new features included); `--keep-html` keeps HTML/CSS of existing page & only replaces script, config & snapshot.
- Page shows embedded snapshot, then **once at load** (& on "Update" button) asks GitHub API for last commit of branch: if newer, downloads sources (`raw.githubusercontent.com`) & rebuilds graph in browser (cached in `localStorage`). Offline, API limit (60 requests/h), private repo or local commits not pushed -> snapshot kept & status says why.
- Extractor (regex parsers, no AST) reads ~20 stacks (C / C++, CMake, Meson, Python, JS / TS / web, Java, C#, Go, Rust, PHP, Ruby, shell...) + tests, calls, packages, externals: table in `reference/graph.md`. Other language: add its regexes in template's `extractGraph()`, keep rest.
- Check after generation: open (or screenshot) it & look at node/link counts printed by script.

## 4. Publication (GitHub Pages)
Only when the project is a git repository (`\git rev-parse --is-inside-work-tree`): ask (questions popup, French)
**"Publier la documentation sur la branche `gh-pages` ?"** - `Oui, commit + push` · `Oui, commit local seulement` ·
`Non (garder docs/ seulement)`. If yes:
- Branch layout (`docs/` + root redirect, root, or `docs/` alone; asked once then reused), root `index.html` redirect, `.nojekyll`, temp worktree (never delete other branch files), commit & push, enabling Pages & checking URL: `reference/publish.md`, step by step.

## 5. Graph explorer (any public repository)
`scripts/build_explorer.mjs --out graph.html` builds graph page w/o embedded project: asks for public GitHub / GitLab repo & builds its graph in browser. Published on `gh-pages` branch of ai-utils (https://tsukini22.github.io/ai-utils/): regenerate after template change. Details (requests, big graphs): `reference/graph.md`.
