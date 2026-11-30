# code-mode: measured gain and what to optimize (2026-11-30)

Report for the assistant (and the user): every number recorded by code-mode since its installation, what they mean, and
the changes (profiles, hooks, setup) that would raise the gain. codemode 1.1.0, data folder `~/.local/share/codemode`.

Sources: `audit/audit.jsonl` (19 records, 2026-11-25 -> 2026-11-26), `sizes.log` (96 entries), `index.json` (533 tools,
8 servers), the live bench of `~/testing/code-mode-bench/live/results*.jsonl` (19 headless runs, Opus 5.5), its
`FINAL.md` / `results/tables.md`, `cm stats --all`, `cm status`, `ps`. Tokens of the codemode data are **estimates**
(chars / 3.3, ratio measured with tiktoken o200k); the bench numbers come from the API `usage` (real tokens).

## 1. Summary

| What | Number |
|---|---|
| `cm stats --all` | 4 execute runs, 81 tool calls, ~837 tok in the context for ~67.4k tok of direct calls: **-98 %** |
| Where it comes from | `ffmpeg.get_media_info`: 60 calls x ~1,050 tok = 63.0k of the 67.4k |
| Direct MCP calls (stats) | 14 calls, ~50.7k tok: **double counted**, real: 9 calls, ~26.6k tok raw, ~6.0k after the compressor |
| Compressor | 3 `get_doc` results cut: 67,978 chars, ~20.6k tok kept out (-91 % on those 3) |
| Live bench, 4 tasks (final round) | growth 85,216 -> 30,460 tok with the MCP entry (-64 %), cost $1.91 -> $1.16 (-39 %) |
| Real use outside the bench | none recorded: every execute run is the bench session of 2026-11-25 (ffmpeg only) |
| Servers used | 1 of 8 (ffmpeg); kdenlive, godot, blender only in the bench; ardour has **0 tools indexed** |
| Profiles | 2 shipped (blender, roblox-studio), 0 for the 7 other servers, no user profile folder |
| Recipes | 1 (`media-inventory`), run once |
| Engines | 8 `codemode.py serve` processes alive, 10.4-26.6 MB each (~92 MB), all attached to a live Claude session |

## 2. Interpretation

### 2.1 Where the gain comes from
The gain is the size of the results kept out, minus the script written. The cost ladder per result (sizes.log, A5):

| Tool | Avg result | What to do |
|---|---:|---|
| `ffmpeg.get_duration` | ~24 tok | direct / `call` for 1-2 files; a script only in a batch |
| `ffmpeg.convert_video` | ~94 tok | the result is small, the gain is the turns: 20 conversions = 1 script instead of 20 calls |
| `claude-platform docs.search_docs` | ~660 tok | direct is fine |
| `ffmpeg.get_media_info` | ~1,050 tok | always a script or `--pick` past 1 file: 20 files = ~21k tok direct, ~190 tok in a script |
| `ffmpeg.list_supported_codecs` | ~2,521 tok | one big list: `call --pick` / filter in a script |
| `claude-platform docs.get_doc` | ~7,571 tok (max ~12.7k) | not behind codemode (plugin server): only the compressor helps |

A single small call costs more through codemode (bench S8: 165 tok direct, 181 through the final command line, +10 %):
the skill's rule "never execute for one call" is right. The break-even is around 2 calls of ~1k tok, or 3+ calls of any
size when they chain (turns saved).

Every execute run kept 95-100 % out (A3). The code costs 148-268 tok per run; a recipe reruns it for the same price
(the standalone `media-inventory` run: 184 tok for 22.6k of results).

### 2.2 Bench by kind of task (final round, `results2.jsonl`)

| Task | Kind | Direct growth / cost | MCP entry | Skill (command line) |
|---|---|---:|---:|---:|
| S1 media inventory, 20 files | fan-out, big results | 48,841 / $0.701 | 8,161 (-83 %) / $0.272 (-61 %) | 5,414 (-89 %) / $0.292 (-58 %) |
| S7 Godot scene, 10 nodes | sequential chain | 13,605 / $0.420 | 4,566 (-66 %) / $0.239 (-43 %) | 3,199 (-76 %) / $0.273 (-35 %) |
| S4 Kdenlive montage | chain over a 102-tool server | 16,054 / $0.491 | 10,940 (-32 %) / $0.348 (-29 %) | 10,127 (-37 %) / $0.440 (-10 %) |
| B1 Blender, 30 objects | server that already runs code | 6,716 / $0.303 | 6,793 (+1 %) / $0.297 (-2 %) | 3,988 (-41 %) / $0.299 (-1 %) |

