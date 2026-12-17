---
name: presentation
description: Make a presentation from a plan or idea, little text like a real talk - per slide a title saying the idea, one visual & a few key words (icons, logos, a big number, a picture beside the points, a full-slide photo, found on the web w/ licence & credit), sentences in speaker notes; a time (given, or estimated & confirmed) sets nb of slides; format (PDF, one-file animated HTML, PPTX, several or all) & style (several proposals for the subject, "White blueprint" by default, or copied from a PPTX / PDF / HTML the user gives) asked via interactive-questions. One deck.json gives every format + speaker notes. Use for "make a presentation", "slides", "a deck", "a talk", "fais une présentation", "fait des slides", "un ppt", "un diapo", "un pdf de presentation".
metadata:
  summary: 'A presentation from a plan or an idea, with little text like a real talk (per slide a title saying the idea, one visual and a few key words: icons, logos, big numbers, a picture beside the points or over the whole slide, found on the web by `images.py` with their licence and credit; `check_deck.py` warns on sentences, long leads, text alone): the time (given, or estimated and confirmed) sets the number of slides, the format (PDF, one-file animated HTML, PPTX, several or all) and the style (proposals fitting the subject, `White blueprint` by default, or copied from a PPTX / PDF / HTML given) are asked through `interactive-questions`; one `deck.json` builds every format plus the speaker notes; checked with contact sheets and a selftest of the web page; `--canva` builds a PDF / PPTX that survives an import into Canva (one Canva font per role, no gradient background) and `check_deck.py --canva` reads the files back (text kept, fonts embedded)'
---

# Presentation (plan or idea -> slides in the formats asked)

`SKILL_DIR` = folder of this file. One source `deck.json` -> animated web page (one HTML file), PDF (16:9, 1 page/slide), PPTX & speaker notes (`<name>-notes.md`), all same style. Everything for user's tools (scripts, JSON keys, file names) in English; slides in request's language (French here), code & comments English.

## 1. What is given
- **A plan**: user's own outline (file, message): keep its order & words; an idea / line of plan **not forced to be one slide** (one idea may take 2-3 slides, 3 small lines may share one).
- **An idea / a subject**: write plan first (5-8 chapters, 1 line each) & show it before slides.
- **A model to follow** (their PPTX / PDF / HTML / image): style comes from it (section 3).
- Ground it: read what subject is about (repo, docs, files named) & user's earlier decks if exist (`~/testing/ppt-tek`, `docs/`, `presentation/` folders): their vocabulary, level, what already explained. Never invent number, command or source: uncheckable -> marked "to check" in notes.

## 2. Ask (ONE `interactive-questions` call, French, 3 questions)
1. **Durée** - when the user gave a time, use it. Otherwise estimate it from the plan (about **1 content slide per
   minute**, between 0.5 and 1: a talk of 20 minutes = 15 to 20 content slides, plus the title, the section dividers
   and the end) and ask whether it fits: options "`<N> min, ~<S> slides` (Recommended)", the same shorter, the same
   longer. The number of slides follows the time chosen; say it in the question.
2. **Format** - options: `PDF + HTML (Recommended)` · `PDF + HTML + PPTX (tout)` · `PPTX seulement` · custom mix via *Other*. HTML = one self-contained file w/ build animations (points appear one by one), PDF = same w/o motion (every step shown), PPTX editable (no animation) & carries notes. Ask in same question whether file will be **imported into Canva** (or Google Slides / Keynote): then build w/ `--canva` (section 5b, `reference/canva.md`); user can also say it in *Other*.
3. **Style** - exactly **4 options**, in order:
   1. `White blueprint (default)` - recommended, always first, label ends w/ "(default)".
   2. One other catalogue style fitting subject ("when" column below), different mood.
   3. `Sur mesure (sans template)` - look designed from scratch for this subject & plan: own palette, fonts, frame & background drawn from subject's world, not from any catalogue theme (`reference/styles.md`). Say in its description what it'd look like (colours, mood) in few words.
   4. `Autre / custom` - user gives file to copy ("copie le style de <fichier>", PPTX / PDF / HTML / image) or describes look in words; free-text answer read as such.
   Use `preview` to show mini mock-up of each look (title line, colours, font) when it helps choose.
