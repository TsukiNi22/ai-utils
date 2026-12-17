---
name: onboard
description: Set up whole context of a project before working on it - read folder (current or given) entirely - tree, docs, code, build/config files, license, links - & its git history (log, branches, tags, worktrees, stashes, uncommitted & unpushed work), then every earlier session on this computer that touched it (Claude Code, xcluster, Codex, Qwen, opencode, handover files like PASSATION.md) - what was asked, done, left & decided; merged into a checked picture (what it is, its state, done/in progress/left, user's rules, traps) reported tersely. Read-only. Use whenever user asks for context of a project ("onboard", "read the whole repo", "get up to speed", "lis tout le repo", "prends connaissance du projet", "regarde ce qui a ete fait") or starts on a project this conversation knows nothing about. Skills & MCP of the session too -> setup-context.
metadata:
  summary: 'The whole context of a project before working on it: the folder read entirely (tree, docs, code, build / CI, license and credits, links), its git history (branches, tags, worktrees, stashes, pending and unpushed work), every earlier session on this computer that touched it (Claude Code, xcluster, Codex, Qwen, opencode, PASSATION.md) - merged, checked against the code, reported tersely; read-only.'
---

# Onboard: the context of a project, before working on it

Read all that says **what project is**, **where it stands** & **what earlier sessions already did**, then hold it as context of this conversation. Read-only: nothing built, changed, committed, stopped or resumed.

## 0. Scope
- Folder given, else cwd. Inside git repo: its root (subfolder of monorepo: that part + root files governing it - README, CLAUDE.md, build, CI).
- Huge (thousands of files): structure & central parts read fully, rest skimmed; propose fan-out to subagents before using one (say how many & why), never on own.

## 1. The project
- **Tree**: `\git ls-files` (else `find`, skip `.git`, `build*`, `node_modules`, `.venv`, `dist`, caches), sizes, languages.
- **Docs, read entirely**: README*, CLAUDE.md / AGENTS.md / `.cursorrules` / `.github/copilot-instructions.md` (rules to follow from now on), CONTRIBUTING, CHANGELOG, `docs/`, in-repo wiki pages, TODO / NOTES / PASSATION.md / handover files.
- **License & credits**: LICENSE / COPYING / NOTICE, SPDX headers & file banners, third-party credits, dep licenses when they matter.
- **Build & config**: CMakeLists / Makefile / package.json / pyproject / Cargo.toml / go.mod..., setup/install scripts, CI workflows (`.github/workflows`, `.gitlab-ci.yml`), Dockerfiles, config templates, `.gitignore`, pre-commit hooks.
- **Code**: entry points & module layout first, then every file (big one: structure + parts that matter); tests (what they cover, how run); `TODO` / `FIXME` / `XXX` / `HACK` (grep, w/ location).
- **Links**: remotes, homepage, issues, CI badges, docs sites, submodules, deps. GitHub remote + `gh`: `\gh repo view`, `\gh issue list`, `\gh pr list`, `\gh release list` (read-only); other URLs only when they matter.
- **Secrets**: never copied - `.env`, keys, tokens, credentials: existence & location only.

## 2. Its history (git)
- `\git log` (subjects of all, `--stat` of recent), message conventions, authors, pace.
- Branches (local & remote) & distance from main; tags/releases; worktrees (`\git worktree list`); stashes (`\git stash list`, never popped); submodules.
- Work not in history: `\git status`, `\git diff --stat` (+ diff of what matters), unpushed commits, untracked files looking like WIP.

## 3. Earlier sessions on this computer
Search by absolute project path (+ parents/subfolders/worktrees), newest first:
- **Claude Code**: `~/.claude/projects/<the path, every / and . turned into ->/*.jsonl` (worktrees: `<repo>--claude-worktrees-<name>`), + its `memory/` (MEMORY.md & files it lists); `~/.claude/todos`, plans.
- **xcluster**: `\xcluster list --rtk` & `\xcluster external --rtk` (every instance: `instances/*` in `~/.local/share/xcluster`), sessions whose folder = project, their transcripts (`logs/`), tasks, schedules & todo lists; running session only read, never sent anything.
- **Other agents**: Codex `~/.codex/sessions`, Qwen Code `~/.qwen/projects`, opencode `\opencode session list`, Gemini `~/.gemini` - grep project path.
- **Handover files** anywhere in project or its parent: PASSATION.md, HANDOFF.md, NOTES.md.
- Per conversation: user requests (their words for important ones), what done, what left/failed, decisions & refusals, rules given. Long transcript never dumped: extract user msgs, last assistant msgs & errors (`jq` / short python script), then read what matters.

## 4. Merge and check
- Every claim of session/doc checked vs code & git ("done" in transcript but absent from code = not done). Contradictions: code & history win - say so.
- Sort into: what project is; done; in progress (w/ files touched); left to do; blocked; decisions; user's rules (git, style, language, what never to do); traps met (flaky tests, quotas, missing tools).

## 5. Report
- To user, terse (`rtk`): project in 2 lines, state (branch, last commit, pending work), what earlier sessions did & left (dated), rules to follow, then possible next steps - most useful first. Open questions only when sth really can't be settled from what was read.
- Kept in this conversation as its context. File (CONTEXT.md, PASSATION.md) only when user asks; facts worth keeping across sessions offered for memory, never written w/o being asked.
