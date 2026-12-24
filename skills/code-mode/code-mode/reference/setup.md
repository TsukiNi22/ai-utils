# Setup, status, removal, update, stats (code-mode)

Followed when user asks code mode setup|status|update|removal|stats. `cm` = cmd of SKILL.md (section 2).

`/code-mode` alone needs no setup. `setup` makes it permanent: ask w/ `interactive-questions` (French), 1st popup:
1. **"Où l'installer ?"** - `Ce projet` (`--scope project`) · `Tout le PC (Recommended)` (`--scope user`) · `Claude Desktop aussi` (adds `--desktop`).
2. **"Que prioriser ?"** - `Tokens (abonnement) (Recommended)`: context, what Pro/Max subscription counts · `Coût en $ (API)`: fewer API calls, for session billed per token (API key) -> `--priority tokens|cost`. Say `/code-mode cout` or `/code-mode tokens` changes it for one session.
3. **"Quels hooks ?"** (multi) - `Rappel (Recommended)` · `Compresseur` · `Plafond Bash` · `Images réduites` -> `--hooks remind,compress,cap,images` (`none`: only sizes).
4. **"Sandbox du code ?"** - `Non (Recommended)` · `Oui` (`cm doctor` says whether it exists here: bubblewrap on Linux, sandbox-exec on macOS, none on Windows). **No answer = off**: `--sandbox off`.

2nd popup, only w/ `--scope user`: **"Quels serveurs passer derrière codemode ?"** (multi; list via `cm setup --scope user --move all --dry-run`): chosen ones leave Claude Code's own list (tool names leave context, start only when used) & stay usable via codemode; say direct calls to them gone. Keep direct a server whose images are looked at all the time.

Then `cm setup --scope user --priority tokens --move ffmpeg,kdenlive --hooks remind,compress,cap,images --sandbox off [--desktop]
[--dry-run]`, show
its report, and say: open sessions keep their tools until restarted; Claude Desktop must be quit and reopened.
`cm status` shows what is installed and running; `cm uninstall [--scope project|user|all] [--purge]` gives moved

`cm uninstall` exits 1 when moved server cannot be put back (its name is taken, config is not valid JSON): codemode stays registered, nothing is overwritten. Show user lines of output, which name server and what to do.
servers back and removes registration and hooks (ask which scope first).

`cm restore SERVER...`: only these moved servers go back to their client (exit 1 when one could not), codemode stays.
For program: `cm status --format json` (`version`, server states, tokens saved, never command, address or variable
of server; fields: `cm status --help`) and `cm hooks --set ...|--off --dry-run` (files touched, nothing written).

**`update`** puts code on disk in place of running one (after skill changed). `cm update` (or `cm update --scope session|pc` when given) finds what exists: **one found** -> updates it, no question; **both found** (set up on computer & engine in this session: exit 3, nothing done) -> ask w/ `interactive-questions`: **"Mettre à jour quoi ?"** - `Cette session (Recommended)` (only its engine: other sessions keep their variables) · `Tout le PC` (every session, Claude Desktop, registrations & hooks rewritten, brokers of shared servers), then `cm update --scope session|pc`. Effects: MCP entry reloads **in place** once idle (same process & pipes, no `/mcp` needed, tools relisted), daemon stops & its next cmd starts new code, broker ends once idle. Show report & say: vars of reloaded session start empty; running job delays its engine until it ends; line "too old to reload in place" -> `/mcp` -> codemode -> Reconnect in that session (once, for engine started before 1.2.0).

**`stats`**: what code mode kept out of context, from local audit journal. `cm stats` (this session; `--all`, `--period 1d|7d|30d|all`), `--by kind|server|tool|profile|failure|day|session` for one table. Show it:
- in chat: `cm stats --format md` (`--by ...` for table) & its Markdown **as is** (tables render);
- chart, when chart tool exists here (`mcp__easel__chart`): `--format json`, then `by.day` (context vs saved tokens/day) or `by.server` (saved/server);
- full view: `cm stats --format html [--out FILE]` writes one page (period switch, totals, charts/day, tables by kind, server, tool, profile, failure & session, light & dark): give its path to open in browser.
Tokens estimated from chars (2.1/token); `$` = Opus 5.5 API prices (token kept out ~$10/M, token not written ~$30). Python-only runs, searches & job waits shown, never counted as saved.