- Several decks asked at once: one question call for all, not one per deck.
- Unclear subject / audience / level: ask in same call (header "Public").

## 3. Styles
`SKILL_DIR/templates/themes.json` (& `~/.claude/presentation/themes/*.json`, user's own). Never hard-code colour in a slide: theme = only place of the look.

| Theme | Label | When |
|---|---|---|
| `blueprint` | White blueprint (default) | technical, code, architecture, repos, courses: architect's plan (off-white, fine blue grid, blue ink, title block) |
| `paper` | Clean paper | any subject, reports, school defenses: neutral, readable |
| `night-terminal` | Night terminal | system, shell, security, low level: dark, monospace, green |
| `warm-keynote` | Warm keynote | talks, pitches, ideas: cream, orange, rounded, big words |
| `slate-corporate` | Slate corporate | business case, company, formal defense: slate & deep blue |
| `neon-dark` | Neon dark | games, creative, AI: deep violet, magenta & cyan |

**Custom look (`Sur mesure`)** - designed from subject itself, not catalogue row (own palette, fonts, frame, background, layout per kind), written as `theme.json` + `theme.css` in deck folder, built w/ `--theme-file theme.json`; **copy style of a file** user gives w/ `scripts/extract_style.py`. Both, w/ keys, CSS hooks, bold example (`templates/custom-example/`) & PDF engine traps: `reference/styles.md` (read before writing or copying a custom theme).

## 4. Write `deck.json`
`SKILL_DIR/templates/example.json` shows every kind. Keys: `title`, `subtitle`, `lang`, `author`, `date`, `duration`, `theme`, `slides` (+ `bg_angle`, `bg_fade` for per-slide backgrounds, `reveal`: `"click"` default = points / columns / steps / `data-s` blocks appear one per click on web page; `"auto"` = all appears when slide comes in, one after other in short entrance, one click/slide - for pitch or when user doesn't want to click through; slide's own entrance animations stay; a block of `svg` slide marked `data-click="1"`, `"2"`... still waits for its click in both modes: figures of a problem slide, a punchline). Slide: `kind`, `title`, `chapter` (web page bar), `lead` (one line under title), `notes` (said aloud), `bg` (optional: one colour, or two for gradient: slide's own background; web page **fades** colours slide to slide instead of cutting, PDF paints each slide's gradient, PPTX its first colour, `--canva` solid colour). Slides = `#s1`, `#s2`... in HTML / PDF: `theme.css` can style one slide or a run (`#s2, #s3 { --ink: var(--acc1); }`).

| kind | Fields | Use |
|---|---|---|
| `title` | `title`, `subtitle`, `meta` | first slide |
| `section` | `number`, `title`, `lead` | chapter starts |
| `bullets` | `points`: text or `{text, icon, sub}`; `src` (+ `alt`, `credit`): picture beside points | 3-4 key words, icon each, shown one by one |
| `columns` | `columns`: `{head, icon, points}` | compare 2-4 things, logo / icon each |
| `table` | `head`, `rows` | real columns of data |
| `code` | `code`, `lang`, `caption` | a command or few lines (never whole file) |
| `steps` | `steps`: `{head, icon, text}` | path in 3-4 stages, revealed one by one (icon each: no text needed) |
| `grid` | `items`: `{icon, label}` (2-8) | logos of tools / products / partners, one by one |
| `big` | `value` + `label` (or `items`: `{value, label}`, 2-3); `title` optional | number to remember |
| `image` | `src` (relative path), `caption`, `alt`, `credit`; `full: true` = picture covers slide, title on a band | screenshot, photo, QR code |
| `svg` | `svg`, `caption` | inline diagram (`currentColor` = text colour, `<g style="color:var(--ink)">` for accent, no fixed colour; PDF resolves from theme); HTML / PDF only. Field = raw markup: HTML block (mock-up, QR card, custom layout) works too, its `data-s="1"`, `"2"`... revealed one by one like points |
| `quote` | `text`, `by` | sentence to remember |
| `end` | `title`, `subtitle`, `links`, `src` | last slide: questions, links, QR code |
Text accepts `` `code` `` and `**bold**`. An `icon` / `src` is a file of the deck folder (`img/x.svg`, section 4b): SVG -> inline, takes theme accent (one-colour icons & logos; SVG w/ own colours keeps them); PNG / JPEG kept as is; PPTX gets SVG rendered to PNG (`rsvg-convert`, `inkscape` or `magick`). Slide w/ icons, logos or picture beside points -> laid out bigger, centered under title.

Colours in inline SVG (theme colour in `style`, never in `fill="var(...)"` attribute; no `opacity` on `<text>`; points on a curve computed): `reference/svg.md`, read before writing `svg` slide by hand.

How a good deck is written - **little text, like a real talk** (user's rule: the slide shows, the speaker says):
- Content slide = **title that says the idea** ("Un Makefile qui lance CMake", not "Makefile") + **one visual** + max 3-4 key words. Every sentence (explanation, detail, example told, transition) -> `notes`.
- Point = 1-5 words, no sentence, no final dot; 3-4 points (5 max), one idea/slide; `sub` only when point is wrong w/o it.
- No description unless useful: `lead`, `caption`, step's `text`, `label` left out by default; written only when they say what title & picture can't (unit, condition, source).
- Visual on every content slide, never 2 text-only slides in a row; content picks it:

  | The content | Slide |
  |---|---|
  | number, result, gain | `big` (one figure, or 2-3 `items`) |
  | tools, languages, products, partners | `grid` of their logos |
  | 2-3 things compared | `columns`, logo / icon per column |
  | path, process | `steps`, icon per step, no text under |
  | a few ideas | `bullets`, icon per point, or beside a picture (`src`) |
  | story, chapter, place, product | `image` w/ `full`: photo covers slide, title on it |
  | how it works | `svg` (diagram) or screenshot (`image`) |
  | data, commands | `table`, `code` |
- Real thing first (project screenshot, its logo, photo of it), then diagram, then photo found online, then icon. One icon set/deck (Lucide; Tabler where Lucide has none).
- Examples from user's real projects & real commands, tested when runnable.
- Chapter order answering a newcomer's questions, in order; recap or quiz slide when talk is a course.
- PDF can be sent w/o speaker: titles carry message & notes file goes w/ it. Doc to read rather than talk (handout, report): say leads come back, or that `report` fits better.
- Link worth keeping -> QR code image on last slide (`image` / `end` w/ `src`).
- No emoji, no meaningless decoration (picture saying nothing about the point = decoration), nothing moving unless it reveals next point.

## 4b. Pictures: icons, logos, photos from the web
`images.py` puts them in `<deck>/img/` (next to `deck.json`), checks each (real picture, not too big; WebP / GIF / AVIF converted) & writes `img/CREDITS.md` (source, author, licence; icon sets' licence texts in `img/licenses/`):
```bash
\python3 SKILL_DIR/scripts/images.py icon si:cmake si:github lucide:rocket -o <deck>/img   # logos and icons (SVG)
\python3 SKILL_DIR/scripts/images.py search "rocket launch" --commercial --sheet /tmp/pick.png
\python3 SKILL_DIR/scripts/images.py get openverse:<id> -o <deck>/img --name launch       # + its credit
\python3 SKILL_DIR/scripts/images.py get <https address of the file> -o <deck>/img --license "CC BY 4.0" --author X --page <page>
```
- **Logos** of every tool, language, product or company named: Simple Icons first (`si:<slug>`: name lowercase, `+` = `plus`, `.` = `dot`: `cplusplus`, `nodedotjs`; one colour = theme accent, `--brand` = official colour); missing there: official logo (press kit, brand page, Wikimedia Commons; WebSearch `<name> logo svg`) via `get`. Logo only names what it stands for: never distorted, never shown as deck's own brand.
- **Icons** for ideas: Lucide (`lucide:<name>`, names on lucide.dev/icons), Tabler (`tabler:<name>`) when Lucide has none.
- **Photos**: `search` (Openverse: Flickr, Wikimedia Commons, museums; English words; `--commercial` excludes NC licences, for talk sold or made for client) & LOOK at `--sheet` (Read) to choose; or page found w/ WebSearch whose licence read on page itself (Wikimedia Commons, Unsplash, Pexels, official media kit), then `get` w/ that licence. Never picture w/ unknown licence, never AI picture of real person, place or product shown as real.
- Read (look at) every downloaded picture before it goes in a slide: right subject, sharp, no watermark.
- Licence asking credit (CC BY, BY-SA): `"credit": "Photo: NASA, CC BY 2.0"` on slide (`images.py` prints it); `img/CREDITS.md` goes w/ deck.
- No network (claude.ai w/o web, offline machine): draw it (`svg`), or ask user for their files.

## 5. Build and check
```bash
\python3 SKILL_DIR/scripts/build_deck.py deck.json -o <folder> --formats html,pdf,pptx,notes [--theme NAME | --theme-file F]
\python3 SKILL_DIR/scripts/check_deck.py deck.json --dir <folder> [--sheets <tmpdir>]
```
- `check_deck.py`: pace (content slides/min vs `duration`), little-text rules (point > 7 words, title > 9, lead / caption / label > 12, > 5 points or 40 words, sub-points, 2 text-only slides in a row: each WARN fixed, or told to user when wanted), missing notes or pictures, nb PDF pages; then **contact sheets** (PNG of every page of PDF & of PPTX rendered by LibreOffice) & **selftest** of web page (headless Firefox: text out of slide, hidden by bar, clipped, keys). Open PNGs (Read) & LOOK: slide overflowing, table too wide, title on 4 lines, black on black. Fix JSON (split slide, shorten) & rebuild. PNGs in /tmp, not in delivered folder.
- Web page keys: arrows / space (next step), Home / End, `O` (outline: chapter cards, current slide marked, close w/ cross or Esc; `?map` in address opens it), `F` (full screen), `N` (notes), `H` (hide / show bottom bar), swipe.
- Tools: `weasyprint` (PDF), `python-pptx` (PPTX), `rsvg-convert` / `inkscape` / `magick` (SVG icons in PPTX), `Pillow` (`images.py`, sheets), `firefox`, `pdftoppm`, `soffice` (checks). Missing one -> say it w/ install command; ask before installing (`\pip install --user python-pptx`, `\sudo dnf install python3-python-pptx`).

## 5b. Import into Canva (PDF or PPTX)
Canva rebuilds PDF / PPTX as editable elements (cut texts, dropped fonts, merged lines, shapes turned into picture): build w/ `--formats pdf,pptx --canva` & check w/ `check_deck.py --canva`. What `--canva` changes, what check reads back, PPTX or PDF, & what to tell user: `reference/canva.md`.

## 6. Deliver
- Folder: one user names, else `presentation/<name>/` at root of current repo (or current folder): `deck.json`, `<name>.html`, `<name>.pdf`, `<name>.pptx`, `<name>-notes.md`, `img/` (pictures & `CREDITS.md`).
- Tell in French: files, time & nb slides, style, pictures taken from web & their licences (credits put on slides), what wasn't verified (command not run, figure to check), what PPTX doesn't carry (animations, inline drawings: give an `image` for those), & for Canva import that import itself wasn't tried.
- Change asked afterwards ("plus court", "autre style"): edit `deck.json`, rebuild, no rewrite.
