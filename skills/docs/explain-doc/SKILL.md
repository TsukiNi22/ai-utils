---
name: explain-doc
description: Explanation pages in user's HTML style (html-style) making a concept understood rather than listing an API - algorithm, data structure, protocol, architecture, math or physics, how a system works - each page in two versions switched in place (Simple - analogies, plain words, concrete numbers; Technical - precise terms, formulas, complexity, edge cases, code, sources) w/ SVG diagrams, step-by-step animations, formulas (MathML, offline), interactive examples (sliders / inputs computing live results, simulations checking formulas), worked examples, pitfalls, quiz & glossary. Static self-contained page. Use whenever user asks to explain how something works w/ a page / visual / interactive explanation: "explain how X works", "an explainer", "explique comment ca marche", "une explication simple et une technique", "fais une page d'explication". Pages of a better-html-doc site -> better-explain-doc.
metadata:
  summary: 'Explanation pages (how something works) in two levels switched in place, **Simple** (analogies, plain words, numbers) and **Technical** (terms, formulas, complexity, edge cases, code, sources), with SVG diagrams, step-by-step animations, MathML formulas, interactive playgrounds / simulations checking the formulas, quizzes and a glossary. Built on `html-style`.'
---

# Explanation pages (Simple | Technical)

`SKILL_DIR` = dir of this file. Built on **`html-style`** (`../html-style`: tokens, components, rules, `new_page.py`, `check_style.py`): load it first. Not for API refs / user guides (`html-doc`), nor protocol reference - frames, codes, commands (`protocol-doc`; explanation page may link to it), nor reports (`report`).

## 1. Ask (one call of the questions popup, French), unless already given
1. **Public visé par défaut** (level shown at 1st visit): `Simple (Recommandé)` · `Technique`.
2. **Langue** : `Anglais (Recommandé)` · `Français` · `Bilingue EN / FR` (`--lang-switch`, `html-style`). Not asked if folder already holds `html-doc` pages: page follows site (bilingual EN / FR like them).
3. **Emplacement** : `docs/explain/<sujet>.html (Recommandé)` (in a repo) · `Dossier courant` · other.
Both levels always written; switch (& `?level=simple|technical` in address) picks shown one.

## 2. Build
```bash
\python3 ../html-style/scripts/new_page.py SKILL_DIR/templates/explain.body.html -o <out>.html \
    --css SKILL_DIR/templates/explain.css --js SKILL_DIR/templates/explain.js \
    --actions SKILL_DIR/templates/actions.html --attr data-page=explain data-nav-title="<tab name>" \
    --set PROJECT="..." TITLE="..." SUBTITLE="..." FOOTER="..."
\python3 ../html-style/scripts/sync_nav.py <folder of the page>
```
`explain.body.html` = complete working example (hash table: stepper, formulas, simulation playground, hash playground, quiz, glossary): keep its structure & components, replace content. Default level: `--attr data-default-level=technical` if user chose Technique (else simple).
- **Linked w/ other pages**: `sync_nav.py` puts in top tabs (& prev / next cards) every page of folder: `html-doc` pages (Guide, Technical, Graph) first, then explanations (`data-nav-title`, order by `data-nav-order` then file name), & rewrites tabs of `html-doc` pages too. Run it after every new / removed page, whichever skill made it (`html-doc` runs it too). Older explanation page w/o `data-page` detected by its level switch & gets the attributes.
- **Same features on every page**: `sync_nav.py` adds to every page shared top-bar controls (GitHub link, EN / FR switch) found on others; level switch stays on explanations only. Page getting EN / FR switch must be bilingual (`data-lang="en"` / `data-lang="fr"` content, as `html-doc`): script warns if no French. Explanations UI (Play, levels, steps) translated by `explain.js`.
- **Same top bar on every page**: site brand (its logo, project name, version badge; name alone if no version), never logo / name per explanation: `sync_nav.py` copies brand of `html-doc` pages onto explanations. New site w/o chosen logo: ask user (repo / custom / documentation logo, see "Logo of the brand" in `html-style`) & apply w/ `set_logo.py`. W/o `html-doc`: `--set VERSION=vX.Y.Z` or nothing (badge hidden).
- Same project as `html-doc` site: same `PROJECT`, logo & `STORAGE_KEY` (`--set STORAGE_KEY=<doc key>`) -> theme / language choices shared.
- Keep `html-style` layout: never redefine `.layout` (wide screens center 880px column; wider column scales diagrams up). Figures never drawn above their `viewBox` width (`base.js`).

