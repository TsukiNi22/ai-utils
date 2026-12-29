---
name: cmake-style
description: Write/edit CMakeLists.txt in Tsukini's style (from libutils, context-forge, c2dmp-hsm) - fixed section order w/ '# =====' banners, TARGET variable, clang++ C++20, ccache, warnings, explicit SRC list w/ group comments, Debug/Asan/Optimized modes, release targets, exception header generation, GTest tests/, install + find_package config, CPack RPM/DEB w/ stable/pre channels, Makefile wrapper. Use whenever creating, editing or reviewing a CMakeLists.txt, a tests/CMakeLists.txt, a *Config.cmake.in or the CMake packaging of one of the user's projects: "write the CMakeLists", "fix my cmake", "fais le CMakeLists", "ecris le cmake", "ajoute au cmakelist".
metadata:
  summary: '`CMakeLists.txt` in my style: section order, explicit sources, Debug/Asan/Optimized modes, release targets, GTest tests, install + `find_package` config, CPack RPM/DEB stable/pre channels, with app/lib/tests templates.'
---

# Tsukini CMake style

`<name>` (a skill) = the folder of that skill: `~/.claude/skills/<name>` (setup.sh) or `${CLAUDE_SKILL_DIR}/../../*/<name>` (plugin of the marketplace).

**New project**: `CMakeLists.txt` of **cpp_project_template** (made by `cpp-project`) = reference, kept as generated - one file for every kind (`<NAME>_KIND` binary/library/header-only, `<NAME>_PACKAGE_BIN`/`_LIB`/`_DEV`, `<NAME>_SHARED_LIB`), `SRC`/`SRC_SHARED`, `release`/`install_release`/`package_release` targets, CPack w/ `-op`/`-db`/`-as` variants & `mingw64-` packages (named lower case w/ `-`: `PACKAGE_TARGET`, `My_Lib` -> `my-lib`, `libmy-lib`), exception headers in `include/<name>/exception/` (`GENERATED_EXCEPTION_DIR`), MinGW toolchain `cmake/toolchain/mingw-w64.cmake`. Templates below = for existing project or hand-written CMake, same style.

Templates (copy, then replace `<name>`=target/package name, `<NAME>`=upper-case option prefix, `<x.y.z>`=version, `<summary>`=package description, `<utils-version>`=min libutils version):

|Project kind|Files|
|executable (context-forge)|`templates/app/CMakeLists.txt`|
|installable library (libutils)|`templates/lib/CMakeLists.txt` + `templates/lib/NAMEConfig.cmake.in` -> `cmake/package/<name>Config.cmake.in`|
|header-only library (c2dmp-hsm)|`templates/lib/CMakeLists.txt` w/ `src/nothing.cpp` trick (see below)|
|unit tests (GTest)|`templates/tests/CMakeLists.txt` -> `tests/CMakeLists.txt`|
|helpers|`templates/Makefile` (root), `templates/check_files.sh` -> `cmake/scripts/`|

Full real examples: `~/personal_delivery/cpp/libutils/CMakeLists.txt` (library + multi-component packages), `~/personal_delivery/cpp/context-forge/CMakeLists.txt` (executable + plugins `.so`).

## File layout (always this order, omit the sections that don't apply)
```cmake
cmake_minimum_required(VERSION 3.20)
set(TARGET <name>)
set(CMAKE_CXX_COMPILER clang++)
project(${TARGET} VERSION <x.y.z> LANGUAGES CXX)

# =========================
# Options
# =========================
```
`set(CMAKE_CXX_COMPILER clang++)` **before `project()`**: compiler detected by `project()`; set after -> ignored (or re-runs config). Sections, each introduced by 3-line banner (`# ` + 25 `=`), 1 empty line before next banner:
1. `Options` - `option(<NAME>_STABLE_RELEASE "Channel as stable release" OFF)`, `option(BUILD_TESTS "Build unit tests" OFF)`, project-specific `<NAME>_*`.
2. `Compilateur & Standard` (exact title) - C++20 required, no extensions, PIC, output dir for executables, global definitions.
3. `Requirement` - `find_package(...)` w/ trailing comment saying why, `pkg_check_modules(... IMPORTED_TARGET ...)`, then ccache block.
4. `Warnings` - `add_compile_options(-W -Wall -Wextra -Wpedantic -Wunused-parameter -Wshadow -Wuninitialized)` 1 flag/line.
5. `Sources` - explicit `set(SRC ...)` then `add_executable`/`add_library` right after list.
6. Extra targets when needed (`Plugins`, `Compilation parameters` for `set_target_properties`).
7. `Special Targets` - `tests` subdirectory, generated exception header, aggregate custom targets.
8. `Release (build ...)` - `release`, `install_release`, `package_release` custom targets that re-configure & build every mode.
9. `Dependencies` - include dirs, `target_link_libraries`, `add_dependencies` (`foreach(target ${PLUGINS})` for extra targets).
10. `Includes` / `Headers configuration` (libraries) - `BUILD_INTERFACE`/`INSTALL_INTERFACE`, `configure_file` of `version.hpp.in`.
11. `Modes` - per-config compile/link options (+ `OUTPUT_NAME` suffix of a library).
12. `Installation` - `include(GNUInstallDirs)`, `install(...)` w/ `COMPONENT`, export + package config for a library.
13. `Utils` - `get_unregistered_files` target.
14. `Package Building` - CPack RPM & DEB w/ stable/pre channels, `include(CPack)` last line.

