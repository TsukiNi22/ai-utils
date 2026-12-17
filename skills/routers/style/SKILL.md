---
name: style
description: Router for user's coding style in every language - picks style skills matching the files (C++, CMake, Python, shell, Lua, JS/TS, C, YAML, comments, docs) to write, format or review code like the user. Invoke manually with /style.
disable-model-invocation: true
metadata:
  summary: 'Loads `cpp-style`, `python-style`, `python-comments`, `coding-style`, `cpp-comments`, `comments`, `cmake-style` (by file type), `audit-quality`.'
---

# Coding style router

**Request w/ `/style`:** $ARGUMENTS

Load skills w/ Skill tool (never other routers: manual-only), then write / reformat / review. Request = text given w/ `/style` (or latest request; if none -> review uncommitted changes: `\git diff --stat`, `\git diff`).

## Skills by file / language
|Files|Skills|
|`.cpp`, `.hpp`, `.tpp`, `.inl` (& `.h` of C++ project)|`cpp-style` + `cpp-comments`|
|`.py`|`python-style` + `python-comments` (new files: `python-class`)|
|any other lang: `.sh`, `.lua`, `.js`/`.ts`, `.rs`, `.go`, `.c`/`.h` (C), `.yml`, `.json`...|`coding-style` + `comments`|
|comments of any file (C, CMake, Makefile, shell, Python, Lua, YAML...)|`comments`|
|new C++ files / classes|`cpp-class` (layout, header, sections) + the two above|
|`CMakeLists.txt`, `*.cmake`, `*.cmake.in`|`cmake-style`|
|Markdown docs|`readme-style`|
|HTML docs|`html-doc`|
|protocol docs (frames, codes, commands: Markdown / PDF / HTML)|`protocol-doc`|
|commit msgs|`git-conventions`|
|whole project review w/ report|`audit-quality` (PDF)|

## Review mode
If `xstyle` installed (`command -v xstyle`) -> start w/ `\xstyle --rtk <paths> -r` (compact, made for assistant; `-o /tmp/xstyle.md` when Markdown report wanted, `-S` for counters): its findings (rule code + severity + fix) = review base, checked & completed by hand; `\xstyle --rtk --fix [CODES]` applies fixable ones when user asks for fixes. Review delivered via `report` (format asked once, English, `audit/` at repo root) (`audit-quality` for whole project). List deviations per file w/ rule broken (skill + rule), most important first, then propose fixes; apply only if asked. Never change logic while restyling. Start answer w/ one line listing loaded skills.
