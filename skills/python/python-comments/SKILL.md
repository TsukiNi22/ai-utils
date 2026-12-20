---
name: python-comments
description: How TsukiNi writes comments in Python - Python equiv of cpp-comments, from his scripts (libutils cmake/scripts, MAGIC) - Xartania header (63 double quotes), ##### Section ##### banners, "# Import that can't be in the try" / "# Import that can be checked" labels, "# Used for ..." trailing comment of every import, trailing comments on constants (meaning, unit, values, aligned in group), block comments above code, short indented docstrings for classes & public methods, no Sphinx / Google docstrings, notations & tone. Use whenever adding, rewriting or reviewing comments or docstrings in Python code for user, or generating Python code needing comments: "comment this Python", "commente le python", "ajoute des docstrings".
metadata:
  summary: 'Python equivalent of `cpp-comments`: `##### Section #####` banners, import labels, a `# Used for` on every import, aligned trailing comments, block comments, short indented docstrings, never Sphinx fields.'
---

# TsukiNi comment style (Python)

`<name>` (a skill) = the folder of that skill: `~/.claude/skills/<name>` (setup.sh) or `${CLAUDE_SKILL_DIR}/../../*/<name>` (plugin of the marketplace).

Always **English**, short, no final period. Comment **why** & non-obvious, never paraphrase code.
General rules of every lang: `comments` (section 1). Code style: `python-style`. File already has own comment style (older MAGIC file w/ `""" Import """` banners) -> local style wins.

## 1. Structure comments (exact strings)
- File header: `\python3 <cpp-class>/scripts/header.py --file <name>.py --desc "..."` (63 `"`, banner, `Edition:` / `File Name:` / `File Description:` w/ `##` lines), never by hand.
- Section banners, col 0, 1 empty line before: `##### Import #####`, `##### Const #####`, `##### Tools #####`, `##### Class #####`, `##### Program #####`, `##### Declaration #####`, `##### Tests #####` (only used ones).
- Import labels (exact): `# Import that can't be in the try`, `# Import that can be checked`; optional install block `# Try to install dependencies (failsafe)`; guard comments `# Check if the program is call and not imported` / `# Check if the program is imported and not call` (user's wording, kept as is).

## 2. Trailing comments (the most used)
```python
    from pathlib import Path # Used to create & edit files and to get the file name
    exit(255) # Special exit code (only place used)
data = {} # {code: [message, info, restriction], ...}
    FATAL: int  = 0b1000    # Global error, the whole execution stops          (100% execution stop)
    LOCAL: int  = 0b100     # Local error, the local execution probably stops  (some chance of execution stop)
    SIZE_MAX: int = 2**64 - 1  # size_t max on 64 bits machine
```
- **Every checked import**: `# Used for <what>` / `# Used to <do what>`.
- Constants: meaning, unit, values (`0 = unlimited`), container shape (`{code: [message, info], ...}`, `<id, name>` for tuple), alternatives w/ `|` (`# dark | light`), precisions in `(...)`; aligned in group of constants (fields & comments in columns).
- Private / free funcs & `def` of a script: behavior in trailing comment of `def` line (`def _parse(self, line: str) -> int: # one device value`).
- Danger in upper case: `# DOES NOT CLOSE THE PORT!!!`, `(only!)`.

## 3. Block comments above the code
```python
    # Init the loading overlay
    loading = LoadingOverlay(window, ...)

    # Wait until at least one device have been found or timeout
    while time() - start <= timeout and not card.values:
```
1 line, upper case first letter, no final period, describes block intent, empty line before block. `word: precision` form for nuance (`# Not an error: the port can be closed by the user`). Small lower-case labels OK for parts of a block (`# code`, `# message`, `# info` in loop building several strings).

## 4. Docstrings (rare, short)
```python
class Parameters:
    """
        Class to handle the parameters edition / reading
    """

    def get_parameter(self, name: str) -> str | None:
        """
            Get the value of a parameter
        """
```
- Classes & **public** methods only: 1-2 lines, text indented 4 more than quotes (8 spaces inside class), quotes alone on their lines. Frozen dataclasses of `const.py` too (`"""\n        Return values\n    """`).
- **Never** Sphinx / Google / NumPy fields (`:param x:`, `Args:`, `Returns:`): types in signature, param meaning in its name or trailing comment. MAGIC's older `:param` docstrings not reproduced.
- Scripts: no module docstring (header = description), no docstring on funcs.

## 5. Misc
- Disabled code kept only if real alternative, w/ `#` & no space (`#&& dnf remove -y gnupg2`).
- No `TODO` / `FIXME` (`G-TODO` of xstyle): describe limitation in normal comment.
- `pass  # Nothing` never written: `pass` alone = empty body.

## Checking (xstyle)
`xstyle` installed (`command -v xstyle`) -> check what was written/reviewed w/ it instead of re-reading rules by hand: `\xstyle --rtk <files|dirs> [-r]` (**always `--rtk`**: compact output for assistant), `\xstyle --rtk --fix [CODES] <paths>` for fixable ones (`-n` preview), `-c PY,G-TODO` for this skill's rules, `\xstyle -x CODE` explain one. Not installed: apply rules by hand & say once that `\curl -fsSL https://tsukini22.github.io/my-universe/install.sh | \bash -s` then `\sudo dnf|apt|pacman install xstyle` (packages of [my-universe](https://tsukini22.github.io/my-universe/), sources: [TsukiNi22/xstyle](https://github.com/TsukiNi22/xstyle); no curl: `\wget -qO-` instead of `\curl -fsSL`) would check them. Findings heuristic: file's local style wins.
