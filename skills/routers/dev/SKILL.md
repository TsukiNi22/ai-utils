---
name: dev
description: Global dev router - invoked manually w/ /dev, inspects request, project & languages involved, then loads matching user skills (tables of other routers & its own) before doing task.
disable-model-invocation: true
metadata:
  summary: 'Global development entry point: looks at the request, the project and the language, then loads the right skills of every category (and the other routers).'
---

# Development router

`<name>` (a skill) = the folder of that skill: `~/.claude/skills/<name>` (setup.sh) or `${CLAUDE_SKILL_DIR}/../../*/<name>` (plugin of the marketplace).

**Request given w/ `/dev`:** $ARGUMENTS

Single entry point: user only invokes `/dev` (w/ or w/o request) & Claude decides which skills to use. Don't answer from this file: **load skills w/ Skill tool first**, then work.

## 1. Understand the request
Text given w/ `/dev`, else user's latest request. Nothing at all -> inspect project (step 2) & propose next useful actions (uncommitted changes to commit, missing tests/docs, outdated README/CHANGELOG, new libutils version...), w/o changing anything.

## 2. Inspect the context (in parallel, quick)
- `\git status --short`, `\git log --oneline -5`, `\git remote -v`.
- Languages/build: `CMakeLists.txt`, `*.cpp/*.hpp` (C++), `package.json`, `pyproject.toml`, `Cargo.toml`...
- libutils: `find_package(utils` in CMake or `utils::` in sources.
- Docs: `README.md`, `CHANGELOG.md`, `docs/`.

## 3. Route
Category routers (`cpp`, `python`, `setup-project`, `git`, `doc`, `style`, `legal`, `audit`, & `studio` when `setup-studio` generated it on this computer) = manual-only: don't call them w/ Skill tool. **Read** their decision table when case not obvious (`<router>/SKILL.md`), then load **specific skills** w/ Skill tool:

