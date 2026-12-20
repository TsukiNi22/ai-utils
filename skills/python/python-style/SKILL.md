---
name: python-style
description: Tsukini's Python style (from his real scripts - libutils cmake/scripts const.py / generate_exception_header.py, MAGIC - and xstyle PY rules) - Xartania header, ##### sections #####, imports split in can't-fail ones and checked try block w/ a "# Used for" comment each, __main__ guards for scripts & modules, const.py w/ frozen dataclasses + their instances, Return / Error exit codes, errors on stderr w/ explicit exit, type hints, naming, 4 spaces, English. Use whenever writing, editing, refactoring or reviewing Python code for user (script, module, const.py, class), w/ python-project for whole project - "in my Python style", "respecte mon style python", "clean ce python".
metadata:
  summary: 'My Python style, measured on my scripts (libutils `cmake/scripts`, MAGIC): header, `##### sections #####`, checked imports with a `# Used for` each, `__main__` guards, `const.py` with frozen dataclasses, exit codes, errors on stderr, type hints; checked by the `PY-*` rules of `xstyle`.'
---

# Tsukini Python style

`<name>` (a skill) = the folder of that skill: `~/.claude/skills/<name>` (setup.sh) or `${CLAUDE_SKILL_DIR}/../../*/<name>` (plugin of the marketplace).

Measured on user's own scripts (libutils `cmake/scripts/const.py`, `generate_exception_header.py`, 2026) & MAGIC (2025, older form: `""" Import """` banners, plain classes for constants, `print` errors): **2026 form wins**; older kept only when editing file already written that way (local file style wins). Common rules all langs: `coding-style`; comments: `python-comments`; new files / classes: `python-class`. All in **English**. Checked by `xstyle` (`PY-*` + generic rules): run `\xstyle --rtk <files>` after writing, `\xstyle --rtk --fix` for fixable ones.

## File layout
```python
"""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""   # header: <cpp-class>/scripts/header.py --file x.py

 ██╗  ██╗ ...                                                      # (banner, optional: --banner none)

Edition:
##  06/10/2026 by Tsukini

File Name:
##  generate.py

File Description:
##  Generate the exception header from the config file
"""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""

##### Import #####
# Import that can't be in the try
from const import RETURN, ERROR, FILES
from sys import exit, stderr

# Import that can be checked
try:
    from pathlib import Path # Used to create & edit files
    import json # Used to get the json data
    import re # Used for pattern matching
except ImportError as e:
    stderr.write(f"Import Error ({__file__}): {e}\n")
    exit(ERROR.FATAL)

# Check if the program is call and not imported
if __name__ != "__main__":
    stderr.write(f"The {__file__} can only be executed and not imported!\n")
    exit(ERROR.FATAL)

##### Tools #####
def uint64_hash(s: str) -> int:
    digest = sha256(s.encode()).digest()
    value = int.from_bytes(digest[:8], "big") # 8 octets = 64 bits
    return 1 + (value % VALUES.SIZE_MAX) # limit values

##### Program #####
...
exit(RETURN.OK)
```
- Header: `\python3 <cpp-class>/scripts/header.py --file <name>.py [--desc "..."] [--banner none]` (63 `"`, no `@date` / `@file` tags in Python), never hand-written.
- Sections, this order, only used ones: `##### Import #####`, `##### Const #####`, `##### Tools #####` (free fns), `##### Class #####`, `##### Program #####` (scripts), `##### Declaration #####` (const.py: instances). 1 empty line between blocks, **never 2** (user's rule, stricter than PEP 8; `G-EMPTY-LINES`).
- Imports: first `# Import that can't be in the try` (project consts, `sys`), then `# Import that can be checked` in `try` w/ **1 trailing `# Used for ...` per import**, `except ImportError as e:` -> msg w/ `__file__` on stderr + `exit(ERROR.FATAL)` (or `exit(255)` w/o const). Explicit `from module import name`, never `import *` (`PY-WILDCARD-IMPORT`). Order per `coding-style` (personal libs, project, external; longest first).
- Optional dep install of build script (libutils pattern, never in library): `try` running `pip install -r requirements.txt` only when not root (`geteuid() != 0`), `except Exception: pass` (failsafe, only accepted silent `except`).
- Guards right after imports: script exits when imported (`if __name__ != "__main__"`), module exits when executed (`if __name__ == "__main__": ... can only be imported and not executed!`). Installable package uses `main() -> int` fn instead (`python-project`).

## const.py
```python
##### Const #####
@dataclass(frozen=True)
class Return():
    """
        Return values
    """
    OK: int = 0 # Return value upon success on a call function
    KO: int = 1 # Return value upon fail on a call function

@dataclass(frozen=True)
class Error():
    """
        Error values
    """
    FATAL: int  = 0b1000    # Global error, the whole execution stops                  (100% execution stop)
    LOCAL: int  = 0b100     # Local error, the local execution probably can't go on   (some chance of execution stop)
    ACTION: int = 0b10      # Same~~ as Return.KO, an action of the program fails      (low chance of execution stop)

@dataclass(frozen=True)
class Files:
    """
        Different files path
    """
    REQUIREMENTS: str = "cmake/scripts/requirements.txt"

##### Declaration #####
RETURN  = Return()
ERROR   = Error()
FILES   = Files()
```
- 1 frozen dataclass per category (`Return`, `Error`, `Values`, `Files`, `Names`...), PascalCase, short indented docstring, fields `UPPER_SNAKE` **typed** w/ trailing comment (aligned in group), mutable values via `ClassVar[dict[...]]`, groups in class under `# Comment` line; instances UPPER at end, aligned.
- Exit codes: `RETURN.OK` (0) / `RETURN.KO` (1), `ERROR.*` bit flags, `255` only for import failures.

## Code
- **Naming**: `snake_case` fns / vars / modules, `PascalCase` classes, `UPPER_SNAKE` consts, `_private` attrs & methods, special mode params `snake_case` w/ default (`failsafe: bool = False`).
- **Types**: type hints on every new param & return (`-> None` incl., `PY-TYPE-HINTS`), `str | None` for optional (Python 3.10+), builtin generics (`list[str]`, `dict[str, int]`).
- **Errors**: never silent. Script: `stderr.write(f"Error: <what> ({path})\n")` then `exit(<code>)` (`PY-PRINT-ERROR`: never `print(..., file=stderr)`); module / library: exceptions w/ context msg; only expected exceptions (`PY-BARE-EXCEPT`: never `except:`); early returns.
- **Files**: `pathlib.Path`, `with open(path, "r", encoding="utf-8") as f:` (`PY-OPEN-ENCODING`), binary modes explicit.
- **Strings**: f-strings, double quotes (single inside f-strings), never `str.format`.
- **Comments**: block comment `# Capitalized, no final period` above each logical block, trailing comments for precision; no docstring on script fns (trailing comment of `def` or block comment enough); class keeps short indented docstring (`"""\n        What it is\n    """`), public class methods too (1 line: what it does). Never `:param` / Sphinx / Google docstrings in new code (MAGIC's older form).
- **Classes**: attrs created in `__init__` (defaults there), methods `snake_case`, 1 class per file in `Class/` folder of an app (MAGIC), `@dataclass` for plain data.
- 4 spaces, no tabs, no trailing space, `exit(RETURN.OK)` as last line of script.

## Review
List deviations w/ rule (this skill / `xstyle` code); `\xstyle --rtk --fix -c PY,G` applies safe ones, `--dangerous-force` guessed type hints (check them).
