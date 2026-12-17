# Import into Canva (presentation)

Read when deck imported into Canva (or Google Slides / Keynote).

Canva rebuilds PDF / PPTX as editable elements: cuts text where font changes, drops fonts it lacks, merges lines into 1 box, turns grouped shapes & gradients into 1 picture. So for deck going to Canva:
```bash
\python3 SKILL_DIR/scripts/build_deck.py deck.json -o <folder> --formats pdf,pptx --canva
\python3 SKILL_DIR/scripts/check_deck.py deck.json --dir <folder> --canva
```
- `--canva` keeps ONE family/role (body, headings, code) chosen from Canva library (`templates/canva.json`, installed here so embedded in PDF), no fallback fonts, no letter spacing, no gradient grid bg, no bg / padding on inline code, no auto-fit in PPTX. Theme look (colours, frames, layout) stays.
- `check_deck.py --canva` reads built files back: every string of every slide found again as real text on its PDF page / in its PPTX shapes (miss = text cut or turned into picture), every font embedded & in Canva list, no Type 3 font, no group/placeholder in PPTX, no picture on page that has none, no run w/o font. ERROR -> fix & rebuild; WARN -> tell user.
- Prefer **PPTX** when text must stay editable in Canva (keeps 1 box/text, table as table); PDF when look matters more. `svg` slides -> pictures in Canva: use `image` or `columns` / `steps` for what must be edited.
- No script can check how Canva itself imports: tell user to open once & compare w/ contact sheets; font Canva replaces anyway -> into / out of `templates/canva.json`, then rebuild.
