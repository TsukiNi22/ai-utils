---
name: html-doc
description: Uniform HTML documentation of the user's projects (docs/ folder, GitHub Pages) - up to 3 static self-contained pages sharing one style based on the R-Type architecture doc - an optional user guide for non-technical users, the technical documentation (sticky summary, numbered cards, tables, callouts, SVG diagrams) and an interactive 2D/3D project graph of the common languages (C / C++, Python, JS / TS, Java, C#, Go, Rust, shell and more: files, classes, functions, calls, tests, build targets, externals; filters; update button fetching the GitHub repository) - with a light/dark toggle. Use whenever creating, updating or restyling the HTML doc of a project: "HTML docs", "the project graph", "fais la doc html", "la doc technique", "le graphe du projet", unless the user asks for another style. A searchable multi-page site: better-html-doc.
metadata:
  summary: 'One uniform style for the HTML documentation: an optional user guide, the technical documentation and an interactive 2D/3D project graph of any common stack (C / C++, Python, JS / TS / web, Java, C#, Go, Rust, PHP, Ruby) with execution / inheritance / flame diagrams (filters by category/group/relation, rebuilt from the GitHub repository with an update button), all static self-contained pages with a sun/moon theme button.'
---

# Uniform HTML documentation

Up to **3 pages**, each a single static self-contained `.html` (inline CSS/JS, no CDN, no web font,
no framework, works offline and from `file://`), in `docs/`:

| Page | File | When | Template |
|---|---|---|---|
| Guide (user documentation) | `index.html` | **only if** the tool is meant to be used by non-technical users | `templates/user.html` |
| Technical documentation | `technical.html` (`index.html` when there is no guide) | always | `templates/technical.html` |
| Project graph | `graph.html` | always (any supported language) | `templates/graph.html` + `scripts/build_graph.mjs` |

Keep the CSS of the templates **as is** (style of `r-type/docs/architecture.html`, defined in the `html-style` skill:
tokens, components, rules, `check_style.py`), unless the user explicitly asks for another style; a change of the
style is made in `html-style/templates/style.css` and `base.js`, then in these templates: `technical.html` and `user.html` hold both
word for word (what only they add sits between the `Additions of this page` comments of the `<style>`, and in the scripts after `base.js`: drawings of a small screen, repository
data, tabs of the missing pages), `graph.html` the same tokens and its own CSS. Only the content changes. Ask (questions popup) whether the guide page
is needed when the audience of the tool is not obvious.

## Common to the 3 pages
- Style: the R-Type doc colors (CSS variables, never changed) merged with the layout of the context-forge site.
- Top bar: mobile menu button (guide / technical), **logo** + project name + **version badge** (`{{VERSION}}`), page
  tabs (`<nav class="tabs">`, hidden on mobile where the menu replaces them), then the grouped actions
  `.top-actions`: GitHub icon (`{{REPO_URL}}`) | divider | language switch, theme switch (same height).
- Logo: chosen by the user, **always asked** for a new site (repository logo when there is one, custom logo made for
  the project, or the documentation logo), then applied to every page with `set_logo.py`: see "Logo of the brand"
  in `html-style`.
- **Repository data fetched**: `<html data-repo="{{GITHUB_REPO}}">` (`owner/repo`); at load the page asks the GitHub
  API (cached 1 h) for the repository name, latest release (or tag), license and URL and replaces the written values
  in `.repo-name` (brand, footer, page title), `.repo-version`, `.repo-license`, `a.repo-link`. Offline / private /
  API limit: the written placeholders stay, so still fill them correctly.
- No scroll beyond the page (`overscroll-behavior: none`); on wide screens the content column is centered on the
  page, the contents list sits on its left.
- **The pages are independent**: each declares its kind (`<html data-page="guide|technical|graph">`). After creating
  or removing a page, run `\python3 SKILL_DIR/scripts/sync_nav.py docs` (shared with `explain-doc`, in `html-style`): it
  rebuilds the tabs of every page from the pages present (Guide, Technical, Graph, then the explanation pages of
  `explain-doc` in the same folder, which get the same tabs, brand, GitHub link and EN / FR switch: both sides
  are linked whichever is generated last), marks the current one and **hides the tabs when there is a single page**
  (`build_graph.mjs` runs it by itself). At load, each page also checks the other tabs (online: `HEAD` request; `file://`: the page loaded as a hidden
  script) and removes the tab of a missing page, and the whole bar when a single page remains.
  File names: guide = `index.html`; technical = `index.html` when there is no guide, else `technical.html`;
  graph = `graph.html`. Generate the technical page and the graph by default (both linked to each other).