- **Fan-out of big results** is where code mode shines; **chains** gain through turns (S7: 14 API calls -> 8 / 6).
- **Kdenlive is the weakest**: the model spends calls finding the tools among 102 (round 1, before the search fix: 14 API
  calls with 4 broad searches, 15,249 tok, only -5 %; round 2: 11 calls). The direct way used 9 API calls; the MCP entry
  used 11, so its `sum in` (every call re-reads the context) is higher (406k vs 349k): the gain is all in the output
  (3.7k vs 7.2k) and the growth. A profile naming the workflow tools removes the search rounds (O4).
- **Blender**: the server is its own code mode (`execute_blender_code`), the MCP entry gains nothing, as its profile says.
  The skill's -41 % growth is partly an artifact: SKILL.md sits in the first request (see 2.3).
- `F` (direct, folder listable) is the fair direct S1: 20 `get_media_info` calls, 25 turns, 48.8k growth.

### 2.3 MCP entry or command line
The command line's growth looks lower because its SKILL.md (~3.1k-3.6k tok) is already in `first in` (34.5k against
30.9k for the MCP entry). At the end of the task (`last in`) the MCP entry is cheaper on every task: S1 37,222 vs 38,585,
S4 41,028 vs 44,191, S7 35,214 vs 37,186, B1 37,188 vs 38,020, and cheaper in $ on all four. The MCP entry is
registered at user scope now: it is the one to use; the command line is the fallback when it is not there.

### 2.4 Direct calls: the double hook
Every direct MCP call of the 2026-11-26 session appears **twice** in the audit and in sizes.log, at the same second,
once with `cut 0` and once with the cut (A1). Two PostToolUse hooks run for the same call:
- the user-level hook of `~/.claude/settings.json`: `codemode.py hook remind` (no compressor), written by `setup`;
- the hook of the skill frontmatter, turned on when `/code-mode` is invoked: `remind` + `compress`.

Effects: `cm stats` doubles the direct calls (14 -> 9 real) and their tokens (~50.7k -> ~26.6k real); sizes.log counts
the docs tools twice (the averages stay right); the streak of the reminder grows by 2 per call, so it fires at the 2nd
call instead of the 3rd and can be written twice; two Python processes start per MCP call (~50-100 ms each). The
2026-11-25 entries are single (the user-level hook did not exist yet: `install.json` is from 2026-11-26 15:40).

Corrected direct numbers: ffmpeg 4 calls, 8,567 chars (~2.6k tok); docs 5 calls (3 `get_doc`, 2 `search_docs`),
79,305 chars (~24.0k tok), of which 67,978 cut -> ~3.4k tok actually read. Only the session where `/code-mode` was
invoked had the compressor: **in every other session a `get_doc` of 12.7k tok goes into the context whole** (O2).

### 2.5 Estimates against real tokens
The 20 `get_media_info` of job j2 are estimated at 20,873 tok direct (3.3 chars/token); the first bench measured the same
20 calls at 26,155 tok (tiktoken, with the call arguments and the duplicated `structuredContent`: 23,283 without it).
So `cm stats` **underestimates** the direct cost by 10-20 %: its savings are conservative.

### 2.6 Time
`get_media_info`: median 290 ms (160-2,404 ms); `convert_video` (x265): median 10.6 s (2.6-23.8 s), 20 of them with
`pmap(limit=4)` took 57 s and went to the background after 40 s as designed. The bench's run time through codemode
equals the tool time once the servers are kept alive (tables.md: S1 2.5 s for 0.7 s of tool time, S4 3.5 s for 3.6 s).

### 2.7 Engines
8 `codemode.py serve` (the MCP entry of each Claude session): 4 `claude -r` resumed a day ago, 1 claude-cluster spare
(`bg-spare`), 1 headless `claude -p`, 2 interactive. 10.4-11.3 MB idle, 26.6 MB for the session that ran scripts; every
parent is alive, so no leak. It is the price of the user-scope registration (~11 MB per open session).

