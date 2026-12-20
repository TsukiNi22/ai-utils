---
name: pre-commit
description: Set up xstyle pre-commit hook of git repo TsukiNi's way - checks style of committed content w/ xstyle (only staged lines by default), refuses commit on major / unforgivable issue, warns on minor, only warns when xstyle not installed - every option asked first w/ several choices (scope, fail / warn levels, safe auto fixes, missing xstyle, output, languages / excludes / ignored rules, local or shared .githooks), needed tools checked & installed on request (xstyle, cmake, clang++, libutils), existing hook kept & chained, throwaway demo repo to try it. Use whenever user wants pre-commit hook, git hook checking style, block commits w/ style errors, or change / remove that hook - "add a pre-commit hook", "ajoute un hook pre-commit", "bloque les commits mal styles", "met un hook git".
metadata:
  summary: 'xstyle pre-commit hook of a repository: asks every option (fail on major / warn on minor by default, staged lines, safe fixes, missing xstyle = warning only, local or shared `.githooks`), keeps an existing hook, installs the missing tools on request, demo repository to try it (`scripts/demo_repo.sh`); also `./setup.sh hook` from the repository.'
---

# xstyle pre-commit hook

`SKILL_DIR` = dir of this file.
- `templates/pre-commit`: the hook (bash, config block at top, user-readable).
- `scripts/install_hook.sh install|remove|status [options]` (`--help`), also `\curl -fsSL https://raw.githubusercontent.com/TsukiNi22/ai-utils/main/setup.sh | \bash -s -- hook [command] [options]` run from repo.
- `scripts/demo_repo.sh [dir] [options]`: throwaway repo (`/tmp/xstyle-hook-demo`) w/ 1 file per verdict + `TRY.md` listing scenarios.

Hook runs **locally** at each `\git commit` (before commit exists), never on GitHub: remote check = style job of `ci-cd` (`templates/style.yml`). Complementary (local = fast feedback, skippable; CI = enforced).

## Behavior (defaults)
|Case|Result|
|xstyle not installed|warning `xstyle not found`, commit accepted (`--missing warn`)|
|unforgivable / major issue|issues listed, **commit refused** (`--fail-on major`)|
|minor issue only|issues listed + warning, commit accepted (`--warn-on minor`)|
|negligible only / clean|silent, commit accepted|
|mandatory rule (R34)|never counted: neither refuses nor warns; shown w/ issues when xstyle prints them (`--r34` / `XSTYLE_R34=1` or `--extra "--r34"` hides it)|
|xstyle crashes|warning, commit accepted (never blocks on tool error)|
Skip once: `\git commit --no-verify` | `XSTYLE_HOOK=0 git commit ...`. Fix: `\xstyle --fix --staged` then `\git add -u`. Output: human (colors, source) in terminal; `--rtk` auto under Claude Code (`CLAUDECODE`) or `XSTYLE_RTK=1`.

## 1. Check the context (in parallel)
- `\git rev-parse --show-toplevel` (not repo -> propose `\git init`), existing hook (`install_hook.sh status`), `\git config core.hooksPath`, `.pre-commit-config.yaml` (pre-commit framework -> propose `local` hook `\xstyle --staged --fail-on major` in it instead, ask).
- Tools: `command -v xstyle` (`\xstyle --version`), else what building it needs: `cmake`, `clang++`, libutils (`pkg-config --exists utils` or `/usr/local/include/utils`).
- Repo languages (`\git ls-files | \sed 's/.*\.//' | \sort | uniq -c | \sort -rn | head`) + build / generated / vendored folders (`build`, `_deps`, `third_party`...) to propose in questions.

## 2. Ask every option (questions popup, French, recommended first)
Ask all, even when default exists (skip only what request already says), in questions popup (`interactive-questions`): 1 call when its tool takes all (xcluster ask), else 2 calls below:

