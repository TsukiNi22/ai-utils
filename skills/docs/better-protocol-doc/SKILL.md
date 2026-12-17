---
name: better-protocol-doc
description: Ref of a network / application protocol written as pages of a better-html-doc site (xcluster docs style) - framing, one :::message block per message type (name + code, its byte layout drawn w/ one cell per field sized by its bytes, fields table, its rules), code tables (errors, events, commands), handshake as numbered sequence (direction + frame), client / server commands, storage format - every byte read from the code, searchable (each message = anchor), responsive (layout wraps on phone). Use whenever user wants a protocol / wire format / message format documented inside a documentation site in xcluster style, e.g. "document the protocol in the docs", "documente le protocole dans la doc", "le format des messages". Not for Markdown / PDF / older HTML -> protocol-doc.
metadata:
  summary: 'Protocol references (`protocol-doc` content) as pages of a `better-html-doc` site: one `:::message` per message (byte layout sized by the fields, fields table), handshake sequences, code tables.'
---

# Protocol pages in a better-html-doc site

`SKILL_DIR` = dir of this file. **Protocol reading & structure = those of `protocol-doc`** (`../protocol-doc/SKILL.md` §2-§3: framing, payload types, 1 section/message type, code tables, frames summary, handshake step by step, commands, storage; all read from code, unclear bytes asked or marked TBD): load it first. This skill writes it as page(s) of a `better-html-doc` site (`../better-html-doc`), w/ built-in `protocol` kind (`templates/protocol.css`, loaded only on these pages).

## 1. Ask (questions popup, French) unless known
- **Contenu** (multiSelect) as `protocol-doc` §1.2; **Découpage** : `Une page (Recommandé)` · `Une page par partie` (framing + messages / codes / handshake / commands, big protocol).
- Site & its langs from its `site.toml` (no site yet -> `better-html-doc` first; pages go in `Référence`).

## 2. Write the page(s)
`src/pages/reference/<slug>.<lang>.md` w/ `kind = "protocol"` - start from `SKILL_DIR/templates/pages/reference/protocol.*.md`.
- Message:
  ```markdown
  :::message HELLO 0x01
  | field | type | size | description |
  |---|---|---|---|
  | type | u8 | 1 | `0x01` |
  | name | utf8 | var | the client name, 32 bytes at most |
  The rules of this message (when it is sent, what the other side answers, what makes it fail).
  :::
  ```
  -> name + code, **byte layout** (1 cell/field: as wide as its name & type, remaining room shared by size; `var` = variable length; cells wrap as table lines, only what's longer than layout wraps in its cell), table, text after it. Cols `field | type | size | description` (French headers `champ | type | taille | description` work too); `#msg-<name>` = its anchor (link from summary table: `[HELLO](#msg-hello)`).
- Handshake/exchange: numbered sequence in `:::html`: `<ol class="seq"><li><div><span class="dir">client → server</span> <br><code>HELLO</code> …</div></li></ol>` (1 exchange/item, exact frames); timing diagram, when it helps -> inline SVG figure w/ computed arrows (`html-style`).
- Code tables (errors, events, commands): Markdown tables, 1/family, code in hex & decimal when code uses both.
- Sizes & orders exactly as parser reads them (endianness stated once in framing section).

## 3. Build and check
`better-html-doc` commands, then `\python3 ../protocol-doc/scripts/check_protocol.py` on Markdown sources when applicable (codes unique, every summary message documented), `check_render.py` of `html-style` on built page (0 error) & screenshots at 1280 & 390 px (message layout wraps, never scrolls page sideways).
