---
name: readme-style
description: TsukiNi's style for README.md & Markdown docs (from his READMEs - libutils, context-forge, c2dmp-hsm, s.o.s, my_language - & concise READMEs of YetAnotherMechanicusEnjoyer) - sections & anchors of existing READMEs kept (Dependencies, Packages, Quick Setup 1 (all) / 2 (Limited), Usage, Unit tests, Workflows/Release) + optional centered badges, short Features, one Quick Setup per install channel & a closing section, advanced detail in readme/ sub-docs, GitHub callouts, tables, bash blocks, little text w/ limits by place checked by check_text.py. Use whenever writing, rewriting or reviewing a README or any Markdown doc for one of user's projects: "write the README", "fix the readme", "fais le README", "refais le readme", "ecris la doc md". GitHub wiki -> wiki-style; CHANGELOG / release notes -> git-conventions; HTML docs -> html-doc.
metadata:
  summary: 'README / Markdown docs: little text by place (checked), the usual sections kept (Dependencies, Packages, Quick Setup, Usage, Workflows), badges, Features, License, detail in readme/.'
---

# TsukiNi README / Markdown doc style

English (unless user asks other lang), direct, technical, no emoji, no marketing.
`SKILL_DIR` = dir of this file.
**Location**: `README.md` at repo root (`\git rev-parse --show-toplevel`), or current folder outside a repo; never in `docs/` unless user asks. Detail -> `readme/<subject>.md` next to it.
Templates: `templates/README.md` (app or full lib), `templates/README-lib.md` (small header-only / algorithm lib), `templates/readme/workflows.md` (sub-doc).
CHANGELOG & release descriptions: `git-conventions` skill. HTML doc: `html-doc` skill.

**Models** (measured): libutils README before AI help (branch `before-ai-help`) ~580 words, 2294 now; casm, vimcord, wayra (YetAnotherMechanicusEnjoyer) = 0-100 words prose/section & one line/install channel. Root README ~**300-600 words of prose** (code blocks & tables not counted).

## Little text (first rule, every Markdown file)
README read at a glance: what it is, how to install, how to use. Rest cut or moved to `readme/`.
- **Said once**: never what heading/table/command already says (no "This section explains...", no sentence before code block repeating it, no callout repeating a table row).
- **Only what reader acts on**: no history, rationale, plans, speculation ("not tested on X yet"), boilerplate ("Contributions are welcome..."), no list of every option when `--help` has them.
- **Commands over prose**: commented bash block, not "To build the project, run the following command...".
- **Detail one level down**: script step lists, algorithms, pseudo code, complexity, every workflow, long option/keybind lists -> `readme/<subject>.md`, linked by one line in README. Root README never copies them.
- **No filler**: `in order to` -> `to`, `allows you to build` -> `builds`, no `note that`, `simply`, `just`, `very`, `basically`, `currently`, `the following`.

Length depends on place: tight where reader scans, looser where they came to read.

|Place|Sentence|Block|
|tagline, intro under title|15 words|1-2 lines|
|table cell|-|8 words|
|list item, a feature|15 words|one line|
|callout|20 words|one idea, 2 lines|
|section paragraph (Usage, Description)|20 words|3 sentences|
|sub-doc `readme/*.md` (algorithm, steps, details)|25 words|4 sentences, 15-word cells|

|Before|After|
|This tool allows you to easily convert your images in order to use them on every platform.|Converts images for every platform.|
|To build the project, you simply need to run the following commands:|*(nothing: the bash block says it)*|
|Run the setup script directly, without cloning the repository manually. It: 1. Setup the mirror 2. Import the GPG key used to sign the packages/metadata... (+ 2 warnings, a note)|No clone needed. The script: 1. adds the mirror 2. imports its key 3. installs; one restriction callout, the errors in `readme/install.md`|

Check every MD file written/changed: `\python3 SKILL_DIR/scripts/check_text.py <files.md>` (`LONG` sentence, `PARA` paragraph, `NOTE` callout, `CELL` table cell, `ITEM` list item, `FILLER` word, `SIZE` README >600 words prose). File under `readme/` or `docs/` (or `--sub`) -> sub-doc limits. Fix each line, or keep on purpose & say why; `(generated)` line fixed in its source (ex: frontmatter).

