# Installation

Every way to install the skills of [ai-utils](README.md): `setup.sh` (from a clone or without one), the Claude Code
plugin marketplace and the claude.ai chat.

### Table of Contents
 - [setup.sh](#setupsh)
 - [Selections](#selections)
 - [Every command](#every-command)
 - [Machine-readable output](#machine-readable-output)
 - [Moved skills](#moved-skills)
 - [Plugin marketplace (Claude Code)](#plugin-marketplace-claude-code)
 - [claude.ai](#claudeai)

## setup.sh
From a clone, `./setup.sh <command>`. Without a clone, the same commands after `bash -s --`: the script clones (or
updates, fast-forward only) the repository into `~/.local/share/tsukini-skills` (`SKILLS_HOME` to change it) and runs
from there.

```bash
curl -fsSL https://raw.githubusercontent.com/TsukiNi22/ai-utils/main/setup.sh | bash -s -- install cpp-class  # only one skill (+ its requirements)
curl -fsSL https://raw.githubusercontent.com/TsukiNi22/ai-utils/main/setup.sh | bash -s -- update             # pull the last version
curl -fsSL https://raw.githubusercontent.com/TsukiNi22/ai-utils/main/setup.sh | bash -s -- remove --purge     # remove everything and the clone
```

By default the skills are **symlinked** into `~/.claude/skills`: an update (or a local edit) is used right away, no
need to reinstall. `remove` only deletes what comes from this repository (`--force` otherwise). A skill can require
other ones (`skills/<category>/<skill>/requires.txt`): `install` adds them.

`remove` of `code-mode` first puts moved MCP servers back, then removes its registration and hooks.
A server that cannot be put back: the skill is kept, exit `1`.

## Selections
`install` and `remove` take any mix of these names (none = everything):

| Name | Selects |
|---|---|
| `cpp-class` | one skill (and, for `install`, the skills it requires) |
| `cpp/`, `@cpp` | every skill of a category (`skills/cpp/`) |
| `skills` | every skill, nothing else |
| `context` | the global context (`CLAUDE.md`, `RTK.md`, hooks, `sudo-askpass`) |

## Every command

```bash
./setup.sh list                           # available categories, skills and context
./setup.sh status                         # what is installed (skills, context)
./setup.sh install                        # every skill and the context
./setup.sh install skills context         # kinds and names mix: every skill + the context
./setup.sh install --no-context           # everything but the context
./setup.sh install --project ~/my/project # in <project>/.claude/skills instead (never the context: it is global)
./setup.sh install --copy                 # copy instead of symlink
./setup.sh install --force                # replace a skill of the same name that does not come from this repository
./setup.sh install context --no-rtk       # the context without rtk (--no-hooks / --no-deny: no hooks / denials)
./setup.sh update                         # git pull, repair the links of the moved skills
./setup.sh doctor                         # what is broken in the installed skills (exit 1 when something is)
./setup.sh doctor --fix                   # repair it: relink, copy again, remove, install the missing requirements
./setup.sh remove cpp-class               # remove only one (`remove context` restores the replaced files)
./setup.sh remove --purge                 # also the clone (curl / wget mode)
./setup.sh context status                 # only the context, with its own commands (context/README.md)
./setup.sh hook                           # xstyle pre-commit hook in the git repository of the current folder
./setup.sh hook --fail-on minor --shared  # its options: skills/git/pre-commit/scripts/install_hook.sh --help
```

`doctor` checks the target (`~/.claude/skills`, or `--project <dir>`): links to a skill that moved in the repository
or left it, copies (`--copy`) of a skill removed or changed since, and skills required by an installed one but
missing (installed the same way: link or copy).

It also warns when this marketplace's plugins sit next to `setup.sh` skills (`--fix` leaves that choice to you).

## Machine-readable output
`--dry-run` lists the files `install` or `remove` would touch, writing nothing. `--json` needs `python3`.

```bash
./setup.sh list --json
./setup.sh status --json
./setup.sh context status --json
./setup.sh install --dry-run
./setup.sh remove --dry-run --json
```

Every field and value: [readme/json-output.md](readme/json-output.md).

## Moved skills
> [!IMPORTANT]
> The skills moved from `<category>/` to `skills/<category>/`. An install made before has links to the old places:
> `./setup.sh update` repairs them. A clone already pulled by an older `setup.sh`: run `./setup.sh doctor --fix` once.

## Plugin marketplace (Claude Code)
The repository is also a Claude Code plugin marketplace ([`.claude-plugin/marketplace.json`](.claude-plugin/marketplace.json)),
handy on another machine or in a Claude Code on the web session:

```text
/plugin marketplace add TsukiNi22/ai-utils
/plugin install cpp-skills@tsukini-skills
/plugin install dev@tsukini-skills
```

<!-- generated:plugins -->
| Plugin | Skills |
|---|---|
| `cpp-skills` | cmake-style, cpp-class, cpp-comments, cpp-project, cpp-style |
| `python-skills` | python-class, python-comments, python-project, python-style |
| `libutils-skills` | libutils, libutils-exception, libutils-install, libutils-setup |
| `test-skills` | coverage, cpp-tests, tests |
| `style-skills` | coding-style, comments |
| `doc-skills` | better-explain-doc, better-html-doc, better-html-style, better-protocol-doc, docs-update, explain-doc, html-doc, html-style, protocol-doc, readme-style, report, wiki-style |
| `git-skills` | ci-cd, git-commit, git-conventions, pre-commit |
| `audit-skills` | audit-bugs, audit-deps, audit-quality, audit-security, benchmark |
| `legal-skills` | legal-check, legal-setup, license |
| `ux-skills` | color-modes-project, color-modes-website, multilingual-project, multilingual-website, xsuite-style |
| `studio-skills` | gameplay-mockups, setup-studio, video-method |
| `system-skills` | computer-clean, erase, memory-guard, sliced-work |
| `ai-skills` | ask-at-end, better-clarify, better-ideation, clarify, continue-work, ect, export, full-permission, ideation, interactive-questions, onboard, pause, presentation, repeat-until-perfect, rtk, session-link, session-log, setup-context, thank, work-method, write-like-me |
| `code-mode-skills` | code-mode |
| `dev`, `audit`, `cpp`, `doc`, `git`, `legal`, `python`, `setup-project`, `style` | the routers (`/dev`, `/audit`...) |
<!-- /generated:plugins -->

The skills of a plugin are named `<plugin>:<skill>` (ex: `cpp-skills:cpp-class`); each plugin carries the whole
repository, so a skill finds the scripts of the others. In a cloud session the marketplace has to be added again in
each session; `/plugin marketplace update tsukini-skills` gets the new versions. The context is not a plugin (a plugin
can't write `~/.claude/CLAUDE.md`).

> [!WARNING]
> The plugins or `setup.sh`, not both: each skill would load twice (`cpp-class` and `cpp-skills:cpp-class`).

## claude.ai
The same skills in the claude.ai chat (web, desktop, mobile): `python3 claude-ai/build.py` builds one archive per
skill in `dist/claude-ai/` to upload in **Customize > Skills**, and [`claude-ai/preferences.md`](claude-ai/preferences.md)
is the `CLAUDE.md` adapted to the chat, to paste in the personal preferences. Details:
[`claude-ai/README.md`](claude-ai/README.md).
