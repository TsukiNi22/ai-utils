---
name: export
description: Export all needed to hand work over to another machine, session or model into one compact file (PASSATION.md by default) - goal & context, done, running, left (w/ exact next step), user's decisions & constraints, files & branches touched, commands / scripts & how to build, test, run, skills & MCP servers to set up, environment, traps - written for an AI reader the rtk way (terse facts, no prose), never a secret - plus ready-to-paste prompt that makes new session pick work up, saying whether file must be sent w/ it. Use whenever user asks to export / hand over work: "export", "handoff", "hand over", "a prompt to resume", "passation", "fais une passation", "fait un md de passation", "exporte le contexte", "pour une autre session / machine / IA", or summons /export.
metadata:
  summary: 'A handover file for another session / machine / model (`PASSATION.md` by default): goal, rules of the user, done / running / todo (each with its exact next step) / blocked, decisions, files and repo state, how to build / test / run, tools and scripts used, the skills to load and the MCP servers / CLI tools to set up, traps met - terse for an AI (`rtk`), never a secret; then the ready-to-paste prompt for the new session, saying whether the file must be sent with it (not when the new session works in its folder)'
---

# Export: a handover file for another session / machine / model

Stop & resume in same project at next `continue` -> `pause` skill, not this one.

Write **one file** another AI reads to continue work **w/o this conversation**: what's wanted, done, left & exactly how to go on. Default `PASSATION.md` at project root (cwd); other name/place only when user says so. Reader = AI: apply `rtk` (terse facts, 1/line, no prose, no decoration, nothing said twice) - complete, not pretty.

## 1. Gather (read-only)
- Conversation: user requests (their words for important ones), answers to questions, preferences & refusals, what decided & why.
- Task lists (TaskList / todos) & states; background work still running (jobs, shells, builds, tests) & how to check it.
- Repo: `\git status` / branch / last commits / unpushed work / worktrees / stashes, files changed & not committed (`\git diff --stat`), generated/temp files that matter (scripts kept in temp folder: copy path, or content when other machine won't have them).
- Env: OS, tools & versions that matter, how to build / test / run / install, services/processes in use (never stop them), settings / env vars changed.
- Memory & project instructions (CLAUDE.md, user rules) next one must follow.
- **What next one needs loaded**: skills used & to load first (by name), MCP servers relied on (`claude mcp
  list`, `.mcp.json`: name, whether new session has them, how to add missing one), CLI tools & versions, permissions/modes that mattered (auto mode, allowed tools), subagents / background jobs pattern used.

## 2. Write it (sections in this order, empty ones dropped)
```
# PASSATION <project> <date> (<from: model / machine>)
## goal          the request(s) in one or two lines each; the user's own words when they matter
## rules         constraints of the user: git (commit / push allowed?), language, style, what never to do
## state         = done N · running N · todo N · blocked N
## done          - <what> (<where: file / commit / version>), checked how
## running       - <what> · check: <command> · expected: <result>
## todo          - [P1] <what> · next step: <exact action> · files: <paths>  (ordered: what to do first)
## blocked       - <what> · why · what unblocks it
## decisions     - <choice> · why · rejected: <alternative>
## files         $P=<common dir>; - $P/a.cpp: <what changed, uncommitted?>
## repo          branch · last commit · uncommitted / unpushed · worktree · how the release / commit is done
## env           os · tools (versions) · build: <cmd> · test: <cmd> · run: <cmd> · install: <cmd>
## tools         the scripts / helpers used and for what (path + one line)
## load          skills to load first: <names> · MCP needed: <name> (present? add: <cmd>) · CLI: <tool version> · mode: <auto / plan...>
## traps         - <what went wrong> → <how it is avoided> (flaky tests, quotas, guards, aliases...)
## refs          docs, issues, URLs, paths of logs / screenshots / reports
```
- Every item actionable: path, command, id, version, exact error text - never "see above" or "as
  discussed". Relative paths under `$P` written once.
- `todo` = core: ordered, each w/ **its next step** precise enough to start w/o asking.
- What next one must **not** do (destructive commands, processes to keep, settings not to change) -> `rules`.
- **Never a secret**: no token, password, key, cookie, private URL w/ credentials, personal data beyond project needs; write where it lives instead (`keyring: xcluster`, `env: API_KEY`).
- Long logs/diffs: never pasted; path, or the 1-3 lines that matter.

## 3. The prompt for the new session
Short prompt user pastes into new session (code block, in language user writes to it, French by default here), makes it pick work up at once:
- **File reachable from there** (new session works in project folder, or in xcluster on that project, or on this machine w/ access to path): no need to send - prompt says read it first, by absolute path:
  `lis <path>/PASSATION.md entièrement, charge les skills et vérifie les MCP listés dans "load", puis reprends au premier
  todo (P1) sans refaire ce qui est "done" ; respecte "rules"`.
- **Not reachable** (other machine, claude.ai, model w/o this folder, other project): say plainly file must be **sent w/ prompt** (attached, or pasted after), & write prompt referring to "the file attached". Nothing reachable at all & file short: offer file content inlined in prompt instead.
- Add the 1-2 things next one must do first (exact next step of top todo, check of what still runs) & what it must never do (from `rules`); never repeat whole file.

## 4. Check and report
- Read file as next AI: can it continue alone (what, where, how, which order, what not to touch)? Fill holes; remove what it doesn't need.
- Measure (`\wc -c`, ~4 chars/token) & keep short: big context compressed, not copied.
- Tell user path, size & counts in 1-2 lines, then **the prompt** (its code block) & whether file must be sent w/ it; not committed unless they ask (or project rules allow it & they asked for commit).
- xcluster running & user wants it: new session can be started w/ that prompt directly (new session in project folder) - offered, never done w/o their go.
