---
name: cpp-class
description: Generate C++ (C++20) .hpp/.cpp files & class architectures in Tsukini's style (Xartania header, indented include guards, INCLUDE/CLASS sections, Pre-Function/Function/Operator/Constructor/Destructor blocks, libutils attributes or standard [[...]]), empty bodies only (never the logic), then register .cpp in CMakeLists.txt. Also creates main.cpp entry point in same style. Use whenever user asks to create, scaffold or add a C++ class, a main / entry point, interface (I*), abstract class (A*), template, struct/Type or Define header, module or set of .hpp/.cpp files: "create a class", "add an interface", "cree une classe", "fait une classe", "genere les hpp/cpp".
allowed-tools: Read, Write, Edit, AskUserQuestion, Bash(python3:*), Bash(bash:*), Bash(clang++:*), Bash(g++:*)
metadata:
  summary: 'Sets up a C++20 architecture / new `.hpp` & `.cpp` files (interface `I*`, abstract `A*`, class, template, `Type`/`Define`, family headers, `main.cpp` entry point) with the namespaces, the Xartania header and **empty bodies only** (never the logic), picks libutils attributes or standard `[[...]]` ones and registers the sources in the `CMakeLists.txt`.'
---

# C++ files in Tsukini's style

`<name>` (a skill) = the folder of that skill: `~/.claude/skills/<name>` (setup.sh) or `${CLAUDE_SKILL_DIR}/../../*/<name>` (plugin of the marketplace).

Read before writing first file:
- `reference/layout.md`: file/class layout, header, includes, attributes, **empty bodies rule**;
- `cpp-style` skill (`SKILL_DIR/../cpp-style/SKILL.md`): naming, formatting, spacing;
- `cpp-comments` skill (`SKILL_DIR/../cpp-comments/SKILL.md`): comments.
Files of `examples/` (real libutils code) = ground truth for layout.
`SKILL_DIR` below = dir of this file.

