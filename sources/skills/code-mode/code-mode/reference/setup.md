# Setup, status, removal, update, stats (code-mode)

Followed when the user asks to set code mode up, for its status, its update, its removal or its stats. `cm` = the
command of the SKILL.md (section 2).

`/code-mode` alone needs no setup. `setup` makes it permanent: ask with `interactive-questions` (French), first popup:
1. **"Où l'installer ?"** - `Ce projet` (`--scope project`) · `Tout le PC (Recommended)` (`--scope user`) · `Claude
   Desktop aussi` (adds `--desktop`).
2. **"Que prioriser ?"** - `Tokens (abonnement) (Recommended)`: the context, what a Pro / Max subscription counts ·
   `Coût en $ (API)`: fewer API calls, for a session billed per token (an API key) -> `--priority tokens|cost`.
   Say that `/code-mode cout` or `/code-mode tokens` changes it for one session.
3. **"Quels hooks ?"** (multi) - `Rappel (Recommended)` · `Compresseur` · `Plafond Bash` · `Images réduites` -> `--hooks remind,compress,cap,images` (`none`: only sizes).
4. **"Sandbox du code ?"** - `Non (Recommended)` · `Oui` (`cm doctor` says whether it exists here: bubblewrap on Linux,
   sandbox-exec on macOS, none on Windows). **No answer = off**: `--sandbox off`.

Second popup, only with `--scope user`: **"Quels serveurs passer derrière codemode ?"** (multi choice; list them with
`cm setup --scope user --move all --dry-run`): the chosen ones leave Claude Code's own list (their tool names leave the
context, they only start when used) and stay usable through codemode; say that direct calls to them are gone. Keep
direct a server whose images are looked at all the time.

Then `cm setup --scope user --priority tokens --move ffmpeg,kdenlive --hooks remind,compress,cap,images --sandbox off [--desktop]
[--dry-run]`, show
its report, and say: open sessions keep their tools until restarted; Claude Desktop must be quit and reopened.
`cm status` shows what is installed and running; `cm uninstall [--scope project|user|all] [--purge]` gives the moved
servers back and removes the registration and the hooks (ask which scope first).

`cm uninstall` exits 1 when a moved server cannot be put back (its name is taken, a config is not valid JSON): codemode stays
registered, nothing is overwritten. Show the user the lines of the output, which name the server and what to do.

`cm restore SERVER...`: only these moved servers go back to their client (exit 1 when one could not), codemode stays.
For a program: `cm status --format json` (`version`, server states, tokens saved, never a command, address or variable
of a server; fields: `cm status --help`) and `cm hooks --set ...|--off --dry-run` (files touched, nothing written).

**`lazy`**: `cm lazy on` makes each new session start the server at its first tool call; until then a small relay holds
the connection (about 5 MB instead of 16), with the same tools and instructions. The first call also waits for the
server to start. No registration changes, running sessions keep what they have, `cm lazy off` goes back, `cm lazy` says
which. Before that first call, a command line run of the same session gets its own engine (other variables).

**`update`** puts the code on disk in place of the running one (after the skill changed). `cm update` (or
`cm update --scope session|pc` when given) finds what there is: **one found** -> it updates it, no question; **both
found** (set up on the computer and an engine in this session: exit 3, nothing done) -> ask with
`interactive-questions`: **"Mettre à jour quoi ?"** - `Cette session (Recommended)` (only its engine: the other sessions
keep their variables) · `Tout le PC` (every session, Claude Desktop, the registrations and hooks written again, the
brokers of the shared servers), then `cm update --scope session|pc`. What it does: the MCP entry reloads **in place**
once idle (same process and pipes, no `/mcp` needed, the tools listed again), a daemon stops and its next command starts
the new code, a broker ends once idle. Show its report and say: the variables of a reloaded session start empty, a
running job delays its engine until it ends, a line "too old to reload in place" means `/mcp` -> codemode ->
Reconnect in that session (once, for an engine started before 1.2.0).

**`stats`**: what code mode kept out of the context, from the local audit journal. `cm stats` (this session; `--all`,
`--period 1d|7d|30d|all`), `--by kind|server|tool|profile|failure|day|session` for one table. Show it this way:
- in the chat: `cm stats --format md` (`--by ...` for a table) and its Markdown **as it is** (the tables render);
- a chart, when a chart tool exists here (`mcp__easel__chart`): `--format json`, then `by.day` (context against saved
  tokens per day) or `by.server` (saved per server);
- the full view: `cm stats --format html [--out FILE]` writes one page (period switch, totals, charts per day, tables by
  kind, server, tool, profile, failure and session, light and dark): give its path to open in a browser.
Tokens are estimated from the characters (2.1 a token); `$` = Opus 5.5 API prices (a token kept out ~$10 a million, a
token not written ~$30). Python-only runs, searches and job waits are shown, never counted as saved.