## 3. Structure (adapt titles, keep the order; 6-9 sections, each a `<section id>` card)
| # | Section | Simple | Technical |
|---|---|---|---|
| — | `.tldr` one sentence | what it does for you | definition + key property / complexity |
| 1 | The idea | everyday analogy, why it exists | model, vocabulary, comparison w/ alternatives (`.compare`) |
| 2 | How it works | stepper animation + plain captions | same stepper, precise captions (states, invariants) |
| 3 | How fast / how much / why | table of concrete numbers, sentence rule | formulas (MathML) + variables table + assumptions |
| 4 | Try it | playground: move it, see result | same playground + simulation measuring formula |
| 5 | Worked example | real case followed step by step | same case w/ exact values, code (`pre`) |
| 6 | Mistakes / pitfalls | misconceptions | edge cases, failure modes, costs, security |
| 7 | Check yourself | 2-4 `details.quiz` | 2-4 `details.quiz` |
| 8 | Glossary & sources | terms in plain words | + references (books, papers, specs, source code) |

## 4. Two levels in one page
- `data-level="simple"` / `data-level="technical"` on any element = shown only at that level; no attr = both (diagrams, playgrounds, tables shared when fitting both). Sidebar titles may differ too.
- **Simple**: no jargon (or `<dfn data-def="...">` at 1st use), one idea/sentence, daily-life analogies **kept consistent** through page, concrete numbers not symbols, formula -> sentence ("twice as full = four times longer") or small table. Never false: simplify, don't change facts.
- **Technical**: exact terms, notation defined once, assumptions stated, complexity / units / orders of magnitude, edge cases, code in user's style (`cpp-style` / `coding-style`), sources.
- Both levels say same thing: same examples, numbers, conclusions.

## 5. Components (`explain.css` / `explain.js`, on top of the `html-style` ones)
| Need | Markup |
|---|---|
| animation of a process | `<figure class="stepper" data-steps="N"><svg>` + `<ol class="captions"><li>` per step (shown **above** drawing w/ controls, cross-faded); in SVG `data-show="2"`, `"2-"`, `"1-3"`, `"1,3"` (fade in / out), `data-hl` / `data-warn="3,5"` (highlight), `data-at="0:0,0;3:85,0"` (moves: slide, or fade out / in for long or wrap-around move; `data-fade` / `data-slide` to force), `data-text="0:19;2:d4"` (value per step: cross-fade + pulse on change) |
| formula | `<div class="formula"><math display="block">…</math><span class="num">(1)</span></div>` + symbols table (MathML native in every current browser: no KaTeX / MathJax CDN); long one scrolls in its box, from its start |
| interactive example | `<div class="playground" data-play="name">` w/ `[data-in="x"]` inputs & `[data-out="y"]` outputs; script `explain.play('name', function (v, el) { return { y: ... }; })` (run at load & on input). Inputs in `<div class="inputs">`: `<label>Text = <output data-out="y"></output><input ...></label>` (text & value on one line, field under; box/radio in front of its text), result boxes in `<div class="outputs"><div class="out"><span>Label</span><b data-out="y"></b></div>` (as wide as longest word: value not cut) |
| chart | inline `<svg>` drawn by playground script w/ classes `axis`, `grid`, `curve`, `curve-2`, `dot`, `dot-2`, `mark` |
| term | `<dfn data-def="definition">term</dfn>` (box on hover, focus or tap, placed inside screen by `explain.js`, above term if no room under; long definition scrolls in it, Escape closes, no scrolling block clips it) |
| one-sentence summary | `<p class="tldr" data-level="...">` |
| side by side | `<div class="compare"><div><h4>…</h4>…</div>…</div>` |
| question | `<details class="quiz"><summary>Question</summary><p>Answer</p></details>` |
| static diagram, callouts, tables, code | `html-style` components (`figure svg`, `.callout(.warn/.ok)`, `.table-wrap`, `pre[data-title]`) |
- Page scripts in `<script>` at end of body, inside `document.addEventListener('DOMContentLoaded', ...)` (`explain.js` inlined after body).
- Animations: SVG + CSS transitions driven by stepper (no autoplay, no infinite loop); stepper slows under `prefers-reduced-motion` (no movement). Continuous animation (particles, flow) only w/ pause button.
- **Readable steps** (reader must see what happened between 2 states):
  - **one change/step**: transformation touching everything (full round, whole matrix) split into sub-steps (row by row, col by col) or shown on one highlighted element first, then all;
  - every caption starts w/ step name in bold, then **what changed**, w/ one concrete value (`<b>ShiftRows.</b> Row 1 slides one cell left: <code>bf</code> leaves column 0 and comes back in column 3.`);
  - changing elements marked at that step (`data-hl`, or `data-text` which pulses on change); moving elements use `data-at` so eye follows: never a cut where things are just different;
  - no element leaves or crosses drawing: wrap-around (rotation, modulo, ring) fades out & back in at new place (automatic w/ `data-at` beyond 2 element sizes); nothing clipped by `overflow` box;
  - one state = drawing + its caption on screen together (no caption below fold).
  - controls + caption bar stays in place when figure fits screen; follows scroll (sticky) only for figure taller than window (`explain.js` decides, also after resize / level change).
