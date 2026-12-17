---
name: setup-context
description: Set up all this conversation needs before work starts - read current repo (tree, docs, rules files, build, code, git state), search earlier & archived sessions on this computer (Claude Code transcripts & memory, xcluster sessions & their trash, Codex / Qwen / opencode, handover files) for what was asked, done, left, decided, then load skills fitting the project & check MCP servers / tools it would use (configured, connected, missing), hold it all as working context; questions only at end. Use whenever user says "set up the context", "get ready", "load what you need", "setup le contexte", "prepare-toi", "charge tout ce qu'il faut", "lis le repo et les anciennes sessions", "setup les skills / mcp utiles", or summons /setup-context. Only the project picture, without skills / MCP -> onboard.
metadata:
  summary: 'Equips the session before a task: reads the repository (tree, docs, rules files, build, code, history and pending work), the earlier **and archived** sessions on this computer (Claude Code transcripts / memory / background jobs, xcluster sessions and their trash, Codex / Qwen / opencode, handover files), loads the skills that fit the project and checks the MCP servers / tools it would use; read-only, the questions only at the end (`interactive-questions`)'
---

# Setup context: the project, its history, the right skills and tools

Read what project is & what was already done, then **equip session**: skills loaded, MCP servers / tools checked. Read-only on project: nothing built, changed, committed, stopped or resumed.

**Scope given w/ skill:** folder / task after `/setup-context` if any, else cwd + latest request.

## 1. The project and its history
- `onboard` skill installed -> follow its steps 0-4 (project, git history, earlier sessions, merged & checked). Else same by hand:
  - **Tree** (`\git ls-files`, sizes, languages), **docs read entirely** (README*, CLAUDE.md / AGENTS.md & other rules files: rules to follow from now on, CHANGELOG, `docs/`, TODO / NOTES / `.info` / PASSATION.md), **build & CI** (CMakeLists, package files, workflows, hooks), **code** (entry points, module layout, tests, TODO / FIXME).
  - **Git**: log (recent `--stat`), branches & worktrees, tags, `\git status` / diff of pending work, unpushed commits, stashes (listed, never popped).
- Secrets: existence & location only, never content.

## 2. Earlier and archived sessions
Search by project absolute path (+ parents, subfolders, worktrees), newest first:
- **Claude Code**: `~/.claude/projects/<path with every / and . turned into ->/*.jsonl` (worktrees: `<repo>--claude-worktrees-<name>`), its `memory/` (MEMORY.md + its files), `~/.claude/jobs/*/state.json` (background jobs: state, what they wait for).
- **xcluster**: `\xcluster list --rtk` & `\xcluster external --rtk`; every instance (`~/.local/share/xcluster/instances/*`); **archived sessions too** (each instance's trash, kept 7 days default) & their transcripts (`logs/`), project's tasks, schedules, todo lists. Running session: read only, never sent anything.
- **Other agents**: Codex `~/.codex/sessions`, Qwen Code `~/.qwen/projects`, opencode `\opencode session list`, Gemini `~/.gemini` (grep project path); handover files (PASSATION.md, HANDOFF.md, NOTES.md) in project or its parent.
- From each: user's requests (their words for important ones), what was done/left/failed, decisions, refusals, rules. Long transcript never dumped: extract user msgs, last assistant msgs, errors (`jq` / short python script), read what matters.
- Every claim checked vs code & git: "done" in transcript but absent from code = not done.

## 3. The skills that fit
- List installed skills (this session's listing), pick those project & task call for: its languages' style skills (`cpp-style`, `python-style`, `coding-style`, `cmake-style`, comments skills), its build / tests / docs / git skills, `libutils` when it uses libutils, routers when work spans several (`dev`, `audit`).
- **Load them now** (Skill tool), most central first; never more than task needs (each costs context). Say in 1 line which loaded & why.
- Project rules files win over a skill on disagreement: say so.

## 4. MCP servers and tools
- MCP servers configured (`\claude mcp list`, project's `.mcp.json`, `~/.claude.json`), connected or failing, + this session's deferred tools (ToolSearch): which ones task would use (GitHub, browser, docs, database, xcluster MCP...).
- CLI tools project needs (compilers, `cmake`, `gh`, `xstyle`, package managers, linters): present (`command -v`) + version, missing noted - **never installed/configured without asking**.
- Useful server/tool missing: noted w/ exact setup command, proposed at end (never added silently).

## 5. Report, then the questions
- Terse (`rtk`): project in 2 lines, state (branch, last commit, pending work), what earlier sessions did & left (dated), rules to follow, skills loaded, tools ready / missing, possible next steps.
- **Every question only at end**, via `interactive-questions` (popup, never list in text): which next step, contradiction found, missing tool / MCP to install, old session to resume. Nothing unclear -> no popup.
- Fact that must last (rule, convention) -> memory / CLAUDE.md only when user wants it.
