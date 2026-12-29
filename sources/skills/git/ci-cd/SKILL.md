---
name: ci-cd
description: CI and CD of a GitHub repository in Tsukini's way - the CI (build check, unit tests, xstyle style check, coverage) and the CD (GitHub releases from the CHANGELOG, RPM/DEB packages and their gh-pages repository, ghcr.io images, PyPI, docs, dispatch), always asking first what to run; jobs in the user's Docker images (ghcr.io/tsukini22) or else the smallest official image, his conventions (names, vars.RUNNER, ccache, dispatch keywords), and a tool missing in one of his images added to the docker-image repository (Dockerfile, version, CHANGELOG, README), the commit asked first. Used by cpp-project / python-project for a GitHub repository. Use whenever the user wants a CI, a CD, a release / publication pipeline, a GitHub workflow / action, or to change one: "add a CI", "set up the workflows", "fais la CI", "ajoute un workflow", "la CD pour les releases", "met en place la ci/cd".
metadata:
  summary: 'CI **and CD** of a GitHub repository: always asks what to run (build, tests, xstyle style check, coverage / GitHub release from the CHANGELOG, RPM/DEB packages, container image, PyPI, docs, dispatch), my Docker images first (`ghcr.io/tsukini22/*`) or the smallest official one, my conventions, a missing tool added to the docker-image repository with a local commit. Used by `cpp-project` / `python-project` on GitHub repositories.'
---

# CI / CD

`SKILL_DIR` = the directory of this file. Templates: CI `templates/style.yml` (xstyle), `templates/python.yml` (pytest);
CD `templates/release.yml` (GitHub release from the CHANGELOG section of the tag), `templates/pypi.yml` (trusted
publishing), `templates/container.yml` (image on ghcr.io, docker-image way), `templates/dispatch-repository.yml`
(repository_dispatch to another repository); the C/C++ build / tests / packages / dispatch / release / docs workflows are
those of **cpp_project_template** (`.github/workflows/` + `ci/packages/` of a project made by `cpp-project`, already there; for another
C++ project: copied from the local clone `~/personal_delivery/cpp/cpp_project_template` or its GitHub repository, then
`template` / `TEMPLATE_` / `Core` renamed and the `# Don't run on template repository` condition removed, like its
`setup.sh`; section 5 of `cpp-project` says what each one does).

**Called by the project setup skills** (`cpp-project`, `python-project`) when the project is a GitHub repository
(`\git remote -v` shows `github.com`, or the user creates it with `\gh repo create`): they hand over the CI/CD step here.
Check: `\python3 SKILL_DIR/scripts/check_workflows.py [files]` (YAML, actionlint when installed, the conventions below).

## 1. Ask first, always (questions popup, French)
Even when the request looks clear, confirm what the CI/CD must do (multiSelect), with the project's obvious choices
pre-selected in the description, in the questions popup (`interactive-questions`, the sizes of its tool):
the CI is one question, the CD two (publication: Release · Packages · Image · PyPI; then Docs · Dispatch · none):
- CI: **Build** (compile check, executables present) · **Tests unitaires** · **Style (xstyle)** · **Coverage**
- CD: **Release** GitHub sur tag (notes = section du CHANGELOG) · **Packages** RPM/DEB (+ gh-pages repository) ·
  **Image** de conteneur (ghcr.io) · **PyPI** (Python) · **Docs** (html-doc on gh-pages) · **Dispatch** vers d'autres
  repos (which repository, which event: `repository_dispatch` type)
Then, in the fourth question (or a second call) when not obvious: **déclencheurs** (push main, pull requests, tags `v*`, manual
`workflow_dispatch`, commit keywords `[build]` / `[release]` / `[ignore]` of `git-conventions`) and **runner**
(`${{ vars.RUNNER }}`, the self-hosted runner of the user: default; `ubuntu-latest` only if asked).

