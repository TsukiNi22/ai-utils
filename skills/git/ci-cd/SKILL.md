---
name: ci-cd
description: CI & CD of a GitHub repo in Tsukini's way - CI (build check, unit tests, xstyle style check, coverage) & CD (GitHub releases from CHANGELOG, RPM/DEB packages & their gh-pages repo, ghcr.io images, PyPI, docs, dispatch), always asking first what to run; jobs in user's Docker images (ghcr.io/tsukini22) or else smallest official image, his conventions (names, vars.RUNNER, ccache, dispatch keywords), & a tool missing in one of his images added to docker-image repo (Dockerfile, version, CHANGELOG, README), commit asked first. Used by cpp-project / python-project for a GitHub repo. Use whenever user wants a CI, a CD, a release / publication pipeline, a GitHub workflow / action, or to change one: "add a CI", "set up the workflows", "fais la CI", "ajoute un workflow", "la CD pour les releases", "met en place la ci/cd".
metadata:
  summary: 'CI **and CD** of a GitHub repository: always asks what to run (build, tests, xstyle style check, coverage / GitHub release from the CHANGELOG, RPM/DEB packages, container image, PyPI, docs, dispatch), my Docker images first (`ghcr.io/tsukini22/*`) or the smallest official one, my conventions, a missing tool added to the docker-image repository with a local commit. Used by `cpp-project` / `python-project` on GitHub repositories.'
---

# CI / CD

`SKILL_DIR` = directory of this file. Templates: CI `templates/style.yml` (xstyle), `templates/python.yml` (pytest);
CD `templates/release.yml` (GitHub release from CHANGELOG section of tag), `templates/pypi.yml` (trusted
publishing), `templates/container.yml` (image on ghcr.io, docker-image way), `templates/dispatch-repository.yml`
(repository_dispatch to another repository); C/C++ build / tests / packages / dispatch / release / docs workflows are
those of cpp_project_template (`.github/workflows/` + `ci/packages/` of project made by `cpp-project`, already there; for another
C++ project: copied from local clone `~/personal_delivery/cpp/cpp_project_template` or its GitHub repository, then
`template` / `TEMPLATE_` / `Core` renamed and `# Don't run on template repository` condition removed, like its
`setup.sh`; section 5 of `cpp-project` says what each one does).

**Called by project setup skills** (`cpp-project`, `python-project`) when project = GitHub repo (`\git remote -v` shows `github.com`, or user creates it w/ `\gh repo create`): they hand over CI/CD step here. Check: `\python3 SKILL_DIR/scripts/check_workflows.py [files]` (YAML, actionlint when installed, conventions below).

