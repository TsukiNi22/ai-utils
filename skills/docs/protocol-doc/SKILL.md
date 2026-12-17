---
name: protocol-doc
description: Document a network / application protocol in Tsukini's way (from the 2ETP doc of his myteams project) - name + version + acronym, what it provides, framing (control bytes ENQ / ETB / EOT...), payload types table, one section per message type (grammar + fields), code tables (errors, events, commands), summary of every frame, handshake / key exchange step by step w/ exact frames + sequence diagram, client & server commands, storage format - always asking first the output (Markdown, PDF, HTML section in the existing docs/ site). Use whenever the user wants to document, specify or review a protocol, a wire / message format, a handshake, the commands of a client / server or the files format of a networking project: "document the protocol", "documente le protocole", "ecris la doc du protocole", "le format des trames". Pages of a better-html-doc site: better-protocol-doc.
metadata:
  summary: 'Protocol / wire format documentation (from the 2ETP doc of my networking projects): framing with the control bytes, the payload types table, one section per message type (grammar + fields), the code tables (errors, events, commands), every frame in one block, the handshake step by step with a sequence diagram, the client / server commands, the storage format; always asks the output - Markdown, PDF (report style) or sections of the existing HTML docs (html-doc) - and checks it (`check_protocol.py`: anchors, types, frames, codes).'
---

# Protocol documentation

`<name>` (a skill) = the folder of that skill: `~/.claude/skills/<name>` (setup.sh) or `${CLAUDE_SKILL_DIR}/../../*/<name>` (plugin of the marketplace).

`SKILL_DIR` = dir of this file. Reference = user's **2ETP** doc (`README.md` of `~/delivery/year_2/nwp/G-NWP-400-BDX-4-1-myteams-1`): its order, tables, notation = model, improved by checks below. Every byte, code, field, command **read from code** (parser, control-byte enums, command table, handshake fns): never invented; planned parts marked as such.

## 1. Ask first, always (one call of the questions popup, French)
Even when request seems to say it, confirm (answers decide files):
1. **Format** (multiSelect): `Markdown (Recommandé)` (`PROTOCOL.md`, or README section when project has no other doc) · `PDF` (from Markdown, `report` style) · `HTML dans la doc existante` (sections of technical page of `docs/`, `html-doc` style; no `docs/` yet -> technical page created w/ `html-doc`).
2. **Contenu** (multiSelect, those found in code pre-selected in descriptions): `Trame + types de messages` · `Codes (erreurs, événements, commandes)` · `Handshake / échange de clés` · `Commandes client / serveur` · `Format de stockage`.
3. **Langue**: `Anglais (Recommandé)` · `Français` · `Les deux` (HTML: EN / FR switch of `html-doc`, always both).
4. **Emplacement** (only when not obvious): `PROTOCOL.md à la racine` · `docs/PROTOCOL.md` · `Section du README`.
Answers kept for rest of conversation (later update of same doc never asks again).

