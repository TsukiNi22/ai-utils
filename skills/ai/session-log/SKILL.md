---
name: session-log
description: Log progress of current Claude session to several places at once, each its own way - Discord (thread per session, mentions, status edited in place, files), Telegram (topic per session), Slack, ntfy, Gotify, an API, TCP / UDP socket, a file (text, Markdown or JSON journal + status file); request & each end of turn summarized by Haiku, steps, results, files & links sent by Claude, questions, permissions & errors by hooks. /session-log with targets starts it, /session-log stop ends it, nothing given = asked (Discord recommended); its hooks installed at first launch once accepted. Use whenever user wants to log / follow / mirror a session to Discord, Telegram, Slack, a phone, a webhook, a file or a port: "log this session", "notify me on discord", "suis la session sur discord", "envoie l'avancement sur mon tel", or /session-log.
metadata:
  summary: 'Logs the progress of the current session to one or several targets at once, each in its own way: Discord (a thread per session reused, @here / the user mentioned, a status edited in place, files attached), Telegram (a topic per session, sound only when the user is needed, status edited in place, photos and documents), Slack, ntfy, Gotify, a JSON API, TCP / UDP sockets, a .log / .md / .jsonl file or a folder (a status file rewritten next to it); Claude Code hooks send the request and the end of each turn (summarized by Haiku, no fork), the questions, permissions and errors, Claude sends its steps, results, files and links; whatever waits for the user calls them (mention, sound, high priority, "à toi"); `/session-log <target>...` starts, `/session-log stop` ends, `clear` deletes what can be; the hooks installed at launch after asking (refused = no log).'
---

# Session log: the progress of this session, sent where the user wants

`SKILL_DIR` = dir of this file. `log.py` = `\python3 SKILL_DIR/scripts/log.py` (Python 3 only, `claude` for Haiku summaries). Needs shell on user's computer (Claude Code, desktop app, xcluster); claude.ai web can't run it: say so & stop. Outbound only: to receive requests from another session -> `session-link`.

## 1. Read what is given
`/session-log <info> <info>...` - each info = target, option or command:

|Given|Means|
|`stop`, `close`, `off`, `fin` (+ `s2`)|stop every target (or that one): §5|
|`status`, `list`|`log.py list`: this session's targets + last errors|
|`uninstall`|`log.py hooks uninstall`: hooks out of `~/.claude/settings.json`|
|`clear`|`log.py clear`: delete what this session's log posted where sender may (Discord, Telegram), even after stop|
|Discord webhook URL (`https://discord.com/api/webhooks/...`)|Discord|
|`https://api.telegram.org/bot<token>/sendMessage?chat_id=<id>`|Telegram (bot)|
|Slack / Mattermost webhook, `https://ntfy.sh/<topic>`, Gotify `…/message?token=…`|that service (read from address, or `#format=slack|ntfy|gotify`)|
|other `https://...`|API: 1 JSON record/event (`#format=text`: readable lines)|
|`tcp://HOST:PORT`, `udp://HOST:PORT` (`ip:port` + word tcp / udp)|socket: 1 JSON line/event (`#format=text`: coloured readable lines)|
|path: `~/logs/work.log` (aligned text), `work.md` (Markdown journal), `x.jsonl` (JSON lines), `~/logs/` (folder: Markdown journal + copy of each file sent)|file / folder (status file rewritten next to it)|
|`discord`, `telegram`, `ntfy`, `file`, `api`, `tcp`, `udp` alone|that kind, value asked (§2)|
|`level=minimal|key|all`, `mention=here|<id>|role:<id>|no`, `name=<name>`|options (per target: after `#`, ex: `<url>#mention=1234,level=all`)|

Other options after `#`: `thread=<id>` (write in that Discord thread / Telegram topic), `thread=no` (none), `ping=question+permission+...` (kinds that call user), `maxmb=N` (attachments: Discord 10, ntfy 15), `upload` (JSON API: files in multipart body), `header=Authorization:Bearer X` (API, several w/ `;`), `color=yes|no` (ANSI: text socket yes, `.log` no), `bell` (text socket rings on what calls), `emoji=no`, `avatar=<url>|no`, `format=...`.

### Each destination in its own way
Same facts per event (icon, label, text, progress of `Étape n/m`, choices of a question, counters at end, whether it waits for user), rendered each place's way:

|Destination|Grouped by session|Calls user (questions, permissions, idle, done, blocking error, end)|Live status|Files, links|`clear`|
|Discord|thread per session in forum channel, reused|`@here` / `<@id>` / role, w/ text phone shows|dashboard msg edited in place|attached, image shown inside; link as `🔗 github.com › user › repo`|yes|
|Telegram|topic per session in forum supergroup (made, reused), else session name on each msg|sound + notification; rest silent; `<@id>` link when id given|msg edited in place|photos / documents w/ text as caption; `<a>` link|yes|
|Slack / Mattermost|session in context line|`<!here>` / `<@U…>` / user group|(level `all`: status msgs)|path; `<url\|github.com › …>`|no|
|ntfy (phone)|session in title|priority 5 (question, permission, idle) / 4 (done, error, end), rest 2 (no sound)|—|each file attached; click + « Ouvrir » button|no|
|Gotify (phone)|session in title|priority 8, rest 2|—|path; click opens link|no|
|JSON API, socket JSON, `.jsonl`|`session`, `name` in each record|`attention: true`, `priority: high`|`status` in each record; `.status.json` next to `.jsonl`|`files` (name, size, sha256), `link_label`; `upload`|no|
|`.log`, socket `format=text`|banner per session (« Connexion rétablie » when it comes back)|`◀ à toi` (yellow on socket, `bell` rings)|`<log>.status` rewritten|`📎 path`, `🔗 label  url`|no (file is user's)|
|`.md`, folder|heading per session|`👉 à toi`|`<log>.status.md` rewritten (1 block/session)|image shown, files copied (folder), links|no|

Every target: **Connexion établie** at start, **Connexion rétablie** when this session already logged there, **Fin du log** (duration, steps, errors, files) at end; progress line shaped like Discord's (`━━━━━━━━──────── 2/4 · 50 %`).

## 2. Ask what is missing (`interactive-questions`, never guessed)
Nothing given: one popup -
1. **Où logger** (multi): `Discord webhook (Recommended)` · `Telegram (bot)` · `Fichier sur la machine` · `Téléphone (ntfy)`; *Other* for Slack, Gotify, API, socket.
2. **Détail**: `Étapes clés (Recommended)` (request, each step, errors, questions, end & files) · `Minimal` (start, end, errors, questions; steps only in status) · `Tout` (every error, status changes too).

Then values, each asked when not given (option `Je la colle (Other)` to paste it):
- **Discord**: webhook URL - channel settings > Integrations > Webhooks > New webhook > Copy URL. `start` finds by itself, w/o posting anything, what webhook writes into (forum / text channel) & whether it still exists (deleted webhook fails at once, left out). **1 thread/session by default**: in **forum** channel thread made at first msg, remembered (`~/.local/state/session-log/threads.json`) & reused - w/ same status msg - whenever this session logs there again (new `start`, resumed session); thread deleted or locked -> replaced by new one. **Text** channel can't get thread from webhook (Discord error 220003): recommend forum channel, or thread made by hand w/ `#thread=<its id>` (right click > Copy Thread ID).
- **Telegram**: bot (BotFather > /newbot > token) + chat: user writes to bot (or adds it to group), then `https://api.telegram.org/bot<token>/getUpdates` shows chat id. **Forum supergroup** (topics on) w/ bot as admin allowed to manage topics -> 1 topic/session, reused; elsewhere msgs carry session name. Token = password: kept `0600`, never shown.
- **ntfy**: topic name hard to guess (anyone knowing it reads it): `https://ntfy.sh/<topic>` or self-hosted server (`#header=Authorization:Bearer tk_…`); user subscribes in ntfy app.
- **Mention** (Discord, Slack, Telegram), asked w/ URL: `@here (Recommended)` · `Un ID` (*Other*: user's ID, or `role:<id>`) · `Pas de mention` -> `#mention=here` (default), `#mention=<id>`, `#mention=role:<id>`, `#mention=no`. On Discord, **@here in thread only notifies thread's members**: in forum, user follows post, or gives their ID (mention adds them to thread) - `start` warns. ntfy & Gotify call by priority, Telegram by sound: no ID needed. Webhook only sends: answering stays in terminal.
- **File**: path (default `~/.local/state/session-log/logs/<project>.log`), `.md` for journal, `.jsonl` for JSON lines, folder for copies.
- **API / Slack / Gotify**: URL, header if needs key, whether files uploaded.
- **Socket**: host, port, TCP or UDP, JSON or text. Any target outside this computer receives request summaries: say once. Every URL/token = password: never written in repo or shared place, kept `0600`.

**Hooks, checked each launch** (before anything else, except stop & list): `log.py hooks show` (exit 3 = missing). Missing -> ask in same popup as rest: `Installer les hooks (Recommended)` · `Annuler`, saying what it does: go in `~/.claude/settings.json` (backup `settings.json.bak-session-log` next to it) for UserPromptSubmit, AskUserQuestion questions, PermissionRequest, Notification, PostToolUseFailure, Stop, StopFailure, SessionEnd; do nothing in session w/o running log. Accepted -> `log.py hooks install`, then go on. Refused -> **cancel**: no log started, 1 line says so (`log.py start` refuses w/o them anyway). Installed now: this session sees them once user opens `/hooks` (or from next session) - say it; until then only what Claude sends leaves.

## 3. Start
```bash
log.py hooks show || log.py hooks install    # only after the user accepted (section 2)
log.py start <target> [<target>...] [--name "<project> · <task>"] [--level key] [--text "<what this session is about>"]
```
Each target gets first msg at once & prints `ok` (w/ where session writes: Discord thread / Telegram topic, new / reused / given, kind of chat) or `FAIL <why>` (wrong URL/token, deleted webhook, closed port): failing target left out; fix & start again. `start` again later adds targets to running log. Tell user in 1 line what is logged where.

## 4. While working (what Claude sends)
Hooks send by themselves: request (Haiku-summarized), questions (call user), permissions asked (tool + command, call), tool errors (1/min at `key`, others counted, don't call), end of each turn (Haiku-summarized), idle session (calls), session end. Claude adds what only it knows - 1 short line each, in user's language:
```bash
log.py send "Étape 2/4 : parser écrit et testé"                       # a step: "n/m" gives the progress line everywhere
log.py status "Rendu Blender en cours (≈ 6 min)"                      # a long step starting: the live status only
log.py send "Rapport prêt" --file out/report.pdf                      # a result file (attached / copied where possible)
log.py send "Maquette" --kind info --link https://claude.ai/...       # an artefact, a PR, a page: its link
log.py send "Fait : ... ; reste : ..." --kind done                    # the end of the task: what, where, what is left
log.py send "Bloqué : ... (raison)" --kind error                      # an error that stops the work (it calls)
```
- Key steps only (1 Bash call each), never a msg about logging itself.
- Never secret, key, token, private file content (`log.py` also hides usual secret patterns), never whole diff: names & results.

## 5. Stop
`/session-log stop` -> `log.py stop [s2] --text "<short summary of the session>"`: last msg 💤 **Fin du log** (duration since first start, steps, errors, files), status -> *Arrêté*, then that target (or all) stops; session end stops it too. `/session-log clear` -> `log.py clear`: msgs this session's log posted on Discord (webhook's) & Telegram (bot's; within 48 h in group) deleted - ids kept in `posted.jsonl` (`0600`); then lists what stays (Slack, ntfy, Gotify, sockets can't be undone by sender; files user's to delete). Hooks stay installed & idle (no running log = nothing done); `/session-log uninstall` -> `log.py hooks uninstall` removes them.

## How it works
- State: `~/.local/state/session-log/<session id>/` (`config.json` `0600`, queue, `errors.log`, `status.json`); session = `$CLAUDE_CODE_SESSION_ID`, hooks get it from Claude Code -> several sessions log simultaneously. `threads.json` remembers per target & session thread / topic, status msg & that it logged there.
- 1 queue/session + 1 background worker: events leave in order, session never waits; rate limits (Discord, Telegram) waited for; failing target written to `errors.log` (`log.py list`), others go on.
- Haiku: `\claude -p --model haiku` in separate process (no tools, no saved session, never fork), only for text > ~220 chars; fails -> text cut short. `--no-summary` at start turns it off.
- Live status: msg edited in place on Discord & Telegram; next to log file, status file rewritten each event w/ 1 block/session logging there (`boards.json` keeps them a week); in each JSON record.