## 1. Ask first, always (questions popup, French)
Even when request looks clear, confirm what CI/CD must do (multiSelect), project's obvious choices pre-selected in description, in questions popup (`interactive-questions`, sizes of its tool): CI = 1 question, CD = 2 (publication: Release · Packages · Image · PyPI; then Docs · Dispatch · none):
- CI: **Build** (compile check, executables present) · **Tests unitaires** · **Style (xstyle)** · **Coverage**
- CD: **Release** GitHub sur tag (notes = section du CHANGELOG) · **Packages** RPM/DEB (+ gh-pages repo) · **Image** de conteneur (ghcr.io) · **PyPI** (Python) · **Docs** (html-doc on gh-pages) · **Dispatch** vers d'autres repos (which repo, which event: `repository_dispatch` type)
Then, in 4th question (or 2nd call) when not obvious: **déclencheurs** (push main, PRs, tags `v*`, manual `workflow_dispatch`, commit keywords `[build]` / `[release]` / `[ignore]` of `git-conventions`) & **runner** (`${{ vars.RUNNER }}`, user's self-hosted runner: default; `ubuntu-latest` only if asked).

## 2. Images: the user's first, else the smallest that fits
Read current list & versions in docker-image repo (`~/personal_delivery/other/docker-image`, else `\gh repo clone TsukiNi22/docker-image`): `README.md` (tools table), `*.Dockerfile`, `CHANGELOG.md`.
|Need|Image|
|C / C++ build (clang, cmake, ccache, libutils + debug/asan, openssl, python3, xstyle)|`ghcr.io/tsukini22/ci:latest`|
|C / C++ unit tests (ci + GTest / GMock)|`ghcr.io/tsukini22/unit-tests:latest`|
|C / C++ Windows build (MinGW-w64 cross compilation, `mingw64-libutils`, `CMAKE_TOOLCHAIN_FILE` set)|`ghcr.io/tsukini22/mingw64-ci:latest`|
|C / C++ Windows unit tests (mingw64-ci + GTest, `ctest` runs `.exe` under `wine`)|`ghcr.io/tsukini22/mingw64-unit-tests:latest`|
|RPM / DEB packages, signatures, repos|`ghcr.io/tsukini22/package:latest`|
|git / curl only (dispatch, tags, API calls)|`ghcr.io/tsukini22/git:latest`|
|style check (xstyle)|`ghcr.io/tsukini22/ci:latest` (xstyle from ci v2.1.0)|
|Python|`python:<version>-slim` (pip incl.); `-alpine` only w/o compiled wheels|
|Rust|`rust:<version>-slim`|
|Node / web|`node:lts-alpine`|
|anything else|official `-slim` / `-alpine` image of tool, or no container at all for pure `gh` / `curl` steps|
Pinned version (`ci:v2.1.0`) instead of `latest` only if user asks for reproducible builds.

### A tool is missing in one of the user's images
Propose (questions popup) adding it to image instead of installing it every run. If yes, in docker-image repo:
1. `*.Dockerfile`: package in matching commented group of `\dnf install` (or a build block like xstyle's in `ci.Dockerfile`), `\dnf clean all` kept last;
2. version: `VERSION` of `.github/workflows/build-image-<image>.yml` (minor = added tool, patch = fix, major = base change);
3. `CHANGELOG.md`: `## [<image>:vX.Y.Z] - <date>` w/ `### Added` / `### Fixed` / `### Changed` under `[<image>:Unreleased]`, & link line `[<image>:vX.Y.Z]: .../commits/<image>/vX.Y.Z/<image>.Dockerfile`;
4. `README.md`: tools table;
5. ask (questions popup): **a local commit** like other commits of that repo (`feat(ci-image): add <tool> ...`, `fix(package): ...`, no AI attribution unless its `CLAUDE.md` allows it) or change **left uncommitted** w/ commit command to run; **never pushed** either way: tell user to push (push builds & publishes image). Optionally build locally first: `\podman build -f <image>.Dockerfile -t test .`.

## 3. Conventions (from the user's workflows)
- `name:` `<Name> - <Kind>` / `<Name> (CI)` / `(CD)` / `(CI/CD)` (`CI - Executables`, `Unit Tests - Libraries (CI)`, `Dispatch (CI/CD)`, `Build Image - CI`); file names `kebab-case.yml`.
- Every job: `runs-on: ${{ vars.RUNNER }}`, `defaults: run: shell: bash`, `container: image: ...`.
- `actions/checkout@v5` w/ `fetch-depth: 1` (0 when history / a base branch needed), `actions/cache@v5` for ccache (`/github/home/.cache/ccache`, key `hashFiles('**/*.cpp', '**/*.hpp', 'cmake/config/exceptions/**/*.json', 'CMakeLists.txt')`: generated exception header changes w/ JSON) then `ccache -s`.
- Every multi-line `run:` starts w/ `set -euo pipefail` (`set -e` at least), named steps, `timeout-minutes` on builds & tests, errors as annotations `echo "::error title=<Title>,file=<file>::<message>"` (no space after `,`, `::` before message: checked), `✓ <thing> ok` on success.
- Lint: `lint.yml` (cpp_project_template, libutils) on every push of `main`: `shellcheck -S warning` on `\git ls-files '*.sh' '.githooks/*'`, `actionlint -shellcheck= -pyflakes=`, `\xstyle -F major`; tool not installable -> `::warning`, issue found -> error. Fits any repo (copy it, adapt `-e` exclusions).
- C / C++ unit tests twice: Debug, then `-DCMAKE_BUILD_TYPE=Asan` in `build-asan/`; leaks made on purpose in `tests/lsan.supp` (`ENVIRONMENT "LSAN_OPTIONS=suppressions=..."` on tests), tests that can't run under ASan skipped (GPU drivers not instrumented, a failing `operator new`).
- Distribution versions (Fedora, Debian, Ubuntu) are never written by hand in workflow, folder or list: `plan` job
  computes them at run time (`ci/packages/releases.py` of cpp_project_template: build image, repository folders, install
  matrix), weekly `schedule` picks up new release without tag, and each package is stored once
  (`fedora/x86_64/` pool, `fedora/<ver>/x86_64/repodata/` only; one apt suite `stable`).
- Packages: tag whose version != `project(... VERSION X.Y.Z)` refused before build; push on `gh-pages` (docs, packages, manual pushes share it) retried: `\git pull --rebase origin gh-pages`, 5 attempts.
- `dispatch.yml` ignores pushes changing only `*.md`, `*.txt` or `docs/**` (`paths-ignore`): `docs.yml` publishes `docs/` on `gh-pages` (w/o its sources, ex: `docs/site/`).
- Dispatch chain: `dispatch.yml` decides (`[build]` -> pre-release packages, tag `vX.Y.Z` -> stable, `[ignore]` -> nothing) & triggers other workflows w/ `workflow_dispatch` via API (`curl` + `secrets.GITHUB_TOKEN`); another repo: `repository_dispatch` w/ `secrets.GIT_TOKEN` (`templates/dispatch-repository.yml`, receiving workflow listens w/ `on: repository_dispatch: types: [<event>]`, like `build-image-ci.yml` w/ `libutils-released`).
- Chain job running w/ `always()` (downstream notification after `notify-build-packages`) also needs `notify-unit-tests` & `needs.notify-unit-tests.result == 'success'`: failed tests skip packages job, & `skipped` packages job accepted (`[release]` commit w/o packages), so w/o it downstream repo notified of a version never built.
- Windows unit tests under `wine`: `\ctest --repeat until-pass:2` (test can hang on exit while wine starts/stops its server for parallel processes), `timeout-minutes: 8`.
- Secrets / variables never created by skill: list them for user (`\gh variable set RUNNER --body ...`, `\gh secret set GIT_TOKEN`, GPG secrets of packages: see `cpp-project`).

## 4. Style check (xstyle)
`templates/style.yml`: on PR only lines it changes (`--diff-ref origin/<base>`), on push whole project; `--fail-on {{FAIL_ON}}` (`major` default: ask), Markdown report appended to job summary. Project not clean yet: start w/ `--fail-on unforgivable` or PR-only trigger, & say so.

## 5. CD (deployment)
- **Versions**: 1 tag per release (`vX.Y.Z`, `vX.Y.Z-pre` for pre-release; `<image>/vX.Y.Z` for image of multi-image repo), version in sources bumped w/ CHANGELOG in same commit (`git-conventions`).
- **GitHub release** (`release.yml`): on `v*` tag, notes = tag's section in `CHANGELOG.md` (`git-conventions` format: `## vX.Y.Z - date`, `## [vX.Y.Z-pre] - date`; job fails w/o it), tag w/ suffix (`vX.Y.Z-pre`, `-rc1`...) = pre-release, `{{ASSETS}}` = files to attach (binaries, `dist/*`, packages) or empty. C++ project of template already has own `release.yml` (run by `dispatch.yml` after packages, which it attaches).
- **Packages RPM/DEB** (C/C++): the `dispatch` / `build-packages` / `packages-repo` workflows of cpp_project_template
  and their `ci/packages/` (`.rpm` on Fedora, `.deb` on the oldest supported Ubuntu, Windows `mingw64-*`; stable on a
  `vX.Y.Z` tag, pre-release on `[build]` or a `vX.Y.Z-<suffix>` tag), signed, published and install-checked in the
  gh-pages repository when the project has one (GPG secrets, Pages: see `cpp-project`), else artifacts of the run.
- **Container image** (`container.yml`): docker-image pattern (version in workflow, `<image>/vX.Y.Z` tag pushed by job, `latest` + version tags, GHA cache).
- **PyPI** (`pypi.yml`): trusted publishing (project configured on pypi.org w/ this repo / workflow / environment `pypi`, no token), `dist/` version checked vs tag.
- **Docs**: `html-doc` pages on `gh-pages` branch (`actions/deploy-pages` job, or existing gh-pages workflow).
- Never publish from PR; secrets / environments / pypi.org settings listed for user, never created.

## 6. Check and hand over
`\python3 SKILL_DIR/scripts/check_workflows.py .github/workflows/*.yml` (+ `\xstyle --rtk .github` for generic rules), then list for user: workflows written, images used, secrets / variables to create, what triggers what. Commits follow `git-conventions` (`feat(ci): ...`); nothing pushed w/o request.
