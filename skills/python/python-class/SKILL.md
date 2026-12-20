---
name: python-class
description: Scaffold Python files & class architectures in TsukiNi's style - Python equivalent of cpp-class - class (one per file, attributes w/ defaults in __init__), abstract class (abc, abstract methods), tool (one function per file, MAGIC tool/), module of free functions, exception (subclass of project error w/ its code), const category (frozen dataclass + instance), pytest test file, w/ Xartania header, ##### sections #####, checked imports & guards, typed signatures & empty bodies only (never logic, behavior goes in docstring / comment), & public API of a package updated (__all__). Use whenever user asks to create, add or scaffold a Python class, module, tool function, exception, constants or test file: "create a Python class", "cree une classe python", "fait un module python", "ajoute une exception".
metadata:
  summary: 'Python equivalent of `cpp-class`: scaffolds class / abstract / tool / module / exception / const / test files (`scripts/new_file.py`) with the header, sections, checked imports, typed signatures and **empty bodies only**, the parent import and the `__all__` of a package.'
---

# Python files in TsukiNi's style

`SKILL_DIR` = dir of this file. Load first `python-style` (code) & `python-comments` (comments); project layout from `python-project`. Generator (`--help` for all options):
```bash
\python3 SKILL_DIR/scripts/new_file.py <kind> <Name> --dir <folder> [--desc "..."] [--base Parent] \
    [--attributes "name: type = default # comment; ..."] [--methods "name(params) -> type # what it does; ..."] \
    [--relative] [--export] [--banner xartania|none|<text>]
```

> **Architecture only: never write logic of a function.** Every body = `pass` (no return value) | smallest return of its type (`return 0`, `""`, `False`, `[]`, `{}`, `None` for `X | None`) | `...` (abstract method) | `raise NotImplementedError` (any other type), even if user describes behavior: description -> docstring of public method | trailing comment of `def`. User writes logic. Allowed: attributes w/ defaults in `__init__`, `super().__init__()`, constants of a `const.py` category.

## 1. Understand the request
|Kind|File|Content|
|`class`|`<folder>/<snake_name>.py` (`Class/` of app, `src/<pkg>/` of package)|class `PascalCase`, docstring, `__init__` w/ typed attributes (`self._x: int = 0 # meaning`), methods|
|`abstract`|same|`class X(ABC)` + `@abstractmethod` methods w/ `...` (the `I` / `A` of `cpp-class`: interface of a family)|
|`tool`|`tool/<function>.py` (MAGIC)|one function named like file under `##### Program #####`|
|`module`|`<folder>/<name>.py`|free functions under `##### Tools #####`|
|`exception`|appended to `exception.py`|`class XError(ProjectError)` w/ its `ERROR.*` code|
|`const`|appended to `const.py`|frozen dataclass category + its instance in `##### Declaration #####` (aligned)|
|`test`|`tests/test_<name>.py`|one `test_<function>` per listed name (bodies written w/ `tests` / pytest)|
- `--relative`: package file (`from .const import ...`, no `__main__` guard); w/o: app / script (`from const import ...`, checked imports, `if __name__ == "__main__"` guard: module can only be imported).
- `--base`: parent class; auto-imported if in same folder, else add import by hand.
- `--export`: adds class to `__all__` & imports of package `__init__.py` (public API).
- Non-builtin types in a signature (other project class) -> import by hand in `# Import that can be checked` block w/ their `# Used for` comment.

## 2. Decide before generating
- Names: `snake_case` file / function / method / attribute, `PascalCase` class, `_name` for private (methods only used by class, attributes not part of its API), `UPPER_SNAKE` constants. One class per file.
- Where: app (MAGIC) `src/Class/`, `src/tool/`, feature folders (`src/window_build/`); package `src/<pkg>/` w/ sub-packages per concern. Place ambiguous -> show tree in questions popup.
- Signatures fully typed (`-> None` included), defaults on mode params (`failsafe: bool = False`).

## 3. After
`\xstyle --rtk <files>` (python-style rules), `\python3 -c "import <module>"` (or `PYTHONPATH=src` for package) to check skeleton imports; tests created w/ `--kind test` filled w/ `tests` skill.
