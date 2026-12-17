---
name: erase
description: Erase something for good - file, folder, files described in words, text (password, key, sentence) or whole device - so no undelete tool, raw disk read or free-space scan finds it again; every byte overwritten w/ zeros in place, read back from disk, names zeroed before removal, then traces elsewhere cleaned (trash, thumbnails, recent files, editor swap / undo / backups, VS Code history, shell histories, Claude Code transcripts and backups, git objects, clipboard), free space trimmed or zero-filled, RAM and swap zeroed; what it cannot reach (pushed git history, cloud, backups, snapshots) is stated. Plan first, one confirmation. Use whenever user wants to erase / shred / wipe / securely delete a file, folder, secret, free space, RAM / swap or disk / USB stick ("shred it", "wipe it for good", "supprime définitivement", "efface sans laisser de trace", "efface definitivement").
metadata:
  summary: 'Erases a file, a folder, a text or a device for good: zeros over every byte where it was (read back), names wiped, hard links, then its traces elsewhere (trash, thumbnails, recent files, editor and VS Code copies, histories, Claude Code transcripts and backups, git objects), the free space trimmed or zero-filled, the RAM and swap zeroed; a plan first, one confirmation.'
---

# Erase

`SKILL_DIR` = dir of this file, `erase.py` = `\python3 SKILL_DIR/scripts/erase.py`. Needs shell on user's computer (Claude Code, desktop app); claude.ai web can't run it -> say so & stop.

Rules
- **Never read content** of target, never print/summarize it: would be copied into this conversation = trace of its own. Names, sizes, dates, counts only (`\ls -la`, `stat`, `\find -printf`, `file`).
- **Secret text never typed** in command/message/file: `--text-ask` opens hidden input window.
- Nothing erased before plan shown & user said yes in popup; plan code ties `run` to exactly what was shown (anything changed since -> exit 3, nothing done).
- Script refuses `/`, home & folders above it, mount points (`device` for whole disk), system folders, running conversation, running job.

## 1. Find the target
- Paths given -> taken as is. Description ("le pdf de la facture de mars", "les clés dans ~/old") -> look w/ `find` / `ls` (names only); several candidates or doubt -> ask which (`interactive-questions`, multi choice).
- Symlink: link only; `--follow` erases file it points to (ask when unclear).
- Text (password, token, sentence): `--text-ask` + `--search DIR` for folders where it may be written (notes, projects, repo). Bare file name searched only w/ `--match-name` (noisy).
- Free space, RAM, swap, USB stick, disk -> section 5.

## 2. Plan (changes nothing)
```bash
erase.py plan <targets...> [--text-ask] [--search DIR]... [--match-name]
```
Shows: targets; per filesystem how overwritten & what that guarantees on that disk; warnings (process has file open -> close it & plan again; another hard link name; block shared w/ reflink copy or snapshot; immutable file); traces w/ id & action; steps after; code.

|Action|Done by run|
|`erase`|file/folder erased like target (trash copy, thumbnail, swap/undo file, backups...)|
|`redact`|each mention replaced by zeros of same length (JSON, XML, shada stay valid)|
|`lines`, `xbel`, `sizes`|history lines, recent-files entries, trash sizes removed|
|`git-rm`, `git-object`|file staged but never committed taken out of index, its object erased|
|`index`, `clear`|LocalSearch db (optional), clipboard|
|`report`|out of reach here: pushed git history, cloud sync, backups, snapshots, binary file|
|`later`|this conversation or file in use: erased once closed|

## 3. Ask once (questions popup, French)
One popup, plan summed up in question (files, size, traces found, what stays out of reach):
1. **Effacer définitivement ?** - `Tout + traces + étapes root (Recommandé)` (`--free --memory --root`) · `Tout + traces, sans root` (root cmds printed) · `Les fichiers seuls` (`--traces none`) · `Annuler`.
2. **Traces optionnelles** (multi choice, only plan's `[opt]` ones) -> `--with ID,...`.
Swap offered only when plan says it fits in free RAM now.

## 4. Run
```bash
erase.py run <same targets and options> --confirm CODE [--free] [--memory] [--root] [--with ID,...] [--skip ID,...]
```
- `--root`: one password window (`\sudo -A`) for fstrim, zero fill as root, caches, swap.
- Zero fill takes time (plan gives it: ~500 MB/s SSD, 120 MB/s HDD, 20 MB/s USB) -> run in background.
- Text: run no longer needs it; plan kept it in `$XDG_RUNTIME_DIR` (RAM, `0600`) & run erases that copy.

## 5. Free space, memory, device
|Need|Command|
|files deleted earlier w/o erase|`erase.py free PATH [--fill] --root`|
|RAM, caches, swap|`erase.py memory --caches [--swap] --root`|
|whole USB stick/disk/partition, not mounted|`erase.py device /dev/sdX` (code), then `--confirm CODE --root [--sanitize]`|
`device` destroys everything on it: ask w/ its model, size, partitions shown (`lsblk`), never a guessed name.

## 6. Report (French, short)
- What erased (files, size, read back all zeros, names wiped), traces cleaned, free space/RAM steps.
- What's left, each w/ its command: `report` traces (pushed history: `\git filter-repo --invert-paths --path X` then force push, only w/ user's go), `later` ones, root cmds not run.
- **This conversation** holds paths (never content): give cmd to run once closed, ex: `erase.py plan ~/.claude/projects/<project>/<session id>.jsonl ~/.claude/projects/<project>/<session id>`.

## What zeros guarantee
|Where|Guarantee|
|in place on HDD (ext4, xfs, FAT, NTFS, btrfs NOCOW)|old bytes gone from platter|
|SSD / NVMe|zeros on logical blocks, then TRIM; old flash cells erased by drive later (only sanitize forces it)|
|copy on write (btrfs, zfs, f2fs)|zeros on new blocks, old ones freed then trimmed or filled by `--free`|
|LUKS|disk only ever held ciphertext|
|USB stick|no TRIM: old cells may stay; `device` for certainty|
|tmpfs|RAM; pages swapped out before stay in swap (`memory --swap`)|
|network share|no guarantee: server keeps what its disks, snapshots, backups hold|
Journals keep old names & metadata until they wrap. Copies elsewhere (other computers, cloud, mail, backups, screenshot) out of reach: say so.