## Structure (full project: libutils, context-forge)
Sections & anchors of existing READMEs (libutils, context-forge, READMEs of `cpp_project_template`) stay as is: README shortened section by section, never renamed/reordered.
```markdown
# <project-name>

<p align="center">                                              <- optional: release, CI, last commit, license
  <img alt="Version" src="https://img.shields.io/github/v/release/<owner>/<repo>">
  <img alt="CI" src="https://github.com/<owner>/<repo>/actions/workflows/dispatch.yml/badge.svg">
  <img alt="Last commit" src="https://img.shields.io/github/last-commit/<owner>/<repo>">
  <img alt="License" src="https://img.shields.io/github/license/<owner>/<repo>">
</p>

> [!TIP]
> Documentation [<owner>/<repo>](<doc url>) (vX.Y.Z).          <- only if an HTML/wiki doc exists

<1-2 lines: what it does; the limit or fallback only if any>

### Table of Contents
 - [Features](#features)                                       <- an application with several features only
 - [Dependencies](#dependencies)
 - [Packages](#packages)
 - [Quick Setup 1 (All)](#quick-setup---1-all)
 - [Quick Setup 2 (Limited)](#quick-setup---2-limited)
 - [Usage](#usage)
 - [Unit tests](#unit-tests)
 - [Workflows/Release](#workflowsrelease)
 - [License](#license)                                         <- or Credits / Contributors / Acknowledgements

## Features
## Dependencies
## Packages
## Quick Setup - 1 (all)
## Quick Setup - 2 (Limited)
## Usage
## Unit tests
## Workflows/Release
## License                                                     <- the closing section
```
- `# title` = repo name as is (`context-forge`, `c2dmp-hsm`, or display name `Utils`, `S.O.S`).
- Small lib (c2dmp-hsm, s.o.s): `# name`, then acronym tagline in quote w/ bold letters (`> **S**teganography **O**ptimized and **S**ecurized`), then `## Installation` w/ `####` steps (`#### Cloning the repository`, `#### Build & Installation`, `#### Include`), `## Description` (1-3 sentences + core principles as short bullets), `## Complexity` (params & results as tables), closing section (`## License`, `## Credits`...); derivation, pseudo code, long explanations -> `readme/algorithm.md`.
- ToC: `### Table of Contents`, items ` - [Name](#anchor)` (one leading space).
- Only sections that make sense for project, always this order.

## Sections content
- **Badges** (optional): one centered `<p align="center">` block under title; dependency badges stay in their table.
- **Features**: 3-6 bullets `- **Label:** a few words`; none for a lib whose Include table says it all.
- **Dependencies** (always, written as before): `> [!CAUTION]` `This project's license does not apply to the content of the dependencies used by \`<project>\`.`, then table `| Name + Link | Status | Last Update |` w/ workflow badge & `![](https://img.shields.io/github/last-commit/<owner>/<repo>)` (own repos), then `Build requirements (only needed for the [Quick Setup 1](#quick-setup---1-all)):` & `| Name | Version | Fedora (\`dnf\`) | Debian/Ubuntu (\`apt\`) |` (tools & system pkgs). Project w/o own dependency keeps section w/ requirements table only.
- **Packages**: `> [!NOTE]` `<name>-pre` is the pre-release (one line), then `| File Name | Content |`.
- **Quick Setup**: 1 section/install channel, old names kept - `1 (all)` from source -> `/usr/local`, `2 (Limited)` `setup.sh` packages -> `/usr`; other channel adds `3 (AUR)`, `4 (binaries)`...
  - **1 (all)**: subtitle quote `> Setup into \`/usr/local\``, `### Clone the repository`, `### Build & install` (or `### Install the lib`), each 1 bash block:
    ```bash
    export BUILD_DIR=build
    cmake -S . -B $BUILD_DIR
    sudo cmake --build $BUILD_DIR --target install --parallel $(nproc)
    ```
  - **2 (Limited)**: `> Setup into \`/usr\``, one `> [!WARNING]` with the restriction (`fedora-based (rpm)`, `debian-based (deb)`), what the script does in 3 short numbered steps, the `curl -fsSL ... | bash -s` command then `or with \`wget\`:` and the wget one, the table `| Argument | Effect |` (3 rows at most). The known errors (`invalid hash`), the other arguments and the details of the steps go in `readme/install.md`.
- **Usage**: one bash block w/ commented cmds aligned (`cmd   # comment`), then table of main modes/flags (full list: `--help` or `readme/usage.md`).
- **Include** (libs): `> [!WARNING]` `Everything is defined within the namespace \`x::\``, table `| Include | Content |` w/ header path & main signatures in backticks.
- **Workflows/Release**: `### Workflows` (one bullet/workflow, name in backticks + what it does in few words; >3 workflows -> table in `readme/workflows.md`), `### Pre-Release (unstable)` & `### Release (stable)` (one line each: tag `vX.Y.Z-pre` / `vX.Y.Z`, `[build]` / `[release]` keywords).
- **Closing section** (always last, few lines): `## License` (`[MIT](LICENSE)`), `## Credits` (third-party files & origin), `## Contributors` (names & links), or other fitting name (`## Acknowledgements`); several only when each has own content, ex: `## Contributors` then `## License`.

## Formatting rules
- GitHub callouts where a remark needed, one idea/callout: `> [!NOTE]` info, `> [!TIP]` shortcut/doc link, `> [!IMPORTANT]` required action, `> [!WARNING]` restriction/known issue, `> [!CAUTION]` license/danger.
- Tables for every list of items w/ attributes (pkgs, flags, includes, paths); header separator `| ---- |` sized like header; code values in backticks.
- Code blocks always w/ lang (`bash`, `cpp`, `cmake`); comments inside block over prose.
- Inline code for every path, cmd, flag, type, pkg, namespace, version.
- `**bold**` only for key concept of a sentence or feature label; no italics.
- Links: relative for repo files (`readme/install.md`), full URLs for other repos; anchors `#quick-setup---1-all` style.
- Present tense, `ex:` for examples, `->` for consequences, `Requires X` over a sentence.
