# Code mode skills

<img src="code-mode/assets/logo.png" alt="code mode" width="120">

A direct MCP call puts its whole result in the context and costs one model turn. With `code-mode` one Python script
calls the same tools and **only what it prints comes back**. The idea comes from Cloudflare
([Code Mode](https://blog.cloudflare.com/code-mode/)) and Anthropic
([Code execution with MCP](https://www.anthropic.com/engineering/code-execution-with-mcp)); here it uses the servers
already declared on a computer, with nothing to host.

## Skills
<!-- generated:skills -->
| Skill | What it does | Installs with it |
|---|---|---|
| [`code-mode`](code-mode/SKILL.md) | Code mode for the local MCP servers: one Python script calls the tools and only what it prints enters the context (-50 to -90% tokens on batches, chains and big results). One engine without dependency, two entries picked by themselves (MCP tools `search` / `call` / `execute` / `job`, or a command line), background jobs, usage limits waited and partial failures resumed without redoing what succeeded, recipes kept like a cache, measured result sizes, profiles for Blender and Roblox Studio, hooks (reminder, compressor, Bash pass, images), optional OS sandbox; `/code-mode` for this session, `/code-mode setup` for a project, the whole computer or Claude Desktop. | [`interactive-questions`](../ai/interactive-questions/SKILL.md) |
<!-- /generated:skills -->

The *Installs with it* column comes from each `requires.txt`: `./setup.sh install <skill>` installs them too.

## What it saves
Opus 5.5 doing each task in Claude Code: tokens added to the context, and the cost.

| Task | Direct calls | Codemode MCP | Skill, command line |
|---|---:|---:|---:|
| media inventory, 20 files | 48,841, $0.70 | 8,161 (-83 %), $0.27 | 5,414 (-89 %), $0.29 |
| Kdenlive montage, 15 clips | 16,054, $0.49 | 10,940 (-32 %), $0.35 | 10,127 (-37 %), $0.44 |
| Godot scene, 10 nodes | 13,605, $0.42 | 4,566 (-66 %), $0.24 | 3,199 (-76 %), $0.27 |
| Blender, 30 objects | 6,716, $0.30 | 6,793 (+1 %), $0.30 | 3,988 (-41 %), $0.30 |

> [!NOTE]
> 4 tasks: -64 % tokens and -39 % cost through the MCP entry. Blender gains nothing: its `execute_blender_code` is
> already code mode. A single small call stays direct (it costs more through a script).

## How it works
One engine in Python (standard library only, Linux / macOS / Windows), two entries on it:

| Entry | Where | What it is |
|---|---|---|
| MCP tools `search`, `call`, `execute`, `job` | Claude Code and Claude Desktop, after `setup` | `codemode.py serve`: a stdio MCP server whose `instructions` carry the rules of use |
| command line `codemode.py search / call / run / job` | Claude Code, any agent with a shell, cron, CI | the same engine through a local daemon of the session (or `--standalone`) |

- The servers are the ones **already declared**: Claude Code (user, local, approved `.mcp.json`), Claude Desktop, and
  the ones `setup --move` took behind codemode. They start at first use and their tool list is kept in an index.
- The code runs in a **separate process** that only talks to the engine: it can be killed, it never sees the secrets
  of the servers, and it can be closed in an OS sandbox (bubblewrap, sandbox-exec) when the user turns it on.
- **One entry for short and long work**: `execute` answers when the script ends; after 40 s it goes on as a background
  job followed with `job`.
- **Failures in the middle**: a usage limit is waited and tried again, a batch stops sending when a server stays
  limited or goes down, what succeeded is kept, and the same `pmap(..., key=...)` run again only sends what is missing.
- **Recipes**: a script that worked is kept under a name, like a cache (unused 30 days or over the limits, the oldest
  go), found by `search` and run again without a model (`run --recipe name --standalone`).
- **Measured sizes**: the size of every result is learned; `search` shows `~1.3k tok` next to a tool, so the choice
  between a direct call and a script rests on numbers. An image counts as what the model pays to see it (its pixels),
  not as its base64 text.
- **Profiles**: notes per kind of server, shown once per session by `search` (again with `server=NAME`). Shipped:
  Blender and Roblox Studio, whose `[code]` tools already run a script inside the application (the whole task in one
  script, a summary printed). Yours go in `<data>/profiles/*.md`.
- **Sessions apart**: each session has its own engine (variables, jobs, results); recipes, the index and the config are
  common. A server that keeps one client (Roblox Studio) is reached by every session through **one shared connection**
  of the computer, so two sessions no longer take it from each other.
- **Priority**: tokens by default (a subscription), or $ (an API key: fewer API calls). Asked at setup.
- **Hooks** (Claude Code): a reminder after 3 direct calls in a row on one server, a compressor that replaces a
  direct result over ~6,000 tokens by a preview and the path of the full text (an escaped one comes back as plain text:
  5 to 25% fewer tokens), [Bash pass](#bash-pass), [images](#images).

## Where it works

| | Skill and command line | MCP tools |
|---|---|---|
| Claude Code (terminal, the Code tab of the desktop app) | yes | yes, after `/code-mode setup` |
| Claude Desktop (chat) | no shell there | yes, after `setup --desktop` (restart the app) |
| claude.ai (web, mobile) | no | no: it only reaches public remote servers, never the ones of a computer |

> [!IMPORTANT]
> Linux only so far (Python 3.9, 3.14): `python3 scripts/selftest.py` checks the engine on macOS or
> Windows.

## Usage
```bash
/code-mode                      # this session, nothing installed
/code-mode setup                # asks: where, priority (tokens by default), hooks, sandbox, which servers
/code-mode cout                 # this session: fewer API calls first ($, API key); /code-mode tokens to go back
/code-mode update               # the new code in place: this session or the whole PC (asked when both run)
/code-mode status | stats | doctor | off | uninstall
/code-mode lazy on              # new sessions start the server at their first tool call
```
```bash
python3 scripts/codemode.py search "thumbnail" --server ffmpeg
python3 scripts/codemode.py run --write script.py
python3 scripts/codemode.py run --recipe thumbnails --args '{"dir": "/videos"}' --standalone
python3 scripts/selftest.py     # the engine against a fake server: both entries, the hook, the setup, the security rules
python3 scripts/bench.py        # direct calls against code mode on scripted tasks (sets: generic, blender, roblox)
python3 scripts/codemode.py status --format json   # for a program: servers, state, tokens saved
python3 scripts/codemode.py restore ffmpeg         # a moved server back to its client
python3 scripts/codemode.py lazy on                # idle session: ~5 MB instead of ~16 (off: back)
```
[JSON](../../readme/json-output.md#codemode-status).

## Config
`<data>/config.json` (`$CODEMODE_HOME`, default `~/.local/share/codemode`, `~/Library/Application Support/codemode`,
`%LOCALAPPDATA%\codemode`); only what differs from the defaults is written.

| Key | Default | Meaning |
|---|---|---|
| `priority` | `tokens` | `tokens` (subscription) or `cost` ($, API); `cost` sets `remind_after` 2, `compress_over_tokens` 9000 |
| `lazy` | off | the server of a session starts at its first tool call (`codemode.py lazy on`) |
| `inline_wait_s` | 40 | a run still going after this continues as a job |
| `max_output_chars` | 12000 | a longer output goes to a file, its head and tail come back |
| `retry_attempts`, `retry_max_wait_s` | 3, 30 | tries on a usage limit; a longer wait is reported, not slept |
| `compress_over_tokens`, `remind_after` | 6000, 3 | thresholds of the MCP hooks |
| `bash_cap` | `chars` 4000, `head_chars` 1500, `keep_files` 200, `exclude` | the [cap](#bash-pass); `chars` 0 = off |
| `lossless` | `enabled`, `tabs`: on | the [lossless pass](#bash-pass) |
| `tsv` | on, `min_chars` 2000, `min_gain` 0.15 | [JSON tables as TSV](#bash-pass) |
| `images` | `max_width` 1024, `keep_files` 300 | the [images](#images); 0 = off |
| `recipes` | `ttl_days` 30, `max_count` 200, `max_bytes` 5 MB | the recipe cache |
| `rules` | `deny`, `read_only`, `write`: `[]` | patterns `server.tool` on top of read only by default |
| `sandbox`, `sandbox_hide`, `sandbox_writable` | off | the OS sandbox of the code and its extra paths |
| `sources`, `disabled_servers` | all on, none | where the servers are read from, which to ignore |

## Bash pass
Flag `cap`, after rtk's rewrite, on every Bash output:

| Step | Does | Measured |
|---|---|---|
| lossless | ANSI, common paths, `[xN]` runs, tabs | -1.6 % of 32,498 real outputs |
| file views (`cat`, `sed`, `git diff`) | ANSI only, lines kept exact | |
| TSV | big JSON table of flat objects | 20/21 right (JSON 19/21), -42 % |
| TSV header | keys, types, the saved JSON | nested or mixed: JSON kept |
| cap | head, tail, the whole in a file | |

```text
[full output: <file> - lines 179-1750 of 2000 cut here (~7.1k tok); read only the part you need (Read with offset / limit, Grep)]
```

| Not cut | Why |
|---|---|
| a `[full output: ...]` line | rtk or xcluster-run already kept it |
| `CODEMODE_CAP=0` in the command or the session env | another number: that cap |
| `bash_cap.exclude`, or a saved output read back | asked for that slice |
| failed commands | Claude Code cuts them itself (~10k chars) |

Excluded by default: `head`, `tail`, `sed -n`, `git diff`, `git show`.

## Images
Flag `images`: a wide image read comes back `images.max_width` px wide, the ratio kept.

| Want | Do |
|---|---|
| the full size | `Read <file>#full` |
| another width | `CODEMODE_IMAGE_MAX` in the session env |
| the resize | Pillow, else ImageMagick, else left whole |
| measured | -43 % tokens on 3,358 real image reads |

## Security
| Rule | Effect |
|---|---|
| read only by default | a tool that changes things needs `--write` / `allow_write`; `rules.deny` always wins |
| approved servers only | a `.mcp.json` server not approved in Claude Code is never started |
| local only | the engine listens on `127.0.0.1` with a private token |
| sandbox off | scripts run with the rights of the user |
| sandbox on | no network, writes only in the project, hidden files of the home out of sight |
| audit journal | every run in `<data>/audit/audit.jsonl`: code, tools, sizes |

[All the categories](../README.md) · [Installation](../../INSTALL.md)
