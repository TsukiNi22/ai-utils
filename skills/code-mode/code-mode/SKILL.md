---
name: code-mode
description: Code mode for local MCP servers (Cloudflare / Anthropic idea) - instead of 1 tool call at a time w/ every result in context, 1 Python script calls tools & only what it prints comes back (-50 to -90% tokens on batches, chains & big results). 1 engine, 2 entries (MCP tools search / call / execute / job when registered, else command line), background jobs, usage limits waited & partial failures resumed, recipes kept like cache, profiles for Blender & Roblox Studio, Claude Code hooks, optional OS sandbox. Use whenever task needs 3+ MCP calls, loop over items, chain of calls or big MCP result to filter, or user says "code mode", "/code-mode", "save MCP tokens", "economise les tokens des MCP", "mets le code mode", or asks to set it up (session, project, whole computer, Claude Desktop), its status, stats, update or removal.
argument-hint: "[task | setup | tokens | cout | status | doctor | stats | recipes | off | uninstall]"
hooks:
  PostToolUse:
    - matcher: "mcp__.*"
      hooks:
        - type: command
          command: >-
            for d in "${CLAUDE_SKILL_DIR}" "$HOME/.claude/skills/code-mode" "${CLAUDE_PLUGIN_ROOT}/skills/code-mode/code-mode"; do
            [ -f "$d/scripts/codemode.sh" ] && exec sh "$d/scripts/codemode.sh" hook remind compress; done; exit 0
          timeout: 15
metadata:
  summary: 'Code mode for the local MCP servers: one Python script calls the tools and only what it prints enters the context (-50 to -90% tokens on batches, chains and big results). One engine without dependency, two entries picked by themselves (MCP tools `search` / `call` / `execute` / `job`, or a command line), background jobs, usage limits waited and partial failures resumed without redoing what succeeded, recipes kept like a cache, measured result sizes, profiles for Blender and Roblox Studio, hooks (reminder, compressor, Bash pass, images), optional OS sandbox; `/code-mode` for this session, `/code-mode setup` for a project, the whole computer or Claude Desktop.'
---

# Code mode: the local MCP servers driven by code

`SKILL_DIR` = dir of this file. `cm` = `\python3 SKILL_DIR/scripts/codemode.py --session ${CLAUDE_SESSION_ID}` (no `python3`, ex: Git Bash on Windows: `\sh SKILL_DIR/scripts/codemode.sh --session ...`). Python 3.9+, stdlib only, Linux / macOS / Windows. `interactive-questions` (skill) = folder of that skill, for setup questions.

Direct MCP call -> whole result in context & costs 1 turn; script run by codemode calls same tools, returns only what it prints. Measured w/ Opus 5.5 on 4 real tasks (ffmpeg, kdenlive, godot, blender): -64 % tokens & -39 % cost; no gain on server whose own tool already runs code (Blender), & single small call costs more than direct: **choose per task** (section 3).

|Where|What works|
|Claude Code (terminal, Code tab of desktop app)|everything: this skill, command line, MCP tools after `setup`|
|Claude Desktop (chat)|MCP tools only, after `setup --desktop` (no shell there); rules travel w/ server|
|claude.ai (web, mobile)|not possible: only reaches public remote servers, never this computer's - say so & stop|

## 1. What is given with the skill
Given with `/code-mode`: $ARGUMENTS

|Given|Do |
|nothing, or task|use code mode in this session (sections 2-4), then do task with it |
|`setup` (+ `project`, `pc`, `desktop`)|`reference/setup.md` |
|`status`, `doctor`, `recipes`|run `cm status` / `cm doctor` / `cm recipe list` and show result |
|`stats` (+ `all`, `7d`, `html`, view)|`reference/setup.md`, `stats` |
|`off`|`cm off`: stops engine of this session (it also stops by itself with session) |
|`tokens`, `cout` / `cost` / `$`|`cm priority tokens` / `cm priority cost`: what to save first in this session only (section 3); `--global`: every session |
|`update` (+ `session`, `pc`)|`reference/setup.md`, `update` |
|`lazy` (+ `on`, `off`)|`reference/setup.md`, `lazy`: server only starts at first tool call |
|`uninstall`|`reference/setup.md`, `cm uninstall` |

`restore <server>...`: `cm restore <server>...` gives these moved servers back to their client.