## Formatting
- Commands lower case, 4 spaces, `if(...)`/`else()`/`endif()`/`foreach(...)`/`endforeach()` no space & empty `()` on closers (ccache `if (CCACHE_PROGRAM)` = only legacy exception).
- 1 arg/line when call has several args, closing `)` alone at col 0 (or at call indentation): `add_compile_options(`, `set(SRC`, `add_custom_command(`, `install(`. Short calls on 1 line: `target_link_libraries(${TARGET} PRIVATE utils::utils)`.
- Keywords grouped as in examples: `OUTPUT`, `COMMAND`, `WORKING_DIRECTORY`, `DEPENDS`, `COMMENT`, `VERBATIM`; `set_target_properties(` then targets, `PROPERTIES` & indented key/values.
- Vars `UPPER_SNAKE` (`SRC`, `SRC_<GROUP>`, `PLUGINS`, `CHANNEL`, `MIRROR_CHANNEL`), options prefixed by project upper case (`UTILS_`, `CONTEXT_FORGE_`). Always `${TARGET}`, never raw name, for main target.
- Paths from `${CMAKE_SOURCE_DIR}`; sources relative to root (`src/<project>/X.cpp`).
- Comments: `# Comment` trailing or above, short English (typos aside), commented alternatives kept (`#add_library(${TARGET} SHARED ${SRC})`), `# =========================` banners only for sections.
- 1 empty line between blocks inside a section, none after opening banner.

