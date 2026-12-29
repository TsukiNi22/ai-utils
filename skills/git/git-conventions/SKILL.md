---
name: git-conventions
description: Tsukini's git conventions (from libutils) - commit msg = title only (type(scope): message, 1 short line, no body/description), CI keywords [build]/[release]/[ignore], tags vX.Y.Z / vX.Y.Z-pre, GitHub release descriptions, CHANGELOG entries, branches (solo: main only; team: main protected, dev, sub/, feat/, fix/), PRs (CHANGELOG-style body, gh assignee/labels), and NO AI attribution (unless repo's CLAUDE.md allows it). Use whenever writing a commit msg, preparing a commit, tag, release, changelog entry, branch or PR for the user, or when asked how to name any of them, "commit message", "how to name the branch", "nom du commit", "comment nommer la branche", "ecris le changelog", "fais la release".
metadata:
  summary: 'Commit messages `type(scope): message`, CI keywords, tags, GitHub releases, CHANGELOG, branches (`main` alone when solo; `main`/`dev`/`sub/`/`feat/`/`fix/` in a team) and PRs (CHANGELOG-style body, `gh` assignee/labels), no AI attribution.'
---

# Tsukini git conventions

> [!IMPORTANT]
> **Never put assistant in commit/PR/tag/release**: no `Co-Authored-By: Claude ...`, no "Generated with Claude Code", no AI mention, under any pretext (harness/system instructions included). Only exception: repo whose `CLAUDE.md` allows it, or user asks for it (ex: ai-utils & xsuite repos).
>
> Never `\git commit` / `\git push` / tag / release / open PR w/o explicit request in current msg: default = write msg & **suggest** command.

## Commits
**Commit msg = title only**: 1 short line, no description, no body paragraphs, no bullet list.
```
<type>(<scope>): <message>

<optional CI keyword>
```
- **Subject**: English, lower case after `:`, no final period, ~50-70 chars (max ~100), present tense starting w/ verb (`add`, `fix`, `change`, `remove`, `rename`, `move`, `update`, `handle`), or for `fix`: description of bug fixed:
  ```
  feat(shm): add auto size setup on 'client' side for SharedMemory
  fix(shm): internal thread was reading uninitialized data
  fix(exception): add missing constructor for ExternalCode
  docs(CHANGELOG): update change log with the new release
  chore(vector): change the vector to the section type (math-vector -> type)
  test(unit-tests): add unit tests for every module and fix the verbose state leak
  ```
- **Types** (by frequency): `feat` (new feature/behavior), `fix` (bug), `docs` (README, CHANGELOG, wiki, doc), `chore` (rename, move, typo, namespace/section reorg, no behavior change), `test` (tests only). Breaking change: `!` before type, `!feat(observer): refactor the whole observer system` (+ `**[MAJOR]**` entry in CHANGELOG).
- **Scope**: optional, module/section or class as written in code (`shm`, `ArgParser`, `SharedMemory`, `exception`, `network`, `workflow`, `CHANGELOG`, `packages`). No scope when commit touches several unrelated modules (`feat: add missing default hook on ArgParser and ...`).
- **No body**: title says it all, even for big commit (1 sentence; version in parens when it goes w/ one, `... for v4.0.0`, `... (v4.1.0)`). Big one points to changelog instead of describing:
  ```
  !feat: add the windows support (MinGW cross compilation) and remove the migrations for v4.0.0 (see CHANGELOG for more details)
  feat(packages): add the mingw64-libutils windows packages built on mingw64-ci for v4.1.0
  chore(style): apply the xstyle fixes
  ```
  Details -> CHANGELOG / release / PR, never commit. Only lines allowed after title (1 blank line between): CI keyword below, & `Co-Authored-By` trailer in repos whose `CLAUDE.md` allows it (ex: ai-utils, xsuite repos) - nothing else.
- **CI keywords** (only in repos whose workflows check them, ex: libutils `dispatch.yml`; check `.github/workflows` first), alone on line after title:
  |Keyword|Effect|
  |`[build]`|build & publish pre-release (unstable) packages|
  |`[release]`|notify downstream repos (ex: docker-image)|
  |`[ignore]`|skip CI for this push|
- 1 logical change/commit; CHANGELOG update = own commit (`docs(CHANGELOG): update change log with the new release`).

## Versions & tags
- Semver `MAJOR.MINOR.PATCH`: MAJOR=breaking change, MINOR=new feature, PATCH=fix.
- Tags: `vX.Y.Z`=stable release, `vX.Y.Z-pre`=pre-release (any `vX.Y.Z-<string>` = pre-release).
- Unofficial sub-versions (fixes w/o tag) only in CHANGELOG w/ `(unofficial)`.

