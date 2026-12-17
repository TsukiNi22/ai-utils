---
name: audit
description: Router running audits of current project - asks which to trigger (checklist - bugs/UB, security, quality/conventions, deps licenses + vulnerabilities, legal, tests coverage, performance - coverage & benchmark checked & run automatically) & report format, then runs selected audit skills one after other & writes summary report linking them. Invoke manually with /audit.
disable-model-invocation: true
metadata:
  summary: 'Asks which audits to run (checklist: `audit-bugs`, `audit-security`, `audit-quality`, `audit-deps`, `legal-check`, `coverage`, `benchmark`; coverage and benchmark checked and run automatically) and the report format, runs them and writes a summary report in `audit/`.'
---

# Audit router

**Request given with `/audit`:** $ARGUMENTS

Load skills w/ Skill tool (never other routers: manual-only). Never start fork agents; audit offering parallel agents asks user first (its own rule).

## 1. Context
- Project root: `\git rev-parse --show-toplevel` (or current folder outside repo), languages / build system, `\git log --oneline -1` (commit audited).
- Output folder: `audit/` at that root (created if missing), never `docs/` unless asked.

## 2. Ask (one call of the questions popup, French questions)
1. **Quels audits lancer ?** (`multiSelect: true`, all checked = recommended):
   - `Bugs / UB` -> `audit-bugs` (sanitizers, tests, review; slow on big projects)
   - `Sécurité / failles` -> `audit-security` (memory errors, injection, auth, secrets, network...: fixed in passes until clean one; report always PDF)
   - `Propreté / conventions` -> `audit-quality`
   - `Dépendances` -> `audit-deps` (licenses to credit / restrictive, known vulnerabilities, transitive)
   - `Légal / conformité` -> `legal-check` (GDPR, cookies, legal notice, terms, accessibility, licenses, mentions; scope global / web asked by it)
   - `Couverture des tests` -> `coverage` (C++ w/ tests: measured w/ llvm-cov) | `tests` (other languages)
   - `Performance` -> `benchmark` (profiling of project's main scenario)
2. **Format du rendu**: `Markdown + PDF (Recommandé)` · `PDF seulement` · `Markdown seulement` (passed to every audit, they don't ask again).
Request already names audits / format -> skip what's known. Audit-specific questions (ex: `audit-bugs` scope, mode, iterations, fixes) asked by that audit at start, in one call.

`coverage` & `benchmark` **checked by default & run automatically** like others, in audit mode:
- `coverage`: measure + `uncovered.md` + its report only (no test written during audit: skill's "fill" part proposed in summary, its end-of-run question answered by audit's format choice); skipped w/ reason when project has no tests | no clang / llvm-cov.
- `benchmark`: project's obvious scenario w/o asking (main binary w/ typical input found in README / tests / examples, else test suite in optimized build), quick depth (perf + time), report only, no optimization applied; skipped w/ reason when nothing runnable (library w/o benchmark target or tests).

`xstyle` (when installed: `command -v xstyle`) always run w/ **`--rtk`** by audits (compact output for assistant; `-o <file>.json` for counters kept in report): `audit-quality` uses all its rules, `audit-bugs` those hiding bugs. Not installed: say once that `\curl -fsSL https://tsukini22.github.io/my-universe/install.sh | \bash -s` then `\sudo dnf install xstyle` ([TsukiNi22/xstyle](https://github.com/TsukiNi22/xstyle)) (no curl: `\wget -qO-` instead of `\curl -fsSL`) would add those checks.

## 3. Run (in this order, sequentially)
1. `audit-deps` first when selected: its JSON (`/tmp/deps.json`, `/tmp/vulns.json`) reused by `audit-quality` & `audit-bugs` instead of rerunning scripts.
2. `legal-check` (reuses `audit-deps` JSON for licenses), 3. `audit-quality`, 4. tests coverage, 5. `benchmark`, 6. `audit-bugs` (longest, may fix things only after confirmation), 7. `audit-security` last (fixes as it goes & loops until clean pass: other reports describe code before its fixes).
Each audit writes own report `audit/<YYYY-MM-DD>-<audit>.{md,pdf}` (English unless asked, `report` style).
Audit failing | can't run (no build system, missing tool) -> reported as such, others continue.

## 4. Summary report
`audit/<YYYY-MM-DD>-summary.{md,pdf}` via `report`: **Summary** table `| Audit | Verdict | High | Medium |
Low | Report |` (link to each report), **top 10 actions** across all audits (deduplicated, highest gain first), what not run & why, commit audited. In chat: verdict per audit & paths only.