## Rules
- **Sources listed explicitly** in `set(SRC ...)`, grouped by comments `# Group` or `## Group`; `SRC` = executable only (its `main.cpp`) & `SRC_SHARED` = shared by executable & library (library target `<name>_lib` built from it, executable links it) when project has both (template); `## Group (sub-part: x)` for sub-folder, 1 empty line between groups. Never `file(GLOB ...)` for sources (only configs, w/ `CONFIGURE_DEPENDS`); `get_unregistered_files` target lists `.cpp` missing from `SRC`/`SRC_SHARED`. Add file: `\python3 <cpp-class>/scripts/cmake_add.py CMakeLists.txt src/<path>/X.cpp`.
- Build types: `Debug` (`-g -ggdb3`), `Asan` (`-fsanitize=address -fno-omit-frame-pointer -g -ggdb3` + link option), `Optimized` (`-O3 -ffast-math -funroll-loops -pipe -DNDEBUG`, `-march=native` only for non-distributed binary, `-fno-plt` for library), all via generator exprs `$<$<CONFIG:Debug>:...>`. No `Release` type: `release` custom target builds modes.
- Library output names per mode: `OUTPUT_NAME "<name>$<$<CONFIG:Debug>:_debug>$<$<CONFIG:Asan>:_asan>"`.
- Executables written at root: `set(CMAKE_RUNTIME_OUTPUT_DIRECTORY ${CMAKE_SOURCE_DIR}) # TARGET destination`.
- Exception codes: JSON files in `cmake/config/exceptions/`, generated header w/ `add_custom_command` + `add_custom_target(generated_<internal|external>_exception_header)` + `add_dependencies(${TARGET} ...)` (internal = libutils itself, external = project using libutils).
- libutils dep: `find_package(utils <min version> CONFIG REQUIRED) # Check utils dependencies existance` + `utils::utils`; `<min version>` = installed major, `5.0.0` w/ libutils v5 (`SameMajorVersion`: 4.x requirement refuses installed 5.x -> CMake takes another installed 4.x or stops; `libutils-setup` raises it). C target calling C API: `project(<name> LANGUAGES C CXX)`, linked by C++ linker. Never link `libutils.a` by hand: `utils::utils` also gives `_NoObserver` (libutils v5.3.0, Optimized lib w/o observer). Lib project maps other build types (`Release`...) of its exported target -> `Optimized` in its `*Config.cmake.in` (template), else CMake takes another variant than `utils::utils` does (link error).
- Windows (libutils v4.1.0+: pkgs `mingw64-libutils*` in MinGW sysroot): same CMake builds for Windows x86_64 w/ MinGW toolchain (template's `cmake/toolchain/mingw-w64.cmake` copied into project w/o one, `mingw64-cmake` on Fedora, else `-DCMAKE_TOOLCHAIN_FILE=`; source build of `libutils-install windows` into prefix: `+ -DCMAKE_FIND_ROOT_PATH=<prefix>`): its compiler wins over `clang++` set before `project()`; executable = `<name>.exe` (`.gitignore`: `/<name>.exe`, `/build-windows`); no Asan w/ MinGW (built like Debug); `.exe` linked `-static-libgcc -static-libstdc++ -static` (no MinGW runtime dll); `if(WIN32)` / `if(NOT WIN32)` for what differs; CPack w/ MinGW sysroot prefix (`cmake/package/CPackProjectConfig.cmake` of template).
- Tests: `if(BUILD_TESTS)` -> `enable_testing()` + `add_subdirectory(tests)`; `tests/CMakeLists.txt` builds `unit_tests` (GTest, `gtest_discover_tests`), links library target if exists, else reuses parent `SRC_SHARED` (or `SRC` w/o `main.cpp`); cross compiling: GTest via `FetchContent` when sysroot has none, `gtest_discover_tests(... DISCOVERY_MODE PRE_TEST)` (run under emulator, `wine`).
- Header-only library: `INTERFACE` library target (template: `add_library(${TARGET_LIB} INTERFACE)`, only headers & CMake config packaged); older CMake: `src/nothing.cpp` in `SRC` to keep a target, `message(WARNING ...)` explaining only `--target install` meaningful, + `target_include_directories(${TARGET} PUBLIC include)`.
- Library install: `install(TARGETS ... EXPORT ${TARGET}Targets ...)`, headers `install(DIRECTORY include/ ... PATTERN "*.in" EXCLUDE)`, `install(EXPORT ... NAMESPACE ${TARGET}:: ...)`, `configure_package_config_file` + `write_basic_package_version_file` (`SameMajorVersion`) so `find_package(<name> <version> CONFIG REQUIRED)` works.
- Packages: `CPACK_GENERATOR "RPM;DEB"`, vendor/maintainer `TsukiNi22`, contact `xartania.contact@gmail.com`, MIT, channel `-pre` unless `<NAME>_STABLE_RELEASE`; stable pkg obsoletes/replaces `-pre` one & both conflict; release number `1` stable / `${PACKAGE_RELEASE}` (CI run number) / `0`.
- Distributions: no Fedora / Debian / Ubuntu version written by hand (workflow, folder, list): release data is read
  at run time. Each format is built on its own distribution (`<NAME>_PACKAGE_FORMATS`): `.rpm` on Fedora not newer
  than oldest supported one, `.deb` on oldest supported Debian / Ubuntu with `CPACK_DEBIAN_PACKAGE_SHLIBDEPS ON`
  (no hand list of libraries). Packages stored once in repository (`ci/packages/` of cpp_project_template).
- New target/output written in sources (executable at root, plugin dir, generated file): update `.gitignore` w/ `\python3 <cpp-project>/scripts/update_gitignore.py <root>`.
- Root `Makefile` wrapper (`all`, `clean`, `fclean`, `re`) calling CMake w/ `BUILD_DIR := build`; cpp_project_template's adds `debug`, `asan`, `optimized`, `tests`, `release`, `package`, `install`.

## Checking (xstyle)
If `xstyle` installed (`command -v xstyle`): check what was written/reviewed w/ it instead of re-reading rules by hand: `\xstyle --rtk <files|dirs> [-r]` (**always `--rtk`**: compact output for assistant), `\xstyle --rtk --fix [CODES] <paths>` for fixable ones (`-n` preview), `-c CMAKE,G` for this skill's rules, `\xstyle -x CODE` explains one. Not installed: apply rules by hand & say once that `\curl -fsSL https://tsukini22.github.io/my-universe/install.sh | \bash -s` then `\sudo dnf|apt|pacman install xstyle` (packages of [my-universe](https://tsukini22.github.io/my-universe/), sources: [TsukiNi22/xstyle](https://github.com/TsukiNi22/xstyle); no curl: `\wget -qO-` instead of `\curl -fsSL`) would check them. Findings heuristic: local style of a file wins.
