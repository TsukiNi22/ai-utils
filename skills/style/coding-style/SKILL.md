---
name: coding-style
description: Tsukini's coding style for every lang other than C++ (derived from cpp-style & from his real Python, shell, Lua, YAML & CMake code) - naming, 4-space indent, layout in sections, error handling, explicit types, English. Python, shell/bash, Lua, JavaScript/TypeScript, Rust, Go, Java/C#, C, assembly (NASM x86-64), YAML/JSON & fallback for any lang. Use whenever writing, editing, refactoring or reviewing non-C++ code for the user (C++ -> cpp-style; Python -> python-style; CMake -> cmake-style; comments -> comments) e.g. "in my style", "clean this script", "respecte mon style", "mets au propre le script".
metadata:
  summary: 'My coding style for every language other than C++ (Python, shell, Lua, JS/TS, C, NASM assembly, Rust/Go, YAML/JSON), derived from `cpp-style` and my real scripts.'
---

# Tsukini coding style (any language except C++)

C++ rules (`cpp-style`) = reference; same spirit everywhere. Editing existing file -> its local style wins. Comments -> `comments` skill. Everything (code, identifiers, comments, messages) in **English**.

## Common rules
- **4 spaces**, never tabs (except where lang requires: Makefile recipes, Go `gofmt`). No trailing whitespace, 1 empty line between blocks, never 2.
- **Explicit > implicit**: write types when lang allows (TS types, Python type hints for params/returns, Rust/Go explicit types on public items); no `any` / untyped `var` / inferred public APIs unless user asks (same as no `auto` in C++; iterators & destructuring excepted).
- **Naming**: types `PascalCase`, functions/methods `camelCase` (Python, shell, Rust, C: `snake_case` as lang wants), constants `UPPER_SNAKE`, private members `_name` where lang has no `private`, special mode flags `snake_case` w/ default value.
- **Layout in sections** w/ lang's banner (see below): imports / constants / tools / program.
- **Errors**: never silent. Msg on stderr naming file/context, explicit exit code (`0` ok, `1` error, `255` special/fatal), early returns, failsafe options rather than crashes.
- Short functions, early returns, no magic number (named constant w/ trailing comment), no dead code (kept commented only if real alternative).
- **Alignment**: columns only within group of consecutive lines of same category (setters, getters, cases of one switch), **tight** (longest line of group + 1 space, counted never guessed: not 1 space more on longest line, no line padded past column), **every line of group on that column**. Lengths far apart (jump >~12 cols): align by **levels** - short lines together on their tight column, long ones on theirs, short level first, no blank line between (categories mixed if needed); level needs >=2 lines, lone line joins closest level & takes its column (see `cpp-style`, checked in C++ by xstyle `CPP-ONELINER-ALIGN`). **Trailing comments glued** to code, 1 space before marker (`timeout = 7 # seconds`, `int fd = -1; // closed`), never on shared column; exceptions: include/import comments (1 column per block) & formats whose own convention aligns (CMake option lists, trailing `;` comments of consecutive assembly lines).
- Imports/includes explicit (no wildcard import), always in this order (same as C++ includes of `cpp-style`):
  1. what **personal libs** need before being imported (C `#define`, env var, path added to `sys.path`...);
  2. **personal libs** (user's own libs/packages);
  3. **project** modules, each w/ what it needs (define, setting) on line just before;
  4. **external & standard** libs, each w/ what it needs on line just before.

  Inside each group: longest module name first -> shortest; same length -> most complex/specialized first. Project enforces another order w/ tool (`gofmt` / `goimports`, `rustfmt`, `isort` / `ruff`, eslint `import/order`) -> tool's order wins.

## Python (from libutils `cmake/scripts/*.py`)
```python
"""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""   # Xartania header (comments skill)
...
"""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""

##### Import #####
# Import that can't be in the try
from sys import exit, stderr

# Import that can be checked
try:
    from pathlib import Path # Used to create & edit files
    import json # Used to get the json data
except ImportError as e:
    stderr.write(f"Import Error ({__file__}): {e}\n")
    exit(255)

# Check if the program is call and not imported
if __name__ != "__main__":
    stderr.write(f"The {__file__} can only be executed and not imported!\n")
    exit(255)

##### Tools #####
def uint64_hash(s: str) -> int:
    ...

##### Program #####
```
- `from module import name` explicit, each import w/ trailing `# Used for ...`; optional deps in `try` w/ explicit error.
- Constants in `@dataclass(frozen=True)` classes (`Return.OK`, `Error.FATAL`), shared in `const.py`.
- `snake_case` functions/vars, f-strings, `with open(..., encoding="utf-8")`, `stderr.write` + `exit(code)` for errors (no bare `print` for errors), guard `__main__` (script) or opposite (module only imported).
- Type hints on new functions (`-> int`), no docstrings in scripts (trailing comment enough); class keeps short indented docstring like `const.py`.

## Shell / bash (from libutils / context-forge `setup.sh`, `check_files.sh`)
```bash
#!/bin/bash
set -euo pipefail

BASE_URL="https://..."
SUDO="sudo"

# =========================
# Parse arguments
# =========================
usage() {
    echo "Usage: $0 [--no-sudo]"
    exit 1
}

for arg in "$@"; do
    case "$arg" in
        --no-sudo) SUDO="" ;;
        -h|--help) usage ;;
        *) echo "Error: unknown argument '$arg'" >&2; usage ;;
    esac
done
```
- `set -euo pipefail`, `#!/bin/bash` (bash features used), config vars `UPPER_SNAKE` at top, functions `snake_case` (`install_rpm_repo`, `is_rpm_based`), sections w/ 3-line `# =====` banner.
- Always quote expansions (`"$var"`, `"$@"`), `[[ ]]` for tests, `command -v` to check tools (`require curl`), errors on stderr (`>&2`) w/ `Error: ...`, `usage()` prints help & exits.
- Long options `--name`, a `-h|--help`, `$SUDO` var to allow `--no-sudo`; idempotent scripts (re-run changes nothing), markers `# >>> name >>>` / `# <<< name <<<` for blocks written in user files.

## Lua (from `~/.config/nvim`)
- 4 spaces, `local` everything, `snake_case` / `camelCase` like surrounding file, `require 'module'` for configs, module returns table or function (`return function() ... end`).
- Settings 1 per line w/ **aligned** trailing comment (`-- What it does (default: x)`).

## JavaScript / TypeScript
- TypeScript preferred, `strict`, explicit types on params/returns/exports, no `any`; `const` by default, `camelCase` functions, `PascalCase` classes/types, `UPPER_SNAKE` constants, 4 spaces, semicolons, double quotes.
- Errors: throw `Error` subclasses w/ context msg, never swallow; `async`/`await` over raw promises.
- Self-contained HTML pages: inline script in IIFE w/ `"use strict"` (like html-doc templates).

## Rust / Go / Java / C#
- Lang conventions for naming (`rustfmt`, `gofmt`, ...) but user's spirit: explicit types on public items, early returns, errors propagated w/ context (`Result` + `?` w/ msg, Go `fmt.Errorf("...: %w", err)`), no panic/exit in libs, constants named.

## C
- Same layout as C++ (`cpp-style` / `cpp-class` sections, include guard `NAME_H` w/ content indented, braces, spacing, include order & comments, `(void)` for empty param list), **same file header** as C++ (XARTANIA banner, none or text, per `comments`); `.h` = C when project has no C++ sources.
- **Pointer on type**, like C++: `char* buf`, `node_t* new_node(void);`.
- Names: functions, params, vars `snake_case`; `struct name_s` / `union name_u` / `enum name_e` w/ their `typedef ... name_t;`; enum values, macros & global constants `UPPER_SNAKE`.
- Functions return `OK` / `KO` (or error code / `NULL`) & test pointer params before use (`if (!data || !input) return KO;` first); result never ignored silently: use it, or `(void)f(x);` on purpose.
- Function body < **40 lines of code** (empty & comment lines not counted) & **4 nested control blocks** (`if` / `for` / `while` / `switch` / `do` / `else`; bare `{ }` not a level): early returns, or inner function.
- C/C++ preprocessor: conditional (`#if` / `#ifdef` / `#else` / `#endif`) at indent of surrounding code, its content 1 level more, 1 conditional per header section (`cpp-style` "Indentation & braces").

## Assembly (NASM x86-64)
- NASM (Intel) syntax, `.asm` (`.s` / `.S` read as NASM; GAS files keep own syntax). Everything lowercase (mnemonics, registers, sizes, directives) except constants.
- File: C/C++ header in `;` comments, then `extern` at top, sections order `.data`, `.rodata`, `.bss`, `.text`, `global` right after `section .text` (1 per line, each defined in file, no unused `extern`).
- Indent: `section` & function labels at col 0, their content at 4; local label (`.loop`) at level of its block, content 1 level more, up to its last backward jump (loop), else up to next label; comment line at level of code under it.

```nasm
section .text
    global my_strlen

my_strlen: ; in: rdi | out: rax
    xor rax, rax
    .loop:
        cmp byte [rdi + rax], 0
        je .end
        inc rax
        jmp .loop
    .end:
        ret
```

- Names: labels `snake_case`, **static functions** (called, not `global`) prefixed `_` (`_my_helper`), global ones never (`_start` excepted), jump labels local (`.name`), data labels `snake_case` (never a register name), `equ` / `%define` / `%assign` / `%macro` in `UPPER_SNAKE`.
- Every function label carries register comment (`; in: rdi, rsi | out: rax`); `mov rax, N` before `syscall` names it (`mov rax, 1 ; write`); trailing comments of consecutive lines on 1 column.
- Functions: never fall through into next (end w/ `ret` / `jmp` / exit syscall); global function keeps `rbx`, `rbp`, `r12`-`r15` (System V: `push` / `pop` them); stack frame (`push rbp` / `mov rbp, rsp`) only when stack used (push/pop, `call`, `[rbp]` / `[rsp]`, `sub rsp`) & restored (`pop rbp` / `leave`) before every `ret`; `xor reg, reg` rather than `mov reg, 0`.

## YAML / JSON / config
- YAML: 2 spaces (format constraint), keys `snake_case` or tool's convention, GitHub workflows named `Name - Kind (CI|CD)`, every step has `name:`, `set -e` / `set -euo pipefail` in multi-line `run:`.
- JSON: 4 spaces, no trailing comma, keys `snake_case` (or format's convention).

## Any other language
Follow closest existing project file; else common rules above w/ lang's official formatter conventions, & say no specific rule covers it.

## Checking
`xstyle` ([TsukiNi22/xstyle](https://github.com/TsukiNi22/xstyle), install: `\curl -fsSL https://tsukini22.github.io/my-universe/install.sh | \bash -s` then `\sudo dnf|apt|pacman install xstyle` (packages of [my-universe](https://tsukini22.github.io/my-universe/), sources: [TsukiNi22/xstyle](https://github.com/TsukiNi22/xstyle); no curl -> `\wget -qO-` instead of `\curl -fsSL`)) checks generic rules of every lang (tabs, trailing spaces, empty lines, indent by 4, TODO tags), C ones (`C-*`: names, `x_s` / `x_t`, pointers tested before use, ignored results, 40 lines, 4 levels), assembly ones (`ASM-*`: layout, names, declarations, ABI, stack frame, fall through, syscall names), Python/shell ones (wildcard imports, bare `except:`, type hints, `print` to stderr, `open` w/o encoding, shebang, `set -euo pipefail`, `[[ ]]`) & Rust ones (`unwrap` / `panic!` / `todo!` outside tests, glob imports, naming, `unsafe` w/o `// SAFETY:`, errors on stdout, `dbg!`): if installed, run `\xstyle --rtk <paths> -r` on files written/reviewed, `\xstyle --rtk --fix` for fixable ones.
