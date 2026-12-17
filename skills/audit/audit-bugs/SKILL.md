---
name: audit-bugs
description: Audit project for bugs in loop - undefined behaviour, memory errors & leaks, data races, error handling, logic bugs - w/ sanitizer builds (ASan/LSan/UBSan/TSan), unit tests, compiler warnings, static analysers & code review, alone or w/ parallel subagents (asked to user), every finding verified w/ evidence, then reported (optionally fixed after confirmation). Use whenever user asks for bug audit, bug hunt, UB / memory error / crash / race search, sanitizer run or correctness review of project, module or diff, "find the bugs", "bug audit", "why does it crash", "cherche les bugs", "audit de bugs", "trouve les bug", "pourquoi ca crash", "lance les sanitizers". Security -> audit-security; cleanliness / conventions -> audit-quality; several audits -> /audit.
metadata:
  summary: 'Bug / UB audit loop (sanitizers, tests, static tools, code review, verification of each finding), single agent or subagents on request, fixes only after confirmation.'
---

# Bug & UB audit

`<name>` (a skill) = the folder of that skill: `~/.claude/skills/<name>` (setup.sh) or `${CLAUDE_SKILL_DIR}/../../*/<name>` (plugin of the marketplace).

## libutils freshness
First, once/conversation: freshness check of `libutils` skill (`\bash <libutils skill>/scripts/check.sh`, section "Freshness check" of `libutils/SKILL.md`). Outdated -> reuse answer already given in this conversation, else ask once (continue / update installed libutils w/ `libutils-install` / project's requirement w/ `libutils-setup` / skills reference) & remember it.

`SKILL_DIR` = dir of this file. Main target: C/C++20 projects of user (clang++, CMake, libutils); checklist also covers other langs.

## 1. Ask first (one call of the questions popup, French)
1. **Périmètre**: `Tout le projet` · `Un module / dossier` (which) · `Le diff depuis une ref` (`\git diff <ref>`).
2. **Mode**: `Agent seul (Recommandé)` (sequential, cheapest) · `Sous-agents en parallèle` (1 Agent/module or /dimension, ~N× tokens: give estimated N) · `Workflow multi-agents` (only if user explicitly wants orchestration; much more tokens).
3. **Boucle**: `1 passe` · `3 itérations` · `Jusqu'à plus de nouveau finding` (hard cap 5).
4. **Corrections**: `Rapport seulement` · `Proposer des patchs` · `Corriger après confirmation` (each fix confirmed, then project rebuilt/retested). Never modify code w/o this choice.

## 2. Tooling pass (every iteration)
```bash
\bash SKILL_DIR/scripts/sanitize_build.sh <project> [asan|ubsan|tsan|all] [--run "<cmd>"] [--keep] \
     [--lsan-supp <file>] [--tsan-supp <file>]
```
Copies working tree to `/tmp` (nothing written in project, even outputs CMake writes in sources), builds `Debug` w/ clang + sanitizers (`all` = ASan+UBSan build, then TSan build), unit tests on (`-DBUILD_TESTS=ON`) when `tests/` exists, runs `ctest` (& `--run`) w/ `halt_on_error=0`/`print_stacktrace=1`, then summarizes: counts/sanitizer, distinct issues, most frequent project frames. Exit 0=clean, 1=reports, 2=build failure. `--keep` to read full logs. Project's `tests/lsan.supp` / `tests/tsan.supp` (intentional leaks, ex: libutils) used when no `--*-supp` given.
- Release-only bugs: also build project's `Asan` type (`-DCMAKE_BUILD_TYPE=Asan`) & `Optimized`.
- Max warnings on copy: `-Wall -Wextra -Wpedantic -Wshadow -Wconversion -Wsign-conversion -Wnull-dereference -Wdouble-promotion -Wformat=2 -Wcast-align -Wold-style-cast` (add to `CMAKE_CXX_FLAGS`).
- Other tools when installed (this PC: `valgrind`, `gdb`, `llvm-symbolizer` yes; `clang-tidy`, `cppcheck`, `scan-build` no -> `SUDO_ASKPASS=~/.local/bin/sudo-askpass command sudo -A dnf install clang-tools-extra cppcheck clang-analyzer` after asking): `clang-tidy -p build` (`bugprone-*,cert-*,clang-analyzer-*,concurrency-*,cppcoreguidelines-*,performance-*`), `cppcheck --enable=all --inconclusive`, `scan-build cmake --build`, `valgrind --leak-check=full --track-origins=yes` on non-sanitized build.
- Other langs: their linters / type checkers / test suites w/ race or debug modes.
- `xstyle` when installed (`command -v xstyle`): `\xstyle --rtk -r <project> -c CPP-NULL,CPP-C-CAST,PY-BARE-EXCEPT,SH-STRICT,LU-EXCEPTION,LU-MIGRATION` (**always `--rtk`**: compact output for assistant) = style rules hiding bugs (C casts, `NULL`, silent `except:`, scripts continuing after failure, deprecated libutils names); each confirmed by reading code before becoming finding (full style audit = `audit-quality`).

### Dependencies (security)
```bash
\python3 <audit-deps>/scripts/vulns.py <project> --json /tmp/vulns.json --md /tmp/vulns.md
```
Known vulns & compromised versions of direct **& transitive** deps (OSV, dnf security advisories, GitHub advisories of upstreams), recent (< 90 days) first. Each: vulnerable code reachable from project (grep API used)? -> finding `security/dependency` w/ fixed version.

## 3. Review pass (reading the code)
Checklist (C/C++), each item searched explicitly in scope:
|Category|Look for|
|---|---|
|UB / memory|OOB (`[]`, `at`, pointer arithmetic, `memcpy` sizes), use after free/move, dangling refs, iterators & `std::string_view` / `std::span` on temporaries, uninit reads, signed overflow, shifts >= width, strict aliasing / `reinterpret_cast`, misaligned access, null deref, double free, invalid `static_cast` down hierarchy, `std::optional` / `std::get` w/o check, object lifetime in lambdas captured by ref & stored|
|Leaks / resources|raw `new`/`malloc` w/o owner, fd / mmap / socket not closed on every path (& on throw), missing virtual dtor|
|Concurrency|shared state w/o lock, lock order inversion, `std::condition_variable` w/o predicate, `std::jthread` / `stop_token` misuse, members used by thread after destruction, non-atomic flags, `volatile` as synchronisation|
|Errors|unchecked syscalls / libc returns (`read`, `write`, `fork`, `mmap`...), partial reads/writes, `EINTR`, exceptions thrown from dtors / `noexcept`, swallowed exceptions, libutils exception code restrictions (`libutils-exception`)|
|Logic|inverted conditions, off-by-one, wrong operator (`==`/`!=`, `&`/`&&`), unreachable branches, copy-paste divergences, wrong defaults, API contract violations (documented behaviour vs code, CHANGELOG claims)|
|Security|injection (shell, format strings), unchecked sizes from network/files, integer conversions on sizes, TOCTOU, secrets in logs, weak crypto use|
Other langs: same categories adapted (null/None, races, resource leaks, injection, error swallowing).

## 4. Subagent mode
Split by module dir (`include/<root>/<section>` + matching `src/`, `tests/`) or by dimension (table rows) when project small. 1 Agent/part (fresh `general-purpose` agents w/ self-contained prompt, not forks), in parallel, prompt template:
```
Audit <scope paths> of <project path> (C++20, <libs>) for: <dimensions>.
Read the code, use the sanitizer logs in <logs path> when they point to your scope.
Report ONLY verified issues as a JSON list: {file, line, category, severity (critical|high|medium|low),
title, evidence (code excerpt + reasoning or log), reproduction (input/test/command), fix (minimal)}.
No style remarks, no speculative issue without evidence. Don't modify any file.
```
Then: merge, dedupe (same file/line/root cause), run **verification pass** on every finding (another agent or yourself, adversarial: try to prove it wrong; keep only w/ evidence).

## 5. Loop
iteration = tooling pass + review pass -> verify each finding (reproduce w/ test / sanitizer, or precise reasoning w/ code path) -> drop false positives (ex: intentional leaks by leak-detection test: verify, then add suppression `leak:<TestName>` for next runs) -> fixes when chosen (minimal, user's style: `cpp-style`, `cpp-comments`; add regression test when tests exist) -> rebuild + rerun. Stop when iteration finds nothing new or at chosen budget. Never claim bug w/o evidence.

## 6. Report
- Findings ranked by severity: `file:line`, category, title, evidence, reproduction, proposed fix (or applied fix + test), status (confirmed / fixed / false positive w/ reason).
- Summary table: per category × severity, iterations done, tools run (& missing ones), false positives dropped.
- Always delivered via `report` skill: ask `report` output format (`Markdown + PDF` recommended, PDF only, Markdown only), location `audit/` at repo root (or current folder outside repo), never `docs/` unless asked (`audit/<YYYY-MM-DD>-bugs.{md,pdf}`), English unless asked; chat only gives verdict (counts/severity) & paths.
