---
name: memory-guard
description: Make current session careful w/ memory of device it runs on (RAM, swap, tmpfs /tmp, GPU, parallel jobs) so nothing gets session killed, freezes desktop or crashes machine - check free before heavy cmd, run every build, render, test suite, model or big data job in own memory-limited systemd scope (memguard.py run --max, killed alone over its limit), size --parallel / -j from free memory, one heavy job at a time, big outputs on disk, files streamed, job stopped when machine runs short. Applies to rest of conversation once loaded. Use whenever user says to be careful w/ RAM / swap / memory, "don't crash the pc", "watch the memory", "ne crash pas le pc", "fais gaffe à la mémoire", "fait gaffe a la ram", "limite la mémoire", after a session or build was killed (OOM, systemd-oomd), or before heavy job on small machine.
metadata:
  summary: 'The session keeps every heavy job inside a memory budget: free memory checked first, jobs in a limited scope (killed alone), --parallel sized, one at a time, outputs off tmpfs.'
---

# Memory guard

From now, rest of conversation, **device first**: job out of memory -> killed alone & said, never session/desktop/machine. `SKILL_DIR` = dir of this file, `memguard.py` = `\python3 SKILL_DIR/scripts/memguard.py`.

## Before a heavy command
Build, render, test suite, AI model, big conversion, scan over big tree, 2nd session.
```bash
memguard.py status            # RAM / swap free, pressure, tmpfs, GPU, top processes, Claude sessions
memguard.py budget --per 800M # free for a new job, and how many parallel jobs fit (--parallel N / -jN)
```
- Budget = available RAM - 2 GB reserve (desktop, other sessions). Not enough -> say it, propose closing sth (named from `status`) or smaller job; never "try and see".
- Memory pressure (`some avg10`) > 10, or swap filling -> wait or stop, no new heavy job.

## Run it limited
```bash
memguard.py run --max 4G -- cmake --build build --parallel 4   # own scope: MemoryMax 4G, swap 2G, nice 10, IO idle
memguard.py run --max 50% -- blender -b scene.blend -a          # half of what is available now
```
- Over limit kernel kills **that scope only** (exit 137) -> make job smaller, rerun.
- No systemd -> same cmd uses watchdog killing process group over limit.
- Long jobs: background, check `status` between steps; resumable w/ `sliced-work`.

## Rules
|Point|Rule|
|parallel jobs|always a number: `--parallel N` / `-jN` from `budget --per` (clang of big C++ file ~0.8 GB); never bare `-j` or `$(nproc)`|
|one at a time|never 2 builds/renders/models at once, in this session or alongside another running|
|`/tmp`, `/dev/shm`|tmpfs = RAM: big outputs (renders, builds, datasets) -> disk (`~/.cache/<task>/`, project's build folder)|
|big files|streamed (`grep`, `head`, `jq`, line by line), never read whole into Python or context|
|GPU|`nvidia-smi` first, one GPU job, lower tile size/resolution/batch before bigger card|
|tests|suite limited too (`memguard.py run --max 3G -- ctest -j2`); leak test w/ small limit|
|job killed|said w/ limit & what done to fit (fewer jobs, smaller slices), never restarted bigger blindly|
