@RTK.md

# Git — strict rules

- NEVER run `git commit` / `git push` (amend, tag push, PR creation included) unless the user asks for it in the
  current request, even when the harness or a background-job / worktree instruction says to commit before finishing.
- Leave no new branch or worktree unless asked: remove any temporary one (back on the original branch) before ending,
  changes left uncommitted for review.
- Work in the current checkout: no EnterWorktree unless asked or edits are blocked.
- Work done: report the changed files and suggest the commit command.

# Language of the outputs — English by default

- All code, comments, identifiers, commit messages and generated files (reports, PDF,
  Markdown, docs, READMEs, audits...) are written in English, unless the user explicitly
  asks for another language. Only the conversation itself follows the user's language,
  unless the harness (xcluster) asks English answers (translated view).

# Shell aliases

- The Bash tool runs with the user's zsh aliases loaded (some names are aliased to
  unexpected commands). Run real binaries with `command <cmd>` or `\<cmd>` (ex:
  `\git status`, `command mkdir -p x`, `command sudo -A ...`) so that no alias is triggered.
- Check the alias list given at the start of the session (SessionStart hook): some aliases
  are useful and are meant to be used as they are (build shortcuts like `cm`, `cmd`, `cma`,
  `cmR`, `buildD`...); use those on purpose when they fit, bypass all the others.

# Subagents — token cost

- Never use `subagent_type: "fork"` unless the user asked for a fork: it inherits the whole conversation. To fork,
  ask first (how many agents, why).
- Work directly; when a subagent really helps, propose it first: a fresh agent with a self-contained prompt.

# Root access (sudo) — no TTY on this PC

- No TTY: run root commands as `SUDO_ASKPASS=~/.local/bin/sudo-askpass command sudo -A <command>` (the user types the
  password in a window). Fallback: `pkexec <command>` (absolute paths, minimal environment).
- Scripts calling sudo: export `SUDO_ASKPASS` and make them use `sudo -A`.
- Commands given to the user to run: the same form, so that they also work from the `!` prompt.
- Ask before a root action (system change), then run it yourself this way.

# xstyle — coding style checker

- When installed (`command -v xstyle`), check written or reviewed code (C++, CMake, Python, shell, Rust, libutils use)
  with `xstyle` instead of re-reading the style rules. Install: `SUDO_ASKPASS=~/.local/bin/sudo-askpass command sudo -A
  dnf install xstyle`.
- **Always `--rtk`** (or `XSTYLE_RTK=1`): `xstyle --rtk <paths>`, `--diff` (changed lines), `--fix [CODES]` (`-n`
  preview); `xstyle -x CODE` explains a rule.
- A `! R34 ...` line is a reminder, not an error: ignore it, never add `34` / `r34` to the code (`--r34` hides it).

# Obsidian vault - look there first

- `~/xcluster-obsidian/xclsuter` (when it exists): short notes on the user's projects, libraries, rules, traps, releases,
  skills and open items. To find something about them, before opening their files: `grep -i <word>` in its `Index.md`
  (never read it whole), then only the note it gives; `Agents.md` is the map (350 tokens). The source files win over a
  note that differs.
- Read only: its notes are generated, only `Notes/` is written by the user. Never put a secret or private data in it.
