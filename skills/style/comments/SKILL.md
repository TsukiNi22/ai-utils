---
name: comments
description: How Tsukini writes comments and file headers in any language - C, C++, CMake, Makefile, shell, Python, Lua, YAML (GitHub workflows), Markdown/HTML docs, fallback for any other language - section separators/banners, trailing vs above comments, notations, tone. Use whenever writing, adding, rewriting or reviewing comments or file headers in any user file (C++ details -> cpp-comments; Python -> python-comments). Triggers "comment this", "add file headers", "commente le code", "ajoute des commentaires", "mets les headers".
metadata:
  summary: 'My comment style for every language (C, C++, CMake, Makefile, shell, Python, Lua, YAML, Markdown) and which file header goes where.'
---

# Tsukini comments (every language)

Extracted from user's real code: libutils / context-forge (C++, CMake, shell, Python, YAML), C project `personal_delivery/c/compressor`, nvim config (Lua, header templates). File already has comments -> **its local style wins**; else apply rules below.

## 1. General rules (all languages)
- **English**, short, factual, no final period, no emoji. Comment the **why**, non-obvious behavior, value meaning, limit; never paraphrase code.
- Above-block comment: 1 line, starts uppercase (`# Determine branches`, `// Get a new id`), right above described block, after empty line.
- Trailing comment: on declarations/values/options for meaning, unit, default or constraint (`SOCKET_TIMEOUT 7 // Timeout in seconds`, `find_package(OpenSSL REQUIRED) # Used for encryption purpose`), **glued to code** (1 space before marker), never padded to shared column: on vars & functions each comment follows own line; only include/import blocks (& CMake option lists below) align theirs.
- Notations: `->` consequence/mapping (`# compinit already done -> only register the completion`), `=` value meaning (`0 = unlimited`, `-1 = closed`), `<a, b>` tuple/pair fields, `a | b` alternatives, `(...)` precision (`(failsafe)`, `(default: 4096)`), `word: precision` for nuance (`Not an error: only ...`).
- Danger emphasis: uppercase + `!!!` or `(only!)` (`reset fd (DOES NOT CLOSE!!!)`).
- Sections: each language has its separator/banner (below); sub-groups w/ small label comment.
- Disabled code kept commented, no space after marker (`//add_library(...)`, `#require 'x'`).
- No `TODO`/`FIXME`/`XXX` tags, no Doxygen/docstring blocks, no decorative boxes except file header & language separators.
- File header: generated, never handwritten (see 9).

## 2. C++ (`.cpp`, `.hpp`) - details in the `cpp-comments` skill
- Separator + uppercase title: `//` + 64 `-` + `//` then `/* INCLUDE */`, `/* DEFINE */`, `/* CLASS */`...
- Class blocks: `// ---------- Pre-Function -------- //`, `// ------------ Function ---------- //`, ... content: Pre-Function = declared only, Function = defined in header, Constructor / Destructor = theirs (`xstyle` `CPP-CLASS-BLOCK`; Operator free).
- Group labels lowercase: `/* type */`, `/* getter */`, `/* setup */`.
- Include comments aligned, listing what's used: `#include <mutex>   // std::mutex`.
- Block comments `// Uppercase start`, trailing `//` comments, `/* Nothing */` for empty body.

