---
name: cpp-tests
description: Set up & write unit tests of C++ project libutils way (GoogleTest) - tests/CMakeLists.txt w/ BUILD_TESTS + gtest_discover_tests, unit_tests binary, 1 test file per module mirroring tree, nominal/edge/error cases w/ libutils exception codes, sub-process isolation w/ timeout for threads/IPC, fixtures, parametrized cases, mocks of interfaces, known bugs kept as failing tests, CI workflow, inventory script of what's not tested yet. Use whenever user wants to add, write, complete, run or set up unit tests (GTest) for C++ code, or "test the whole project" on C++ project: "write the tests", "add unit tests", "ecris les tests", "fait des tests unitaires", "teste tout le projet" (other language: tests).
metadata:
  summary: 'C++ unit tests like libutils: GoogleTest setup (CMake, CI, `unit_tests`), one test file per module, isolation of the blocking cases, known bugs kept as failing tests, `scripts/untested.py` to list what is never tested.'
---

# C++ unit tests (GoogleTest, libutils way)

`<name>` (a skill) = the folder of that skill: `~/.claude/skills/<name>` (setup.sh) or `${CLAUDE_SKILL_DIR}/../../*/<name>` (plugin of the marketplace).

Ref: `~/personal_delivery/cpp/libutils/tests/` (whole lib) & `~/personal_delivery/cpp/context-forge/tests/` (app: parent sources reused, mocks, plugin path). `SKILL_DIR` = dir of this file. Test code style: `cpp-style` + `cpp-comments`, file header via `cpp-class/scripts/header.py`.

## 1. Setup (once per project)
- `tests/CMakeLists.txt` from `cmake-style/templates/tests/CMakeLists.txt`: `set(TARGET unit_tests)`, `CMAKE_RUNTIME_OUTPUT_DIRECTORY ${CMAKE_SOURCE_DIR}` (binary at root), `find_package(GTest REQUIRED)`, explicit `SRC` grouped like tree, `include(GoogleTest)` + `gtest_discover_tests`, `target_compile_options(... -g -ggdb3)`.
  - lib: link lib target (`target_link_libraries(${TARGET} PRIVATE <lib> GTest::gtest GTest::gtest_main)`);
  - executable: reuse parent `SRC` w/o `main.cpp` (`list(REMOVE_ITEM ...)` + `list(TRANSFORM ... PREPEND ${CMAKE_SOURCE_DIR}/)`), same includes/links/`add_dependencies` (exception header) as main target;
  - runtime paths needed by tests (plugins, data): `target_compile_definitions(${TARGET} PRIVATE TESTS_X_DIR="${CMAKE_SOURCE_DIR}/x")` + `#error` in test if missing.
- Root CMake: `option(BUILD_TESTS "Build unit tests" OFF)` + `if(BUILD_TESTS) enable_testing() add_subdirectory(tests) endif()`.
- `.gitignore`: `\python3 <cpp-project>/scripts/update_gitignore.py .` (adds `/unit_tests`).
- cpp_project_template project already has `tests/CMakeLists.txt` + 1st test: unit tests link lib target (`<name>_lib`) if exists, else build parent shared sources (`SRC_SHARED`, never `main.cpp`); cross compiled (MinGW): GTest from sysroot or fetched from sources (`FetchContent`), tests listed when `ctest` runs (`DISCOVERY_MODE PRE_TEST`, under `wine`), `-static` link of `.exe`.
- CI: cpp_project_template `unit-tests.yml` (Linux `unit-tests` image, Windows `mingw64-unit-tests` under `wine`; Debug + `BUILD_TESTS=ON`, checks `./unit_tests`, `\ctest --output-on-failure`).
- Shared test helpers in `tests/tools/` (namespace `tests::tools`): `templates/tools/TempDir.hpp` (temp dir + `ScopedEnv` for env vars), `templates/tools/StepSynchronizer.hpp` (order steps of several threads), mocks `tests/tools/Mock<Interface>.hpp`.

