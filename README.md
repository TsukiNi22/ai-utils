# ai-utils

> [!TIP]
> [Graph explorer](https://tsukini22.github.io/ai-utils/): the project graph of any public GitHub / GitLab repository,
> in the browser.

[Claude Code skills](https://docs.claude.com/en/docs/claude-code/skills) built from my own projects and habits: each
one teaches the assistant how I work (code style, file layout, tooling), so that what it writes looks like my code.
One installer, [`setup.sh`](setup.sh), for the skills and the global [context](#context).

<!-- generated:counts -->
**76 skills** in 14 categories and **9 routers**.
<!-- /generated:counts -->

### Table of Contents
 - [Quick Setup - 1 (without cloning)](#quick-setup---1-without-cloning)
 - [Quick Setup - 2 (from a clone)](#quick-setup---2-from-a-clone)
 - [Usage](#usage)
 - [Routers](#routers)
 - [Skills](#skills)
 - [Code mode](#code-mode)
 - [Context](#context)
 - [Layout](#layout)

## Quick Setup - 1 (without cloning)
> Clones (or updates) the repository into `~/.local/share/tsukini-skills`, then links everything from there

```bash
curl -fsSL https://raw.githubusercontent.com/TsukiNi22/ai-utils/main/setup.sh | bash -s -- install
```

or with `wget`:

```bash
wget -qO- https://raw.githubusercontent.com/TsukiNi22/ai-utils/main/setup.sh | bash -s -- install
```

> [!NOTE]
> Requires `git` and `bash`. `install` alone takes everything; replace it, or add names after it, to choose:
>
> | After `bash -s --` | Effect |
> |---|---|
> | `list` | what is available: categories, skills, context (nothing installed) |
> | `install cpp-class git` | only these skills (+ the skills they require) |
> | `install cpp/ docs/` | whole categories (`@cpp` works too) |
> | `install skills` / `install context` | one kind only: every skill, the global context |
> | `install skills context` | kinds and names mix |
> | `status`, `update`, `doctor --fix`, `remove` | the other commands, the same as from a clone (next part) |

## Quick Setup - 2 (from a clone)

```bash
git clone git@github.com:TsukiNi22/ai-utils.git
cd ai-utils
./setup.sh install              # every skill (symlinks in ~/.claude/skills) and the context
```

```bash
./setup.sh list                 # what is available: categories, skills, context
./setup.sh status               # what is installed
./setup.sh install cpp-class    # one skill, and the skills it requires
./setup.sh install cpp/ docs/   # whole categories
./setup.sh update               # pull the last version, repair the links
./setup.sh doctor --fix         # repair the installed skills (moved, removed, missing requirements)
./setup.sh remove               # remove everything this repository installed
```

> [!TIP]
> Every command and option, the plugin marketplace (no `setup.sh`: another machine, Claude Code on the web) and
> claude.ai: [`INSTALL.md`](INSTALL.md).

## Usage
Once installed, a skill is used **automatically** when the request matches it, or explicitly with `/<skill>`.

| I want to... | Ask or run |
|---|---|
| set up a whole new project (C++, Python, other) | `/setup-project` |
| add C++ classes / files | *"create a `Timer` class in `utils::system`"* (`cpp-class`) |
| write in my style, check the style | *"rewrite `install.sh` in my style"*, `/style` |
| add unit tests | *"set up the unit tests of this project"* (`cpp-tests`, `tests`) |
| commit the pending changes | *"commit the changes"* (`git-commit`) |
| a CI / CD workflow | *"add a CI with the tests and xstyle"* (`ci-cd`) |
| audit a project (bugs, security, quality, dependencies) | `/audit` |
| document a project (README, wiki, HTML docs, a site) | `/doc` |
| update every doc after a change | *"update all the docs"* (`docs-update`) |
| a PDF report, a presentation | *"make a PDF report of ..."* (`report`), *"make slides on ..."* (`presentation`) |
| keep one way of working for the whole chat | `/work-method` (plan first, TDD, one task at a time, every task then global checks, or your own) |
| plan and shoot a video | `/video-method` (classic, short, interview, tutorial, documentary, trailer, animation, AI video: steps and documents) |
| be asked the doubts first, get ideas | `/clarify`, `/ideation` |
| a full spec or idea document (a GDD) | `/better-clarify`, `/better-ideation` |
| review finished work again until nothing is wrong | `/repeat-until-perfect` (your own work or a child session's) |
| have a list extended, not taken as complete | `/ect`, anywhere in the prompt |
| say thank you | `/thank`, or a plain *"merci"* |
| stop cleanly now, resume later | `/pause`, then *"continue"* (`continue-work`) |
| hand the work to another session | *"export the session"* (`export`) |
| link sessions on two computers (files, requests) | `/session-link` (host on one, join on the other) |
| follow a session from Discord, Telegram, the phone (ntfy), Slack, a file, an API or a port | `/session-log <url or path...>`, `/session-log stop` |
| use my audio / image / video / 3D / VFX tools | `/setup-studio` once (scans, fills the gaps, generates `/studio`), then `/studio` |
| see what a game idea (or a product, a place, a landscape) would look like | `/gameplay-mockups <the idea>` (~10 fake screenshots or renders in the chosen look and a brief) |
| free disk space | *"clean my computer"* (`computer-clean`) |
| erase a file or a secret for good, traces included | *"efface ~/old/keys sans laisser de trace"* (`erase`) |
| keep the RAM / swap safe during heavy jobs | *"fais gaffe à la mémoire"* (`memory-guard`) |
| a long render / generation resumable after a crash | *"render it en slicing"* (`sliced-work`) |
| spend fewer tokens on MCP servers (many calls, a loop, a big result) | `/code-mode` (this session), `/code-mode setup` (a project, the computer, Claude Desktop) |

## Routers
Invoked by hand, they read the request, the project and the language, then load the right skills by themselves.
`/dev` is enough most of the time.

<!-- generated:routers -->
| Router | What it does |
|---|---|
| [`/dev`](skills/routers/dev/SKILL.md) | Global development entry point: looks at the request, the project and the language, then loads the right skills of every category (and the other routers). |
| <img src="skills/studio/setup-studio/assets/logo.png" alt="" width="20"> [`/studio`](skills/studio/README.md) | Creative work (audio, image, video, 3D, simulation / VFX / rendering) with the tools of the computer: generated on each computer by `setup-studio`, it loads the studio skill of every domain the request touches (which tool, where, how, why). |
| <img src="skills/code-mode/code-mode/assets/logo.png" alt="" width="20"> [`/code-mode`](skills/code-mode/README.md) | The local MCP servers driven by code: one Python script calls the tools and only what it prints enters the context (-50 to -90% tokens on batches, chains and big results); `/code-mode` for this session, `/code-mode setup` for a project, the whole computer or Claude Desktop. |
| [`/audit`](skills/routers/audit/SKILL.md) | Asks which audits to run (checklist: `audit-bugs`, `audit-security`, `audit-quality`, `audit-deps`, `legal-check`, `coverage`, `benchmark`; coverage and benchmark checked and run automatically) and the report format, runs them and writes a summary report in `audit/`. |
| [`/cpp`](skills/routers/cpp/SKILL.md) | Loads `cpp-project`, `cpp-class`, `cpp-style`, `cpp-comments`, `cmake-style`, `cpp-tests`, `audit-bugs`, `audit-quality`, `libutils`, `libutils-exception`, `libutils-install`, `libutils-setup`, `coverage`, `benchmark`, `ci-cd`. |
| [`/doc`](skills/routers/doc/SKILL.md) | Loads `readme-style`, `html-doc`, `html-style`, `explain-doc`, `protocol-doc`, `better-html-doc`, `better-html-style`, `better-explain-doc`, `better-protocol-doc`, `xsuite-style`, `report`, `docs-update`, `git-conventions` (CHANGELOG), `comments`, `cpp-comments`. |
| [`/git`](skills/routers/git/SKILL.md) | Loads `git-conventions`, `git-commit`, `ci-cd`, `pre-commit`. |
| [`/legal`](skills/routers/legal/SKILL.md) | Loads `license`, `audit-deps`, `legal-check`, `legal-setup`. |
| [`/python`](skills/routers/python/SKILL.md) | Loads `python-project`, `python-class`, `python-style`, `python-comments`, `tests`, `ci-cd`, `benchmark`. |
| [`/setup-project`](skills/routers/setup-project/SKILL.md) | A whole new project in order: architecture (`cpp-project` / `python-project` / `coding-style`), base unit tests (`cpp-tests` / `tests`), `license`, `git-conventions` + `pre-commit`, `ci-cd`, `readme-style`, then a quick architecture audit. |
| [`/style`](skills/routers/style/SKILL.md) | Loads `cpp-style`, `python-style`, `python-comments`, `coding-style`, `cpp-comments`, `comments`, `cmake-style` (by file type), `audit-quality`. |
<!-- /generated:routers -->

## Skills
One folder per category in [`skills/`](skills/README.md); the README of each category has the detailed table (what
each skill does, what it installs with it) and examples. The style is checked by
[`xstyle`](https://github.com/TsukiNi22/xstyle) (`sudo dnf install xstyle` from [my-universe](https://tsukini22.github.io/my-universe/)).

<!-- generated:categories -->
| Category | What it covers | Skills |
|---|---|---|
| [C++](skills/cpp/README.md) | Project setup, classes / architecture, style, comments, CMake | `cmake-style`, `cpp-class`, `cpp-comments`, `cpp-project`, `cpp-style` |
| [Python](skills/python/README.md) | Project setup, files / classes scaffolding, style and comments | `python-class`, `python-comments`, `python-project`, `python-style` |
| [libutils](skills/libutils/README.md) | API reference, exceptions, install / update, setup in a project | `libutils`, `libutils-exception`, `libutils-install`, `libutils-setup` |
| [Tests](skills/tests/README.md) | GoogleTest (C++), the other frameworks, coverage | `coverage`, `cpp-tests`, `tests` |
| [Style](skills/style/README.md) | Code style and comments for the other languages | `coding-style`, `comments` |
| [Documentation](skills/docs/README.md) | README, GitHub wiki, uniform HTML docs with the project graph, HTML style, explanation pages (simple + technical), protocol / wire format docs, Markdown / PDF reports, every doc / site / package updated after changes, documentation sites with search in the xcluster style | `better-explain-doc`, `better-html-doc`, `better-html-style`, `better-protocol-doc`, `docs-update`, `explain-doc`, `html-doc`, `html-style`, `protocol-doc`, `readme-style`, `report`, `wiki-style` |
| [Git](skills/git/README.md) | Git conventions and local commit of the pending diff (commits, branches, pull requests, changelog), the pre-commit hooks and the CI/CD workflows | `ci-cd`, `git-commit`, `git-conventions`, `pre-commit` |
| [Audit](skills/audit/README.md) | Bugs / UB, security (passes fixing every flaw until a clean one), quality, dependencies (licenses, vulnerabilities), benchmark / profiling | `audit-bugs`, `audit-deps`, `audit-quality`, `audit-security`, `benchmark` |
| [Legal](skills/legal/README.md) | Its license, and the compliance check and setup - GDPR / RGPD, cookies, legal notice, terms, consumer law, accessibility (RGAA, EAA), language, licenses and credits, mandatory mentions, DSA, AI Act, CRA, NIS2, Data Act - global or web | `legal-check`, `legal-setup`, `license` |
| [UX](skills/ux/README.md) | Several languages (multilingual-project, multilingual-website) and visual modes light / dark / system / high contrast (color-modes-project, color-modes-website), and the xsuite look for any target (xsuite-style) | `color-modes-project`, `color-modes-website`, `multilingual-project`, `multilingual-website`, `xsuite-style` |
| [Studio](skills/studio/README.md) | Scans the audio, image, video, 3D and VFX tools of the computer (programs, MCP servers, connectors, GPU), installs free ones for what is missing, then generates a /studio router and one skill per domain (which tool, where, how, why); fake screenshots and 3D renders of any idea with an art direction brief; the method of a video shoot with its documents | `gameplay-mockups`, `setup-studio`, `video-method` |
| [System](skills/system/README.md) | Free space on the computer and in the data of Claude Code / xcluster, chosen in a QCM, files / texts / devices erased for good (zeros where they were, read back, their traces, the free space, RAM and swap), heavy jobs kept inside a memory budget, long jobs in resumable slices merged at the end | `computer-clean`, `erase`, `memory-guard`, `sliced-work` |
| [AI workflow](skills/ai/README.md) | Rtk outputs, popup questions, clarify / ideation, pause / continue, work method, review until perfect, open lists, context, voice, handover, slides, git permission, linked sessions, logs | `ask-at-end`, `better-clarify`, `better-ideation`, `clarify`, `continue-work`, `ect`, `export`, `full-permission`, `ideation`, `interactive-questions`, `onboard`, `pause`, `presentation`, `repeat-until-perfect`, `rtk`, `session-link`, `session-log`, `setup-context`, `thank`, `work-method`, `write-like-me` |
| [Code mode](skills/code-mode/README.md) | The local MCP servers driven by one Python script whose printed output alone enters the context (-50 to -90% tokens on batches, chains and big results), MCP tools and a command line on one engine, background jobs, usage limits and partial failures resumed, recipes, profiles for Blender and Roblox Studio, hooks, an optional sandbox | `code-mode` |
<!-- /generated:categories -->

## Code mode
<img src="skills/code-mode/code-mode/assets/logo.png" alt="" width="72" align="right">

[`code-mode`](skills/code-mode/README.md) drives the MCP servers already declared on the computer with code.
One Python script calls the tools; only what it prints enters the context.

- **Gain**: Opus 5.5 on 4 real tasks, -64 % tokens and -39 % cost. A single small call stays direct.
- **Entries**: MCP tools or a command line, on one engine without dependency.
- **Where**: Claude Code and Claude Desktop, Linux / macOS / Windows; not claude.ai.

```bash
/code-mode            # this session, nothing installed
/code-mode setup      # a project, the whole computer or Claude Desktop: servers moved behind it, hooks, sandbox
```

## Context
What every Claude Code session loads on my computers, not a skill: the global `CLAUDE.md`, `RTK.md`, the session
hooks and `sudo-askpass`. Installed by the same `setup.sh` in `~/.claude` (`./setup.sh context <command>` for it
alone); details in [`context/README.md`](context/README.md).

## Layout

```text
ai-utils/
├── skills/       the skills, one folder per category (skills/README.md); the routers in skills/routers/
├── context/      the global context of Claude Code (CLAUDE.md, RTK.md, hooks, sudo-askpass)
├── claude-ai/    the claude.ai packaging (build.py, preferences.md)
├── sources/      readable sources of the compressed instruction files (edit here, then scripts/compress/compress.py build)
├── scripts/      repository scripts: the README tables (readme.py), the checks run by the CI (check.py, smoke.py),
│                 the compression of the loaded texts (compress/)
├── audit/        reports of the audits run on this repository
├── setup.sh      installer of the skills and the context
└── INSTALL.md    every command of setup.sh, the plugin marketplace, claude.ai
```

## Credits
`skills/cpp/cpp-class/scripts/fonts/ansi_shadow.flf`: ANSI Shadow FIGlet font, as distributed with
[pyfiglet](https://github.com/pwaller/pyfiglet) (MIT). Everything else is based on my own work, mainly
[libutils](https://github.com/TsukiNi22/libutils).
