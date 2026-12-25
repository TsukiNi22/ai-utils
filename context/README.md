# ai-utils - context

Global / default context of Claude Code (not skills): what every session loads on my computers.

> [!TIP]
> The skills, routers and tools of the repository are in the other folders, see the [root README](../README.md).

> [!NOTE]
> `claude/CLAUDE.md` and `claude/RTK.md` are compressed: edit their sources in `../sources/context/claude/`, then
> `python3 scripts/compress/compress.py build`.

| File | Installed as | Content |
| ---- | ------------ | ------- |
| `claude/CLAUDE.md` | `~/.claude/CLAUDE.md` | Global instructions: git rules, root access without TTY (graphical sudo) |
| `claude/RTK.md` | `~/.claude/RTK.md` | How to read the command output condensed by [rtk](https://github.com/rtk-ai/rtk) (imported by `CLAUDE.md`) |
| `claude/hooks/session-aliases.sh` | `~/.claude/hooks/session-aliases.sh` | `SessionStart` hook: gives the zsh aliases to Claude (and the ones that lock the session) |
| `claude/hooks/rtk-rewrite.py` | `~/.claude/hooks/rtk-rewrite.py` | Bash hook: [alias guard](#alias-guard), then rtk |
| `claude/settings.hooks.json` | merged in `~/.claude/settings.json` | `SessionStart` aliases, `PreToolUse` `rtk-rewrite.py` |
| `claude/settings.deny.json` | merged in `~/.claude/settings.json` | `permissions.deny`: 5 unused built-in tools denied |
| (code-mode skill) | hooks in `~/.claude/settings.json` | `codemode.py hooks --set remind,compress,cap,images` when the skill is installed |
| `bin/sudo-askpass` | `~/.local/bin/sudo-askpass` | Graphical password prompt (zenity) for `sudo -A` when there is no terminal |

## Alias guard

A shell of the agent loads your aliases, some of them harmful (`git` -> `lock`). Before rtk, the Bash hook gives each
bare aliased name at a command position one decision:

| Decision | The command | Default for |
| -------- | ----------- | ----------- |
| `bypass` | rewritten to `command name` (`builtin name`) | dangerous, or hides a real command |
| `refuse` | stopped with a reason | `vi` `vim` `nvim` `nano` when aliased |
| `keep` | runs as written | a name that only exists as an alias |

- Quotes, comments and heredoc bodies are left alone.
- Decisions set in `~/.config/xcluster/aliases.json` win over the defaults; the hook only reads it.
- Alias list: `~/.cache/ai-utils/shell-aliases.txt`, written at session start.
- Not caught: a name given to `eval`, or after `A=$(...)` on the same command.

## Installation

### Quick Setup - 1 (without cloning)
```bash
curl -fsSL https://raw.githubusercontent.com/TsukiNi22/ai-utils/main/setup.sh | bash -s -- context install
```

or with `wget`:

```bash
wget -qO- https://raw.githubusercontent.com/TsukiNi22/ai-utils/main/setup.sh | bash -s -- context install
```

The repository is cloned (or updated) into `~/.local/share/tsukini-skills` (`SKILLS_HOME` to change it).

> [!TIP]
> The context is also part of the global installer: `./setup.sh install` (everything) or `./setup.sh install context`
> (only this), `--no-context` to leave it out, see the [root README](../README.md#context).

### Quick Setup - 2 (from a clone)
```bash
git clone git@github.com:TsukiNi22/ai-utils.git
cd ai-utils
./setup.sh context install
```

### Commands
```bash
./setup.sh context status                 # what is installed (files, hooks, rtk); --json for a program
./setup.sh context install                # symlinks + hooks merge + rtk if missing
./setup.sh context install --copy         # copies instead of symlinks
./setup.sh context install --no-rtk       # don't install rtk
./setup.sh context install --no-hooks     # don't merge the hooks in ~/.claude/settings.json
./setup.sh context install --no-deny      # don't merge the denied tools
./setup.sh context update                 # git pull (the symlinks follow)
./setup.sh context remove                 # remove, restore the replaced files, unmerge the hooks and denials
./setup.sh context install --dry-run      # install / remove: the files touched, nothing written
```

The JSON formats: [machine-readable output](../readme/json-output.md).

> [!NOTE]
> The files replaced by `install` are saved in `~/.claude/backups/context/` and restored by `remove`.

> [!NOTE]
> The hooks and denials are merged in `settings.json`, the other settings untouched; `remove` takes back only its own.
> `install` saves `settings.json` first; `remove` restores the code-mode hooks, or drops them with the skill.

> [!WARNING]
> `rtk` is installed with its official installer (`rtk-ai/rtk`, into `~/.local/bin`). Without it the
> `PreToolUse` hook only guards the aliased names.