## 2. Plan: test the whole project
```bash
\python3 SKILL_DIR/scripts/untested.py <root> [--methods] [--all]
```
Inventory of public classes/structs/enums/free functions (& methods) of `include/`, per module, w/ names never referenced by `tests/`. Inventory != coverage metric: read headers before writing tests. Then 1 test file/module, mirroring tree: `include/utils/system/Scheduler.hpp` -> `tests/system/Scheduler.cpp` (file may group close classes of module: `Scheduler.cpp` covers `Scheduler`, `LoadBalancer`, `IdHandler`). Big project: list files to create + main cases/class to user before writing.

## 3. Write the tests (`templates/Module.cpp`)
- Header: `File Description: ##  Unit tests of the <Class>, the <Other> & ...`; includes: project umbrella (`"utils.hpp"`) or header under test, `<gtest/gtest.h>`, STL.
- 1 block/class: `/* ------------------------------- Scheduler ------------------------------- */`.
- Names: suite = class name (`TEST(Scheduler, CancelOne)`), case = PascalCase behavior (`ExecuteAfterDelay`, `CancelUnknown`, `DestructionCancelPendingTasks`); fixtures `<Class>Test`, parametrized `<Class><Aspect>` w/ `struct <Class>Case` + `operator<<` (readable name) + `INSTANTIATE_TEST_SUITE_P(Cases, ...)`.
- `TEST(...) {` brace same line; static helpers (`waitFor(condition, timeout)`, `<Name>Scenario(...)`) brace own line; `using namespace std::chrono_literals;` accepted in tests only (time literals).
- Every public class/function, cover:
  1. default state/construction;
  2. nominal behavior (each public method);
  3. edge cases (empty, 0, max, overflow, unicode, separators, reentrancy);
  4. errors: exact exception code `try { ...; FAIL() << "Expected an exception"; } catch (const utils::exception::IException& e) {EXPECT_EQ(e.getCode(), utils::exception::InternalCode::UnknownId);}` (`EXPECT_THROW` only when type enough);
  5. threads/timing: `waitFor` w/ timeout not fixed sleeps, `std::atomic` flags, `StepSynchronizer`;
  6. anything that can hang/crash (IPC, sockets, destruction while working, `fork`): sub-process w/ timeout `#define ISOLATED(...) EXPECT_EXIT({::alarm(10); __VA_ARGS__; std::exit(::testing::Test::HasFailure() ? 1 : 0);}, ::testing::ExitedWithCode(0), "")` around static `<Name>Scenario` fn;
  7. global state (verbose level, env, singletons): set & restore in fixture `SetUp`/`TearDown`;
  8. interfaces: test users of `IX` w/ `MockX` (records calls in journal, configurable result).
- **Tests describe expected behavior.** Test revealing bug stays failing (comment `// Expected behavior: fails until <bug> is fixed`), lib code never changed to make test pass unless user asks; code that can't even be instantiated -> reported by failing test, not by breaking build. List failing tests (= bugs found) in report.

## 4. Run
```bash
\cmake -S . -B build -DCMAKE_BUILD_TYPE=Debug -DBUILD_TESTS=ON && \cmake --build build --parallel $(nproc)
\ctest --test-dir build --output-on-failure --timeout 30      # or ./unit_tests --gtest_filter='Scheduler.*'
```
- Asan pass for memory errors: `-DCMAKE_BUILD_TYPE=Asan` (needs `libutils-as[-pre]` when libutils used).
- Optional coverage: `-DCMAKE_CXX_FLAGS="--coverage"` then `gcovr -r . --exclude tests` (or `llvm-cov` w/ clang).
- Report: tests added/module, results (passed / failing = bugs found, w/ reason), what remains untested. Deliver via `report` skill (ask `report` output format (`Markdown + PDF` recommended, PDF only, Markdown only)), English, in `audit/` at repo root (or current folder outside repo), never `docs/` unless asked (`audit/<YYYY-MM-DD>-tests.*`), not only in chat. (`untested.py`).
