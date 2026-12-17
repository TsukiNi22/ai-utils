---
name: docs-update
description: Bring all docs & distribution text of a project up to date w/ changes made (& latest version) - README, CHANGELOG, docs/ HTML site & project graph, gh-pages branch, GitHub wiki, packages / manifests / version numbers, setup / install scripts, --help & usage texts, completions, man pages, examples, templates, marketplace / plugin lists, CI docs, license year - by finding every place changes touch, not only obvious ones. Use whenever user asks to update / refresh / synchronize docs: "update the docs", "sync the README", "mets à jour toute la doc / le README / le changelog / le site / le wiki / les packages / le script d'install", "met a jour la doc", after a feature, fix, release or version bump.
metadata:
  summary: 'Brings every piece of documentation up to date after changes or a new version: README, CHANGELOG, HTML docs and graph, `gh-pages`, wiki, packages / manifests / version numbers, setup and install scripts, `--help` texts, completions, marketplace and skill lists, claude.ai bundles - finds every place the change is written, takes the newest version from the code, verifies against the code (`scripts/inventory.sh`), commits nothing on its own.'
---

# Update all the documentation

Goal: after changes, **nothing describing project is stale** - docs, site, wiki, packages, install scripts, version strings. Think of every place project is described, not only README.

## 1. Baseline: what changed
Find what docs must catch up w/, in order:
1. What user says changed (request, conversation).
2. Pending diff (`\git status`, `\git diff HEAD`) + commits since **last docs update** or last release: `\git describe --tags --abbrev=0`, `\git log <tag>..HEAD --oneline`, `\git log -1 --format=%H -- README.md CHANGELOG.md docs`.
3. **Latest version**: source of truth = code (`project(... VERSION x.y.z)`, `pyproject.toml`, `package.json`, `Cargo.toml`, `reference/VERSION.md` of a skill (`libutils`), last tag, a `version` constant). Take newest found; report any disagreement between them. Dependency documented from upstream (ex: libutils) -> take its latest release (`libutils` skill: `scripts/update.sh`).

Run `scripts/inventory.sh [repo]` for first pass: lists existing doc surfaces, versions found, dead links in Markdown, what's not committed yet.

## 2. Inventory every surface that exists
Check each; skip what project lacks. Don't stop at first hit.

|Surface|What to update|Skill|
|`README.md` (+ sub-READMEs of tools / modules)|features, tables, command lists, install, usage, layout tree, badges, versions, links|`readme-style`|
|`CHANGELOG.md`|new entry for changes / version (own commit)|`git-conventions`|
|Release notes, tag text|next release body (not published w/o request)|`git-conventions`|
|`docs/` HTML (user guide, technical doc, project graph)|pages, summaries, numbered cards, graph data regenerated, EN/FR texts, theme|`html-doc` (+ `html-style`)|
|`gh-pages` branch / site / packages repo|published copy of docs, graph, repo metadata, packages index (worktree or clone, see below)|`html-doc`, `cpp-project`|
|GitHub wiki (`<repo>.wiki.git`)|Home version stamp, sidebar, section pages, member tables|`wiki-style`|
|Packages & manifests|version in `CMakeLists.txt`, CPack / spec / control, `pyproject.toml`, `package.json`, `Cargo.toml`, plugin / marketplace JSON (names, descriptions, skill lists), Dockerfile labels|`cmake-style`, `python-project`|
|Setup / install / update scripts|usage header, command & option lists, installable items list, URLs, default versions, uninstall paths|`coding-style`|
|`--help` / usage text, man pages, shell completions|every option & command existing now|style skill of the language|
|Examples, templates, `reference/` files, skill & router tables|outdated names, removed options, new items|skill's own rules|
|CI / CD docs & workflow comments|job names, keywords, images, versions|`ci-cd`|
|`LICENSE` / notices|year, holder, third-party notices after dependency change|`license`, `audit-deps`|
|Doxygen / docstrings / code comments describing changed behavior|stale ones only|`comments`|
|claude.ai bundles, generated archives, exported files|rebuilt from sources (never hand-edited)|project's build script|

## 3. Update
- Per change ask "where else is this written?": `\grep -rn` old name, option, path, version & count (ex: "9 routers", a skills list) over whole repo, wiki & `gh-pages`.
- **Check every name / command / option / API vs code** before writing it; mark planned vs implemented.
- Same list in several places (README table, layout tree, plugin table, router tables, marketplace JSON, setup script header, claude.ai README): change all in one pass so they stay identical.
- Generated files -> regenerate w/ their generator (graph, archives, reference from a commit), not edit.
- Follow style skill of each surface; texts in English unless project's docs aren't. Little text: a change adds a line, not a paragraph; `\python3 <readme-style>/scripts/check_text.py` on every changed Markdown file.
- `gh-pages` & wiki = other branches / repos: use `\git worktree add` or temp clone, edit there, then remove worktree / clone & return to original branch; leave result **uncommitted** unless user asked for commits (then `git-commit` per repo).
- No version bump, tag, release or publication on own: if docs version must move, say which files & to what; do it only when asked.

## 4. Verify
- Re-run `scripts/inventory.sh`: no dead link, versions identical everywhere.
- Anchors & tables (`wiki-style` has `check_wiki.py`; `html-style` has `check_style.py`, also checks HTML responsive rules).
- Commands written in docs actually run (`--help`, install in scratch prefix when cheap).
- Scripts / builds reading docs' lists still work (ex: rebuild archives, `./setup.sh list`).

## 5. Report
List per surface what changed (path, one line), what was checked & found current, what couldn't be done (private wiki, no network, version decision) & commit command to suggest (`git-commit`). Written summary of wide pass -> `report` only when user wants a file.