## 2. Read the protocol in the code
- Framing: send / recv fns, parser (`parseTransmission`...), control chars used (`utils::write::Char::*`, `#define`, enums), encoding (Base64, hex, length prefix), encryption (tag size).
- Message types: switch on 1st payload byte, one per type; code ranges (`code % 128 + 128`).
- Codes: error / event / command enums or tables, + for each event / answer the data it carries, in order.
- Handshake: first exchanges of a connection (client & server sides), keys generated (sizes), what makes server disconnect.
- Commands: client command table (name, args, code sent) + its server answer; server console commands.
- Storage: files written, separators, field order, type of parsed data.
- Anything unclear (byte whose meaning code doesn't show): ask in same popup or mark **TBD** in doc, never guess.

## 3. Structure (`templates/PROTOCOL.md`)
1. `# Documentation` (or `# <Project> protocol`), `### Table of Contents` linking every `##`.
2. `## <NAME> Protocol (vX.Y.Z)`, acronym expanded in a quote w/ bold letters (`> **E**ncrypted & **E**ncoded, **T**yped **T**ransfer **P**rotocol`), one sentence (layer, transport), then `It provides:` + bullets (encryption, encoding, typed messages, framing).
3. `### Payload`: transmission grammar in code block (`ENQ <tag> ETB <payload> EOT`), 1 bullet/element (name, hex `` (`0x05`) ``, role), the RFC 2119 words in upper case (**MUST**, **MUST NOT**, **SHOULD**, **MAY**), then the **types table** `| Byte (hexa) | Type |`: `` SYN (`0x16`) `` + link to type's section.
4. One `###` per message type: grammar in code block (repetition `*(ETB <data>)`, optional `[...]`, alternatives `a | b`), one bullet per field (encoding, size, meaning), its code table when it has codes (`| Code (0-127) | Error |`, `| Code (0-127) | Event | Data sent |`, `| Code (0-127) | Command |` w/ links to command sections), reserved / internal codes (`127`) stated.
5. `### Different Payload Type Resume`: every protocol frame in one code block, aligned, one comment per line (`/* Connection    */ ENQ <tag> ETB SYN EOT`).
6. `## Handshake`: one `###` per step (`### First step (basic, tag = 0 byte)`), who sends what w/ **exact frame** in backticks, server behaviour as `If valid → ... / If invalid → ...` bullets, side code excerpt (short, real code) when it helps, + sequence diagram of whole exchange (`templates/PROTOCOL.md`: ASCII in code block, renders in every format).
7. `## Commands (Client)` / `## Commands (Server)`: 1 `###`/command: `> [!NOTE]` purpose, `> Server answers
   with \`<frame>\`` (each context on its own line, the events it triggers `& event(N)`), the usage in a code block (`login "user_name"`, optional `[ip:port]`, alternatives `(user_uuid|thread_uuid)`); `> [!IMPORTANT]` for internal command.
8. `## <Storage>`: `> [!WARNING]` when not encrypted, file tree (`bash` block), separators table (`| Byte (hexa) | Usage |`), layers (`file -> record GS record GS ...`), each file layout in own code block (one field/line when long: never a line wider than page), parsed C++ type w/ its comments.
- Notation everywhere: control bytes by ASCII name + hex, placeholders `<snake_case>`, literal strings in quotes, repetitions `*( ... )`, Base64-encoded field said so once in its bullet.

## 4. Writing
- English default (answer of Q3), present tense, short sentences (`readme-style`, *Little text*); reference typos (`steap`, `awnser`, `dosen't`, `reciever`) never copied.
- Every frame, byte, command checked vs code; code vs existing doc difference -> reported to user before choosing which wins.
- Improvements over reference, applied by default: RFC 2119 words, error answer of each command (`NAK <code>` cases), hex example of one full frame (`templates/PROTOCOL.md`, *Example*), protocol version + what a peer does w/ unknown type / code, limits (max frame size, timeouts) when code has them.

## 5. Outputs
- **Markdown**: `templates/PROTOCOL.md` filled (GitHub callouts `> [!NOTE]`, tables, code blocks; `readme-style` rules for rest; empty line before every table: PDF shows raw pipes w/o it); README links to it (`## Documentation` line) when separate file.
- **PDF**: from that Markdown, `python3 <report>/scripts/md2pdf.py PROTOCOL.md --format both -o PROTOCOL.pdf
  --footer "<Project> — <NAME> protocol"` (`report` style, GitHub callouts rendered: note / tip blue, warning orange); `\pdftoppm -r 60 -png -f 1 -l 2` to inspect (no line wider than page, tables whole).
- **HTML in existing doc** (`html-doc` + `html-style`): sections of `templates/protocol.html` pasted into `docs/technical.html` (or technical `index.html`) as numbered cards after existing ones (one `<section>` per Markdown `##`: Protocol, Handshake, Commands, Storage), their links added to sidebar, every text in both langs; frames in `<pre data-title="...">`, types / codes in `table-wrap` tables, notes in `callout` / `callout warn`, handshake as template's SVG sequence diagram (activation boxes on lifelines, arrows computed w/ `data-from` / `data-to`, never typed; drawn at its size on every screen, in box that scrolls on phone, each frame starting next to client: read w/o scrolling. Longer frame: widen its `viewBox` + its width together). Every frame bracket written `&lt;tag&gt;` (raw `<tag>` hidden by browser); a drawing text per lang = one `<text data-lang>`, never `<span>` (browser leaves drawing there). Table too wide for phone scrolls in its box: `style="min-width:14em"` on `th` of sentence column, `style="min-width:18ch"` on long-names column, never a word per line. Then `\python3 <html-style>/scripts/check_style.py docs/*.html` (0 error), `\python3 <html-style>/scripts/check_render.py docs/technical.html` (0 error, both langs & themes, phone too) & `\python3 <html-style>/scripts/sync_nav.py docs`.
  No `docs/` yet: create technical page w/ `html-doc` first (ask its questions: logo...).

## 6. Check
```bash
\python3 SKILL_DIR/scripts/check_protocol.py PROTOCOL.md [docs/technical.html] [--fr]
```
Checks anchors of contents & tables (every link reaches a heading / `id`), every row of types table & command table has its section, codes unique per table, summary frames match grammar of their section (same type byte), no `{{...}}` placeholder & no reference typo left (`--fr`: French doc, `informations` & `transfert` right there; French of bilingual page skipped). Also what wouldn't show as written: table w/o empty line before it, code line >110 chars (wider than PDF page: one field/line), raw frame `<tag>` in HTML, HTML element inside a drawing.
Then report: files written, sections, what marked **TBD** or differs from code.
