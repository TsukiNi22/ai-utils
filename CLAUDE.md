# ai-utils repository

Skills of the user for Claude Code (`skills/<category>/<skill>/SKILL.md`), the routers (`skills/routers/`) and the
claude.ai packaging (`claude-ai/`).
The global context (`~/.claude/CLAUDE.md`, `RTK.md`, hooks) lives in `context/` (`./setup.sh context ...`).
Reports of audits on this repository go in `audit/` at the root; repository scripts (README tables, checks) in `scripts/`.

## Checking with xstyle
- Check / fix the style with `xstyle`, **always with `--rtk`** (compact output made for the assistant, ~5x fewer
  tokens): `xstyle --rtk <paths>`, `xstyle --rtk --fix [CODES] <paths>`, `xstyle --rtk --diff` (changed lines only).
  The human output (colors, tables, source lines) is for the user's terminal only.
- xstyle and xcluster (ex claude-cluster, used by session-link, onboard, export...) live in their own repositories of
  the xsuite ([TsukiNi22/xstyle](https://github.com/TsukiNi22/xstyle), [TsukiNi22/xcluster](https://github.com/TsukiNi22/xcluster),
  `~/personal_delivery/xsuite/`): a change of their own goes there, never in this repository.

## Writing skills
- English, the user's style skills for the code of the scripts (`python-style`, `coding-style` for shell, `cpp-style`).
- A new skill: `skills/<category>/<skill>/SKILL.md` with `name` / `description` frontmatter and its `requires.txt`,
  the routers that should load it, the marketplace (`.claude-plugin/marketplace.json`, one plugin per category folder),
  then `python3 scripts/readme.py` (writes the tables of `skills/README.md` and `skills/<category>/README.md` from the
  frontmatter, never edited by hand between their markers) and `python3 scripts/check.py` (the CI runs it too; its
  warnings fixed as well: descriptions under 950 characters, popup sizes only in `interactive-questions`...).
- Compressed files (SKILL.md, references, routers, `context/claude/*.md`, code-mode `cm/texts.md`): the file loaded by the
  model is generated, never edited by hand; edit its readable source in `sources/` (same tree), then
  `python3 scripts/compress/compress.py build` (a changed paragraph gets the local rules); after a big edit `convert`
  (model pass, costs), then `test` on the changed group. `check.py` fails when a source and its file are out of sync.
  A new skill: `compress.py adopt` then `convert`.
- A script added or changed: `python3 scripts/smoke.py` (every script answers `--help` without a third-party module),
  `shellcheck -S warning` on the shell ones.
- Scripts tested for real before committing (generated files, outputs), placeholders `{{NAME}}` in the templates.
- `code-mode` (`skills/code-mode/`): after a change of its scripts, `python3 skills/code-mode/code-mode/scripts/selftest.py`
  (the engine against a fake MCP server, in a temporary folder: both entries, the hook, the setup, the security rules).

## Versions
- The versioned skills (code-mode...) follow major.minor.patch by the size of the change: a real feature (a new mode,
  view, subsystem) -> **minor** (1.5.0); fixes, look changes, a few settings -> **patch** (1.5.1); a breaking change (config /
  data format, a command removed) -> **major**. Several features in one release: one minor bump.

## Git
- Commits allowed in this repository (the user granted it), format of `git-conventions` (`type(scope): message`),
  ending with the `Co-Authored-By` trailer of the current model; never force-push or rewrite pushed history without
  asking.
