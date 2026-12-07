---
name: erase
description: Erase something for good - a file, a folder, files described in words, a text (password, key, sentence) or a whole device - so that no undelete tool, raw disk read or free-space scan finds it again: every byte overwritten with zeros where it was, read back from the disk, names zeroed before removal, then its traces elsewhere cleaned (trash, thumbnails, recent files, editor swap / undo / backups, VS Code history, shell histories, Claude Code transcripts and backups, git objects, clipboard), the free space trimmed or zero-filled, the RAM and swap zeroed; what it cannot reach (pushed git history, cloud, backups, snapshots) is said. A plan first, one confirmation. Use whenever the user wants to erase / shred / wipe / securely delete a file, a folder, a secret, the free space, the RAM / swap or a disk / USB stick ("shred it", "wipe it for good", "supprime définitivement", "efface sans laisser de trace", "efface definitivement").
metadata:
  summary: 'Erases a file, a folder, a text or a device for good: zeros over every byte where it was (read back), names wiped, hard links, then its traces elsewhere (trash, thumbnails, recent files, editor and VS Code copies, histories, Claude Code transcripts and backups, git objects), the free space trimmed or zero-filled, the RAM and swap zeroed; a plan first, one confirmation.'
---

# Erase

`SKILL_DIR` = the directory of this file, `erase.py` = `\python3 SKILL_DIR/scripts/erase.py`. It needs a shell on the
user's computer (Claude Code, the desktop app); claude.ai on the web cannot run it: say so and stop there.

**Rules**
- **Never read the content** of a target, never print or summarize it: it would be copied into this conversation, a
  trace of its own. Names, sizes, dates and counts only (`\ls -la`, `stat`, `\find -printf`, `file`).
- **A secret text is never typed** in a command, a message or a file: `--text-ask` opens a hidden input window.
- Nothing is erased before the plan was shown and the user said yes in the popup; the code of the plan ties `run` to
  exactly what was shown (anything changed since: exit 3, nothing done).
- The script refuses `/`, the home and the folders above it, mount points (`device` for a whole disk), system
  folders, the running conversation and the running job.

## 1. Find the target
- Paths given: taken as they are. A description ("le pdf de la facture de mars", "les clés dans ~/old"): look with
  `find` / `ls` (names only); several candidates or a doubt -> ask which ones (`interactive-questions`, multi choice).
- A symbolic link: the link only; `--follow` erases the file it points to (ask when unclear).
- A text (password, token, sentence): `--text-ask`, plus `--search DIR` for the folders where it may be written
  (notes, projects, a repository). The bare name of a file is searched only with `--match-name` (noisy).
- The free space, the RAM, the swap, a USB stick or a disk: section 5.

## 2. Plan (changes nothing)
```bash
erase.py plan <targets...> [--text-ask] [--search DIR]... [--match-name]
```
It shows the targets; per filesystem how they are overwritten and what that guarantees on that disk; the warnings
(a process that has a file open: close it and plan again; another hard link name; a block shared with a reflink copy
or a snapshot; an immutable file); the traces with an id and their action; the steps after; the code.

| Action | Done by run |
| ------ | ----------- |
| `erase` | the file / folder erased like a target (trash copy, thumbnail, swap / undo file, backups...) |
| `redact` | each mention replaced by zeros of the same length (JSON, XML, shada stay valid) |
| `lines`, `xbel`, `sizes` | the lines of a history, the entries of the recent files, the trash sizes removed |
| `git-rm`, `git-object` | a file staged but never committed taken out of the index, its object erased |
| `index`, `clear` | the LocalSearch database (optional), the clipboard |
| `report` | out of reach here: pushed git history, cloud sync, backups, snapshots, a binary file |
| `later` | this conversation or a file in use: erased once it is closed |

## 3. Ask once (questions popup, French)
One popup, the plan summed up in the question (files, size, traces found, what stays out of reach):
1. **Effacer définitivement ?** - `Tout + traces + étapes root (Recommandé)` (`--free --memory --root`) ·
   `Tout + traces, sans root` (the root commands are printed) · `Les fichiers seuls` (`--traces none`) · `Annuler`.
2. **Traces optionnelles** (multi choice, only for the `[opt]` ones of the plan) -> `--with ID,...`.
The swap is offered only when the plan says it fits in the free RAM now.

## 4. Run
```bash
erase.py run <same targets and options> --confirm CODE [--free] [--memory] [--root] [--with ID,...] [--skip ID,...]
```
- `--root`: one password window (`\sudo -A`) for fstrim, the zero fill as root, the caches, the swap.
- A zero fill takes time (the plan gives it: ~500 MB/s SSD, 120 MB/s HDD, 20 MB/s USB): run it in the background.
- A text: run needs it no more, the plan kept it in `$XDG_RUNTIME_DIR` (RAM, `0600`) and run erases that copy.

## 5. Free space, memory, device
| Need | Command |
| ---- | ------- |
| files deleted before without erase | `erase.py free PATH [--fill] --root` |
| RAM, caches, swap | `erase.py memory --caches [--swap] --root` |
| a whole USB stick / disk / partition, not mounted | `erase.py device /dev/sdX` (code), then `--confirm CODE --root [--sanitize]` |
`device` destroys everything on it: ask with its model, size and partitions shown (`lsblk`), never a guessed name.

## 6. Report (French, short)
- What was erased (files, size, read back all zeros, names wiped), the traces cleaned, the free space / RAM steps.
- What is left, each with its command: the `report` traces (a pushed history: `\git filter-repo --invert-paths --path X`
  then a force push, only with the user's go), the `later` ones, the root commands not run.
- **This conversation** holds the paths (never the content): give the command to run once it is closed, ex:
  `erase.py plan ~/.claude/projects/<project>/<session id>.jsonl ~/.claude/projects/<project>/<session id>`.

## What zeros guarantee
| Where | Guarantee |
| ----- | --------- |
| in place on a HDD (ext4, xfs, FAT, NTFS, btrfs NOCOW) | the old bytes are gone from the platter |
| SSD / NVMe | zeros on the logical blocks, then TRIM; old flash cells are erased by the drive later (only a sanitize forces it) |
| copy on write (btrfs, zfs, f2fs) | zeros on new blocks, the old ones freed then trimmed or filled by `--free` |
| LUKS | the disk only ever held ciphertext |
| USB stick | no TRIM: old cells may stay; `device` for certainty |
| tmpfs | RAM; pages swapped out before stay in the swap (`memory --swap`) |
| network share | no guarantee: the server keeps what its disks, snapshots and backups hold |
Journals keep old names and metadata until they wrap. Copies elsewhere (other computers, cloud, mail, backups, a
screenshot) are out of reach: say so.
