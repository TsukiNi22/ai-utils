---
name: libutils-setup
description: Set up libutils in current C++ project - find_package(utils X.Y.Z) w/ installed version, utils::utils on every target, optionally custom exception codes (JSON config, generator scripts, CMake generation block, include/exception, .gitignore) - in user's CMake layout, installing libutils first when missing; existing requirement raised to new major (libutils 5.x refuses find_package(utils 4.x)); libutils v5 (its C API too, no v3 names), its Windows build too (MinGW-w64). Use whenever user wants to add / use libutils in existing project, link it in CMake, or set up custom libutils exceptions in a repo; "add libutils to the project", "ajoute libutils au projet", "utilise libutils", "link libutils".
metadata:
  summary: 'Adds libutils to the current project: `find_package`/`utils::utils` in the CMake and optionally the custom exceptions (JSON, scripts, generation block), installing libutils first if needed.'
---

# libutils in the current project

`<name>` (a skill) = the folder of that skill: `~/.claude/skills/<name>` (setup.sh) or `${CLAUDE_SKILL_DIR}/../../*/<name>` (plugin of the marketplace).

## libutils freshness
First, once/conversation: freshness check of `libutils` skill (`\bash <libutils skill>/scripts/check.sh`, section "Freshness check" of `libutils/SKILL.md`). Outdated -> reuse answer already given in this conversation, else ask once (continue / update installed libutils w/ `libutils-install` / project's requirement w/ `libutils-setup` / skills reference) & remember it.

`SKILL_DIR` = dir of this file.

## 1. Is libutils installed?
```bash
\bash <libutils-install>/scripts/libutils.sh status
```
Not installed (or older than needed) -> **libutils-install** skill (`libutils.sh install`, last version via `libutils-pre`; root needed: give user cmd to run w/ `! `), then come back. `/usr/local` source install shadowing packages is reported: tell user (it decides which version compiles).

## 2. Set it up
```bash
\python3 SKILL_DIR/scripts/setup_project.py <project root> [--exceptions] [--targets a,b] [--version X.Y.Z] [--dry-run]
```
Run w/ `--dry-run` first when CMake not in user's layout, show diff, then for real. Idempotent (2nd run changes nothing). In `cmake-style` sections (created when missing):
- `# Requirement`: `find_package(utils <installed version> CONFIG REQUIRED) # Check utils dependencies existance` (+ `find_package(Python3 REQUIRED)` w/ `--exceptions`), before ccache block; existing one (or `set(LIBUTILS_VERSION X.Y.Z)` it reads, cpp_project_template) raised to `--version`, never lowered; w/o `--version` only when installed major newer (libutils accepts own major only: 4.x -> 5.0.0);
- `# Special Targets` (`--exceptions`): generation of `include/exception/generated_external_exception_header.hpp` from `cmake/config/exceptions/*.json`;
- `# Dependencies`: `utils::utils` appended to existing `target_link_libraries(<target> PRIVATE ...)` or new line, & w/ `--exceptions` `target_include_directories(<target> PRIVATE include include/exception)` + `add_dependencies(<target> generated_external_exception_header)`, for every `add_executable`/`add_library` (or `--targets`; add `unit_tests` in `tests/CMakeLists.txt` by hand same way);
- files (`--exceptions`, only if missing): `cmake/scripts/{const.py, generate_exception_header.py, requirements.txt}` + example `cmake/config/exceptions/global.json` (from `libutils-exception` templates), `include/exception/`, generated header in `.gitignore`.

## 3. Then
- Replace example codes of `global.json` w/ project ones & use them: **libutils-exception** skill.
- Code: `#include <utils/utils.hpp>` (or partial: `#define _Exception` ... before it), APIs: **libutils** skill; `main` in user's style: **cpp-class** (`templates/main.cpp`).
- `Debug`/`Asan` builds need `libutils-db[-pre]` / `libutils-as[-pre]` packages (libutils-install `--variants`).
- v4.0.0 removed every v3 compat name (`isloaded`, `auto_cast`, `setStyle`, `utils::network::socket::*`...): project moving to `find_package(utils 4.0.0)` replaces them (`\xstyle --rtk --fix` lists them: `LU-*` rules).
- v5.0.0 (`setup_project.py <root> --version 5.0.0`): C++ API same, except migrations of `libutils` skill (`SharedMemory(std::uint16_t)`, `copy` / `copy_r` of C API); `OK` / `KO` from `utils/exception/Common.hpp`, defined only when free (`UTILS_OK` / `UTILS_KO` always).
- v5.3.0: Optimized lib has no observer -> rebuild whole project after update; `utils::utils` gives `_NoObserver`, target linking `libutils.a` by hand needs `-D_NoObserver`. Project staying on `find_package(utils 5.0.0)` still includes `<utils/security/observer/Observer.hpp>` itself (given by `utils.hpp` only since v5.2.0). Other changes by version: `libutils` skill, Latest versions.
- C code calling libutils (C API, v5.0.0): `project(<name> LANGUAGES C CXX)` (link via C++ linker), `utils::utils` on C target too, `#include <utils/utils.h>` w/ section defines (`libutils` skill).
- **Windows too** (libutils v4.1.0: packages `mingw64-libutils*`): `libutils-install` `windows` installs them in MinGW sysroot, then project builds w/ toolchain of cpp_project_template (`-DCMAKE_TOOLCHAIN_FILE=cmake/toolchain/mingw-w64.cmake`), `mingw64-cmake -S . -B build-windows` (Fedora) or other MinGW toolchain (`find_package(utils)` of same major as `mingw64-libutils*` packages / `utils::utils`, which also links `ws2_32`; `Debug`: `mingw64-libutils-db`); source build into prefix instead (no package): add `-DCMAKE_FIND_ROOT_PATH=<prefix>`. Code uses `utils::platform::` for system calls, `<windows.h>` before `<utils/utils.hpp>`, `utils::iomanip::enable_ansi()` once in `main` (details: `libutils` skill, Platforms).
- Check: `\cmake -S . -B build && \cmake --build build` (header generated at 1st build), then report libutils version used & what was added.
