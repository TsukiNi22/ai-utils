---
name: dev
description: Global development router - invoked manually with /dev, it inspects the request, the project and the languages involved, then loads the matching skills of the user (the tables of the other routers and its own) before doing the task.
disable-model-invocation: true
metadata:
  summary: 'Global development entry point: looks at the request, the project and the language, then loads the right skills of every category (and the other routers).'
---

# Development router

`<name>` (a skill) = the folder of that skill: `~/.claude/skills/<name>` (setup.sh) or `${CLAUDE_SKILL_DIR}/../../*/<name>` (plugin of the marketplace).

**Request given with `/dev`:** $ARGUMENTS

Single entry point: the user only invokes `/dev` (with or without a request) and Claude decides which skills
to use. Do not answer from this file: **load the skills with the Skill tool first**, then work.

## 1. Understand the request
The text given with `/dev`, otherwise the latest request of the user. With nothing at all: inspect the project
(step 2) and propose the next useful actions (uncommitted changes to commit, missing tests/docs, outdated
README/CHANGELOG, new libutils version...), without changing anything.

## 2. Inspect the context (in parallel, quick)
- `\git status --short`, `\git log --oneline -5`, `\git remote -v`.
- Languages / build: `CMakeLists.txt`, `*.cpp/*.hpp` (C++), `package.json`, `pyproject.toml`, `Cargo.toml`...
- libutils: `find_package(utils` in the CMake or `utils::` in the sources.
- Docs: `README.md`, `CHANGELOG.md`, `docs/`.

## 3. Route
The category routers (`cpp`, `python`, `setup-project`, `git`, `doc`, `style`, `legal`, `audit`, and `studio` when
`setup-studio` generated it on this computer) are manual-only: don't call them with the Skill tool.
**Read** their decision table when the case is not obvious (`<router>/SKILL.md`), then load the
**specific skills** with the Skill tool:

