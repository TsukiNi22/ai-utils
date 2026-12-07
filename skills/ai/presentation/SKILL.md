---
name: presentation
description: Make a presentation from a plan or an idea, with little text like a real talk - per slide a title saying the idea, one visual and a few key words (icons, logos, a big number, a picture beside the points, a full-slide photo, found on the web with their licence and credit), the sentences in the speaker notes; a time (given, or estimated and confirmed) sets the number of slides; the format (PDF, one-file animated HTML, PPTX, several or all) and the style (several proposals for the subject, "White blueprint" by default, or copied from a PPTX / PDF / HTML the user gives) are asked through interactive-questions. One deck.json gives every format plus speaker notes. Use for "make a presentation", "slides", "a deck", "a talk", "fais une présentation", "fait des slides", "un ppt", "un diapo", "un pdf de presentation".
metadata:
  summary: 'A presentation from a plan or an idea, with little text like a real talk (per slide a title saying the idea, one visual and a few key words: icons, logos, big numbers, a picture beside the points or over the whole slide, found on the web by `images.py` with their licence and credit; `check_deck.py` warns on sentences, long leads, text alone): the time (given, or estimated and confirmed) sets the number of slides, the format (PDF, one-file animated HTML, PPTX, several or all) and the style (proposals fitting the subject, `White blueprint` by default, or copied from a PPTX / PDF / HTML given) are asked through `interactive-questions`; one `deck.json` builds every format plus the speaker notes; checked with contact sheets and a selftest of the web page; `--canva` builds a PDF / PPTX that survives an import into Canva (one Canva font per role, no gradient background) and `check_deck.py --canva` reads the files back (text kept, fonts embedded)'
---

# Presentation (plan or idea -> slides in the formats asked)

`SKILL_DIR` = the folder of this file. One source, `deck.json`, built into an animated web page (one HTML file), a PDF
(16:9, one page per slide), a PPTX and the speaker notes (`<name>-notes.md`), all in the same style.
Everything written for the user's tools (scripts, JSON keys, file names) is English; the slides are in the language of
the request (French here), code and comments in English.

## 1. What is given
- **A plan**: the user's own outline (a file, a message): keep its order and its words, an idea / line of the plan is
  **not forced to be one slide** (one idea may take two or three slides, three small lines may share one).
- **An idea / a subject**: write the plan first (5-8 chapters, one line each) and show it before the slides.
- **A model to follow** (a PPTX / PDF / HTML / image of theirs): the style comes from it (section 3).
- Ground it: read what the subject is about (the repository, the docs, the files named), and the earlier decks of
  the user when they exist (`~/testing/ppt-tek`, `docs/`, `presentation/` folders): their vocabulary, their level,
  what they already explained. Never invent a number, a command or a source: what cannot be checked is marked
  "to check" in the notes.

## 2. Ask (ONE `interactive-questions` call, French, 3 questions)
1. **Durée** - when the user gave a time, use it. Otherwise estimate it from the plan (about **1 content slide per
   minute**, between 0.5 and 1: a talk of 20 minutes = 15 to 20 content slides, plus the title, the section dividers
   and the end) and ask whether it fits: options "`<N> min, ~<S> slides` (Recommended)", the same shorter, the same
   longer. The number of slides follows the time chosen; say it in the question.
2. **Format** - options: `PDF + HTML (Recommended)` · `PDF + HTML + PPTX (tout)` · `PPTX seulement` · a custom mix
   through *Other*. The HTML is one self-contained file with build animations (the points appear one by one), the PDF is
   the same without motion (every step shown), the PPTX is editable (no animation) and carries the notes.
   Ask in the same question whether the file will be **imported into Canva** (or Google Slides / Keynote): then
   build with `--canva` (section 5b, `reference/canva.md`); the user can also say it in *Other*.
3. **Style** - exactly **4 options**, in this order:
   1. `White blueprint (default)` - recommended, always first, the label ends with "(default)".
   2. One other catalogue style that fits the subject (the "when" column below), different in mood.
   3. `Sur mesure (sans template)` - a look designed from scratch for this subject and this plan: its own palette, fonts,
      frame and background drawn from the subject's world, not taken from any catalogue theme (`reference/styles.md`).
      Say in its description what it would look like (colours, mood) in a few words.
   4. `Autre / custom` - the user gives a file to copy ("copie le style de <fichier>", a PPTX / PDF / HTML / image) or
      describes the look in words; the free-text answer is read as such.
   Use `preview` to show a mini mock-up of each look (title line, colours, font) when it helps to choose.