## 2. Which entry in this session
- Tools `mcp__codemode__search` / `call` / `execute` / `job` exist in session (codemode registered) -> use them. Args = those of command line below.
- Else command line via Bash. Nothing installed: 1st command starts session engine (small local daemon), stops w/ session. Both entries drive same engine: same vars, same jobs.
- **Each session own state**: vars, jobs, `pmap` progress, result files & `/code-mode cout|tokens` belong to session engine (`fresh=true`: 1 clean run); recipes, tool index, sizes, config & audit common (`$CODEMODE_HOME`). Server keeping **1 client** (Roblox Studio: new connection takes id of previous) is shared: every session reaches it via 1 computer-wide broker, started by 1st needing it, stopped after 15 min w/o request (`cm status`). Profiles marked `connection: shared` do it themselves; other server: `shared_servers` in `<data>/config.json`. Keep such server out of Claude Code's own list (`--move` it), else its direct connection takes id back.
- **In Bash heredoc, never let brace touch quote** (`{"`, `{'`, `"}`, `'}`): Claude Code asks approval for such command (refused outright when nobody can answer). Write `dict(file_path=f)` not `{"file_path": f}`, `"%s %d" % (...)` or var instead of quoted key inside f-string field. 1 command per Bash call (no `;` or `&&` w/ other programs). MCP entry has none of these limits: for daily use, `/code-mode setup` once.
- Invoking skill also turns on its hooks for session (Claude Code): direct MCP result sizes measured (1 record/call, even when settings hold hook too), reminder after 3 direct calls in a row on server codemode reaches (none for claude.ai connector or plugin server: no other way), direct result > ~6,000 tokens replaced by preview + path of full text, result wrapped as `{"result": "<text>"}` returns as plain text.
- Bash pass (setup flag `cap`): lossless cleanup, JSON tables as TSV. Long outputs keep head + tail.
- Images (setup flag `images`): wide image read returns 1024 px wide. `Read <file>#full` reads it whole.

```bash
cm search                                  # the servers and what they hold
cm search --server kdenlive                # every tool name of one server, in one line (cheap)
cm search "thumbnail|duration" --server ffmpeg      # one line per tool: server.tool(args) - summary [ro] ~1.3k tok
cm search "timeline_add_clips" --detail             # + the arguments (5 tools at most)
cm call ffmpeg.get_media_info file_path=/x.mp4 --pick "format.duration,streams[].codec_name"
cm run - <<'EOF'                           # a script; --write when it calls tools without [ro]
...
EOF
cm job j3                                  # a run that went to the background: waits for its end (--wait 0: a look)
```
Search w/ precise words or tool names, never server name alone (matches all its tools). `[ro]` = read only, `[code]` = tool already runs script inside its app, `~N tok` = measured avg result size. `notes(server): ...` under result = server profile (Blender, Roblox Studio, yours in `<data>/profiles/*.md`): shown once/session (again w/ `search server=NAME`), says how to use server cheaply.

## 3. Direct call, `call` or `execute`: the priority first, seconds after
**Priority** (`cm priority`; 1st `search` of session starts w/ it) says what to save:
- `tokens` (default, subscription: limits count context): table below as is.
- `cost` ($, API key: each API call re-reads whole context, output dearest): **fewer API calls** on top of table - probe & work in 1 script (defensive `.get()`, shape printed only when key missing), independent searches & calls in same turn, 1 `call --pick` for single big result, MCP entry when registered, short final answer (never script output copied again). Its hooks remind at 2nd direct call & compress only > ~9,000 tokens (preview can cost 1 more call to read file).

|Task|Use|
|1-2 calls, small result needed as is|server's own tool when loaded here, else `call`|
|1 call w/ big result (`~Nk tok` in search, list, log, scene)|`call` w/ `--pick`, or `execute` printing few needed fields|
|3+ calls, loop over items, chain where result feeds next call|`execute`: 1 script|
|results to filter, count, sort, compare|`execute`|
|minutes of work, hundreds of items|`execute`: becomes job by itself, follow w/ `job`|
|image to look at (viewport, screenshot, bitmap)|`call` (MCP entry: image returns; command line: its file path, then Read)|
|server w/ `[code]` tool (Blender, Roblox Studio)|whole task in ONE script inside app, summary printed (its notes)|

Few secs more fine when token gain large; single small call never via `execute`.