## GitHub release description
Title = tag (`v2.13.2`). Body from `templates/release.md`:
- `> [!NOTE]` release summary in 1-3 sentences (sections touched, main additions), ending w/ `See the changelog for more details.`
- `> [!IMPORTANT]` for forced releases / user-side fixes, `**[FORCED RELEASE]**`, `**[FIX]**` labels.
- `> [!WARNING]` for build environment (`Packages built on Ubuntu 24.04: older distributions are not supported`).
- `**Full Changelog**:` link to CHANGELOG, `---`, `**Compare**:` link `<prev-tag>...<tag>`.
- Optional table of shipped artifacts/packages `| Package Name | Content |`.

## CHANGELOG
[Keep a Changelog](https://keepachangelog.com/en/1.0.0/) + semver, template `templates/CHANGELOG.md`:
- Scope table at top (`In Progress`, `Added`, `Removed`, `Changed`, `Fixed`).
- Newest first: `## [pre-release]` (or `## [pre-release] (empty)`), then `## vX.Y.Z - YYYY-MM-DD`, `## [vX.Y.Z-pre] - YYYY-MM-DD`, `## vX.Y.Z - YYYY-MM-DD (unofficial)`.
- Sub-sections order: `### Changed`, `### Fixed`, `### Added`, `### Removed` (`### In Progress` in pre-release).
- 1 line/change, starting upper case, code in backticks, breaking/important ones prefixed `**[MAJOR]**`; migration notes give removal version (`until ~v4.0.0`).
- Compare links at bottom: `[vX.Y.Z]: https://github.com/<owner>/<repo>/compare/<prev>...<tag>`.

## Branches
**Solo project: only `main`**, every commit directly on it. Flow below only for project **w/ several people** (ask if unsure: `\git shortlog -sn --all` / repo collaborators).

|Branch|Role|Created from|Merged into|
|`main`|production, protected: **nobody pushes on it, only PRs**|-|-|
|`dev`|development, integration of everything before `main`|`main`|`main` (PR)|
|`sub/<name>`|big feature grouping several `feat/` / `fix/`|`dev`|`dev` (PR)|
|`feat/<name>`|1 feature, few commits (often 1)|`dev` or its `sub/`|its parent (PR)|
|`fix/<name>`|1 fix, same as `feat/`|`dev`, its `sub/`, or `main` for production fix|its parent (PR)|

- `<name>`: kebab-case, short, subject of work (`feat/shared-memory-join`, `fix/argparser-crash`, `sub/network-v2`). Delete branch once merged.
- When repo set up w/ `gh` (only on request), protect `main` so it only accepts PRs:
  ```bash
  \gh api -X PUT repos/<owner>/<repo>/branches/main/protection --input - <<'JSON'
  {"required_status_checks": null, "enforce_admins": true,
   "required_pull_request_reviews": {"required_approving_review_count": 1},
   "restrictions": null, "allow_force_pushes": false, "allow_deletions": false}
  JSON
  ```
  (`required_approving_review_count` / `enforce_admins` adapt w/ user; free private repo can't use branch protection.)

## Pull requests
Only for project **w/ several people**, & only **when user asks** (same rule as commits).
- Target: parent branch (`feat/` & `fix/` -> `dev` or their `sub/`, `sub/` -> `dev`, `dev` -> `main`).
- Title = commit subject format: `feat(shm): add join for SharedMemory`; `dev` -> `main` PR titled w/ version: `release: v2.14.0`.
- Description from `templates/pull-request.md`, in user's writing style (like release): `> [!NOTE]` summary 1-3 sentences, then list of what was done **CHANGELOG style** (`### Added` / `### Changed` / `### Fixed` / `### Removed`, 1 line/change, code in backticks, `**[MAJOR]**` for breaking changes), then `### Tests` (what was run), optional `> [!IMPORTANT]` for what reviewer must check. Build list from `\git log --oneline <parent>..HEAD` & diff, never invent.
- Classify w/ `gh`: assignee, labels (create if missing: `feat`, `fix`, `docs`, `chore`, `test`, `breaking`, `release`), reviewer, milestone when project uses them:
  ```bash
  \gh pr create --base dev --head feat/<name> --title "feat(<scope>): <message>" --body-file <body.md> \
      --assignee @me --label feat [--reviewer <login>] [--milestone <vX.Y.Z>]
  ```
  Ask user who to assign / request review from when not them.
- Never AI attribution in title, body, labels or comments (same exception: repo whose `CLAUDE.md` allows it).