| Need | Load (Skill tool) | Detailed table |
|---|---|---|
| new C++ project | `cpp-project` | `cpp` |
| C++ code, classes, main, architecture | `cpp-class`, `cpp-style`, `cpp-comments` | `cpp` |
| CMake, tests CMake, packaging | `cmake-style` | `cpp` |
| libutils APIs / exceptions | `libutils`, `libutils-exception` | `cpp` |
| install / update libutils on the computer, add it to the project | `libutils-install`, `libutils-setup` | `cpp` |
| unit tests (C++: GoogleTest like libutils) | `cpp-tests` (C++) or `tests` (any language, asks the framework) | `cpp` |
| test coverage: measure, what is not tested, fill it | `coverage` (C++, cpp-tests projects) | `audit` |
| performance: benchmark, profiling, what is slow, optimize | `benchmark` | `audit` |
| CI / CD, GitHub workflows, actions, Docker images of the CI | `ci-cd` | `git` |
| pre-commit hook (xstyle) | `pre-commit` | `git` |
| compact a text / output for an AI, save tokens, add an `--rtk` mode to a program | `rtk` | - |
| choices / ideas / questions to ask the user ("propose en qcm", "demande-moi", several approaches) | `interactive-questions` | - |
| request unclear / ambiguous / incomplete, "clarifie", "vérifie que tu as compris", ask before acting | `clarify` (uses `interactive-questions`) | - |
| a short prompt to turn into a full written spec, every question asked, no blind spot ("fais une vraie spec", a project in one line) | `better-clarify` (deep `clarify`) | - |
| ideas, recommendations, an opinion on ideas, variants ("des idées ?", "ton avis", "améliore cette idée", brainstorm) | `ideation` (uses `interactive-questions`) | - |
| a seed to grow into a full idea document (a game into a GDD, an app into a PRD, a feature spec, a business, a world, an event) | `better-ideation` (deep `ideation`) | - |
| hand the work over to another session / machine / model ("export", "passation", "handoff", PASSATION.md) | `export` (uses `rtk`) | - |
| link Claude sessions on several computers: send files / requests between them, a client / server between sessions ("connecte les deux sessions", /session-link) | `session-link` (uses `interactive-questions`) | - |
| log the progress of this session to Discord, a file, an API or a socket ("logge l'avancement sur discord", a webhook, /session-log) | `session-log` (uses `interactive-questions`) | - |
| many MCP calls, a loop / chain of MCP tools, a big MCP result to filter, save the tokens of the MCP servers ("code mode", /code-mode), set it up for a project / the computer / Claude Desktop | `code-mode` (uses `interactive-questions` for its setup) | - |
| set up the context before working ("setup le contexte", read the repo and the old / archived sessions, load the useful skills / MCP) | `setup-context` (uses `onboard` when installed, `interactive-questions`) | - |
| no interruption until the end ("ne pose aucune question", "fais tout d'une traite", "pose tes questions à la fin") | `ask-at-end` (asks at the end with `interactive-questions` / `ideation`) | - |
| work said finished but to be reviewed again until nothing is wrong ("repeat until perfect", "refais des passes") | `repeat-until-perfect` (uses `interactive-questions`) | - |
| `/ect` in the prompt: a list is only a start, extend it | `ect` | - |
| the user thanks you (`/thank`, "merci", "thanks") | `thank` | - |
| stop cleanly now and resume later ("stop tout proprement", "mets en pause", "on reprendra plus tard", /pause) | `pause` (checkpoint in `~/.claude/pauses`) | - |
| resume a paused task ("continue", "reprends" after a pause, a checkpoint waiting for the project) | `continue-work` | - |
| set or change how the work of this chat is organised (a plan first, TDD, one task at a time, every task then global checks, "méthode de travail", "change de méthode", /work-method) | `work-method` (uses `interactive-questions`) | - |
| write in the user's own voice ("écris comme moi", "avec mes mots", a message / note / prompt in his style) | `write-like-me` | - |
| set up the context of a project / folder before working on it (read the repo, its git history, the earlier sessions that touched it: "onboard", "lis tout le repo", "prends connaissance du projet"; the project only, the skills / MCP of the session too: `setup-context`) | `onboard` (uses `rtk`) | - |
| make a presentation / slides / a deck / a PDF or PPT from a plan or an idea, little text with icons, logos and pictures from the web ("fais une présentation", "un ppt") | `presentation` (uses `interactive-questions`) | - |
| plan, shoot or direct a video with a method (classic, short, interview, tutorial, documentary, trailer, animation, AI video; "méthode de tournage", "prépare le tournage", "shot list") | `video-method` (uses `interactive-questions`) | - |
| give every git / repository permission from the prompt ("tu as tous les droits", "commit/push sans demander", /full-permission) | `full-permission` | - |
| set up a whole new project (architecture + tests + license + git + CI/CD + README) | the steps of `setup-project` (its table, skills loaded in that order) | `setup-project` |
| several / all audits of the project at once | follow the `audit` router (checklist of audits + format) | `audit` |
| bugs / UB / crashes / sanitizers audit | `audit-bugs` | `cpp` |
| security audit, flaws, vulnerabilities, hacking, memory errors fixed until clean | `audit-security` | - |
| cleanliness / conventions audit with a PDF report | `audit-quality` | `style` |
| comments of any language, file headers | `comments` (+ `cpp-comments`) | `doc` |
| a deliverable as PDF (report, study, benchmark) | `report` | `doc` |
| license (choose, add, replace, compatibility) | `license` | `legal` |
| dependencies: licenses to credit / restrictive / paid, vulnerabilities | `audit-deps` | `legal` |
| legal compliance check: GDPR / RGPD, cookies, mentions légales, CGU, RGAA, privacy, erasure, AI Act, licenses and mentions | `legal-check` | `legal` |
| make it compliant: privacy policy, legal notice, cookie banner, terms, accessibility statement, data deletion / export | `legal-setup` | `legal` |
| several languages / translate a project (`multilingual-project`) or a website (`multilingual-website` + `multilingual-project`) | `multilingual-project`, `multilingual-website` | - |
| dark / light / system modes, themes, high contrast: a project (`color-modes-project`) or a website (`color-modes-website` + `color-modes-project`) | `color-modes-project`, `color-modes-website` | - |
| style only (format / review like the user) | `cpp-style`, `cpp-comments`, `coding-style` (other languages), `cmake-style`, `comments` by file type | `style` |
| Python code | `python-style` + `python-comments` | `python` |
| new Python class / module / tool / exception / test file | `python-class` | `python` |
| new Python project / package / tool | `python-project` | `python` |
| code in another language than C++ (shell, Lua, JS/TS, Rust, C...) | `coding-style` + `comments` | `style` |
| README, Markdown docs | `readme-style` | `doc` |
| GitHub wiki | `wiki-style` | `doc` |
| HTML docs, project graph | `html-doc` | `doc` |
| documentation site with search (xcluster docs style) | `better-html-doc` (+ `better-explain-doc` / `better-protocol-doc` for its explanation / protocol pages; one page in that look: `better-html-style`) | `doc` |
| explanation page (how something works), simple + technical | `explain-doc` | `doc` |
| protocol of a networking project (frames, handshake, codes, commands, storage) | `protocol-doc` | `doc` |
| any other HTML page, palette / color / font | `html-style` | `doc` |
| the look of xsuite (green and black) for any target: web, Qt 6, terminal, tokens | `xsuite-style` | `doc` |
| free space, deep clean: caches, old builds, downloads, duplicates, Docker, flatpak, dnf updates, old kernels, Claude Code / xcluster leftovers | `computer-clean` | - |
| erase / shred / wipe for good a file, folder, secret text, the free space, RAM / swap or a USB stick / disk, "supprime définitivement", "sans laisser de trace" | `erase` | - |
| careful with the RAM / swap / memory, a heavy build / render / model on this machine, a session or job killed (OOM) | `memory-guard` | - |
| a job of several minutes (render, generation, encode, batch) resumable after a crash, "en slicing", "par morceaux" | `sliced-work` (uses `memory-guard`) | - |
| set up / scan / refresh the creative tools (audio, image, video, 3D, simulation / VFX / rendering, their MCP servers) as skills | `setup-studio` (then `/studio` routes the creative requests) | - |
| a creative request: sound, music, voice, image, video, 3D model, simulation, render | the `studio` router when it was generated (`/studio`), else propose `setup-studio` | - |
| show a game idea (or a product, a place, a landscape) as images: fake gameplay screenshots, concept renders, character / model sheets, turntables, art direction of a game, "maquettes de gameplay" | `gameplay-mockups` | - |
| commit the current diff locally ("fais le commit") | `git-commit` | `git` |
| update every doc / site / wiki / package / install script after changes or a new version | `docs-update` | `doc` |
| commit message, branch, PR, tag, release, CHANGELOG | `git-conventions` | `git` |
| several needs (ex: "add the feature, document it and prepare the commit") | every matching skill, in the order of the work: code -> docs -> git | - |
| no skill matches (other language/tool) | none: say it, follow the conventions of the project | - |

## 4. Work
- Every audit, review, analysis or summary delivered to the user (including the "no request" state of the project)
  goes through `report` (format asked once: Markdown + PDF recommended / PDF / Markdown), English by
  default, in `audit/` at the repository root unless asked; the chat only gives the verdict and the paths.
- Follow the loaded skills strictly; they override generic habits.
- Never commit/push/tag/release/open a PR without an explicit request (`git-conventions`).
- Start the answer with one line: `Skills : <list> (<reason>)`, then do the task.
