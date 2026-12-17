---
name: report
description: Deliver result (report, audit, review, study, benchmark, summary) as Markdown and/or PDF in user's report style (measured on Convertly docs - WeasyPrint, A4, Noto Sans 9 pt, navy (1a3d7c) title w/ navy rule under it, navy table heads, light blue callout w/ navy bar, zebra tables, mono code on grey, footer "title - page / pages"), English by default, converted w/ scripts/md2pdf.py. Use whenever user asks for a PDF, a report / study / summary doc, or another skill needs report output: "make a PDF report", "write it up as a PDF", "fais un rapport", "fait un pdf", "mets ca en pdf". Running an audit or benchmark -> audit-*, benchmark (they then call report).
metadata:
  summary: 'Reports in my style as Markdown and/or PDF (format asked: both recommended), English by default (Markdown -> WeasyPrint, A4, Noto, navy title rule, tables and callouts) with `scripts/md2pdf.py`.'
---

# Reports in the user's style (Markdown + PDF)

`SKILL_DIR` = dir of this file. Requires `weasyprint` + `python3-markdown` (installed here) + Noto fonts.
Style = `templates/report.css`: never restyle unless user asks. Start from `templates/report.md`.

## 1. Ask once (questions popup, French question, per request)
**Format du rendu** : `Markdown + PDF (Recommandé)` · `PDF seulement` · `Markdown seulement`.
Skip question if user already said it. Several reports in same request share answer.

## 2. Language and location
- **English by default** (titles, tables, text); other lang only if user asks.
- Location: user-given, else calling skill's default (audits: `audit/` at repo root, or current folder root outside repo); never `docs/` unless asked.
- File name: `<YYYY-MM-DD>-<subject>.md` / `.pdf` (ex: `audit/2026-10-03-quality.pdf`).

## 3. Convert
```bash
\python3 SKILL_DIR/scripts/md2pdf.py <report.md> --format both|pdf|md [-o report.pdf] [--footer "Project — subject"] [--lang en]
```
`both` keeps `.md` next to `.pdf`; `pdf` removes `.md` after successful conversion; `md` writes no PDF.

## 4. Structure (from the reference documents)
1. `# Project: subject` (one H1, underlined by navy rule; also footer text unless `--footer`).
2. Meta line: `**Date**: October 3, 2026 · **Sources**: ...` (code paths in backticks).
3. Callout `> **How to read this document**` + numbered list of parts + assumptions / limits / what is **not** included.
4. `## Contents`: plain numbered list of H2s.
5. `## 1. Summary`: table `| Point | Conclusion |`, 1st col **bold**, key numbers **bold**.
6. Numbered parts `## N. Title`, sub-parts `### N.M Title`, tables for every comparison, numbered findings `1. **Finding.** explanation`, short `> **Key takeaway**: ...` callouts.
7. `## N. Sources`: grouped by `**Category**:` w/ bullet links `<https://...>`, then what is an assumption.

## 5. Writing
- Factual, short paragraphs, every number sourced or marked **assumption**, units & dates explicit.
- Little text (`readme-style`, *Little text*): 1 idea/sentence, conclusion first, nothing a table already says; `\python3 <readme-style>/scripts/check_text.py report.md --sub` before converting.
- Tables over prose for anything w/ several attributes; `—` for empty cells, `n/a` when not measurable.
- Code, paths, commands, identifiers in backticks.
- Variants: `{: .warn}` / `{: .ok}` on line after callout (orange / green bar), `{: .page}` after H2 -> starts on new page. GitHub callouts (`> [!NOTE]`, `[!TIP]`, `[!IMPORTANT]`, `[!WARNING]`, `[!CAUTION]`) rendered too (titled, warning / caution orange, tip green): README or `protocol-doc` Markdown converts as is.

## 6. Check
- `md2pdf.py` fits every table itself (per-column width from its words, smaller, or landscape page if too wide) & reports on stderr any word past page edge: never set width by hand, never ignore.
- Convert a page to image (`\pdftoppm -r 60 -png -f 1 -l 2 report.pdf /tmp/p`) & look: title rule present, no table overflowing, lists rendered as lists, footer present.
- Give user path(s) + page count (`pdfinfo`).
