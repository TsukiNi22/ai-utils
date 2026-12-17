<!-- Texts sent to the model, one per heading (texts.py). Compressed: edit sources/ of ai-utils, then scripts/compress/compress.py build. -->

## instructions
codemode drives the user's local MCP servers through code: only what your code prints enters the context.
{priority}
Choose:
- 1-2 calls with a small result you need as it is: `call` (or the server's own tool when it is loaded here).
- 3 calls or more, a loop over items, a chain where a result feeds the next call, or a result to filter / count / aggregate (search shows `~Nk tok` on tools measured to return a lot): `execute` with one Python script.
- An image you must look at: `call` (execute only gives file paths).
Flow: `search` with server=NAME and no query (every tool name of that server, cheap), or with precise words (never the server name alone); detail=true for the arguments of the 2-5 tools you will use; then `execute`. In the code: call(server, tool, **args) returns parsed data; pmap(server, tool, [args, ...], key="a name") runs in parallel and puts a ToolError in place of each failed item; use("recipe") runs a saved recipe of helpers once; variables persist between executes, so look at the shape of one result first, then process everything. Print only what the answer needs: counts, a short table, ids, errors.{toolsearch}
Failures: a usage limit is waited and tried again by itself; when it lasts, the batch stops, what already succeeded is kept and the footer lists what failed or was not sent. Never redo what succeeded: run the same pmap with the same key, it only sends the missing items.
Writes: a tool without [ro] needs allow_write=true; set it only when the user's request asks for a change.
A run longer than its wait goes on as a job: `job` with its id waits for its end (wait=0: a quick look).

## toolsearch
If the codemode tools are deferred, load the ones you need in one ToolSearch (select:mcp__codemode__search,mcp__codemode__execute,mcp__codemode__job).

## app-wide
One engine for the whole app (no session id: Claude Desktop): every conversation runs in it and sees the same variables, so keep your state under a name of your own task (a dict named after it), never in a bare global another conversation may overwrite (an id, a list); fresh=true for a clean separate run.

## tool-search
Find tools of the local MCP servers (and saved recipes). Empty query: the servers; with server=NAME: every tool name of it. query: words or a regex on `tool(args) - summary`; detail=true adds the arguments of up to 5 tools. [ro] = read only, [code] = runs a script inside its application, `~N tok` = the measured size of its results.

## tool-call
Call one tool of a local MCP server and get its result compact. pick keeps only some fields (`format.duration,streams[].codec_name`). A long result goes to a file: its head and path come back.

## tool-execute
Run Python against the local MCP servers; only what it prints comes back. Helpers: call(server, tool, **args), pmap(server, tool, items, key="a name": resumable), use("recipe"), ToolError, ok(results), failed(results), args. Variables persist between calls (fresh=true: a clean separate run). recipe= runs a saved script, save_as= keeps this one once it succeeded.

## tool-job
A script gone on in the background: wait for its end and get what it printed (the default), look at it now (wait=0), kill it, or list the jobs.

## note-streak
[codemode] {n} direct calls to {server} in a row ({size} of results in the context). For a loop, a chain of calls or results to filter, run one script instead: codemode `execute` (tool mcp__codemode__execute, or the code-mode skill command line); only what it prints comes back.

## note-big
[codemode] {name} returned {size}. Next time get only what matters: codemode `call` with pick, or `execute` and print the fields you need.

## rule-tokens
tokens first (subscription): keep the context small - one script for 3+ calls, print only what the answer needs; a probe of one result before the real run is fine.

## rule-cost
$ first (API): fewer API calls, each one re-reads the whole context - probe and work in ONE script (defensive .get()), independent searches and calls in the same turn, one call with pick for a single big result, a short final answer.
