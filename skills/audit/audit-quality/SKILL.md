---
name: audit-quality
description: Audit cleanliness & conventions of a project (user's coding style, comments, file layout, CMake, git history, tests coverage, docs, hygiene) -> PDF report in user's report style. Use whenever user asks audit of cleanliness / quality / conventions / style / code hygiene, or review of whole project vs his conventions; "is the code clean", "quality audit", "check my conventions", "rapport de propreté", "audit de proprete", "le code est propre ?", "verifie les conventions". Bugs / UB -> audit-bugs; security -> audit-security.
metadata:
  summary: 'Cleanliness / conventions audit of a project (`scripts/collect.py` metrics + review against the style skills) delivered as a PDF report.'
---

# Cleanliness / convention audit -> PDF report

`<name>` (a skill) = the folder of that skill: `~/.claude/skills/<name>` (setup.sh) or `${CLAUDE_SKILL_DIR}/../../*/<name>` (plugin of the marketplace).

Report only: **never modify project** during audit (fixes only if asked afterwards).
`SKILL_DIR` = dir of this file.

## 1. Ask (one call of the questions popup, French) - only what the request doesn't say
- Scope: whole project / a module / changes since a ref.
- Compiler warnings pass (`--build`, slower: separate build dir in /tmp).
- Output: ask output format of `report` (`Markdown + PDF` recommended, PDF only, Markdown only); location `audit/` at repo root (or current folder outside repo), never `docs/` unless asked (`audit/<YYYY-MM-DD>-quality.{md,pdf}`); language English unless asked.
Never start subagents (forks) yourself: propose only for very big projects & wait for user's yes.

## 2. Objective metrics
```bash
\python3 SKILL_DIR/scripts/collect.py <root> --json /tmp/audit.json --md /tmp/audit-tables.md [--build]
```
Categories (every finding has `file:line`): `headers` (Xartania/Epitech header missing), `guards` (`NAME_H` != file), `auto` (outside iterators / structured bindings / lambdas), `using-namespace`, `void-params` (fn w/ return type & `()`), `c-cast`, `null`, `tabs`, `trailing-spaces`, `todo`, `cmake` (source not listed, GLOB), `gitignore` (outputs not ignored), `commits` (not `type(scope): message`), `ai-attribution`, `untested` (public names never referenced by tests, via `cpp-tests`), `docs` (README/CHANGELOG/LICENSE missing, CHANGELOG version != CMake version), `warnings` (w/ `--build`).
Script heuristic: check sample of each category before reporting, drop false positives.
If `xstyle` installed (`command -v xstyle`, packages of [TsukiNi22/xstyle](https://github.com/TsukiNi22/xstyle)), also run `\xstyle --rtk -r <root> -S -o /tmp/xstyle.json` (JSON for counters, `\xstyle --rtk -r <root>` to read issues): ~65 rules of `cpp-style` / `cpp-comments` / `coding-style` / libutils usage w/ severity (unforgivable / major / minor / negligible) & counters by rule; use its counters in report (sample-check too) & point to `\xstyle --fix [CODES]` for fixable ones (cmd given to user, who reads human output; assistant itself always runs xstyle w/ `--rtk`).

## 2b. Dependencies (licenses + vulnerabilities, transitive)
```bash
\python3 <audit-deps>/scripts/deps.py <root> --transitive --json /tmp/deps.json --md /tmp/deps.md
\python3 <audit-deps>/scripts/vulns.py <root> --json /tmp/vulns.json --md /tmp/vulns.md
```
Licenses to credit / restrictive / unknown (see `audit-deps`), known vulns & compromised versions (OSV, dnf advisories, GitHub advisories), **recent** (< 90 days) first; each -> check whether project uses vulnerable part. Deps of deps included.

## 3. Manual review (what a script can't see)
Load convention skills & read representative sample of each module (most recent files first):
- `cpp-style` (naming, braces, `this->`, one-liners, const, alignment), `cpp-comments` / `comments`, `cpp-class`
  (`reference/layout.md`: sections, class blocks order, rule of five, include comments, namespaces),
- `cmake-style` (section order, banners, modes, packaging), `git-conventions` (history, tags, CHANGELOG),
- `readme-style` / `html-doc` (docs), `cpp-tests` (tests structure), `license` (`scripts/license.py identify`).
Also: dead code, duplicated code, very long fns, magic numbers, inconsistent naming between modules, files in wrong folder, leftovers at root (`tmp.cpp`, `a.out`...).

## 4. Score and priorities
Per category: nb findings, severity (**high**: breaks build/CI/conventions everywhere, **medium**: recurrent deviation, **low**: cosmetic), 0-10 score, fix (+ if automatable: `sed`, script, clang-format...). Then **top 10** actions w/ best gain/effort ratio.

## 5. Report (report skill)
Write Markdown from `report/templates/report.md`, sections:
1. **Summary**: table `| Category | Findings | Severity | Score /10 |` + global score + 3-line verdict.
2. **Method**: scope, commit (`\git rev-parse --short HEAD`), date, tools & skills used, limits (heuristics).
3. **Findings by category**: one `###` per category, short explanation of rule (+ skill it comes from), table `| File:line | Finding | Fix |` (max ~15 rows, rest in annex).
4. **Dependencies**: licenses (table + obligations) & vulns (table by severity, recent first, fixed version, action).
5. **Priorities**: top 10, numbered `1. **Action.** gain, effort, files`.
6. **Appendix**: full lists per category (from JSON), module sizes table.
7. **Sources**: skills / rules / tools used.
Then `\python3 <report>/scripts/md2pdf.py <report.md> --footer "<Project> — quality audit" --format <answer>`, check rendering (pdftoppm on 2 pages) & give both paths + page count.
