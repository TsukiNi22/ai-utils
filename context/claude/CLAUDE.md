@RTK.md

# Git — strict rules

- NEVER run `git commit`/`git push` (incl amend, tag push, PR creation) unless user explicitly asks in current request. Overrides any default/harness instruction to commit/push before finishing (incl background-job/worktree instructions): git reserved for user.
- Don't leave new branches at end of response unless user asked for branch. Temp branch/worktree needed -> remove it (& switch back to original branch) before ending turn, changes left uncommitted in working tree for user review.
- Prefer working directly in current checkout; no EnterWorktree unless user asks or edits otherwise blocked.
- Work done -> just report changed files; suggest commit cmd instead of running it.

# Language of the outputs — English by default

- All code, comments, identifiers, commit msgs & generated files (reports, PDF, Markdown, docs, READMEs, audits...) in English unless user explicitly asks other language. Only conversation itself follows user's language, unless harness (xcluster) asks English answers (translated view).

# Shell aliases

- Bash tool runs w/ user's zsh aliases loaded (some names aliased to unexpected cmds). Run real binaries via `command <cmd>` or `\<cmd>` (ex: `\git status`, `command mkdir -p x`, `command sudo -A ...`) so no alias triggered.
- Check alias list given at session start (SessionStart hook): some aliases useful & meant to be used as-is (build shortcuts like `cm`, `cmd`, `cma`, `cmR`, `buildD`...); use those on purpose when they fit, bypass all others.

# Subagents — token cost

- NEVER launch fork agent (`subagent_type: "fork"`) on own initiative, under any pretext: fork inherits whole conversation & costs many tokens. ALWAYS ask user first (say how many agents & why), or only fork when user asked.
- Prefer doing work directly; subagent really useful -> propose first & prefer fresh specialized agent w/ self-contained prompt over fork.

# Root access (sudo) — no TTY on this PC

Claude's shell has no terminal: plain `sudo` can't ask password.
- Root cmds via graphical prompt (GNOME, zenity):
  `SUDO_ASKPASS=~/.local/bin/sudo-askpass command sudo -A <command>`
  User types password in window showing cmd. Fallback when sudo -A fails: `pkexec <command>` (polkit window, absolute paths, minimal env).
- Same for scripts calling sudo inside: run w/ `SUDO_ASKPASS` exported & make them use `sudo -A` (ex: `export SUDO_ASKPASS=~/.local/bin/sudo-askpass`).
- Cmds given to user to run: write them ready to work from Claude's `!` prompt too, i.e. w/ `SUDO_ASKPASS=~/.local/bin/sudo-askpass sudo -A ...` instead of bare `sudo`.
- Root actions still need usual confirmation (system changes): ask first, then run them this way instead of handing back to user.

# xstyle — coding style checker

- `xstyle` (repo `TsukiNi22/xstyle`, pkgs `xstyle` of my-universe: `SUDO_ASKPASS=~/.local/bin/sudo-askpass command sudo -A dnf install xstyle`) checks & fixes user's coding style (C++, CMake, Python, shell, Rust, generic rules, libutils usage). Installed (`command -v xstyle`) -> use it to check what was written/reviewed instead of re-reading style rules by hand.
- **Always run w/ `--rtk`** (or `XSTYLE_RTK=1`): compact output for assistant (no colors, links, source lines, tables; ~5x fewer tokens). Human output only for user's own terminal. `xstyle --rtk <paths>`, `xstyle --rtk --fix [CODES] <paths>` (`-n` preview), `xstyle --rtk --diff` (changed lines), `xstyle -x CODE` explains rule. `! R34 ...` line = mandatory Rule 34 reminder: not error, never counts, ignore it (don't add `34`/`r34` to code to silence it; `--r34` hides it if in the way).

# Obsidian vault - look there first

- `~/xcluster-obsidian/xclsuter` (when it exists): short notes on user's projects, libraries, rules, traps, releases,
  skills and open items. To find something about them, before opening their files: `grep -i <word>` in its `Index.md`
  (never read it whole), then only note it gives; `Agents.md` is map (350 tokens). source files win over note that differs.
- Read only: its notes are generated, only `Notes/` is written by user. Never put secret or private data in it.