- **Language switch EN | FR** (pill at the top right, before the theme switch), **English by default**, the choice
  is saved under `{{STORAGE_KEY}}-lang` and shared by the pages (also the theme, and the level of the `explain-doc`
  pages): the links between the pages carry it (`?lang=fr&theme=dark`), so it applies to every page even from
  `file://` where each page has its own storage:
  - the content is written in **both languages**: every text node of the page (summary links, titles, paragraphs,
    table cells, captions, `{{TITLE}}` / `{{SUBTITLE}}`) as a pair `<span data-lang="en">...</span><span
    data-lang="fr">...</span>` (or a block `<div data-lang="en">` + `<div data-lang="fr">` for long parts); only the
    active language is displayed;
  - UI strings carry `data-i18n` (text) / `data-i18n-title|aria-label|placeholder` (attributes) and are translated
    by `window.DOC_FR` (English text -> French text) at the top of the page: add the new UI strings there;
  - scripts translate their generated texts with `window.docI18n.tr()` and re-render on `docI18n.onChange()`
    (the graph does it for its legends, status, details, hint and help: `HELP` / `HELP_FR`).
  Another language than EN/FR only on request (add a button and a dictionary).
- **Theme switch** at the top right: a sliding toggle, blue track with a white sun (light), black track with a yellow
  moon and stars (dark), `role="switch"` + `aria-checked`; choice saved under `{{STORAGE_KEY}}-theme`, default =
  system preference.
- Placeholders: `{{PROJECT}}`, `{{VERSION}}` (`vX.Y.Z`), `{{REPO_URL}}`, `{{STORAGE_KEY}}` (project slug),
  `{{TITLE}}`, `{{SUBTITLE}}`, `{{LICENSE}}` (SPDX id, footer), `{{GITHUB_REPO}}` (`owner/repo`).
- Page header: `.page-eyebrow` (small accent uppercase label: "User guide", "Technical documentation", "Architecture"),
  `h1`, `p.lead` (muted introduction).
- Footer `footer.site` (guide / technical): "<project> documentation · generated from the repository (version,
  license)" in both languages; previous / next page cards `nav.pager` above it (generated by `sync_nav.py`).
- Before delivering: valid HTML, every tab/summary link points to an existing page/`id`, readable in both themes
  and at phone width (860px breakpoint, no horizontal scroll): `\python3 ../html-style/scripts/check_style.py docs/*.html` and
  `check_render.py docs/*.html` (section 7 of `html-style`): 0 error, then look at it (`--shots`, the open menu and the panels of the graph too).

- **Responsive on every platform** (phone, tablet, TV, touch laptop; rules in `html-style`, already in the three
  templates - keep them when editing): viewport with `viewport-fit=cover`, safe areas, off-canvas menu closing on a tap
  / outside / Escape, no hover-only feature, 44px tap targets, 16px fields. The graph page works by touch: one
  finger drags / orbits / taps a node, **two fingers pinch to zoom and pan** (no mouse, Shift or wheel needed),
  the filter panel is a drawer (closed by its own button, a touch on the graph or Escape: on a phone it covers the whole
  screen), the details card a bottom sheet over the buttons of the graph. Check each page at 375, 768 and 1280px.

## 1. Guide (`templates/user.html`, optional)
For people who just want to **use** the tool: no jargon, no internal detail, task oriented.
- Sections: About, Installation, First steps, Usage (one sub-part per task, "I want to… / I do…"
  table), FAQ. Adapt the titles, keep 4-6 sections.
- Components: numbered steps `<ol class="steps">` (each `<li><strong>Action</strong> detail`), `<kbd>` keys,
  commands to copy in `<pre><code>`, FAQ `<details class="faq"><summary>`, callouts for warnings/results,
  `p.lead` for the intro sentence.
- Say what the user sees when it works; one action per step.

## 2. Technical documentation (`templates/technical.html`)
- **Contents list** `<aside class="sidebar">` on the left (sticky, off-canvas menu on mobile): title "Contents", one
  link per section of the page (same numbering, left border), the visible section highlighted. The pages are reached
  by the top tabs and the previous / next cards.
- `h2` / `h3` with an `id` (or in a `section[id]`) get a `#` anchor link on hover.
- One `<section id="...">` card per topic, preceded by `<!-- N -->`, `<h2>N. Title</h2>`, sub-parts `<h3>N.M</h3>`.
  Usual order: overview, split into libraries/modules, each module, network/protocol (the sections of `protocol-doc`:
  frames, types, codes, handshake sequence diagram, commands, storage), build. 5-9 sections.
