---
name: cpp
description: Router for every C++ task of the user - looks at request & project, then loads right C++ skills (project, classes, style, comments, CMake, libutils, tests, coverage, benchmark, CI = table of its body). Invoke manually with /cpp.
disable-model-invocation: true
metadata:
  summary: 'Loads `cpp-project`, `cpp-class`, `cpp-style`, `cpp-comments`, `cmake-style`, `cpp-tests`, `audit-bugs`, `audit-quality`, `libutils`, `libutils-exception`, `libutils-install`, `libutils-setup`, `coverage`, `benchmark`, `ci-cd`.'
---

# C++ router

`<name>` (a skill) = the folder of that skill: `~/.claude/skills/<name>` (setup.sh) or `${CLAUDE_SKILL_DIR}/../../*/<name>` (plugin of the marketplace).

**Request given with `/cpp`:** $ARGUMENTS

Don't answer from this file: decide which skills apply, **load them w/ Skill tool** (never other routers: manual-only), then do task following them. Request = text given w/ `/cpp` (if empty -> latest user request; if none -> inspect project & propose what can be done).

## 1. Look at the context (quickly, in parallel)
- `CMakeLists.txt`, `include/`, `src/`, `tests/`, `cmake/config/exceptions/` present? Empty folder = new project.
- libutils used? `\bash <cpp-class>/scripts/detect_libutils.sh <root>` (`internal` / `libutils` / `std`), `\grep -rl "utils::" src include`.
- Files request is about (open them before deciding).

## 2. Pick the skills (several can apply, load all of them before writing)
|Situation|Skills|
|new project / repo / "setup"|`cpp-project` (loads others it needs)|
|new class, interface, abstract, struct, enum, module, main, architecture|`cpp-class` (+ `cpp-style`, `cpp-comments`)|
|write/edit/refactor/fix C++ code|`cpp-style` + `cpp-comments` (+ `libutils` if project uses it)|
|comments only|`cpp-comments` (`comments` for CMake/shell/other project files)|
|review C++ code vs user's style|`cpp-style` + `cpp-comments` (+ `cmake-style` if CMake changed)|
|`CMakeLists.txt`, tests CMake, packaging, CPack, `find_package`|`cmake-style`|
|"how to do X", which class/function, links/includes of libutils, what's new in libutils|`libutils`|
|throw/catch/print errors, new error codes, exception JSON, generated exception header|`libutils-exception` (+ `libutils`)|
|install/update/remove libutils, build fails bc libutils missing or too old|`libutils-install`|
|add libutils to current project (CMake, custom exceptions setup)|`libutils-setup`|
|unit tests: setup, write tests for a module / whole project|`cpp-tests`|
|coverage: measure, what's not tested, fill it, coverage report|`coverage` (+ `cpp-tests`)|
|slow code, profiling, benchmark, optimization|`benchmark`|
|CI/CD workflows (build, tests, xstyle, packages, release)|`ci-cd`|
|bugs, UB, crashes, memory errors, sanitizers, correctness review|`audit-bugs`|
|security audit, flaws, exploits, memory errors fixed in passes until clean|`audit-security`|
|cleanliness/conventions audit, project quality report|`audit-quality` (delivered via `report`, format asked)|
|new `.cpp` added|also `cmake-style` (registration in `SRC`, `cpp-class/scripts/cmake_add.py`)|
|commit / docs asked at end|`git-conventions` / `readme-style`, `html-doc`|

Rules: architecture skills never write function logic (`cpp-class`); unsure between 2 rows -> load both; project doesn't use libutils -> don't load `libutils*`, use standard C++ (`cpp-style` `std` mode).

## 3. Say it
Start answer w/ 1 line: which skills loaded & why (ex: "Skills : cpp-class, cpp-style,
cpp-comments (nouvelle classe dans un projet libutils)").
