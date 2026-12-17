---
name: coverage
description: Measure & raise test coverage of C / C++ project built cpp-tests way (GoogleTest, tests/ + BUILD_TESTS, unit_tests) - instrumented build in copy (clang source based coverage, llvm-profdata / llvm-cov), lines / functions / branches per file, functions never called & line ranges never run, then new tests written module by module (cpp-tests rules) & re-measured until coverage stops growing, & at end always ask about report (report skill) on what still missing & why. Use whenever user asks for coverage, what not tested, to fill / raise / maximize coverage, or coverage report: "check the coverage", "what is not tested", "la couverture de tests", "qu'est-ce qui est pas teste", "monte le coverage".
metadata:
  summary: 'Test coverage of a `cpp-tests` project (clang / llvm-cov in a copy): per file, functions never called, ranges never run; then tests written module by module until it stops growing, and always the question of a report on what is still missing.'
---

# Coverage (cpp-tests projects)

`SKILL_DIR` = dir of this file. Requires `cpp-tests` (test setup & rules for writing tests: load it), `report` for final report. Scripts: `scripts/coverage.sh` (build + run + llvm-cov), `scripts/uncovered.py` (what missing, as tables). Tools: `clang++`, `llvm-profdata`, `llvm-cov` (`llvm` pkg: ask before installing, like `benchmark`). Nothing written in project except new tests; build in `/tmp` copy.

## 1. Measure (baseline)
```bash
\bash SKILL_DIR/scripts/coverage.sh <root> --out /tmp/coverage-<name>-before [--html] [--run "./unit_tests --gtest_filter=..."]
\python3 SKILL_DIR/scripts/uncovered.py /tmp/coverage-<name>-before --md /tmp/coverage-<name>-before/uncovered.md
```
- No `tests/` / `BUILD_TESTS` yet -> set up w/ `cpp-tests` first (ask user).
- Build = Debug + `-fprofile-instr-generate -fcoverage-mapping` (clang), 1 profile/process (forked tests & sub-processes counted), `tests/`, `/usr`, `_deps`, `generated_*` excluded from numbers (`--ignore` to change).
- Failing tests don't stop measure (see `tests.log`), but report them: failing test = bug or known bug kept failing (`cpp-tests` rule), never "fixed" by weakening test.
- `summary.txt` (per file), `uncovered.md` (functions never called, line ranges never run), `--html` for annotated sources (`html/index.html`: open to read which branch missed).

## 2. Fill (maximize, module by module)
Order: files w/ most missed lines first, public API before internals (internal reached via public API needs no direct test). Per module:
1. Read `uncovered.md` for file & source of missed ranges (HTML or file itself).
2. Write tests w/ `cpp-tests` (file mirroring tree, nominal / edge / error cases, libutils error codes, sub-process isolation w/ timeout for threads / IPC / `exit`, mocks of interfaces, `TempDir` / `ScopedEnv`), register in `tests/CMakeLists.txt`.
3. Build & run tests normally (`\cmake -B build -DBUILD_TESTS=ON`...) until pass, then re-measure (`coverage.sh` same options) & note module gain.
Stop when pass gains nothing (only unreachable left). What can't (or shouldn't) be covered -> listed w/ reason, not forced:
- defensive branches of impossible states, `FatalException` paths needing broken system (allocation / syscall failure: only when cheap injection exists, ex: closed fd, unreadable file);
- code blocking forever, needing hardware / network unavailable in test, or platform specific;
- dead code (never called by anything): report, propose removal, never test.
**Never change production code to raise coverage.** Bug found by new test: keep test failing (known bug), tell user, fix only on request.

## 3. End: always ask for the report
When tests written (or user only asked for measure), always ask (questions popup, French): `Veux-tu un rapport de la couverture et de ce qui manque ?` · `Oui (Recommandé)` · `Non`. If yes -> `report` skill (format asked there), location `audit/<YYYY-MM-DD>-coverage.md|pdf`:
1. **Summary**: before / after (lines, functions, branches), tests added, tests failing (known bugs).
2. **Coverage per file**: `uncovered.md` table (after), + before column for changed files.
3. **Still missing**: per file, functions / ranges left & **why** (categories above), w/ what would cover them (refactor for testability, fault injection, integration test).
4. **Bugs found** (if any) & **dead code** found.
5. **Reproduce**: `coverage.sh` command.