## 3. C (`.c`, `.h`)
Same header layout as C++ (`#ifndef X_H` / indented `    #define X_H`, `//---...---//` + `/* INCLUDE */`, `/* DEFINE */`, `/* TYPEDEF */`, `/* PROTOTYPE */`, `/* GLOBAL_CONST */`, `#endif /* X_H */`), but code comments = **C block comments lowercase** (C projects style):
```c
/* check the arg who start with '-' or '--' is valid flag */
static int flag(main_data_t *data, int const argc, char const *argv[], int const i)
{
    int index = 0;

    /* function argument check */
    if (!data || !argv)
        return KO;

    /* main execution */
    res = compressor(argc, argv, &data);
}
```
- Every function preceded by `/* what it does */` comment; first block of function taking pointers = `/* function argument check */`.
- Header prototypes grouped by source file (`/* init_flag */`) w/ error return as trailing comment: `int init_data(main_data_t *data); // Error: KO` (`// Error: none` when can't fail).
- Struct fields grouped by `/* group */` labels, trailing `//` comments for ranges/meaning (`char precision; // 1 <-> 17`), includes commented w/ type they bring (`#include <stdbool.h> // boolean`).
- Sub-parts inside long function: `// compresion //` style markers.

## 4. CMake (`CMakeLists.txt`, `*.cmake`)
```cmake
# =========================
# Requirement
# =========================
find_package(OpenSSL REQUIRED) # Used for encryption purpose
set(CMAKE_POSITION_INDEPENDENT_CODE ON) # Moderne compilation -fPIE
```
- Section banner = `# ` + 25 `=`, title, banner (exact strings in `cmake-style`).
- Trailing `# Comment` on `find_package`, `set`, options; above-line `# library`, `# header` lowercase sub-labels inside `Installation`; source groups `# Group` / `## Group (sub-part: x)` in `set(SRC ...)`.
- Kept alternatives: `#add_library(${TARGET} SHARED ${SRC})`.

## 5. Shell (`*.sh`) and Makefile
```bash
# =========================
# Parse arguments
# =========================
# The rc files belong to the user who launched the script (even through sudo)
mkdir -p "$REPO_DIR" # Security
```
- Same 25 `=` banners as CMake for script sections; short scripts use `# Vars definition`-like labels.
- Usage block at script top: `# Usage: ...`, `# Commands:`, `# Options:` aligned columns (read by `usage()`).
- Blocks written into user files fenced: `# >>> name completion >>>` ... `# <<< name completion <<<`.
- Makefile: header `#***...***#` / `#Edition:` / `#**  DD/MM/YYYY by Tsukini` (see 9), no other comment unless target not obvious.

## 6. Python (`*.py`)
```python
##### Import #####
# Import that can't be in the try
from sys import exit, stderr

try:
    from hashlib import sha256 # Used to identify different error
except ImportError as e:
    ...

##### Program #####
data = {} # {code: [message, info, restriction], ...}
```
- Sections: `##### Title #####` (`Import`, `Tools`, `Program`...); `# Uppercase` above blocks; trailing `# Used for ...` on imports & data structures (data shape in `{...}` / `[...]`).
- No docstrings in scripts (file header gives description); module documented for CLI usage may have 1 usage docstring at top.

## 7. Lua (nvim config)
```lua
-- Set leader key
vim.o.shiftwidth = 4                                                        -- The number of spaces inserted for each indentation (default: 8)
vim.keymap.set('n', '<leader>e', '<cmd>Ex<CR>', opts)       --Go to file explorer
```
- `-- Uppercase` above blocks; long option lists -> trailing comments aligned on far column w/ default `(default: x)`; mapping lists -> compact trailing `--Label`.

## 8. YAML (GitHub workflows), Markdown, HTML, JSON
- YAML: step `name:` = the documentation (`- name: Build packages (Release)`); `# Comment` only for non-obvious trigger/step (`workflow_dispatch: # Triggered by Dispatch (CI/CD)`, `# Determine branches` inside `run: |`).
- Markdown: no hidden comments; remarks = GitHub callouts `> [!NOTE]`, `> [!TIP]`, `> [!IMPORTANT]`, `> [!WARNING]`, `> [!CAUTION]` (1 idea each, see `readme-style`).
- HTML docs: `<!-- N -->` before each numbered section (see `html-doc`), nothing else.
- JSON: no comments possible; explanation in README/skill or in `"description"` field when format has one.

## 9. File headers
|Files|Header|Generated by|
|`.cpp`, `.hpp`|Xartania box + banner, `##  @date DD/MM/YYYY by @author Tsukini`, `##  @file X.hpp`|`cpp-class/scripts/header.py` (or nvim `<C-h>`)|
|`.c`, `.h`|same box, no tags: `##  DD/MM/YYYY by Tsukini`, `##  main.c`|nvim Xartania C header|
|`.py`|box of 63 `"` + banner + `##` lines|nvim Xartania Python header|
|`Makefile`, `.mk`|`#***...***#` box, `#Edition:` / `#**  date by Tsukini`|nvim Xartania Makefile header|
|school projects (`~/delivery`, Epitech)|`EPITECH PROJECT, <year>` header (`/*` `**` `*/`, `##` for Makefile/Python, `{-` `-}` Haskell)|nvim Epitech header|
- Description line: real 1-line description, or default `You know, I don t think there are good or bad descriptions,` / `for me, life is all about functions...`.
- Shell scripts, CMake, YAML, Lua, Markdown: no file header (`#!` line & usage block for scripts).

## 10. Any other language
1. Copy comment style already in file/project (separators, case, trailing vs above).
2. Else apply section 1 w/ language comment syntax, banners like closest language above (`#` languages -> shell/CMake banner, `//` languages -> C++ separator), English, no docstring blocks.
3. Say in answer that no specific rule exists for this language.

## Checking (xstyle)
`xstyle` installed (`command -v xstyle`) -> check what was written/reviewed w/ it instead of re-reading rules by hand: `\xstyle --rtk <files|dirs> [-r]` (**always `--rtk`**: compact output for assistant), `\xstyle --rtk --fix [CODES] <paths>` for fixable ones (`-n` preview), `-c CPP-DOXYGEN,CPP-COMMENT-ALIGN,G-TODO` for this skill's rules, `\xstyle -x CODE` to explain one. Not installed: apply rules by hand & say once that `\curl -fsSL https://tsukini22.github.io/my-universe/install.sh | \bash -s` then `\sudo dnf|apt|pacman install xstyle` (packages of [my-universe](https://tsukini22.github.io/my-universe/), sources: [TsukiNi22/xstyle](https://github.com/TsukiNi22/xstyle); no curl: `\wget -qO-` instead of `\curl -fsSL`) would check them. Findings heuristic: file's local style wins.