## 3. Optimizations, ranked

| # | Change | Gain | Effort |
|---|---|---|---|
| O1 | Fix the double hook | right stats, reminder at the 3rd call, one process less per MCP call | small: `cm/hooks.py` + the skill frontmatter |
| O2 | Compressor at user scope | `get_doc`-like results (7.6k avg, 12.7k max) cut in every session (-91 % measured) | one command |
| O3 | ffmpeg profile | the only server really used: the rules of 2.1 shown at the first search | one file (draft in 4) |
| O4 | kdenlive profile | the search rounds of S4 (2-5 API calls, the weakest task) | one file (draft in 4) |
| O5 | godot profile | S7 already -66 %; fewer `--detail` rounds | one file (draft in 4) |
| O6 | ardour: 0 tools indexed | the server cannot be used through codemode today | `cm doctor`, then reindex |
| O7 | Recipes for repeated tasks | a rerun costs ~180 tok whatever the size | `--save` when a task comes back |
| O8 | Calibrate the estimator | stats within ~5 % instead of -20 % | compare with the bench `usage` |
| O9 | Profiles for audacity (144 tools), obs (127), gimp (79) | same kind of gain as kdenlive (big tool lists) | after the first real use (measure first) |

**O1 - double hook.** Two parts: (a) the skill-frontmatter hook returns at once when `install.json` lists a user-level
hook (the user-level one does the work); (b) as a safety net, `hook` keeps the last `tool_use_id` of the session in its
state file and skips a second run for the same id (sizes / audit recorded once). Then (a) needs the user-level hook to
carry the compressor too, so O1 goes with O2. Add a selftest case: two hooks on one event -> one audit record.

**O2 - compressor everywhere.** `cm setup --scope user --hooks remind,compress` (priority `tokens`: threshold ~2,500 tok).
It covers the servers that cannot be moved behind codemode (plugin servers such as claude-platform docs).

**O6 - ardour.** `index.json` holds 0 tools for it: either it failed to start when the index was built, or it lists
nothing until Ardour runs. `cm doctor`, then `cm search --server ardour` with Ardour open; if it only works with the
application open, a profile saying so (like Blender).

**O8 - estimator.** `CHARS_PER_TOKEN = 3.3` (`cm/paths.py`). For the 20 `get_media_info` the measured direct cost is
11-25 % above the estimate (23,283 tok without the duplicated `structuredContent`, 26,155 with it, against 20,873
estimated): for this JSON the ratio is nearer 3.0. Possible: 3.0 for JSON-looking text and 3.5 for prose, plus the
duplicated `structuredContent` counted when the server sends it; or calibrate from a live bench run (`growth` against
the estimated sizes of the same calls).

## 4. Draft profiles

Drop into `~/.local/share/codemode/profiles/` (user) or `skills/code-mode/code-mode/profiles/` (shipped). Format of
`cm/profiles.py`: `tools:` / `server:` header lines, `---`, then the notes.

`ffmpeg.md`:
```text
tools: get_media_info, list_supported_codecs, convert_video
server: *ffmpeg*
---
ffmpeg: get_media_info returns ~1k tokens of JSON per file (format + every stream): for 2+ files ONE execute with pmap
printing only the fields asked (duration, codecs, resolution, fps, size); for one file call --pick
"format.duration,format.size,streams[].codec_name,streams[].width,streams[].height". list_supported_codecs and
list_supported_formats are one big list (~2.5k tokens): filter it in a script. get_duration, get_video_resolution,
get_frame_count are tiny: direct or call for 1-2 files. Conversions (convert_video, compress_video, two_pass_encode,
batch_convert, the HLS / DASH tools) take 3-25 s per file: pmap with limit=4, expect a background job (job --wait), and
check the outputs with os.path.getsize instead of probing them again. Prefer the dedicated tools to run_custom_ffmpeg.
Everything that writes a file needs allow_write.
```