## 2. Images: the user's first, else the smallest that fits
Read the current list and versions in the docker-image repository (`~/personal_delivery/other/docker-image`, else
`\gh repo clone TsukiNi22/docker-image`): `README.md` (tools table), `*.Dockerfile`, `CHANGELOG.md`.
| Need | Image |
|---|---|
| C / C++ build (clang, cmake, ccache, libutils + debug/asan, openssl, python3, xstyle) | `ghcr.io/tsukini22/ci:latest` |
| C / C++ unit tests (ci + GTest / GMock) | `ghcr.io/tsukini22/unit-tests:latest` |
| C / C++ Windows build (MinGW-w64 cross compilation, `mingw64-libutils`, `CMAKE_TOOLCHAIN_FILE` set) | `ghcr.io/tsukini22/mingw64-ci:latest` |
| C / C++ Windows unit tests (mingw64-ci + GTest, `ctest` runs the `.exe` under `wine`) | `ghcr.io/tsukini22/mingw64-unit-tests:latest` |
| RPM / DEB packages, signatures, repositories | `ghcr.io/tsukini22/package:latest` |
| git / curl only (dispatch, tags, API calls) | `ghcr.io/tsukini22/git:latest` |
| style check (xstyle) | `ghcr.io/tsukini22/ci:latest` (xstyle from ci v2.1.0) |
| Python | `python:<version>-slim` (pip included); `-alpine` only without compiled wheels |
| Rust | `rust:<version>-slim` |
| Node / web | `node:lts-alpine` |
| anything else | the official `-slim` / `-alpine` image of the tool, or no container at all for pure `gh` / `curl` steps |
Pinned version (`ci:v2.1.0`) instead of `latest` only if the user asks for reproducible builds.

### A tool is missing in one of the user's images
Propose (questions popup) to add it to the image instead of installing it in every run. If yes, in the docker-image
repository:
1. the `*.Dockerfile`: the package in the matching commented group of `\dnf install` (or a build block like xstyle's
   in `ci.Dockerfile`), `\dnf clean all` kept last;
2. the version: `VERSION` of `.github/workflows/build-image-<image>.yml` (minor for an added tool, patch for a fix,
   major for a base change);
3. `CHANGELOG.md`: `## [<image>:vX.Y.Z] - <date>` with `### Added` / `### Fixed` / `### Changed` under
   `[<image>:Unreleased]`, and the link line `[<image>:vX.Y.Z]: .../commits/<image>/vX.Y.Z/<image>.Dockerfile`;
4. `README.md`: the tools table;
5. ask (questions popup): **a local commit** like the other commits of that repository (`feat(ci-image): add <tool>
   ...`, `fix(package): ...`, no AI attribution unless its `CLAUDE.md` allows it) or the change **left uncommitted**
   with the commit command to run; **never pushed** either way: tell the user to push (the push builds and publishes
   the image). Optionally build it locally first: `\podman build -f <image>.Dockerfile -t test .`.

## 3. Conventions (from the user's workflows)
- `name:` `<Name> - <Kind>` / `<Name> (CI)` / `(CD)` / `(CI/CD)` (`CI - Executables`, `Unit Tests - Libraries (CI)`,
  `Dispatch (CI/CD)`, `Build Image - CI`); file names `kebab-case.yml`.
- Every job: `runs-on: ${{ vars.RUNNER }}`, `defaults: run: shell: bash`, `container: image: ...`.
- `actions/checkout@v5` with `fetch-depth: 1` (0 when the history / a base branch is needed), `actions/cache@v5` for
  ccache (`/github/home/.cache/ccache`, key `hashFiles('**/*.cpp', '**/*.hpp', 'cmake/config/exceptions/**/*.json',
  'CMakeLists.txt')`: the generated exception header changes with the JSON) then `ccache -s`.
- Every multi-line `run:` starts with `set -euo pipefail` (`set -e` at least), named steps, `timeout-minutes` on builds
  and tests, errors as annotations `echo "::error title=<Title>,file=<file>::<message>"` (no space after `,`, `::` before
  the message: checked), `✓ <thing> ok` on success.
- Lint: `lint.yml` (cpp_project_template, libutils) on every push of `main`: `shellcheck -S warning` on
  `\git ls-files '*.sh' '.githooks/*'`, `actionlint -shellcheck= -pyflakes=`, `\xstyle -F major`; a tool that cannot be
  installed is a `::warning`, an issue found an error. Fits any repository (copy it, adapt the `-e` exclusions).
- C / C++ unit tests twice: Debug, then `-DCMAKE_BUILD_TYPE=Asan` in `build-asan/`; the leaks made on purpose in
  `tests/lsan.supp` (`ENVIRONMENT "LSAN_OPTIONS=suppressions=..."` on the tests), the tests that cannot run under ASan
  skipped (GPU drivers not instrumented, a failing `operator new`).
- Distribution versions (Fedora, Debian, Ubuntu) are never written by hand in a workflow, folder or list: a `plan` job
  computes them at run time (`ci/packages/releases.py` of cpp_project_template: build image, repository folders, install
  matrix), a weekly `schedule` picks up a new release without a tag, and each package is stored once
  (`fedora/x86_64/` pool, `fedora/<ver>/x86_64/repodata/` only; one apt suite `stable`).
