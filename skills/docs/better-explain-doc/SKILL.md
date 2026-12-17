---
name: better-explain-doc
description: Explanation pages (Simple | Technical in one page, analogies vs exact terms, step-by-step animated steppers, formulas, playgrounds, quizzes, glossary) as pages of a better-html-doc site - Markdown with :::simple / :::technical blocks (tldr summary highlighted), level switch in top bar next to search, explain-doc components (stepper, formula, playground, dfn, compare, quiz) via :::html, found by site search, linked by sidebar and previous / next, responsive. Use whenever user wants an explanation or tutorial for understanding inside a documentation site in xcluster style (better-html-doc): "explain X in the docs", "une explication simple et une technique", "ajoute une page d'explication", "explique ca dans la doc"; for a standalone explanation page in older style use explain-doc.
metadata:
  summary: 'Explanation pages (Simple | Technical, steppers, formulas, playgrounds of `explain-doc`) as pages of a `better-html-doc` site: `:::simple` / `:::technical` blocks, the level switch next to the search.'
---

# Explanation pages in a better-html-doc site

`SKILL_DIR` = dir of this file. **Content rules = those of `explain-doc`** (`../explain-doc/SKILL.md`: 2 levels, 8 sections, readable steps, accuracy - every number computed, never from memory): load it first. This skill only changes **where** page lives: page of a `better-html-doc` site (`../better-html-doc`), in Markdown, w/ `explain-doc` components (`explain.css` / `explain.js`, loaded only on these pages by built-in `explain` kind).

## 1. Ask (questions popup, French) unless known
- **Niveau par défaut** : `Simple (Recommandé)` · `Technique`.
- Site, its langs & sections from its `site.toml` (no site yet -> create w/ `better-html-doc` first, `Concepts` section for explanations).

## 2. Write the page
`src/pages/concepts/<slug>.<lang>.md` - start from `SKILL_DIR/templates/pages/concepts/how-caching-works.*.md`:
```markdown
+++
title = "How the cache works"
summary = "Why a second run is fast, explained simply or technically."
section = "concepts"
kind = "explain"
level = "simple"          # the level shown at the first visit (the reader's choice is kept after)
+++

:::simple tldr
**In one sentence:** ...
:::

:::technical tldr
**Definition:** ...
:::

## The idea {#idea}
:::simple
analogy, plain words
:::
:::technical
model, vocabulary, comparison
:::
```
- `:::simple` / `:::technical` = shown at that level only; text outside = shown at both (diagrams, playgrounds, tables fitting both). `###` inside level block belongs to that level.
- `explain-doc` components go in `:::html` blocks, unchanged: stepper (`figure.stepper` + `ol.captions` + `svg` w/ `data-show` / `data-hl` / `data-at`), formula (`div.formula` + MathML), playground (`div.playground` + page script calling `explain.play`), `dfn data-def`, `div.compare`, `details.quiz`. Arrows by `data-from` / `data-to` (computed).
- **Bilingual site**: each lang file has own copy of figures -> give ids lang prefix (`en-q`, `fr-q`) so unique on page.
- Sections in order of `explain-doc` §3 (idea, how it works, how fast, try it, worked example, pitfalls, check yourself, glossary & sources), 6-9 of them.

## 3. Build and check
`better-html-doc` cmds (build_site.py, check_site.py, test_search.js), `check_render.py` of `html-style` on built page (0 error: both levels, both langs, both themes), then look at page: stepper played to end, playground moved, at 1280 & 390 px, light & dark. Level switch in top bar (`?level=technical` in link opens that level; choice shared w/ other explanation pages of site); <640px search takes row under bar, <400px bilingual page gives logo's place to the 2 switches.