- Components:

  | Need | Component |
  |---|---|
  | list of elements with attributes | `<div class="table-wrap"><table>` with `<thead>` and a `scope` on each `th` (`window.docTables` of `base.js`: short cells on one line, it scrolls in its box when nothing else fits) |
  | remark / info | `<div class="callout">` |
  | limit, risk, planned-not-done | `<div class="callout warn">` |
  | validated / good practice | `<div class="callout ok">` |
  | code, command, path, type | `<code>` inline, `<pre><code>` block (a **Copy** button is added on hover) |
  | titled code block (file name, command role) | `<pre data-title="Install"><code>...</code></pre>` |
  | alternatives (OS, package manager, language) | content tabs `<div class="ctabs" data-tabs="g"><button data-tab="a">` + `<div class="ctab-panel" data-tabs="g" data-tab="a">` |
  | architecture, flow, tree, loop | inline `<svg>` in `<figure>` + `<figcaption>Figure N: ...` (on a small screen a drawing keeps 72 % of its size, its labels stay readable, and scrolls in its box) |
- SVG arrows: computed with `data-from` / `data-to` (see `html-style`; `base.js` with its engine `window.docDiagram` is
  inlined whole in the templates: keep it in sync after a change of `base.js`), never typed coordinates; run
  `\python3 ../html-style/scripts/check_style.py docs/*.html` (0 error: arrows on their shapes, text inside).
- SVG: `viewBox="0 0 760 H"`, `role="img"` + `aria-label`, only the template classes (`box`, `box-alt`, `group`,
  `lbl`, `small`, `title`, `edge`, `edge-accent`, `dash`, `arrow`, `arrow-accent`), markers once in `<defs>`.
  Draw the real mechanism, not decoration. Link to the graph page for the full dependency view.
- Short factual paragraphs, present tense, explicit **planned** vs **implemented**; every identifier in `<code>`;
  no emoji, no gradient, only the CSS variables.

## 3. Project graph (`templates/graph.html`)
Interactive graph of the project drawn on a canvas by an embedded engine (no library): 2D, 3D and diagram modes
(execution, inheritance, flame graph), two-column legends and filters by category / group / relation, search,
presets, a details panel, a "?" help card and a tooltip + help card on every control (`HELP` / `EX` tables of the
page: add the entry of a new category, relation or option there). Everything the page does, its controls and limits:
`reference/graph.md` (read it before changing the template or the scripts).

Generation (never fill the snapshot by hand):
```bash
\node SKILL_DIR/scripts/build_graph.mjs --repo <project> [--out <project>/docs/graph.html] [--ref HEAD] \
     [--github owner/repo] [--branch main] [--project name] [--version vX.Y.Z]
```
- `--repo`: the root of a git repository or one of its folders (then only that folder is read). Reads the sources **from the git commit** (`--ref`), extracts the graph with the `extractGraph()` of the page
  (single source of truth, between the `// <extractor>` markers), embeds the snapshot (commit hash + date) and the
  config (GitHub repo from `origin`, branch, version from `project(... VERSION)`).
- Re-running it regenerates the page from the template (new features included); `--keep-html` keeps the HTML/CSS of
  an existing page and only replaces the script, the config and the snapshot.
- The page shows the embedded snapshot, then **once at load** (and on the "Update" button) asks the
  GitHub API for the last commit of the branch: if it is newer, it downloads the sources
  (`raw.githubusercontent.com`) and rebuilds the graph in the browser (cached in `localStorage`). Offline, API
  limit (60 requests/h), private repository or local commits not pushed: the snapshot is kept and the status says why.
- The extractor (regex parsers, no AST) reads about twenty stacks (C / C++, CMake, Meson, Python, JS / TS / web, Java,
  C#, Go, Rust, PHP, Ruby, shell...) and the tests, calls, packages and externals: its table in `reference/graph.md`.
  Another language: add its regexes in `extractGraph()` of the template and keep the rest.
- Check after generation: open it (or screenshot it) and look at the node/link counts printed by the script.

## 4. Publication (GitHub Pages)
Only when the project is a git repository (`\git rev-parse --is-inside-work-tree`): ask (questions popup, French)
**"Publier la documentation sur la branche `gh-pages` ?"** - `Oui, commit + push` · `Oui, commit local seulement` ·
`Non (garder docs/ seulement)`. If yes:
- The layout on the branch (`docs/` + a root redirect, the root, or `docs/` alone, asked once then reused), the root
  `index.html` redirect, `.nojekyll`, the temporary worktree (never delete the other files of the branch), the commit
  and push, enabling Pages and checking the URL: `reference/publish.md`, step by step.

## 5. Graph explorer (any public repository)
`scripts/build_explorer.mjs --out graph.html` builds the graph page without embedded project: it asks for a public
GitHub / GitLab repository and builds its graph in the browser. Published on the `gh-pages` branch of ai-utils
(https://tsukini22.github.io/ai-utils/): regenerate it after a change of the template. Details (requests, big
graphs): `reference/graph.md`.
