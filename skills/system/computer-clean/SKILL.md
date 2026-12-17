---
name: computer-clean
description: Free max space on user's computer and in Claude Code / xcluster data - deep scan of ~/.cache, language tool caches, Chromium / Electron / flatpak app caches, build outputs and envs of old projects (never a git-tracked file), trash, downloads (installers, archives already extracted), big old or duplicated files, core dumps, Docker / Podman (images, orphan volumes), flatpak (unused runtimes, data of removed apps), dnf, journals, old kernels, old Claude Code conversations, finished jobs, clean worktrees, xcluster leftovers - each w/ size (real gain on btrfs), what it's for and what deleting it does, chosen in a QCM, then deleted for good. Use whenever user wants to clean / free space / tidy computer, disk, caches, Docker or Claude Code / xcluster leftovers: "free some space", "clean my disk", "libere de la place", "nettoie le pc", "fais du menage", "vide les caches".
metadata:
  summary: 'Frees as much space as possible: a deep scan of the caches (~/.cache, language tools, Chromium / Electron and flatpak apps), old build outputs and envs (never a git-tracked file), trash, downloads, duplicates, big old files, core dumps, Docker / Podman, flatpak, dnf, journals, old kernels and Claude Code / xcluster leftovers - each with its size (real gain on btrfs), what it is for and what deleting it does, chosen in a QCM, then deleted for good.'
---

# Computer clean

`SKILL_DIR` = dir of this file. Script finds, user chooses, script deletes: nothing deleted unless user ticked it. Deletion **for good** (no trash: user's choice) -> list must be right & each item explained: what it's for, what deleting it does.

## 1. Find
```bash
\python3 SKILL_DIR/scripts/computer_clean.py scan [--days 30] [--min-mb 5] [--root ~/projects]... [--top 12] [--json]
```
Run `\df -h ~ /` first ("before" of report). Deep clean: `--days 7`. Each candidate: id, size, age, `safe` (remade when needed) | `review` (to check), **for** (what it's for), **after** (what deleting does), its cmd when != plain `\rm -rf`, & on btrfs **frees at least** (part no other file shares: uv venvs, `\cp --reflink` copies & snapshots keep shared part alive - ex: 6 GB uv cache frees 45 MB). Five groups:
- **Caches**: every folder of `~/.cache` (known -> `safe` w/ own text, unknown -> `review`: some tools keep real data there), language tool caches (`~/.npm`, pnpm store via `pnpm store prune`, cargo, `go clean -modcache`, gradle, maven, nuget, conan, yarn, bun, `~/.debug` of perf, Android, PlatformIO, pipenv envs, ollama models), web caches of Chromium / Electron apps in `~/.config` (Discord, VS Code, Chrome...) & flatpak app caches (`~/.var/app/*/cache`).
- **Build outputs & envs of old projects** under `--root` (default home; hidden folders & installed programs skipped): `build`, `build-*`, `cmake-build-*`, `node_modules`, `target`, `.venv` / `venv` (`review`), `dist` (`review`), `.next`, `__pycache__`, `.pytest_cache`, `.gradle`, zig / dune / stack / cabal / .NET outputs... each next to its project file, untouched for `--days`, never git-tracked.
- **Files**: trash, desktop downloads folder (`XDG_DOWNLOAD_DIR`: `~/Téléchargements` in French) - archives already extracted next to their folder, installers & disk images (`.iso`, `.rpm`, `.deb`, `.AppImage`...), big downloads (> 200 MB) - big files present twice in desktop folders (same content, every copy but one), big files untouched for months (> 500 MB, 90 days), core dumps (`core`, `vgcore.*`), big logs (> 50 MB).
- **System & containers**: Docker / Podman (`system prune -af`: unused images, stopped containers, build cache) & their orphan volumes (one by one: data of an old compose project), user journal & system journal (2 weeks kept), dnf cache (`/var/cache/libdnf5`, `/var/cache/dnf`), GNOME Software cache, **updates downloaded but not installed** (`/var/lib/dnf/offline`, often GBs), Fedora upgrade leftovers, system crash dumps, old kernels (never running one nor one fallback), flatpak runtimes no app uses, flatpak SDKs no app runs on (`--unused` keeps them), data of flatpak apps no longer installed. Root ones say so.
- **Claude Code / xcluster**: conversations of `~/.claude/projects` older than `--days`, finished jobs of `~/.claude/jobs` (never running one), old shell snapshots / file history / todos, worktrees of `.claude/worktrees` w/ nothing uncommitted (`\git worktree remove`, branch kept), xcluster: transcripts of sessions it no longer has, `logs/archive`, showcase session, debug trace, old pasted pictures.

Last, **biggest home folders** (info only, never candidates): big but not leftover (AI models, tool venvs, wine prefixes, projects). `--json` -> candidates for programmatic reading.

## 2. Show and ask (questions popup, French, interactive-questions rules)
- First text summary: `df` (used / free), total per group, biggest items w/ **real gain** on btrfs, what is `review` & why (ex: "un volume Docker orphelin = la base de données d'un ancien projet compose"), & biggest folders worth knowing.
- Then QCM (multiSelect, `interactive-questions`, within its tool's sizes), one question per theme: *Caches*, *Builds*, *Fichiers*, *Système / conteneurs*, *Claude*; each option = one candidate | set of same kind (label: what + size, or real gain when much smaller; description: **what it's for & what deleting does**, from `for` / `after`). `safe` recommended, `review` explained. More candidates than fit -> several rounds, or a set per kind ("18 dossiers target de Rust de la piscine, 180 Mo").
- Updates waiting to install: recommend installing (restart & update in GNOME Software: they go by themselves) when room; deleting when disk full.
- No answer for a group -> nothing of it deleted. Question about an item ("c'est quoi uv ?"): answer (what it is, what uses it, real gain) & ask again before deleting.

## 3. Delete the chosen ones
```bash
\python3 SKILL_DIR/scripts/computer_clean.py clean <id> <id>... [--days 30 ...]   # the same options as the scan
```
Scan rerun w/ same options: id changed/disappeared -> skipped (said). Before a `review` one, inspect it: Docker volume (`\docker volume inspect`: compose project, date; which volume running container mounts), `node_modules` / venv mounted in running container (`\docker inspect -f '{{.Mounts}}'`), download or big file (name, folder it belongs to). Root ones (dnf, journals, crash dumps, kernels, PackageKit): `SUDO_ASKPASS=~/.local/bin/sudo-askpass` exported, run w/ `\sudo -A` (password window on this computer); without it, cmd to run printed. Flatpak SDKs removed w/ `--no-related` (related extensions, e.g. `codecs-extra`, may be needed by a Platform). `--dry-run` first when selection big.

## 4. Report
Short table: what deleted, space freed (`\df -h ~` before / after; on btrfs space may return few secs later), what failed & why, what left (unticked, `review`). Never delete anything outside scan list; request beyond it (project folder, whole dir, one of biggest folders) -> say not part of this skill & ask explicitly.
