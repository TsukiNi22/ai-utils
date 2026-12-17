# Import into Canva (presentation)

Read when the deck will be imported into Canva (or Google Slides / Keynote).

Canva rebuilds a PDF / PPTX as editable elements: it cuts a text where the font changes, drops a font it does not have,
merges lines into one box, turns grouped shapes and gradients into one picture. So for a deck going to Canva:
```bash
\python3 SKILL_DIR/scripts/build_deck.py deck.json -o <folder> --formats pdf,pptx --canva
\python3 SKILL_DIR/scripts/check_deck.py deck.json --dir <folder> --canva
```
- `--canva` keeps ONE family per role (body, headings, code) chosen in the Canva library (`templates/canva.json`, installed
  here so that it is embedded in the PDF), no fallback fonts, no letter spacing, no gradient grid background, no
  background / padding on inline code, no auto-fit in the PPTX. The look of the theme (colours, frames, layout) stays.
- `check_deck.py --canva` reads the built files back: every string of every slide is found again as real text on its
  PDF page / in its PPTX shapes (a miss = text cut or turned into a picture), every font embedded and in the Canva list,
  no Type 3 font, no group or placeholder in the PPTX, no picture on a page that has none, no run without a font.
  An ERROR is fixed and rebuilt; a WARN is said to the user.
- Prefer the **PPTX** when the text must stay editable in Canva (it keeps one box per text and the table as a table); the PDF
  when the look matters more. `svg` slides become pictures in Canva: use `image` or `columns` / `steps` for what must be edited.
- What no script can check is how Canva itself imports it: tell the user to open it once and compare with the contact
  sheets; a font that Canva replaces anyway goes into `templates/canva.json` / out of it, then build again.