`kdenlive.md`:
```text
tools: timeline_add_clips, project_new
server: *kdenlive*
---
Kdenlive has 102 tools: never search broadly. The usual chain: project_new or project_open -> bin_import_clip /
bin_import_folder -> bin_list_clips (the clip ids) -> timeline_add_clips (many clips in ONE call) -> clip_fade,
transition_add, filter_add -> project_save; checks: timeline_get_info, filter_list, timeline_get_duration. search
--detail on those names once, then the whole chain in ONE execute script (the ids of a step feed the next), printing
ids, counts and the final duration. Prefer the batch tools (timeline_add_clips, keyframe_set_many,
timeline_assemble_ranges) to one call per item. preview_frame, preview_frames, preview_gif and export_thumbnail return
images: through call only, when a look is needed. Renders (export_render, render_queue_*) are long: start them, poll
render_progress in the script with a sleep, print the end. Changes need allow_write.
```

`godot.md`:
```text
tools: add_node, create_scene
server: *godot*
---
Godot: a scene is a chain (create_scene, add_node for every node under its parent, save_scene): ONE execute script with
the node list in Python, printing the node count and the saved path. get_project_info / list_projects once at the
start. run_project -> get_debug_output -> stop_project in the same script, printing only the error lines.
launch_editor opens a window: only when asked. Changes need allow_write.
```

## 5. Fixed costs (from the bench, for reference)

| Item | Tokens |
|---|---:|
| 7 local servers, tool search off (533 tool definitions) | 92,290 per request |
| 7 local servers, tool search on (tool names only) | ~5,514 per request |
| codemode MCP entry (search / call / execute / job) | 395 |
| SKILL.md of code-mode, when loaded | ~3,088 (once per session) |

All 8 servers are now behind codemode (`cm status`: moved from the Claude Code user config), so the ~5.5k tok of
their tool names left every request; the 395 tok of the MCP entry replaced them.

## 6. Raw data

Generated from the files listed at the top (`analyze.py` of the session). Times are local, sessions are shortened to 8
characters, `~tok` = chars / 3.3.

### A1. Audit journal, every record (19)

| time | op | session | what | detail |
|---|---:|---:|---:|---:|
| 11-25 00:27:48 | direct | 93e78d1a | ffmpeg.get_duration | chars 84 (~26 tok), cut 0 |
| 11-25 00:27:48 | direct | 93e78d1a | ffmpeg.get_duration | chars 84 (~26 tok), cut 0 |
| 11-25 00:27:48 | direct | 93e78d1a | ffmpeg.get_duration | chars 82 (~25 tok), cut 0 |
| 11-25 00:27:49 | direct | 93e78d1a | ffmpeg.list_supported_codecs | chars 8317 (~2521 tok), cut 0 |
| 11-25 00:30:51 | execute | 93e78d1a | job j1 | done, 56956 ms, 20 calls, code 487 ch, out 26 ch, write True, fresh False, sandbox False |
| 11-25 00:31:01 | execute | 93e78d1a | job j2 | done, 863 ms, 20 calls, code 563 ch, out 51 ch, write False, fresh False, sandbox False |
| 11-25 00:31:04 | execute | standalo | job j1 recipe media-inventory | done, 2791 ms, 20 calls, code 563 ch, out 41 ch, write False, fresh False, sandbox False |
| 11-25 00:31:18 | execute | 93e78d1a | job j1 | done, 2378 ms, 20 calls, code 883 ch, out 146 ch, write False, fresh False, sandbox True |
| 11-25 00:53:45 | call | step4 | ffmpeg.get_duration | ok True, out 12, raw 65 |
| 11-26 19:21:23 | direct | 72465f88 | plugin_claude-platform_docs.search_docs | chars 2740 (~831 tok), cut 0 |
| 11-26 19:21:23 | direct | 72465f88 | plugin_claude-platform_docs.search_docs | chars 2740 (~831 tok), cut 0 |
| 11-26 19:21:28 | direct | 72465f88 | plugin_claude-platform_docs.get_doc | chars 41999 (~12727 tok), cut 0 |
| 11-26 19:21:28 | direct | 72465f88 | plugin_claude-platform_docs.get_doc | chars 41999 (~12727 tok), cut 39675 |
| 11-26 19:22:28 | direct | 72465f88 | plugin_claude-platform_docs.search_docs | chars 1617 (~490 tok), cut 0 |
| 11-26 19:22:28 | direct | 72465f88 | plugin_claude-platform_docs.search_docs | chars 1617 (~490 tok), cut 0 |
| 11-26 19:22:33 | direct | 72465f88 | plugin_claude-platform_docs.get_doc | chars 9688 (~2936 tok), cut 0 |
| 11-26 19:22:33 | direct | 72465f88 | plugin_claude-platform_docs.get_doc | chars 9688 (~2936 tok), cut 7365 |
| 11-26 19:22:34 | direct | 72465f88 | plugin_claude-platform_docs.get_doc | chars 23261 (~7049 tok), cut 0 |
| 11-26 19:22:34 | direct | 72465f88 | plugin_claude-platform_docs.get_doc | chars 23261 (~7049 tok), cut 20938 |

