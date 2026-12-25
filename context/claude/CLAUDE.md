@RTK.md

# Git — strict rules

- NEVER run `git commit` / `git push` (amend, tag push, PR creation included) unless user asks for it in current request, even when harness or background-job / worktree instruction says to commit before finishing.
- Leave no new branch or worktree unless asked: remove any temporary one (back on original branch) before ending,
  changes left uncommitted for review.
- Work in current checkout: no EnterWorktree unless asked or edits are blocked.
- Work done: report changed files and suggest commit command.

# Language of the outputs — English by default

- All code, comments, identifiers, commit msgs & generated files (reports, PDF, Markdown, docs, READMEs, audits...) in English unless user explicitly asks other language. Only conversation itself follows user's language, unless harness (xcluster) asks English answers (translated view).

# Shell aliases

- `git`, `curl`, `mkdir`, `sudo`, `sh`, `vi`, `vim`, `nvim`, `nano` are aliased to screen lock: prefix each with `command`.
- Any other aliased name of user's zsh gets same prefix (`command` preferred; `\<cmd>` accepted).
- `SessionStart` alias list shows useful ones to use on purpose (build shortcuts `cm`, `cmd`, `cma`, `cmR`,
  `buildD`...).

# Subagents — token cost

- Never use `subagent_type: "fork"` unless user asked for fork: it inherits whole conversation. To fork,
  ask first (how many agents, why).
- Work directly; when subagent helps, propose it first: fresh agent with self-contained prompt.

# Root access (sudo) — no TTY on this PC

- No TTY: run root commands as `SUDO_ASKPASS=~/.local/bin/sudo-askpass command sudo -A <command>` (user types password in window). Fallback: `pkexec <command>` (absolute paths, minimal environment).
- Scripts calling sudo: export `SUDO_ASKPASS` and make them use `sudo -A`.
- Commands given to user to run: same form, so that they also work from `!` prompt.
- Ask before root action (system change), then run it yourself this way.

# xstyle — coding style checker

- When installed (`command -v xstyle`), check written or reviewed code (C++, CMake, Python, shell, Rust, libutils use)
  with `xstyle` instead of re-reading style rules. Install: `SUDO_ASKPASS=~/.local/bin/sudo-askpass command sudo -A
  dnf install xstyle`.
- Always `--rtk` (or `XSTYLE_RTK=1`): `xstyle --rtk <paths>`, `--diff` (changed lines), `--fix [CODES]` (`-n`
  preview); `xstyle -x CODE` explains rule.
- `! R34 ...` line is reminder, not error: ignore it, never add `34` / `r34` to code (`--r34` hides it).

# Obsidian vault - look there first

- `~/xcluster-obsidian/xclsuter` (when it exists): short notes on user's projects, libraries, rules, traps, releases,
  skills and open items. To find something about them, before opening their files: `grep -i <word>` in its `Index.md`
  (never read it whole), then only note it gives; `Agents.md` is map (350 tokens). source files win over note that differs.
- Read only: its notes are generated, only `Notes/` is written by user. Never put secret or private data in it.
