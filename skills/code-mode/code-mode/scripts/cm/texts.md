<!-- Texts sent to the model, one per heading (texts.py). Compressed: edit sources/ of ai-utils, then scripts/compress/compress.py build. -->

## instructions
codemode drives user's local MCP servers via code: only what code prints enters context.
{priority}
Choose:
- 1-2 calls w/ small result needed as-is: `call` (or server's own tool when loaded here).
- 3+ calls, loop over items, chain where result feeds next call, or result to filter/count/aggregate (search shows `~Nk tok` on tools measured to return a lot): `execute` w/ one Python script.
- Image you must look at: `call` (execute only gives file paths).
Flow: `search` w/ server=NAME & no query (every tool name of that server, cheap), or w/ precise words (never server name alone); detail=true for args of the 2-5 tools you'll use; then `execute`. In code: call(server, tool, **args) -> parsed data; pmap(server, tool, [args, ...], key="a name") runs parallel, puts ToolError in place of each failed item; use("recipe") runs saved recipe of helpers once; vars persist between executes -> look at shape of one result first, then process all. Print only what answer needs: counts, short table, ids, errors.{toolsearch}
Failures: usage limit -> auto wait & retry; if it lasts, batch stops, succeeded kept, footer lists failed/not sent. Never redo succeeded: run same pmap w/ same key, sends only missing items.
Writes: tool w/o [ro] needs allow_write=true; set only when user's request asks for a change.
Run longer than its wait continues as job: `job` w/ its id waits for end (wait=0: quick look).

## toolsearch
If codemode tools deferred, load needed ones in one ToolSearch (select:mcp__codemode__search,mcp__codemode__execute,mcp__codemode__job).

## app-wide
One engine for whole app (no session id: Claude Desktop): every conversation runs in it & sees same vars -> keep state under name of your own task (dict named after it), never in bare global another conversation may overwrite (an id, a list); fresh=true for clean separate run.

## tool-search
Find tools of local MCP servers (& saved recipes). Empty query: servers; w/ server=NAME: every tool name of it. query: words or regex on `tool(args) - summary`; detail=true adds args of up to 5 tools. [ro]=read only, [code]=runs script inside its app, `~N tok`=measured size of its results.

## tool-call
Call one tool of local MCP server, get result compact. pick keeps only some fields (`format.duration,streams[].codec_name`). Long result -> file: its head & path returned.

## tool-execute
Run Python against local MCP servers; only printed output returns. Helpers: call(server, tool, **args), pmap(server, tool, items, key="a name": resumable), use("recipe"), ToolError, ok(results), failed(results), args. Vars persist between calls (fresh=true: clean separate run). recipe= runs saved script, save_as= keeps this one once succeeded.

## tool-job
Background script: wait for end & get its printed output (default), look now (wait=0), kill it, or list jobs.

## note-streak
[codemode] {n} direct calls to {server} in a row ({size} of results in context). For loop, chain of calls or results to filter, run one script instead: codemode `execute` (tool mcp__codemode__execute, or code-mode skill command line); only what it prints comes back.

## note-big
[codemode] {name} returned {size}. Next time get only what matters: codemode `call` w/ pick, or `execute` & print needed fields.

## rule-tokens
tokens first (subscription): keep context small - one script for 3+ calls, print only what answer needs; probe of one result before real run fine.

## rule-cost
$ first (API): fewer API calls, each re-reads whole context - probe & work in ONE script (defensive .get()), independent searches & calls in same turn, one call w/ pick for single big result, short final answer.