- Arrows w/ `data-from` / `data-to` (ids on shapes, `:top` / `:bottom`... sides, `data-bend`), as in template: computed from shapes, always touch them; `check_style.py` rejects typed arrow missing its shape.
- Size: `viewBox="0 0 760 H"` w/ H <= ~360, cells / boxes 36-48px, labels 12-14px (stepper caps drawing at 400px high); bigger drawings split into several figures (over `H` = 480 drawing not fitted, labels would be unreadable: drawn at its size & head follows scroll).
- Bilingual drawing: one `<text data-lang="en">` / `<text data-lang="fr">` per language, longest inside its box; never `<span>` in `<text>` (browser leaves drawing there: all following falls out). Select: one `<option data-lang="...">` per language (option holds text only); term: one `<dfn data-lang="..." data-def="...">` per language.

### Phones and touch
Pages follow `html-style` responsive rules (viewport, safe areas, 44px targets, no hover-only content). Here: every drawing keeps readable labels: steppers, static figures & charts scroll in their box under 860px instead of shrinking (>=560px, never above their `viewBox`: `explain.js` wraps them in `.view`), & a step brings what it lights into that box; block that really scrolls gets `tabindex` / `role="region"`; controls & progress bar wrap on phone, sliders full width w/ 16px fields, `<dfn>` shows definition on **tap**, nothing relies on hover or keyboard alone, top bar holds level switch, EN / FR switch & theme down to 320px (brand gives way), sticky stepper head never > 45 % of screen. On paper: no control, each stepper at last state w/ all captions, light theme.

## 6. Accuracy
- Every number on page computed, never from memory: playground formulas = same functions as text's, & static tables / captions checked w/ them (`\node -e` w/ page functions) before delivering.
- Formula comes w/ assumptions & source; if simulable (probability, cost, physics), playground shows **predicted vs measured** side by side, as in template.
- Mark approximations (`≈`, "on average", "under uniform hashing").

## 7. Check
- `\python3 ../html-style/scripts/check_style.py <page>`: 0 error.
- `\python3 ../html-style/scripts/check_render.py <page> [--shots DIR]`: 0 error. Measures both levels, both themes, each language & width, but only **first step** of a stepper, definitions closed: other steps & longest definitions are looked at.
- Screenshots at both levels (`?level=simple`, `?level=technical`), light / dark, 1280px & 390px (`firefox --headless --screenshot out.png --window-size 1280,1600 "file://<page>?level=technical"`; running Firefox needs `--profile $(\mktemp -d)`): every step of each stepper readable, playground outputs filled (no empty `[data-out]`), no console error.
- Read each level alone: Simple must be understandable w/o Technical.
