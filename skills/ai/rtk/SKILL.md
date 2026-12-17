---
name: rtk
description: Reduce to min the tokens of a text, command output, report, log or program output so it costs least in an AI context - every human-readable part dropped (colors, ANSI, tables, rulers, banners, prose, repeated fields, absolute paths), only signal kept in compact machine-oriented form (legend once, one record per line, shared values written once, counters on one line), even if unreadable for a human - and design / implement an --rtk mode (flag + env var) on a program or script, like xstyle --rtk. Use whenever user asks to compact / minify a text or output for an AI, to save tokens, for an "rtk" / "token-optimized" output or mode, to add such a flag to a program, or to write a file only an AI reads: "make it rtk", "save tokens", "compacte ca", "economise les tokens", "une sortie pour l'IA", "ajoute un mode rtk".
metadata:
  summary: 'Token-minimal text for an AI: compacts a text / output / log (legend once, one record per line, shared values written once, one summary line; `scripts/compact.py` first pass) and designs / implements an `--rtk` mode on a program or script, like `\xstyle --rtk`.'
---

# rtk: token-minimal text for an AI

`SKILL_DIR` = dir of this file. Helper: `python3 SKILL_DIR/scripts/compact.py [files] [--stats] [--max-line N] [--head N]` (stdin->stdout): strips ANSI / OSC 8 links / rulers / box lines / runs of spaces, merges identical consecutive lines (`xN`), factors common dir (`# $P=<dir>` then `$P/...`); `--max-line` & `--head` lossy, only on request. = generic first pass; format designed for the content (sections 2-3) always gets much further (xstyle: 147 KB -> 29 KB).

Unrelated to `rtk` CLI of `RTK.md` (proxy condensing outputs of shell cmds Claude runs): this skill **produces** compact formats; that tool consumes them.

## 1. Rules (the reader is an AI, never a human)
- **Keep every signal**: identifiers, locations (`file:line:col`), codes, exact error msgs, numbers, counts, versions, what changes a decision. **Drop rest**: colors, ANSI, hyperlinks, banners, boxes, tables (-> one record/line), alignment spaces, blank lines, progress bars, timestamps that don't matter, greetings / prose, repeated headers, source line when file can be read.
- **Legend once** in first `#` line (field order, abbrevs: `U/M/m/n`, `a=auto -=manual`); never per record.
- **Write once what repeats**: key heading its records (`>file` then `line:col ...`), text shared by every record of a group written once at end (`* CODE message => hint`), common prefix as `$P`, `xN` for duplicates, ranges (`12-18`) not lists.
- **Short fixed tokens**: one-letter enums from legend, separators ` ` / `:` / `|`, no quotes unless needed, no units when legend gives them, relative paths, `=` for summary line.
- **Truncate long values** w/ what was cut: `…(+120)` / `(+3 lines)`; never truncate identifier or location.
- **One summary line** w/ every counter (`= 68 issues in 6 files: U1 M15 m39 n13 | fix a41 -23`) + next cmd when obvious one (`| \xstyle --fix`).
- **Errors on one plain line**: `<tool>: error: <what>: <detail>`, no color, no stack.
- **Lossless by default**; lossy step (sampling, `--head`, dropping a field) stated in legend (`# first 50 of 812`). Same exit codes as normal mode.
- Measure: `\wc -c` before/after (~4 chars/token) + give ratio; check by reading result as next AI would: can it locate & fix / decide everything w/o original?

## 2. Transform a given text / output
1. Identify records (issues, log events, test results, entries) & their fields; what is constant.
2. First pass `compact.py --stats`, then section 1 format (legend, keys, shared values, summary) by hand or w/ small `awk` / `jq` / Python one-off for big input.
3. Give result in code block (or file when asked) + ratio, nothing else.
Examples: build log -> `file:line:col severity message` lines + `= 3 errors 12 warnings`; test run -> only failures (`suite.test file:line message`) + `= 412 passed 3 failed 2 skipped`; JSON API answer -> useful fields as `key=value` records; doc / README for context file -> terse bullet facts, no prose, no examples kept twice.

## 3. Add an `--rtk` mode to a program / script (ask before changing its interface)
- **Interface**: flag `--rtk` + env `<TOOL>_RTK=1` (activated from start, before parsing, so parsing errors plain too); implies no color & no hyperlink; stays combinable w/ filters (`-S` -> only summary line); help text `Compact output for an AI (token saving): ...`; shell completion updated.
- **Output**: separate renderer (ex: `Reporter::rtk_()` in `src/xstyle/Reporter.cpp` of [TsukiNi22/xstyle](https://github.com/TsukiNi22/xstyle)), never `if`s scattered in human output; reuses same data -> both modes never disagree. Format of section 1.
- **Errors**: `main` catches & prints `<tool>: error: <what>: <info>` in rtk mode (argv / env checked directly).
- **Tests**: rtk output of a sample (golden file or asserts on lines), size ratio vs human output, summary only, error line, exit codes unchanged.
- **Docs**: README line (`--rtk` = for an AI), & skills / `CLAUDE.md` that run the tool use `--rtk`.
- Script (bash / Python): same flag, `NO_COLOR` honored, human prints behind one `if rtk` at output level.

## 4. Other uses
- Wrap noisy cmd for assistant: pipe (`cmd 2>&1 | \python3 SKILL_DIR/scripts/compact.py`), or tiny wrapper script / alias when user wants it permanent.
- Files only read by AI (`CLAUDE.md`, memories, agent prompts, context dumps): terse facts, one/line, no repetition, only on user's request for user-facing files (README stays human).
- Compare formats: show 2 candidate formats on real sample w/ sizes, recommend smallest that stays lossless for decisions.
