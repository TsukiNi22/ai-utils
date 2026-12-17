---
name: better-html-doc
description: Whole documentation site in better-html-style (look & engine of xcluster docs) generated from Markdown - site.toml (name, languages EN / FR / both, sections, home, kinds of pages, help map), one Markdown file per page & language w/ TOML front matter, optional gen/*.py generators reading the code, home w/ hero search, section tiles & changelog, sidebar by section, previous / next, typo-tolerant search over every page (/ or Ctrl+K), sitemap, explanation & protocol pages in same site, checks (links, anchors, both languages, html-style rules) & a search test; responsive. Use whenever user wants a searchable / multi-page documentation site or to move docs to that style: "a docs site like xcluster's", "docs with search", "une doc comme celle de xcluster", "fais un site de doc", "une doc avec recherche". Single page -> better-html-style; older single-page technical doc -> html-doc.
metadata:
  summary: 'A whole documentation site in that style, generated from Markdown (`site.toml`, pages `<slug>.<en|fr>.md`, generators reading the code): home, numbered section cards, search over every page and section, EN / FR, sitemap, contextual help map, `--split`; `check_site.py` (links, anchors, languages, html-style rules) and `test_search.js`.'
---

# Documentation site (better-html-doc)

`SKILL_DIR` = dir of this file. Built on **`better-html-style`** (search, home, site nav) & **`html-style`** (tokens, components, rules): both must sit next to this skill (`../`). Every fact of site **read from project** (code, README, config, CHANGELOG, commands): never invented; planned -> marked `> [!PLANNED]`.

## 1. Ask (one call of the questions popup, French), unless already given
1. **Langues** : `Bilingue EN / FR (Recommandé)` · `Anglais` · `Français`.
2. **Emplacement** : `docs/site/ (Recommandé)` (sources) + `docs/` or gh-pages branch for built pages · other.
3. **Sections** (multiSelect, ones project needs pre-described): `Guide utilisateur` · `Concepts / explications` (pages of `better-explain-doc`) · `Référence` (configuration, commands, API, formats; `Protocole` w/ `better-protocol-doc`) · `Ressources` (FAQ, glossary, changelog, downloads). Max 4 options in popup: other section (`Sécurité`...) typed in "Other", or asked in 2nd question when project clearly needs it.
4. **Logo**: as `html-style` "Logo of the brand" (repo logo / custom SVG / default), only when site has none yet.

## 2. Create the site
```bash
\cp -r SKILL_DIR/templates/site docs/site            # site.toml, src/pages/{guide,reference,resources}/*.md, gen/_example.py
# fill site.toml ({{PROJECT}}, {{REPO_URL}}, taglines, sections), write the pages, then:
\python3 SKILL_DIR/scripts/build_site.py --site docs/site --out docs/site/out [--version X.Y.Z] [--split]
\python3 SKILL_DIR/scripts/check_site.py docs/site/out              # 0 error
\node SKILL_DIR/scripts/test_search.js docs/site/out [cases.json]   # every page found by its title, also with a typo
```
- `--split`: style / scripts shared by every page -> `site.css` / `site.js` (big site: smaller pages, one cache); w/o it each page self-contained (offline, `file://`, attachable alone).
- Build deterministic (same sources -> same output): commit sources; build pages in CI or before publishing.
- Version: `--version`, else `[site] version`, else last git tag; commit added when site in a git repo.

## 3. site.toml
|Table|Keys|
|`[site]`|`name`, `langs` (`["en","fr"]` / `["en"]` / `["fr"]`), `repo` (code icon), `edit_url` (empty: no "Edit this page" link - set it, `…/edit/main/docs/site/{path}`, only when user asks for that link), `pages_url` (sitemap), `storage_key`, `logo` (SVG), `version`, `footer`, `css` / `js` (project additions, tokens only), `copy` (files copied next to pages), `search_endpoint` (server search)|
|`[home]`|`title`, `tagline`, `changelog` (Keep a Changelog file: its last 5 versions), `links` (`{href, text}`)|
|`[[sections]]`|`id`, `title`, `desc`, `icon` (inside of a 24x24 stroke SVG) - in reading order|
|`[kinds.<name>]`|`css`, `js`, `actions`, `attrs`, `label` - kind of page w/ own assets (`explain`, `protocol` built in)|
|`[contexts]`|`screen = "page#id"` → `docs-map.json` (`?` buttons of an app open right page; checked)|
Text = string (every lang) or `{ en = "...", fr = "..." }`. `@skill/<skill>/<path>` points into sibling skill.

## 4. Pages
`src/pages/<folder>/<slug>.<en|fr>.md` (`<slug>.md` on 1-lang site); folders free, **slug** = page file name (`<slug>.html`). Front matter (`+++` TOML `+++`): `title`, `summary` (lead, search description), `section` (id of site.toml), `order`, `keywords` (search only), `kind` (`explain` / `protocol` / kind of site.toml), `level` (default level of explanation page). FR file needs only translated `title` / `summary` / `keywords`; sections must have **same ids** in every lang (`## Title {#id}`).

Markdown (`scripts/mdlib.py`): `#`-`######` headings (`{#id}`; `#` = section like `##`; page has one h1 = its title: first `# Title` equal to it dropped; number typed in title dropped when = section number), paragraphs (2 spaces at line end = break), lists (`-` `*` `+` `1.` `1)`, any depth, blocks inside item: fence, table, callout, tasks `- [ ]` `- [x]`), tables (`:---:` aligned, outer pipes optional, `| | |` = no head row), fences ` ``` ` `~~~` (` ```lang "File title" ` → title bar + Copy), indented code, `>` quotes and callouts `> [!NOTE]` `[!TIP]` `[!IMPORTANT]` `[!WARNING]` `[!CAUTION]` `[!WARN]` `[!OK]` `[!PLANNED]` `[!SOON]` (or `{: .warn}` / `{: .ok}` under quote; 2 kinds in a row = 2 callouts), `---`, raw HTML (line opening block tag: `<details>`, `<figure>`, `<table>`, `<svg>`...; closed by its end tag), `<!-- comments -->`; inline `code` (``` ``a`b`` ```), **bold**, *italic*, `~~deleted~~`, links `[text](url "title")` and `[text](page:slug#id)` (checked), images `![alt](src "title")`, `<https://autolink>`, `\*` escapes, `&entities;`, `<kbd>` `<mark>` `<abbr title>` `<small>` `<sub>`... (tag w/o end tag shown as text); blocks closed by `:::`: `:::html` (raw HTML: figures, SVG, steppers), `:::details Title` (collapsed), `:::simple` / `:::technical` [`tldr`] (explanation levels), `:::message NAME code` (protocol message).
- Table keeps what its columns need (`min-width` on first row, from its text: words whole, phrase up to 20 chars on one line, never word per line). Fits phone -> stays on it; else scrolls in its box there & long text gets column it reads well in; too wide even for tablet -> long words break at `/` or `-`. Words never squeezed; on paper table takes page width.
- What this Markdown writes & style skills don't know (task item, pager title...) -> `templates/markdown.css`, added to every page after `site.css`.
- Page structure: lead says what page gives; 2-8 `##` sections, each a card numbered in sidebar; section answers one question; tables for anything w/ columns; one example per notion; links to other pages instead of repeating.
- Writing: short sentences, reader's words, exact code names in `code`; every page says same in both langs (same sections, same examples).

## 5. Generated pages (`gen/*.py`)
What exists in code is **generated, not copied**: options from default config, commands from command table, API / MCP tools from their definitions, keys from key map, changelog. Generator = `gen/<name>.py` w/ `pages(ctx) -> [page dicts]` (`slug`, `section`, `order`, `kind`, & per lang `title`, `summary`, `md`, `keywords`) & optionally `search_entries(ctx)` (results != pages: a setting, a command → `{k, l, t, d, u, x}`). `ctx.site`, `ctx.config`, `ctx.langs`, `ctx.version`, `ctx.tr(value, lang)`, `ctx.git(...)`. See `templates/site/gen/_example.py` (leading `_` = not run). Slug can't be both Markdown page & generated one.

## 6. Search
`search-index.js` holds every page & every section of every page (title, summary, keywords, text) per lang, + generator entries; `site.js` (better-html-style) ranks it (typos, prefixes, letters in order). `test_search.js` checks every page comes first for its title & stays top 3 w/ typo; add project's own cases in JSON file (`[["en", "sesend", "session_send"]]`) for words users type.

## 6b. Accessibility (RGAA 4.1)
Compliant w/o JavaScript, via generator & templates (skip link & `<main id="main">`, `scope` on every `th`, focusable & named scrolling blocks, no skipped heading level, `lang`), + search shortcut `/` reader can turn off (footer checkbox; <kbd>Ctrl</kbd>+<kbd>K</kbd> stays). Don't add script patching them: fix template. Project page written as raw `:::html` must follow same rules (`th` has `scope`, scrolling block has `tabindex="0"`).

## 7. Check before delivering
- `check_site.py`: links / anchors / `page:` links, RGAA structure of every page (`lang`, one `h1`, no skipped heading level, skip link, `th scope`, focusable scrolling blocks), EN & FR blocks balanced, no placeholder (`{{X}}`, TODO, lorem), every page in index, `docs-map.json` targets, & `check_style.py` of html-style on every page (contrast, tokens, responsive) - 0 error.
- `test_search.js`: 0 FAIL.
- `check_site.py --render` (or `check_render.py` of html-style on pages): every page really drawn, both themes, 1280 / 768 / 375 px, both langs: 0 error. Runs Firefox on every page: big site -> first on home, a page w/ big tables & phone width (`--render-pages index.html a.html`).
- Screenshots (`check_render.py --shots DIR`): home & a page, light & dark, desktop & phone, looked at; search opened w/ typo. Long/crowded content worth a try: table of 20 columns, word of 100 chars, very long title or project name.
- xcluster site (`docs/site` of [TsukiNi22/xcluster](https://github.com/TsukiNi22/xcluster), online on its gh-pages) = reference of finished site look (generated pages, contextual help of a program, search).