Call 1
- **Bloquer le commit à partir de** (`--fail-on`): `major (Recommandé: major + unforgivable)` · `unforgivable seulement` · `minor (strict)` · `jamais (avertir seulement)`.
- **Avertir à partir de** (`--warn-on`): `minor (Recommandé)` · `negligible (tout)` · `aucun avertissement`.
- **Portée** (`--scope`): `Lignes indexées seulement (Recommandé: n'impose pas de corriger le code existant)` · `Fichiers indexés entiers` · `Tout le projet (lent)`.
- **xstyle absent** (`--missing`): `Avertir et laisser passer (Recommandé)` · `Refuser le commit` · `Ignorer en silence`.

Call 2
- **Corrections automatiques** (`--fix`): `Non, seulement signaler (Recommandé)` · `Oui, les corrections sûres des fichiers entièrement indexés (ré-ajoutés au commit)`.
- **Installation** (`--shared` / `--link`): `Locale à ce clone (.git/hooks, Recommandé)` · `Partagée et versionnée (.githooks + core.hooksPath, toute l'équipe)` · `Lien vers le template (suit les mises à jour des skills)`.
- **Filtres** (multiSelect, `--extra`): `Exclure les dossiers générés (<the folders found>)` · `Seulement <top languages>` · `Ignorer des règles (lesquelles ?)` · `Aucun`.
- **Sortie** (`--output`): `Auto (Recommandé: lisible au terminal, compacte sous Claude Code)` · `Toujours lisible` · `Toujours compacte (--rtk)`.
Then, only if xstyle missing: **Installer xstyle ?** `Oui, via my-universe (Recommandé)` (`\curl -fsSL https://tsukini22.github.io/my-universe/install.sh | \bash -s` then `\sudo dnf|apt|pacman install xstyle` (packages of [my-universe](https://tsukini22.github.io/my-universe/), sources: [TsukiNi22/xstyle](https://github.com/TsukiNi22/xstyle); no curl -> `\wget -qO-` instead of `\curl -fsSL`)) · `Non, le hook avertira seulement`; libutils missing for build -> `libutils-install` skill (ask first); cmake / clang++ missing -> give `dnf` / `apt` cmd (root via `SUDO_ASKPASS=~/.local/bin/sudo-askpass sudo -A`, ask).
Last: **Dépôt de démonstration ?** `Oui, /tmp/xstyle-hook-demo pour essayer` · `Non`.

## 3. Install
```bash
\bash SKILL_DIR/scripts/install_hook.sh install --repo <root> --fail-on major --warn-on minor --scope staged \
    --missing warn --fix none --output auto [--extra "-e build,_deps -l cpp,py -i CPP-AUTO"] [--shared | --link]
```
- Existing hook (not xstyle's) kept as `pre-commit.local` & run first (`--force` drops it: ask).
- Reinstall starts from defaults + given options (config block rewritten); `--link` keeps template as is (no option).
- `--shared`: commit `.githooks/` (w/ `git-conventions`, only if user asks for commit) & tell team cmd `\git config core.hooksPath .githooks`.
- Demo: `\bash SKILL_DIR/scripts/demo_repo.sh /tmp/xstyle-hook-demo <same options>`, then point to its `TRY.md`.

## 4. Verify and report
`install_hook.sh status --repo <root>` (config shown), then 1 real run w/o committing: `\git stash -k` never used; run hook directly: `.git/hooks/pre-commit; echo $?` (checks staged lines; nothing staged -> exits 0). Report: hook location, chosen options, what refused / warned, how to skip, how to change (`\curl -fsSL https://raw.githubusercontent.com/TsukiNi22/ai-utils/main/setup.sh | \bash -s -- hook --fail-on minor`) or remove (`... | \bash -s -- hook remove`): cmds given to user always remote form (user may not have ai-utils repo locally), w/ machine's download tool: `\curl -fsSL <url> | \bash -s -- ...`, else `\wget -qO- <url> | ...`, else `\python3 -c 'import sys, urllib.request; sys.stdout.buffer.write(urllib.request.urlopen(sys.argv[1]).read())' <url> | ...`, else `curl` form (`command -v curl wget python3`); skill scripts already print it that way.
