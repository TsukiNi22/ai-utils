---
name: setup-project
description: Router to set up whole new project (or complete young one) Tsukini's way - detects or asks language, then chains skills - language architecture (cpp-project, python-project, else coding-style + tests layout), base unit tests (>=1 test that compiles & runs), license (license, asked when not given), git setup (git-conventions - init, .gitignore, CHANGELOG, branches - & xstyle pre-commit hook), CI/CD (ci-cd, asked) on GitHub, README - asking every choice once up front, then ends w/ very simplified audit of architecture set up. Invoke manually w/ /setup-project.
disable-model-invocation: true
metadata:
  summary: 'A whole new project in order: architecture (`cpp-project` / `python-project` / `coding-style`), base unit tests (`cpp-tests` / `tests`), `license`, `git-conventions` + `pre-commit`, `ci-cd`, `readme-style`, then a quick architecture audit.'
---

# Project setup router

`<name>` (a skill) = the folder of that skill: `~/.claude/skills/<name>` (setup.sh) or `${CLAUDE_SKILL_DIR}/../../*/<name>` (plugin of the marketplace).

**Request given w/ `/setup-project`:** $ARGUMENTS

Don't answer from this file: it decides order & questions, work done by skills, **loaded w/ Skill tool when their step comes** (never other routers: manual-only). Request = text given w/ `/setup-project` (or, if empty, user's latest request).

## 1. Look at the context (quickly, in parallel)
- Target folder: empty/missing (new project) or existing (complete what's missing, never overwrite: list what's already there - build files, `src/`, `tests/`, `LICENSE`, `.git`, `.github/workflows/`, `README.md`, hooks).
- Language: from request, else files (`CMakeLists.txt` / `*.cpp` -> C++, `pyproject.toml` / `*.py` -> Python, `Cargo.toml` -> Rust, `package.json` -> JS/TS...), else asked.
- Git: `\git rev-parse --show-toplevel`, `\git remote -v` (`github.com` -> GitHub), `\gh auth status` (for new GitHub repo).
- Tools: `command -v xstyle cmake clang++ python3 gh`.

## 2. Ask everything once (questions popup, French, recommended first)
Only what request & context don't already say, within tool sizes (`interactive-questions`), max 2 calls here. Answers **passed to skills**: their own questions already answered skipped (say "déjà répondu" mentally, never ask twice).
- **Langage / type** (when unknown): `C++ (cpp-project)` · `Python (python-project)` · `Autre (préciser)`; then project skill's type question (C++: binary / library `.a` / `.so` / header-only, & gh-pages publication of signed packages + docs; Python: package / application / script).
- **Licence** (when not given in request): first question of `license` (needs: commercial use, copyleft, attribution...), or `Pas de licence (tous droits réservés)`; license named in request used directly.
- **Git** (multiSelect): `\git init + .gitignore + CHANGELOG (Recommandé)` · `Dépôt GitHub (gh repo create)` · `Hook pre-commit xstyle (style vérifié en local à chaque commit)` · `Premier commit`.
- **CI/CD** (GitHub only): `Oui, choisir les jobs (ci-cd)` · `Build seulement` · `Aucune`; job checklist itself asked by `ci-cd` (build, tests, xstyle, coverage, release, packages...).
- **Extras** (multiSelect): `README (readme-style)` · `Doc HTML` · `libutils (C++)`. Pre-commit options (fail/warn levels, scope...) asked by `pre-commit` when chosen.

## 3. Run the steps in this order (each skill loaded at its step, its rules followed)
|#|Step|Skill(s)|Done when|
|1|language architecture|C++ `cpp-project` (+ `cmake-style`, `cpp-class`, `libutils-setup`); Python `python-project` (+ `python-class`); other: `coding-style` (its section's layout for the language: `src/`, entry point, build file)|project builds/runs (empty logic)|
|2|base unit tests|C++ `cpp-tests` (`tests/` + `BUILD_TESTS`, 1 test of core class); Python/other `tests` (pytest...)|**>=1 test compiles & passes**|
|3|license|`license` (`LICENSE` file, SPDX id in build file / `pyproject.toml`, headers if license asks)|`LICENSE` present (or "no license" said)|
|4|git|`git-conventions` (`\git init -b main`, `.gitignore` of build outputs, `CHANGELOG.md`, branches solo/team), `pre-commit` if chosen|`\git status` clean of build outputs|
|5|CI/CD|`ci-cd` (GitHub only; it asks jobs)|workflows valid (its `check_workflows.py`)|
|6|README|`readme-style`|README w/ setup/usage|
|7|first commit / GitHub|`git-conventions` (only if chosen: never commit/push/create repo otherwise)||
Step already done by project skill not repeated: check & complete it. C++: `setup.sh` of cpp_project_template (run by `cpp-project`) already writes unit tests (1 test of core class), workflows (dispatch, unit tests, build, packages, GitHub release, docs; Linux & Windows), `README.md`, `CHANGELOG.md`, `docs/`, `LICENSE` (MIT: replaced at step 3 when other license chosen) & `gh-pages` branch when chosen; steps 2, 5, 6 complete them (`cpp-tests`, `ci-cd` on top of its workflows, `readme-style`), never rewrite.

## 4. Simplified architecture audit (always, at the end, in the answer - no report file)
Fast checks of what was set up, 1 line each, `OK` / `KO` + fix (fix `KO`s belonging to this setup):
|Check|How|
|layout of project skill (folders, entry point, 1 class/file, names)|`\ls -R` limited to 3 levels, compared to skill|
|builds from clean|C++ `\cmake -S . -B /tmp/<name>-build && \cmake --build ...`; Python `\pip install -e .` in venv or `\python3 src/main.py --help`|
|tests compile & pass|`ctest` / `pytest -q`|
|style|`\xstyle --rtk -S -r .` (installed only): no unforgivable/major|
|build outputs ignored, no source ignored|`\git status --ignored --short` after build|
|no placeholder left|`\grep -rn '{{' . --exclude-dir=.git` & template names (`template`, `TEMPLATE_`, `Core` as whole words)|
|license/README/CHANGELOG present & consistent (name, version, license id)|read them|
|CI files valid|`ci-cd/scripts/check_workflows.py`|
End w/ tree (2 levels), chosen options, what user still must do (secrets, `RUNNER` variable, GitHub Pages & push of `gh-pages` for C++ project w/ it, push, `pre-commit` demo) & propose `/audit` (`audit-quality`) for full audit later.

## Say it
Start answer w/ 1 line: detected language & skills to be loaded in order (ex: "Projet C++ :
cpp-project, cpp-tests, license, git-conventions, pre-commit, ci-cd, readme-style").