|Need|Load (Skill tool)|Detailed table |
|new C++ project|`cpp-project`|`cpp` |
|C++ code, classes, main, architecture|`cpp-class`, `cpp-style`, `cpp-comments`|`cpp` |
|CMake, tests CMake, packaging|`cmake-style`|`cpp` |
|libutils APIs / exceptions|`libutils`, `libutils-exception`|`cpp` |
|install / update libutils on computer, add it to project|`libutils-install`, `libutils-setup`|`cpp` |
|unit tests (C++: GoogleTest like libutils)|`cpp-tests` (C++) or `tests` (any language, asks framework)|`cpp` |
|test coverage: measure, what is not tested, fill it|`coverage` (C++, cpp-tests projects)|`audit` |
|performance: benchmark, profiling, what is slow, optimize|`benchmark`|`audit` |
|CI / CD, GitHub workflows, actions, Docker images of CI|`ci-cd`|`git` |
|pre-commit hook (xstyle)|`pre-commit`|`git` |
|compact text / output for AI, save tokens, add `--rtk` mode to program|`rtk`|- |
|choices / ideas / questions to ask user ("propose en qcm", "demande-moi", several approaches)|`interactive-questions`|- |
|request unclear / ambiguous / incomplete, "clarifie", "vérifie que tu as compris", ask before acting|`clarify` (uses `interactive-questions`)|- |
|short prompt to turn into full written spec, every question asked, no blind spot ("fais une vraie spec", project in one line)|`better-clarify` (deep `clarify`)|- |
|ideas, recommendations, opinion on ideas, variants ("des idées ?", "ton avis", "améliore cette idée", brainstorm)|`ideation` (uses `interactive-questions`)|- |
|seed to grow into full idea document (game into GDD, app into PRD, feature spec, business, world, event)|`better-ideation` (deep `ideation`)|- |
|hand work over to another session / machine / model ("export", "passation", "handoff", PASSATION.md)|`export` (uses `rtk`)|- |
|link Claude sessions on several computers: send files / requests between them, client / server between sessions ("connecte les deux sessions", /session-link)|`session-link` (uses `interactive-questions`)|- |
|log progress of this session to Discord, file, API or socket ("logge l'avancement sur discord", webhook, /session-log)|`session-log` (uses `interactive-questions`)|- |
|many MCP calls, loop / chain of MCP tools, big MCP result to filter, save tokens of MCP servers ("code mode", /code-mode), set it up for project / computer / Claude Desktop|`code-mode` (uses `interactive-questions` for its setup)|- |
|set up context before working ("setup le contexte", read repo and old / archived sessions, load useful skills / MCP)|`setup-context` (uses `onboard` when installed, `interactive-questions`)|- |
|no interruption until end ("ne pose aucune question", "fais tout d'une traite", "pose tes questions à la fin")|`ask-at-end` (asks at end with `interactive-questions` / `ideation`)|- |
|work said finished but to be reviewed again until nothing is wrong ("repeat until perfect", "refais des passes")|`repeat-until-perfect` (uses `interactive-questions`)|- |
|`/ect` in prompt: list is only start, extend it|`ect`|- |
|stop cleanly now and resume later ("stop tout proprement", "mets en pause", "on reprendra plus tard", /pause)|`pause` (checkpoint in `~/.claude/pauses`)|- |
|resume paused task ("continue", "reprends" after pause, checkpoint waiting for project)|`continue-work`|- |
|set or change how work of this chat is organised (plan first, TDD, one task at time, every task then global checks, "méthode de travail", "change de méthode", /work-method)|`work-method` (uses `interactive-questions`)|- |
|write in user's own voice ("écris comme moi", "avec mes mots", message / note / prompt in his style)|`write-like-me`|- |
|set up context of project / folder before working on it (read repo, its git history, earlier sessions that touched it: "onboard", "lis tout le repo", "prends connaissance du projet"; project only, skills / MCP of session too: `setup-context`)|`onboard` (uses `rtk`)|- |
|make presentation / slides / deck / PDF or PPT from plan or idea, little text with icons, logos and pictures from web ("fais une présentation", "un ppt")|`presentation` (uses `interactive-questions`)|- |
|plan, shoot or direct video with method (classic, short, interview, tutorial, documentary, trailer, animation, AI video; "méthode de tournage", "prépare le tournage", "shot list")|`video-method` (uses `interactive-questions`)|- |
|give every git / repository permission from prompt ("tu as tous les droits", "commit/push sans demander", /full-permission)|`full-permission`|- |
|set up whole new project (architecture + tests + license + git + CI/CD + README)|steps of `setup-project` (its table, skills loaded in that order)|`setup-project` |
|several / all audits of project at once|follow `audit` router (checklist of audits + format)|`audit` |
|bugs / UB / crashes / sanitizers audit|`audit-bugs`|`cpp` |
|security audit, flaws, vulnerabilities, hacking, memory errors fixed until clean|`audit-security`|- |
|cleanliness / conventions audit with PDF report|`audit-quality`|`style` |
|comments of any language, file headers|`comments` (+ `cpp-comments`)|`doc` |
|deliverable as PDF (report, study, benchmark)|`report`|`doc` |
|license (choose, add, replace, compatibility)|`license`|`legal` |
|dependencies: licenses to credit / restrictive / paid, vulnerabilities|`audit-deps`|`legal` |
|legal compliance check: GDPR / RGPD, cookies, mentions légales, CGU, RGAA, privacy, erasure, AI Act, licenses and mentions|`legal-check`|`legal` |
|make it compliant: privacy policy, legal notice, cookie banner, terms, accessibility statement, data deletion / export|`legal-setup`|`legal` |
|several languages / translate project (`multilingual-project`) or website (`multilingual-website` + `multilingual-project`)|`multilingual-project`, `multilingual-website`|- |
|dark / light / system modes, themes, high contrast: project (`color-modes-project`) or website (`color-modes-website` + `color-modes-project`)|`color-modes-project`, `color-modes-website`|- |
|style only (format / review like user)|`cpp-style`, `cpp-comments`, `coding-style` (other languages), `cmake-style`, `comments` by file type|`style` |
|Python code|`python-style` + `python-comments`|`python` |
|new Python class / module / tool / exception / test file|`python-class`|`python` |
|new Python project / package / tool|`python-project`|`python` |
|code in another language than C++ (shell, Lua, JS/TS, Rust, C...)|`coding-style` + `comments`|`style` |
|README, Markdown docs|`readme-style`|`doc` |
|GitHub wiki|`wiki-style`|`doc` |
|HTML docs, project graph|`html-doc`|`doc` |
|documentation site with search (xcluster docs style)|`better-html-doc` (+ `better-explain-doc` / `better-protocol-doc` for its explanation / protocol pages; one page in that look: `better-html-style`)|`doc` |
|explanation page (how something works), simple + technical|`explain-doc`|`doc` |
|protocol of networking project (frames, handshake, codes, commands, storage)|`protocol-doc`|`doc` |
|any other HTML page, palette / color / font|`html-style`|`doc` |
|look of xsuite (green and black) for any target: web, Qt 6, terminal, tokens|`xsuite-style`|`doc` |
|free space, deep clean: caches, old builds, downloads, duplicates, Docker, flatpak, dnf updates, old kernels, Claude Code / xcluster leftovers|`computer-clean`|- |
|erase / shred / wipe for good file, folder, secret text, free space, RAM / swap or USB stick / disk, "supprime définitivement", "sans laisser de trace"|`erase`|- |
|careful with RAM / swap / memory, heavy build / render / model on this machine, session or job killed (OOM)|`memory-guard`|- |
|job of several minutes (render, generation, encode, batch) resumable after crash, "en slicing", "par morceaux"|`sliced-work` (uses `memory-guard`)|- |
|set up / scan / refresh creative tools (audio, image, video, 3D, simulation / VFX / rendering, their MCP servers) as skills|`setup-studio` (then `/studio` routes creative requests)|- |
|creative request: sound, music, voice, image, video, 3D model, simulation, render|`studio` router when it was generated (`/studio`), else propose `setup-studio`|- |
|show game idea (or product, place, landscape) as images: fake gameplay screenshots, concept renders, character / model sheets, turntables, art direction of game, "maquettes de gameplay"|`gameplay-mockups`|- |
|commit current diff locally ("fais le commit")|`git-commit`|`git` |
|update every doc / site / wiki / package / install script after changes or new version|`docs-update`|`doc` |
|commit message, branch, PR, tag, release, CHANGELOG|`git-conventions`|`git` |
|several needs (ex: "add the feature, document it and prepare the commit")|every matching skill, in order of work: code -> docs -> git|- |
|no skill matches (other language/tool)|none: say it, follow conventions of project|- |

## 4. Work
- Every audit, review, analysis or summary delivered to user (incl. "no request" project state) goes through `report` (format asked once: Markdown + PDF recommended / PDF / Markdown), English by default, in `audit/` at repo root unless asked; chat only gives verdict & paths.
- Follow loaded skills strictly; they override generic habits.
- Never commit/push/tag/release/open PR w/o explicit request (`git-conventions`).
- Start answer w/ one line: `Skills : <list> (<reason>)`, then do task.
