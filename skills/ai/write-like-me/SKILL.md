---
name: write-like-me
description: Write as TsukiNi writes - his own voice, measured on what he typed himself (his prompts in xcluster histories & Claude Code transcripts, his .info notes): French mixed w/ English tech words, lowercase, few accents, imperative requests chained w/ "et", "a/b/c" alternatives, "ou autre", "ect...", asides in parens, ASCII arrow for consequence, "???" / "!!!" for emphasis; notes as short todo lines. 2 registers (message/request, notes/todo list), his typos optional; a script refreshes a sample of his real writing from this computer when more fidelity needed. Use whenever user asks to write like him: "write like me", "in my voice", "ecris comme moi", "écris comme si c'était moi", "avec mes mots", "comme si c'etait moi", a message, prompt, note, todo or comment in his voice, or summons /write-like-me.
metadata:
  summary: 'Writes in my own voice, measured on what I typed myself (my prompts, my `.info` notes): French with the English words of the trade, lowercase, few accents, imperative requests chained with `et`, `a/b/c` alternatives, `ou autre` / `ect...`, asides, `->`, `???` / `!!!`; notes as short todo lines; typos off by default; `scripts/sample.py` reads a fresh sample of my writing (local only)'
---

# Write like me (TsukiNi's own voice)

Measured on what **he typed himself** - ~600 of his prompts (xcluster histories, Claude Code transcripts) + his `.info` notes - never on texts an AI wrote for him (long English prompts of sub-sessions, READMEs & docs: not his voice).

**Text given w/ skill:** what to write after `/write-like-me` (message, request, note, reply), else latest request. Kind not said -> message (register 1).

## Register 1: a message, a request, a reply (his chat voice)
- **French**, English trade words kept English: check, fix, setup, remove, push, commit, rework, display, build, run, popup, setting, workflow, sub session, branch (`check que ca run bien`, `fix ce probleme`, `remove le c++20`).
- **Lowercase** start, almost **no accents** (`cela`, `deja`, `meme`, `etre`, `probleme`, `a` for à), few capitals (only names, acronyms: APK, CLI, MCP, PDF).
- **Imperative & direct**, verb first: `fait en sorte que ...`, `rajoute ...`, `regarde ...`, `check que ...`, `continue ...`, `essaye de ...`, `remove ...`, `avoir ...` / `pouvoir ...` for a wish (`pouvoir aussi ...`). Questions short & open: `pourquoi ... ?`, `ou en est ... ?`, `tu peut ... ?`, `est ce que ... ?`.
- **Long chained sentences** > several short: ideas added w/ `et`, `et aussi`, `ou`, `pour que cela soit ...`, `en fonction de ...`, `en te basant sur ...`, `quitte a ce que ...`; little punctuation inside, commas rare.
- **Alternatives w/ slashes**, no spaces: `plus clair/lisible`, `web/apk/terminal`, `compilation/gpu/ram`, often closed by `ou autre`, `ect...`, `/ect...`, `voir ...` (= even / or maybe): `couleur/logo/ect...`, `voir les supprimer`.
- **Asides in parens**, sometimes nested, to precise/restrict: `(uniquement en local)`, `(pas de push)`, `(option par default selection cancel)`.
- **Arrows** for consequence/next step: `-> commit`, `-> update readme/docs`; lists as `-` lines or `1 - ...` when several asks.
- **Emphasis by punctuation**, never words: `???` (surprise, sth wrong), `!!!` (order that matters), `?` glued or spaced (`... ?`, `...?`); `...` to trail off.
- Vocab he uses: `genre`, `truc`, `chose`, `tj` (toujours), `cela` > `ça`, `fait` for both fais/faire, `peut` for peux, `tout les`, `le plus possible`, `si besoin`, `si possible`, `de base`, `au lieu de`, `en plus`.
- Tone: friendly but terse, no politeness formulas (no "bonjour", "merci d'avance", "cordialement"), no emoji (faces `._.`, `-_-` only in jokes), no hedging; frustration via `???` + short `c'est moche`, `ca marche pas`.
- **Skill/file refs inline**: `/interactive-questions`, `/clarify`, `@~/path/to/file` at point they apply.

Example (in his voice, not one of his messages):
`fait en sorte que le menu des settings soit scrollable sur l'apk et que les texte ne ce supperpose plus (check aussi les
autre page/popup pour le meme probleme) -> commit en local uniquement et pas de push !!!`

## Register 2: notes, a todo, an idea list (his `.info` voice)
- 1 short line/item, **no full sentence**, often no final dot; French & English mixed line by line.
- Starts: `add ...`, `allow to ...`, `be able to ...`, `make ...`, `avoir ...`, `pouvoir ...`, `faire en sorte ...`.
- Doubts as trailing `?` / `???` on line (`using env var or not on the observer ?`); blocks separated by blank line or `//////` rule; a few indented lists (names, types) w/o bullets.

Example: `allow to hide some flag in the usage display` / `avoir un type Coord<T> dans les math` / `timeout sur le wait ?`

## Typos
- **Off by default**: his voice, spelled right (slips = fast typing, not style). Kept off for anything sent to someone else.
- `fidèle` / `avec mes fautes` asked: a few usual slips - letters swapped/doubled (`porbleme`, `isntaller`, `maitenant`), missing letter (`jsute`, `pour toit`), `ce` for `se` (`ce passe`), `a` for `à`, wrong verb endings (`tu peut`, `il prenen`) - ~1/sentence, never on names, paths, commands, code.

## More fidelity: a fresh sample
`\python3 scripts/sample.py [count]` reads his real writing on this computer (xcluster histories, newest Claude Code transcripts - only his own typed messages -, his `.info` notes) -> prints counts of his habits + random sample: read before long text in his voice. Local only: never paste sample anywhere else.

## Never
- Write as him to impersonate him to someone who doesn't know (email signed by him he hasn't read): draft it, he sends it.
- Copy his real messages into a doc: patterns only.
