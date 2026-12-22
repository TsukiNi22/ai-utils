---
name: libutils-setup
description: Set up libutils in the current C++ project - find_package(utils X.Y.Z) with the installed version, utils::utils on every target, and optionally the custom exception codes (JSON config, generator scripts, CMake generation block, include/exception, .gitignore) - in the user's CMake layout, installing libutils first when it is missing; an existing requirement raised to a new major (libutils 5.x refuses find_package(utils 4.x)); libutils v5 (its C API too, no v3 names), its Windows build too (MinGW-w64). Use whenever the user wants to add / use libutils in an existing project, link it in the CMake, or set up custom libutils exceptions in a repository: "add libutils to the project", "ajoute libutils au projet", "utilise libutils", "link libutils".
metadata:
  summary: 'Adds libutils to the current project: `find_package`/`utils::utils` in the CMake and optionally the custom exceptions (JSON, scripts, generation block), installing libutils first if needed.'
---

# libutils in the current project

`<name>` (a skill) = the folder of that skill: `~/.claude/skills/<name>` (setup.sh) or `${CLAUDE_SKILL_DIR}/../../*/<name>` (plugin of the marketplace).

## libutils freshness
First, once per conversation: the freshness check of the `libutils` skill (`\bash <libutils skill>/scripts/check.sh`,
section "Freshness check" of `libutils/SKILL.md`). Outdated -> reuse the answer already given in this conversation,
else ask once (continue / update the installed libutils with `libutils-install` / the project's requirement with
`libutils-setup` / the skills reference) and remember it.

`SKILL_DIR` = the directory of this file.

## 1. Is libutils installed?
```bash
\bash <libutils-install>/scripts/libutils.sh status
```
Not installed (or older than needed) -> **libutils-install** skill (`libutils.sh install`, last version through
`libutils-pre`; root needed: give the user the command to run with `! `), then come back.
A `/usr/local` source install shadowing the packages is reported: tell the user (it decides which version compiles).

## 2. Set it up
```bash
\python3 SKILL_DIR/scripts/setup_project.py <project root> [--exceptions] [--targets a,b] [--version X.Y.Z] [--dry-run]
```
Run it with `--dry-run` first when the CMake isn't in the user's layout, show the diff, then for real.
Idempotent (a second run changes nothing). In the `cmake-style` sections (created when missing):
- `# Requirement`: `find_package(utils <installed version> CONFIG REQUIRED) # Check utils dependencies existance`
  (+ `find_package(Python3 REQUIRED)` with `--exceptions`), before the ccache block; an existing one (or the
  `set(LIBUTILS_VERSION X.Y.Z)` it reads, cpp_project_template) is raised to `--version`, never lowered, and without
  `--version` only when the installed major is newer (libutils accepts its own major only: 4.x -> 5.0.0);
- `# Special Targets` (`--exceptions`): the generation of `include/exception/generated_external_exception_header.hpp`
  from `cmake/config/exceptions/*.json`;
- `# Dependencies`: `utils::utils` appended to the existing `target_link_libraries(<target> PRIVATE ...)` or a new line,
  and with `--exceptions` `target_include_directories(<target> PRIVATE include include/exception)` +
  `add_dependencies(<target> generated_external_exception_header)`, for every `add_executable`/`add_library`
  (or `--targets`; add `unit_tests` in `tests/CMakeLists.txt` by hand the same way);
- files (`--exceptions`, only if missing): `cmake/scripts/{const.py, generate_exception_header.py, requirements.txt}`
  and an example `cmake/config/exceptions/global.json` (from the `libutils-exception` templates), `include/exception/`,
  the generated header in `.gitignore`.

## 3. Then
- Replace the example codes of `global.json` with the project ones and use them: **libutils-exception** skill.
- Code: `#include <utils/utils.hpp>` (or partial: `#define _Exception` ... before it), APIs: **libutils** skill;
  a `main` in the user's style: **cpp-class** (`templates/main.cpp`).
- `Debug`/`Asan` builds need the `libutils-db[-pre]` / `libutils-as[-pre]` packages (libutils-install `--variants`).
- v4.0.0 removed every v3 compatibility name (`isloaded`, `auto_cast`, `setStyle`, `utils::network::socket::*`...):
  a project moving to `find_package(utils 4.0.0)` replaces them (`\xstyle --rtk --fix` lists them: `LU-*` rules).
- v5.0.0 (`setup_project.py <root> --version 5.0.0`): the C++ API is the same, apart from the migrations of the
  `libutils` skill (`SharedMemory(std::uint16_t)`, `copy` / `copy_r` of the C API); `OK` / `KO` come from
  `utils/exception/Common.hpp` and are defined only when free (`UTILS_OK` / `UTILS_KO` always).
- v5.3.0: the Optimized library has no observer: rebuild the whole project after the update; `utils::utils` gives
  `_NoObserver`, a target linking `libutils.a` by hand needs `-D_NoObserver`. A project staying on
  `find_package(utils 5.0.0)` still includes `<utils/security/observer/Observer.hpp>` itself (given by
  `utils.hpp` only since v5.2.0). Other changes by version: `libutils` skill, Latest versions.
- C code calling libutils (C API, v5.0.0): `project(<name> LANGUAGES C CXX)` (the link goes through the C++ linker),
  `utils::utils` on the C target as well, `#include <utils/utils.h>` with the section defines (`libutils` skill).
- **For Windows too** (libutils v4.1.0: packages `mingw64-libutils*`): `libutils-install` `windows` installs them in
  the MinGW sysroot, then the project builds with the toolchain of cpp_project_template
  (`-DCMAKE_TOOLCHAIN_FILE=cmake/toolchain/mingw-w64.cmake`), `mingw64-cmake -S . -B build-windows` (Fedora) or another
  MinGW toolchain (`find_package(utils)` of the same major as the `mingw64-libutils*` packages / `utils::utils`, which also links
  `ws2_32`; `Debug`: `mingw64-libutils-db`); a source build into a prefix instead (no package): add
  `-DCMAKE_FIND_ROOT_PATH=<prefix>`. The code goes through `utils::platform::` for the system calls, `<windows.h>`
  before `<utils/utils.hpp>`, `utils::iomanip::enable_ansi()` once in `main` (details: `libutils` skill, Platforms).
- Check: `\cmake -S . -B build && \cmake --build build` (the header is generated at the first build), then report the
  libutils version used and what was added.