- Packages: a tag whose version is not `project(... VERSION X.Y.Z)` is refused before the build; a push on `gh-pages`
  (docs, packages, manual pushes share it) is retried: `\git pull --rebase origin gh-pages`, 5 attempts.
- `dispatch.yml` ignores the pushes changing only `*.md`, `*.txt` or `docs/**` (`paths-ignore`): `docs.yml` publishes
  `docs/` on `gh-pages` (without its sources, ex: `docs/site/`).
- Dispatch chain: `dispatch.yml` decides (`[build]` -> pre-release packages, tag `vX.Y.Z` -> stable, `[ignore]` ->
  nothing) and triggers the other workflows with `workflow_dispatch` through the API (`curl` + `secrets.GITHUB_TOKEN`);
  another repository: `repository_dispatch` with `secrets.GIT_TOKEN` (`templates/dispatch-repository.yml`, the
  receiving workflow listens with `on: repository_dispatch: types: [<event>]`, like `build-image-ci.yml` with
  `libutils-released`).
- A job of the chain that runs with `always()` (a downstream notification after `notify-build-packages`) also needs
  `notify-unit-tests` and `needs.notify-unit-tests.result == 'success'`: failed tests skip the packages job, and a
  `skipped` packages job is accepted (a `[release]` commit without packages), so without it the downstream repository
  is notified of a version that was never built.
- Windows unit tests under `wine`: `\ctest --repeat until-pass:2` (a test can hang on exit while wine starts / stops its
  server for the parallel processes), `timeout-minutes: 8`.
- Secrets / variables are never created by the skill: list them for the user (`\gh variable set RUNNER --body ...`,
  `\gh secret set GIT_TOKEN`, GPG secrets of the packages: see `cpp-project`).

## 4. Style check (xstyle)
`templates/style.yml`: on a pull request only the lines it changes (`--diff-ref origin/<base>`), on a push the whole
project; `--fail-on {{FAIL_ON}}` (`major` by default: ask), the Markdown report appended to the job summary. A project
that is not clean yet: start with `--fail-on unforgivable` or the PR-only trigger, and say so.

## 5. CD (deployment)
- **Versions**: one tag per release (`vX.Y.Z`, `vX.Y.Z-pre` for a pre-release; `<image>/vX.Y.Z` for an image of a
  multi-image repository), the version in the sources bumped with the CHANGELOG in the same commit (`git-conventions`).
- **GitHub release** (`release.yml`): on a `v*` tag, the notes are the section of the tag in `CHANGELOG.md` (the
  `git-conventions` format: `## vX.Y.Z - date`, `## [vX.Y.Z-pre] - date`; the job fails without it), a tag with a suffix
  (`vX.Y.Z-pre`, `-rc1`...) is a pre-release, `{{ASSETS}}` = files to attach (binaries, `dist/*`, packages) or empty.
  A C++ project of the template already has its own `release.yml` (run by `dispatch.yml` after the packages, which it
  attaches).
- **Packages RPM/DEB** (C/C++): the `dispatch` / `build-packages` / `packages-repo` workflows of cpp_project_template
  and their `ci/packages/` (`.rpm` on Fedora, `.deb` on the oldest supported Ubuntu, Windows `mingw64-*`; stable on a
  `vX.Y.Z` tag, pre-release on `[build]` or a `vX.Y.Z-<suffix>` tag), signed, published and install-checked in the
  gh-pages repository when the project has one (GPG secrets, Pages: see `cpp-project`), else artifacts of the run.
- **Container image** (`container.yml`): the docker-image pattern (version in the workflow, `<image>/vX.Y.Z` tag pushed by
  the job, `latest` + version tags, GHA cache).
- **PyPI** (`pypi.yml`): trusted publishing (the project configured on pypi.org with this repository / workflow /
  environment `pypi`, no token), the version of `dist/` checked against the tag.
- **Docs**: `html-doc` pages on the `gh-pages` branch (an `actions/deploy-pages` job, or the existing gh-pages workflow).
- Never publish from a pull request; secrets / environments / pypi.org settings are listed for the user, never created.

## 6. Check and hand over
`\python3 SKILL_DIR/scripts/check_workflows.py .github/workflows/*.yml` (+ `\xstyle --rtk .github` for the generic rules), then
list for the user: the workflows written, the images used, the secrets / variables to create, what triggers what.
Commits follow `git-conventions` (`feat(ci): ...`); nothing is pushed without a request.