## 4. Writing the script
```python
files = sorted(glob.glob("/abs/media/*.mp4"))                 # any Python, any import
infos = pmap("ffmpeg", "get_media_info", [dict(file_path=f) for f in files], key="infos")   # parallel, resumable
for f, info in zip(files, infos):
    if isinstance(info, ToolError):
        print(os.path.basename(f), "FAILED", info.kind, info.message[:80]); continue
    print(os.path.basename(f), info["format"]["duration"])
print(len(ok(infos)), "ok,", len(failed(infos)), "failed")   # print only what the answer needs
```
- `call(server, tool, **args)` -> result as data (dict / list / str, JSON sent as text decoded too; w/ images: `{"result", "files": [paths]}`); raises `ToolError` (`.kind`, `.message`, `.retry_after`). Arg name tool doesn't declare, or required one missing -> refused before call (`invalid_args`, closest name given): fix it, or `_force=True` when sure (`force=true` / `--force` on `call`). `pmap(server, tool, items, limit=8, key=None)` -> 1 result/item, `ToolError` in place of each failed (`Skipped` when not sent); `key` = batch name (or fn giving item id). `ok(results)`, `failed(results)`, `args` (values given w/ `--args` / recipe), `json`.
- `mcp(server, **defaults)` -> its tools as methods, defaults in every call: `ff = mcp("ffmpeg")`, `ff.get_media_info(file_path=f)`, `ff.pmap("get_media_info", items, key="infos")`; worth it when several tools take same id (`g = mcp("gimp", image_index=0)`: detail search says so then). `use("recipe")` runs saved recipe once in namespace: its fns & constants available, never rewritten.
- **Vars persist** between session runs: 1st tiny run printing shape of ONE result, then real run on all. Never print raw results; long output cut & saved to file anyway.
- **Failures, usage limits, call failing midway**: usage limit waited & retried automatically (transient failure too when tool only reads); when it lasts, batch stops sending, successes kept & footer says: `[calls: 12 ok, 1 failed, 7 not sent | server.tool x1 rate_limit: "..." , retry after 60s | variables kept: ...]`. Then **never redo successes**: rerun same `pmap(..., key="same")` later, sends only failed & not-sent items; after script error, continue from kept vars. Write failed w/ `timeout` may have happened: check before resending. Report to user what's still missing.
- **Writes**: tool w/o `[ro]` needs `--write` (`allow_write=true`); only when user's request asks for change, never "to be safe". Rules in `<data>/config.json` (`rules.deny`, `rules.read_only`, `rules.write`) win.
- **Long runs**: answer waits for end as long as client waits for tool (MCP entry in Claude Code: 10 min, under its `MCP_TOOL_TIMEOUT`; other client: 40 s; command line: ~100 s, under `BASH_DEFAULT_TIMEOUT_MS`; `--wait N`), then run continues as job & answer says so; `job <id>` waits for end & gives output since (`--wait 0`: quick look), `--kill` stops it. `--fresh`: separate clean process (no shared vars).
- **Recipes** (cache: unused 30 days or over size limit -> oldest go): `--save name --desc "..."` keeps working script, `search` lists it as `recipe:name(args)`, `cm run --recipe name --args '{"dir": "/x"}'` reruns; `cm run --recipe name --standalone` works w/o session (cron, CI). Save what'll clearly be asked again.

## 5. Setup, status, update, stats
`/code-mode` alone needs no setup. `cm setup` (permanent: this project, whole computer, Claude Desktop; asked in popups: where, priority, hooks, sandbox, then servers to move behind codemode), `cm status`, `cm uninstall`, `cm update` (code on disk replaces running one; asks session or PC when both found) & `cm stats` (what code mode kept out of context: in chat, chart or HTML page): `reference/setup.md`, followed step by step for any of them.

## 6. Rules
- Priority first (section 3), tokens default: follow it even when direct call "would be simpler" for loop; never `execute` for 1 call whose result needed as is (`call`, `pick` for few fields); 1 big result to filter: `execute`, digest printed.
- Never `--write` / `allow_write` unless request implies change; never `--move`, `uninstall` or `--purge` w/o user's answer; `.mcp.json` server not approved in Claude Code refused: approve it there, never around it.
- Code runs on user's computer w/ user's rights (inside OS sandbox only when on: no network, writes only in project, every hidden home entry hidden): scripts do what was asked & nothing else, no network/file access task doesn't need.
- All local: engine listens on 127.0.0.1 w/ token, audit journal (`cm stats`, `<data>/audit/`) stays on computer. Data folder: `$CODEMODE_HOME`, default `~/.local/share/codemode` (Linux), `~/Library/Application Support/codemode` (macOS), `%LOCALAPPDATA%\codemode` (Windows).
- Measure when asked: `cm stats` (`reference/setup.md`), `\python3 SKILL_DIR/scripts/bench.py` (direct calls vs code mode on scripted tasks, w/ sets for Blender & Roblox Studio), `\python3 SKILL_DIR/scripts/selftest.py` (engine).
