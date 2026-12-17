---
name: python
description: Router for every Python task of the user - checks request + project, then loads right Python skills (project, classes, style, comments, tests, CI, benchmark - table in body). Invoke manually with /python.
disable-model-invocation: true
metadata:
  summary: 'Loads `python-project`, `python-class`, `python-style`, `python-comments`, `tests`, `ci-cd`, `benchmark`.'
---

# Python router

`<name>` (a skill) = the folder of that skill: `~/.claude/skills/<name>` (setup.sh) or `${CLAUDE_SKILL_DIR}/../../*/<name>` (plugin of the marketplace).

**Request given w/ `/python`:** $ARGUMENTS

Don't answer from this file: decide which skills apply, **load them w/ Skill tool** (never other routers: manual-only), then do task following them. Request = text given w/ `/python` (if empty -> latest user request; if none -> inspect project & propose what can be done).

## 1. Look at the context (quickly, in parallel)
- `pyproject.toml` (package), `src/main.py` + `src/app.py` (MAGIC application), lone script, `requirements.txt`, `tests/`, `.venv/`. Empty folder = new project.
- GitHub repo? `\git remote -v` (`github.com` -> CI/CD via `ci-cd`).
- Files request is about (open before deciding).

## 2. Pick the skills (several can apply, load all of them before writing)
|Situation|Skills|
|new project/package/tool/application/"setup"|`python-project` (loads others it needs, `ci-cd` on GitHub)|
|new class, abstract class, tool function, module, exception, constants, test file|`python-class` (+ `python-style`, `python-comments`)|
|write/edit/refactor/fix Python code|`python-style` + `python-comments`|
|comments/docstrings only|`python-comments`|
|review Python code vs user's style|`python-style` + `python-comments` (`\xstyle --rtk -c PY,G` first)|
|unit tests (pytest): setup, write, run|`tests`|
|slow code, profiling, benchmark|`benchmark` (py-spy/cProfile part)|
|CI/CD (tests, style, PyPI, release)|`ci-cd`|
|commit/docs asked at end|`git-conventions`/`readme-style`|

Rules: `python-class` never writes function logic; local style of existing file wins.

## 3. Say it
Start answer w/ 1 line: which skills loaded & why (ex: "Skills : python-class, python-style,
python-comments (nouvelle classe dans une application MAGIC)").