### A2. Engine calls inside execute, per tool

| tool | calls | failed | retried | args chars | result chars | avg result ch | avg result tok | direct cost tok (args+results) | ms min | ms median | ms max |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| ffmpeg.get_media_info | 60 | 0 | 0 | 4414 | 207811 | 3463 | 1050 | 64311 | 160 | 290 | 2404 |
| ffmpeg.convert_video | 20 | 0 | 0 | 3987 | 6164 | 308 | 94 | 3077 | 2555 | 10635 | 23799 |

### A3. Execute runs: context cost against the same calls direct

| job | session | calls | time | direct tok | code tok | output tok | context tok | saved |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| j1 | 93e78d1a | 20 | 57.0 s | 3077 | 148 | 8 | 156 | 95 % |
| j2 | 93e78d1a | 20 | 0.9 s | 20873 | 171 | 16 | 187 | 100 % |
| j1 (media-inventory) | standalo | 20 | 2.8 s | 22566 | 171 | 13 | 184 | 100 % |
| j1 | 93e78d1a | 20 | 2.4 s | 20873 | 268 | 45 | 312 | 99 % |
| **total** |  | 80 |  | 67387 |  |  | 837 | 99 % |

### A4. Direct MCP calls seen by the hook, per tool

| tool | calls | chars | ~tok | max chars | cut | ~tok saved by cut | sessions |
|---|---:|---:|---:|---:|---:|---:|---:|
| plugin_claude-platform_docs.get_doc | 6 | 149896 | 45424 | 41999 | 3 | 20600 | 1 |
| plugin_claude-platform_docs.search_docs | 4 | 8714 | 2641 | 2740 | 0 | 0 | 1 |
| ffmpeg.list_supported_codecs | 1 | 8317 | 2521 | 8317 | 0 | 0 | 1 |
| ffmpeg.get_duration | 3 | 250 | 76 | 84 | 0 | 0 | 1 |

### A5. sizes.log (what search shows as ~N tok), per tool

| tool | entries | calls in audit | same as previous line | min ch | avg ch | max ch | avg ~tok |
|---|---:|---:|---:|---:|---:|---:|---:|
| plugin_claude-platform_docs.get_doc | 6 | 6 | 3 | 9688 | 24982 | 41999 | 7571 |
| ffmpeg.list_supported_codecs | 1 | 1 | 0 | 8317 | 8317 | 8317 | 2521 |
| ffmpeg.get_media_info | 60 | 60 | 7 | 3113 | 3463 | 3697 | 1050 |
| plugin_claude-platform_docs.search_docs | 4 | 4 | 2 | 1617 | 2178 | 2740 | 660 |
| ffmpeg.convert_video | 20 | 20 | 7 | 307 | 308 | 309 | 94 |
| ffmpeg.get_duration | 4 | 3 | 1 | 65 | 78 | 84 | 24 |

### A6. Tool index and profiles

| server | tools indexed | calls recorded | profile |
|---|---:|---:|---:|
| ardour | 0 | 0 | - |
| kdenlive | 102 | 0 | - |
| godot | 14 | 0 | - |
| obs | 127 | 0 | - |
| blender | 10 | 0 | blender |
| gimp | 79 | 0 | - |
| audacity | 144 | 0 | - |
| ffmpeg | 57 | 84 | - |

Shipped profiles: blender, roblox-studio; user profiles folder: absent