## libutils freshness
First, once/conversation: freshness check of `libutils` skill (`\bash <libutils skill>/scripts/check.sh`, section "Freshness check" of `libutils/SKILL.md`). Outdated -> reuse answer already given in this conversation, else ask once (continue / update installed libutils w/ `libutils-install` / project's requirement w/ `libutils-setup` / skills reference) & remember it.

> **Architecture only: never write content/logic of a function.** Every body = `/* Nothing */` (+ minimal `return {};` when non-void), even if user describes behavior: it goes in trailing comment of declaration. User writes logic. Allowed: `= default`/`= delete`/`= 0`, init lists forwarding params, one-member accessors, public wrapper forwarding to its `name_` impl. Details in `reference/layout.md`.

## 1. Understand the request
- Name(s), module/folder, kind of each file:
  |kind|files|template|
  |class|`X.hpp` + `X.cpp`|`templates/class.hpp`, `templates/class.cpp`|
  |template / header-only|`X.hpp`|`templates/template.hpp`|
  |interface|`IX.hpp`|`templates/interface.hpp`|
  |abstract|`AX.hpp` (+ `AX.cpp` if has Pre-Functions)|`templates/abstract.hpp`|
  |types|`XType.hpp`|`templates/type.hpp`|
  |defines / enums|`XDefine.hpp`|`templates/define.hpp`|
  |family / umbrella|`X.hpp` (includes family, no namespace)|`templates/family.hpp`|
  |entry point|`src/<root>/main.cpp` + core class (`Core` or project class)|`templates/main.cpp` (`main-std.cpp` in `std` mode)|
- Entry point (new project, or when asked for a `main`): `src/<root>/main.cpp` from `templates/main.cpp` (same in context-forge, virtual-os, cpp_project_template): only creates core class, calls `init(argc, argv)` then `run()`, catches `utils::exception::IException` (`Exit` code -> `OK`, else print `formated()` & return `KO`) then `std::exception` (print `what()`, return `KO`), returns `core.exit()` (`return OK;` when core class has no `exit`). Signature `_cold int main(int argc, char* argv[])` (never `_nodiscard`, never `const char*` argv: not a standard `main` form). This wiring = only body written by skill. Create core class w/ it if !exists: `void init(int argc, const char *const argv[]);`, `void run(void);`, `int exit(void) const;` as Pre-Functions w/ empty bodies. Register `main.cpp` first in `SRC`, under `# Entry` (`cmake_add.py ... --group Entry`). `std` mode: `templates/main-std.cpp` (`std::exception`, `EXIT_FAILURE`).
- "architecture" (ex: "a socket with an interface, an abstract and a TCP impl") = several of above, chained `IX` -> `AX: public IX` -> `X: public AX`.
- Project layout: find project root (closest `CMakeLists.txt`) & follow existing tree. Default: `include/<root>/<section>/X.hpp` & `src/<root>/<section>/X.cpp`.
- Namespaces: apply "Namespaces" section of `reference/layout.md` (root = project name, one level/section folder, grouping folders skipped, family `I/A/impl` folder stays in parent namespace, internals in nested namespace, family umbrella header `templates/family.hpp`). Write planned tree `include/<path>/X.hpp -> namespace` before generating.

## 2. Ask (one call of the questions popup, before writing anything)
Always ask header question, in French, + add in same call any missing info from step 1 (name, module, kind, namespace when ambiguous). Header question:
- **Xartania (Recommandé)**: default `XARTANIA` banner.
- **Nom personnalisé**: banner w/ another name (user types it w/ "Other", or ask it right after).
- **Sans bandeau**: header box (Edition / File Name / File Description) w/o ascii banner.
- Aucun header: no header at all.

Ask once/request, even when many files generated.

## 3. Detect the attributes mode
```bash
\bash SKILL_DIR/scripts/detect_libutils.sh <project_root>
```
- `internal` -> libutils macros, Attribute include **relative** in headers.
- `libutils` -> libutils macros, all libutils via `#include <utils/utils.hpp>` (never libutils headers one by one; observers included since libutils v5.2.0, before -> include directly; see "libutils includes" in `reference/layout.md`).
- `std` -> standard `[[...]]` attributes (mapping table in `cpp-style` `reference/attributes.md`), no Attribute include.
Same logic for errors: libutils exceptions only in `internal`/`libutils` mode.
Any attribute (alignment `_alignas(std::hardware_destructive_interference_size)` included) follows lookup order of `cpp-style` "Attributes": libutils default macros, then ones really available in project / system (`\bash SKILL_DIR/scripts/list_attributes.sh <project_root>`), then only standard `[[...]]` form.

## 4. Generate each file
1. Header (skip if "Aucun header"):
   ```bash
   \python3 SKILL_DIR/scripts/header.py --file X.hpp --banner xartania|none|"<NAME>" --desc "<one line>"
   ```
   `.hpp`: real one-line desc. `.cpp`: omit `--desc` (default sentence) unless asked.
2. Start from matching template, replace placeholders: `{{HEADER}}` header output, `{{GUARD}}` upper-cased name w/o separators, `{{NAMESPACE}}`, `{{CLASS}}`/`{{NAME}}`, `{{UTILS_SECTIONS}}` (`libutils` mode: one `#define _Section` line/libutils section used by file, indented like includes in a header, table in `reference/layout.md` "libutils includes"; removed in `internal` / `std` mode), `{{UTILS_INCLUDE}}` (w/ its delimiters: `<utils/utils.hpp>` in `libutils` mode, `"../attribute/Attribute.hpp"` relative in `internal` mode), `{{UTILS_INCLUDE_ROOT}}` (.cpp: `<utils/utils.hpp>`, or `"utils/attribute/Attribute.hpp"` in `internal` mode), `{{HPP_INCLUDE_ROOT}}` (path from `include/`), `{{KIND}}` (group label of impls in family header). Template members/methods = placeholders: replace by real API asked by user (keep block order & comments style), remove include lines becoming unused, keep include comments aligned.
3. `std` mode: convert every macro (`_hot` -> `[[gnu::hot]]`, ...) & drop Attribute include.
4. Bodies: always empty (`/* Nothing */` + minimal return), never logic, see rule at top; empty ctor / dtor / operator defined in its class on one line: `Name(...): _a{a} { /* Nothing */ }; // comment` (`:` glued to `)`).
5. Remove every section w/ nothing linked (class blocks `// --- X --- //`, file sections `/* DEFINE */`, `/* PROTOTYPE */`..., empty visibilities & `/* group */` labels): template blocks not mandatory, keep only ones holding a declaration.
6. Short functions (getters, setters, accessors, `name_` forwarders, any single-statement body) -> `Function` block of `.hpp` w/ `inline` after attributes, not in .cpp, when it can help compiler inline them (not on `virtual` methods). Rules in `reference/layout.md`.
7. Private / protected / internal functions named `<name>(<Name>)*_` (camelCase + trailing `_`: `allocate_`, `computeHash_`), public methods plain camelCase (`cpp-style` naming table).

## 5. Register the sources in CMake
For each new `.cpp`:
```bash
\python3 SKILL_DIR/scripts/cmake_add.py <project_root>/CMakeLists.txt src/<path>/X.cpp
```
Inserts file next to files of same folder (or in new `## Module (sub-part: x)` block), does nothing if already listed or if sources collected w/ `file(GLOB ...)`. Exit code 2 = no source list found: add by hand in right `add_executable`/`add_library`/`target_sources`.

## 6. Check
- Syntax check every new `.cpp` (& header-only `.hpp`) when compiler available: `clang++ -std=c++20 -Wall -Wextra -Wno-unused-parameter -fsyntax-only -I<project_root>/include <file>` (`g++` fallback). Fix every error/warning caused by generated code (unused params of empty bodies expected, never silence them in code).
- When `xstyle` installed (`command -v xstyle`): `\xstyle --rtk <created files>` (**always `--rtk`**: compact output made for assistant), `\xstyle --rtk --fix [CODES] <files>` for fixable ones; what it can't see (logic in body, `inline`, names ending w/ `_`) still checked by hand below.
- Re-read files vs `reference/layout.md` & `cpp-style` (braces, `(void)`, `this->`, `;` after one-liners, one-liner bodies aligned tight (longest signature + 1 space), aligned include comments, section separators, guard name, namespace comments) & check **no body contains logic**, **no section separator left empty**, short non-virtual functions `inline` in header, every non-public function ends w/ `_`.
- Report created files, attribute mode used & CMake change.