- Several decks asked in one go: one question call for all, not one per deck.
- Unclear subject / audience / level: ask it in the same call (header "Public").

## 3. Styles
`SKILL_DIR/templates/themes.json` (and `~/.claude/presentation/themes/*.json`, the user's own). Never hard-code a
colour in a slide: the theme is the only place of the look.

| Theme | Label | When |
|---|---|---|
| `blueprint` | White blueprint (default) | technical, code, architecture, repositories, courses: an architect's plan (off-white, fine blue grid, blue ink, title block) |
| `paper` | Clean paper | any subject, reports, school defenses: neutral, readable |
| `night-terminal` | Night terminal | system, shell, security, low level: dark, monospace, green |
| `warm-keynote` | Warm keynote | talks, pitches, ideas: cream, orange, rounded, big words |
| `slate-corporate` | Slate corporate | business case, company, formal defense: slate and deep blue |
| `neon-dark` | Neon dark | games, creative, AI: deep violet, magenta and cyan |

**Custom look (`Sur mesure`)** - a look designed from the subject itself, not from a catalogue row (its own palette,
fonts, frame, background, layout per kind), written as `theme.json` + `theme.css` in the deck folder and built with
`--theme-file theme.json`; **copy the style of a file** the user gives with `scripts/extract_style.py`. Both, with
the keys, the CSS hooks, the bold example (`templates/custom-example/`) and the PDF engine traps: `reference/styles.md`
(read it before writing a custom theme or copying one).

## 4. Write `deck.json`
`SKILL_DIR/templates/example.json` shows every kind. Keys: `title`, `subtitle`, `lang`, `author`, `date`, `duration`,
`theme`, `slides` (+ `bg_angle`, `bg_fade` for the per slide backgrounds, `reveal`: `"click"` by default = the
points / columns / steps / `data-s` blocks appear one per click on the web page; `"auto"` = everything appears when the
slide comes in, one after the other in a short entrance, one click per slide - for a pitch or when the user does not want
to click through; the slide's own entrance animations stay; a block of an `svg` slide marked `data-click="1"`, `"2"`...
still waits for its click in both modes: the figures of a problem slide, a punchline). A slide: `kind`, `title`,
`chapter` (the bar of the web page), `lead` (one line under the title), `notes` (what is said aloud), `bg` (optional:
one colour, or two for a gradient: the slide's own background; the web page **fades** the colours from one slide to the
next instead of cutting, the PDF paints each slide's gradient, the PPTX its first colour, `--canva` a solid colour). The
slides are `#s1`, `#s2`... in the HTML / PDF: a `theme.css` can style one slide or a run of slides
(`#s2, #s3 { --ink: var(--acc1); }`).

| kind | Fields | Use |
|---|---|---|
| `title` | `title`, `subtitle`, `meta` | first slide |
| `section` | `number`, `title`, `lead` | a chapter starts |
| `bullets` | `points`: text or `{text, icon, sub}`; `src` (+ `alt`, `credit`): a picture beside the points | 3-4 key words, an icon each, shown one by one |
| `columns` | `columns`: `{head, icon, points}` | compare 2-4 things, a logo / icon each |
| `table` | `head`, `rows` | real columns of data |
| `code` | `code`, `lang`, `caption` | a command or a few lines (never a whole file) |
| `steps` | `steps`: `{head, icon, text}` | a path in 3-4 stages, revealed one by one (an icon each: no text needed) |
| `grid` | `items`: `{icon, label}` (2-8) | the logos of the tools / products / partners, one by one |
| `big` | `value` + `label` (or `items`: `{value, label}`, 2-3); `title` optional | the number to remember |
| `image` | `src` (relative path), `caption`, `alt`, `credit`; `full: true` = the picture covers the slide, the title on a band | a screenshot, a photo, a QR code |
| `svg` | `svg`, `caption` | a diagram drawn inline (`currentColor` = the text colour, `<g style="color:var(--ink)">` for the accent, no fixed colour; the PDF resolves them from the theme); HTML / PDF only. The field is raw markup: an HTML block (a mock-up, a QR card, a custom layout) works too, and its `data-s="1"`, `"2"`... are revealed one by one like the points |
| `quote` | `text`, `by` | the sentence to remember |
| `end` | `title`, `subtitle`, `links`, `src` | last slide: questions, links, QR code |
Text accepts `` `code` `` and `**bold**`. An `icon` / `src` is a file of the deck folder (`img/x.svg`, section 4b): an SVG
is put inline and takes the accent of the theme (one-colour icons and logos; an SVG with its own colours keeps them), a
PNG / JPEG stays as it is; the PPTX gets the SVG rendered to PNG (`rsvg-convert`, `inkscape` or `magick`). A slide with
icons, logos or a picture beside its points is laid out bigger and centered under its title.

Colours in inline SVG (a theme colour in `style`, never in a `fill="var(...)"` attribute; no `opacity` on a `<text>`;
points on a curve computed): `reference/svg.md`, read before writing an `svg` slide by hand.

How a good deck is written - **little text, like a real talk** (the user's rule: the slide shows, the speaker says):
- A content slide = a **title that says the idea** ("Un Makefile qui lance CMake", not "Makefile") + **one visual** + at
  most 3-4 key words. Every sentence (the explanation, the detail, the example told, the transition) goes in `notes`.
- A point is 1-5 words, no sentence, no final dot; 3-4 points (5 at most), one idea per slide; `sub` only when the
  point is wrong without it.
- No description unless it is useful: `lead`, `caption`, a step's `text`, a `label` are left out by default, and
  written only when they say what the title and the picture cannot (a unit, a condition, a source).
- A visual on every content slide, never two slides of text alone in a row; the content picks it:

  | The content | Slide |
  |---|---|
  | a number, a result, a gain | `big` (one figure, or 2-3 `items`) |
  | tools, languages, products, partners | `grid` of their logos |
  | two or three things compared | `columns`, a logo / icon per column |
  | a path, a process | `steps`, an icon per step, no text under |
  | a few ideas | `bullets`, an icon per point, or beside a picture (`src`) |
  | a story, a chapter, a place, a product | `image` with `full`: the photo covers the slide, the title on it |
  | how it works | `svg` (a diagram) or a screenshot (`image`) |
  | data, commands | `table`, `code` |
- The real thing first (a screenshot of the project, its logo, a photo of it), then a diagram, then a photo found
  online, then an icon. One icon set per deck (Lucide; Tabler where Lucide has none).
- Examples from the user's real projects and real commands, tested when they can be run.
- A chapter order that answers the questions of someone new, in order; a recap or a quiz slide when the talk is a course.
- The PDF can be sent without the speaker: the titles carry the message and the notes file goes with it. A document
  to read rather than a talk (a handout, a report): say that the leads come back, or that `report` fits better.
- A link worth keeping goes with a QR code image on the last slide (`image` / `end` with `src`).
- No emoji, no decoration without meaning (a picture that says nothing about the point is decoration), nothing that
  moves unless it reveals the next point.

## 4b. Pictures: icons, logos, photos from the web
`images.py` puts them in `<deck>/img/` (next to `deck.json`), checks each one (a real picture, not too big; WebP / GIF /
AVIF converted) and writes `img/CREDITS.md` (source, author, licence; the licence texts of the icon sets in `img/licenses/`):
```bash
\python3 SKILL_DIR/scripts/images.py icon si:cmake si:github lucide:rocket -o <deck>/img   # logos and icons (SVG)
\python3 SKILL_DIR/scripts/images.py search "rocket launch" --commercial --sheet /tmp/pick.png
\python3 SKILL_DIR/scripts/images.py get openverse:<id> -o <deck>/img --name launch       # + its credit
\python3 SKILL_DIR/scripts/images.py get <https address of the file> -o <deck>/img --license "CC BY 4.0" --author X --page <page>
```
- **Logos** of every tool, language, product or company named: Simple Icons first (`si:<slug>`: the name in lower
  case, `+` = `plus`, `.` = `dot`: `cplusplus`, `nodedotjs`; one colour = the theme accent, `--brand` = the official
  colour); missing there: the official logo (press kit, brand page, Wikimedia Commons; WebSearch `<name> logo svg`)
  through `get`. A logo only names what it stands for: never distorted, never shown as the deck's own brand.
- **Icons** for ideas: Lucide (`lucide:<name>`, names on lucide.dev/icons), Tabler (`tabler:<name>`) when Lucide has none.
- **Photos**: `search` (Openverse: Flickr, Wikimedia Commons, museums; English words; `--commercial` leaves out the NC
  licences, for a talk that is sold or made for a client) and LOOK at the `--sheet` (Read) to choose; or a page found
  with WebSearch whose licence is read on the page itself (Wikimedia Commons, Unsplash, Pexels, an official media kit),
  then `get` with that licence. Never a picture whose licence is unknown, never an AI picture of a real person, place
  or product shown as real.
- Read (look at) every picture downloaded before it goes in a slide: the right subject, sharp, no watermark.
- A licence that asks for a credit (CC BY, BY-SA): `"credit": "Photo: NASA, CC BY 2.0"` on the slide (`images.py`
  prints it); `img/CREDITS.md` goes with the deck.
- No network (claude.ai without the web, an offline machine): draw it (`svg`), or ask the user for their files.

## 5. Build and check
```bash
\python3 SKILL_DIR/scripts/build_deck.py deck.json -o <folder> --formats html,pdf,pptx,notes [--theme NAME | --theme-file F]
\python3 SKILL_DIR/scripts/check_deck.py deck.json --dir <folder> [--sheets <tmpdir>]
```
- `check_deck.py`: the pace (content slides per minute against `duration`), the little-text rules (a point of more
  than 7 words, a title of more than 9, a lead / caption / label of more than 12, more than 5 points or 40 words, sub-points,
  two slides of text alone in a row: each WARN is fixed, or said to the user when it is wanted), missing notes or
  pictures, the number of PDF pages; then **contact sheets** (PNG of every page of the PDF and of the PPTX rendered by
  LibreOffice) and the **selftest** of the web page (headless Firefox: text out of the slide, hidden by the bar, clipped,
  the keys). Open the PNGs (Read) and LOOK: a slide that overflows, a table too wide, a title on four lines, black on
  black. Fix the JSON (split the slide, shorten) and build again. Put the PNGs in /tmp, not in the folder delivered.
- The web page keys: arrows / space (next step), Home / End, `O` (outline: chapter cards, the current slide marked, close with the cross or Esc; `?map` in the address opens it), `F` (full screen), `N` (notes), `H` (hide / show the bottom bar), swipe.
- Tools: `weasyprint` (PDF), `python-pptx` (PPTX), `rsvg-convert` / `inkscape` / `magick` (SVG icons in the PPTX),
  `Pillow` (`images.py`, sheets), `firefox`, `pdftoppm`, `soffice` (checks). A missing one is said with
  its install command; ask before installing (`\pip install --user python-pptx`, `\sudo dnf install python3-python-pptx`).

## 5b. Import into Canva (PDF or PPTX)
Canva rebuilds a PDF / PPTX as editable elements (cut texts, dropped fonts, merged lines, shapes turned into a
picture): build with `--formats pdf,pptx --canva` and check with `check_deck.py --canva`. What `--canva` changes, what
the check reads back, PPTX or PDF, and what to tell the user: `reference/canva.md`.

## 6. Deliver
- Folder: the one the user names, otherwise `presentation/<name>/` at the root of the current repository (or of the
  current folder): `deck.json`, `<name>.html`, `<name>.pdf`, `<name>.pptx`, `<name>-notes.md`, `img/` (the pictures and
  `CREDITS.md`).
- Tell in French: the files, the time and number of slides, the style, the pictures taken from the web and their
  licences (the credits put on the slides), what was not verified (a command not run, a figure to check), and what the PPTX does not carry (animations, inline drawings: give an `image` for those), and for a Canva import that the
  import itself was not tried.
- A change asked afterwards ("plus court", "autre style"): edit `deck.json`, rebuild, no rewrite.