### A7. Live bench (claude -p, Opus 5.5): every run of results.jsonl / results2.jsonl

| file | task | way | API calls | turns | first in | last in | growth | sum in | sum out | cost $ | s | mcp tool uses | tool uses |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| results | S1 | D | 11 | 14 | 32104 | 59657 | 31906 | 444412 | 11065 | 0.683 | 118.8 | 6 | 13 |
| results | S1 | M | 6 | 6 | 30870 | 38795 | 9256 | 206415 | 4120 | 0.334 | 43.4 | 4 | 5 |
| results | S1 | K | 5 | 5 | 34438 | 40575 | 7628 | 184549 | 4187 | 0.330 | 45.8 | 0 | 4 |
| results | S4 | D | 9 | 39 | 32292 | 47435 | 16054 | 349359 | 7180 | 0.491 | 68.8 | 36 | 38 |
| results | S4 | M | 14 | 14 | 30934 | 45315 | 15249 | 554217 | 3917 | 0.450 | 57.2 | 10 | 13 |
| results | S4 | K | 11 | 11 | 34558 | 42875 | 9159 | 431336 | 4680 | 0.422 | 67.1 | 0 | 10 |
| results | S7 | D | 14 | 15 | 30569 | 43570 | 13605 | 513977 | 3487 | 0.420 | 57.0 | 11 | 14 |
| results | S7 | M | 7 | 7 | 30946 | 34942 | 4281 | 231348 | 1531 | 0.257 | 27.9 | 4 | 6 |
| results | S7 | K | 4 | 4 | 34567 | 37533 | 3460 | 142812 | 1978 | 0.269 | 29.2 | 0 | 3 |
| results2 | S1 | M | 6 | 6 | 30911 | 37222 | 8161 | 201884 | 3387 | 0.272 | 40.9 | 4 | 5 |
| results2 | S1 | K | 4 | 4 | 34530 | 38585 | 5414 | 144340 | 3497 | 0.292 | 39.0 | 0 | 3 |
| results2 | S4 | M | 11 | 11 | 30968 | 41028 | 10940 | 406003 | 3689 | 0.348 | 55.3 | 8 | 10 |
| results2 | S4 | K | 12 | 12 | 34640 | 44191 | 10127 | 479530 | 5323 | 0.440 | 76.9 | 0 | 11 |
| results2 | S7 | M | 8 | 8 | 30974 | 35214 | 4566 | 265274 | 1909 | 0.239 | 34.3 | 4 | 7 |
| results2 | S7 | K | 6 | 6 | 34649 | 37186 | 3199 | 216216 | 2362 | 0.273 | 35.1 | 0 | 5 |
| results2 | S1 | F | 6 | 25 | 32143 | 77744 | 48841 | 288632 | 6447 | 0.701 | 61.0 | 20 | 24 |
| results2 | B1 | D | 5 | 5 | 31049 | 37347 | 6716 | 171374 | 3501 | 0.303 | 39.6 | 3 | 4 |
| results2 | B1 | M | 6 | 6 | 30896 | 37188 | 6793 | 203724 | 2905 | 0.297 | 37.0 | 4 | 5 |
| results2 | B1 | K | 5 | 5 | 34506 | 38020 | 3988 | 181695 | 2915 | 0.299 | 36.1 | 0 | 4 |

ways: D = direct MCP, M = codemode MCP entry, K = skill command line, F = direct with the folder listable

### A8. Engines running now

| pid | age | RSS | parent |
|---|---:|---:|---:|
| 17783 | 1-02:14:22 | 10.4 MB | claude -r |
| 20997 | 1-02:11:47 | 10.5 MB | claude -r |
| 24949 | 1-02:09:40 | 10.5 MB | claude bg-spare --bg-spare /tmp/cc-daemo |
| 43556 | 1-02:01:42 | 10.4 MB | claude -r |
| 46758 | 1-02:00:07 | 10.5 MB | claude -r |
| 2300528 | 04:50:05 | 10.9 MB | claude |
| 2508131 | 02:33:54 | 11.3 MB | claude -p --input-format stream-json --o |
| 2761644 | 32:00 | 26.6 MB | claude --resume 607d3c12-100e-479b-bcaa- |
