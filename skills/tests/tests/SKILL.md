---
name: tests
description: Set up & write unit tests for project in any language - detects languages & build system, reuses test framework already in place or asks user which framework/method to use (GTest, Catch2, doctest, Criterion, pytest, vitest/jest, cargo test, go test, bats...), then sets it up, inventories what to test, writes test files mirroring source tree, runs them & adds CI step. For C++ follows cpp-tests. Use whenever user wants unit tests, test setup, more coverage or "test the whole project" & project not (only) C++: "add tests", "write unit tests", "ecris des tests", "ajoute des tests", "teste le projet".
metadata:
  summary: 'Unit tests for any language: detects the existing framework or asks which one to use, then setup, tests, CI (defers to `cpp-tests` for C++).'
---

# Unit tests (any language)

C++ (CMake) project or C++ part of project: load & follow **`cpp-tests`** (GoogleTest, libutils way). All else follows this file.

## 1. Detect
- Langs/build: `CMakeLists.txt`, `Makefile`, `*.c`, `package.json` (+ lock file), `pyproject.toml` / `setup.cfg` / `requirements*.txt`, `Cargo.toml`, `go.mod`, `*.sh`, `*.lua`...
- Existing tests: `tests/`, `test/`, `__tests__/`, `*_test.go`, `test_*.py`, `*.spec.ts`, framework in deps, `ctest`/`pytest`/`vitest` config, CI step running tests.
- **Framework already used -> reuse it, say so, don't ask.**

## 2. Ask (questions popup, French) when nothing is in place
1 question per lang to set up, default first w/ "(Recommandé)":

|Lang|Options (default first)|
|C++|GoogleTest (Recommandé, user's choice in libutils) · Catch2 · doctest|
|C|Criterion (Recommandé) · CUnit · Unity|
|Python|pytest (Recommandé) · unittest|
|JS/TS|vitest (Recommandé for Vite/ESM) · jest · node:test|
|Rust|cargo test (built-in) · + proptest|
|Go|go test (built-in) · + testify|
|Shell|bats-core (Recommandé) · shunit2|

Also ask, same call when relevant: scope (whole project / given modules), & whether CI must run them. !install anything system-wide w/o confirmation (package managers: give command; root -> graphical `\sudo -A`, see global CLAUDE.md).

## 3. Set up
- Add dep the way project manages them (dev dep, CMake `find_package`, `Cargo.toml` `[dev-dependencies]`...), config file only if needed, a `test` entry point (`\npm test`, `\make tests`, `ctest`, `pytest`), produced files in `.gitignore` (coverage, caches, test binaries).
- CI: 1 step/job building & running tests on push (in project's existing workflow if any; `git-conventions` / `cpp-project` workflows for user's projects).

## 4. Write
- Inventory first: list public modules/classes/functions & which have tests; big project -> show plan (files + main cases) before writing.
- 1 test file per source file/module, **mirroring source tree** (`src/net/client.py` -> `tests/net/test_client.py`, `src/parser.ts` -> `src/parser.test.ts` or `tests/parser.test.ts` per framework convention).
- Per public unit: default state, nominal behavior, edge cases, errors (exact error type/code/msg), concurrency/timing w/ timeouts (never fixed sleeps), anything that can hang isolated (sub-process / framework timeout option), global state restored after each test, fakes/mocks only at boundaries (network, files, time, processes).
- Test names say behavior (`test_cancel_unknown_id_raises`, `it("returns null on empty input")`).
- **Tests describe expected behavior**: test revealing bug stays failing & is reported; never change production code to make test pass unless user asks.
- Comments & style of test code: user's comment style (`comments` / `cpp-comments`) & project conventions.

## 5. Run & report
Run whole suite (& new tests alone), report: tests added per module, passed/failing (= bugs found, w/ reason), what remains untested, how to run (`<command>`), CI added or not.
Deliver report via `report` skill (ask output format of `report` (`Markdown + PDF` recommended, PDF only, Markdown only)), in English, in `audit/` at repo root (or current folder outside repo), never `docs/` unless asked (`audit/<YYYY-MM-DD>-tests.*`), not only in chat.
