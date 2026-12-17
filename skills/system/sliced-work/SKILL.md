---
name: sliced-work
description: Run any work taking several minutes (render, generation, conversion, encoding, simulation bake, batch of AI calls or files) in slices - frame ranges, image tiles, lines of a list, chunks of data, each slice written atomically - so after a crash, kill, reboot or deliberate stop the work resumes where it stopped, then slices merged into final result exactly as one pass would give (same seed and settings per slice, effects like denoise, glare or video encode done once after merge, checked against full render of a small sample). slices.py plans, runs, resumes, reports and merges; blender_tiles.py renders one tile of a Blender frame. Use whenever a job takes more than a few minutes or could be cut by a crash, or user says "in slices", "resumable", "en slicing", "par morceaux", "reprenable", "qu'on puisse reprendre", or a long job was lost and must not be lost again.
metadata:
  summary: 'Long jobs in resumable slices (frames, tiles, items, chunks), written atomically, resumed after a crash, merged into the same result as one pass.'
---

# Sliced work

Job of several min cut in **slices**: each done or not (never half done), crash costs 1 slice, merge = result of single pass. `SKILL_DIR` = dir of this file, `slices.py` = `\python3 SKILL_DIR/scripts/slices.py`. Heavy slices run limited (`memory-guard`).

## 1. Cut
|Work|Slice|Merge|
|animation, frames|`--range 1-240 --size 10` (Blender `-s {start} -e {end} -a`)|`frames`|
|one big image|`--tiles 4x4 --image WxH` (`blender_tiles.py`)|`tiles`|
|list (prompts, files, URLs, AI calls)|`--items list.txt` (`{item}`)|`cat` or `frames`|
|video encode, audio|frames lossless first, encode once at end; or segments w/ closed GOP|`concat` (`-c copy`)|
|data, logs, datasets|chunks by line/size/key, 1 output each|`cat` or a command|

Slice: 1-5 min. Outputs on disk (`~/.cache/<task>/`), not tmpfs `/tmp`.

## 2. Same result as one pass
- **Per-item work identical**: same file, settings, seed & version every slice (Cycles: scene seed, no animated seed when frames must match full run).
- **Neighbourhood effects once, after merge**: denoise, glare/bloom, blur, sharpen, video encode (rate control, GOP). `blender_tiles.py` turns Cycles denoiser off; denoise merged image.
- **Prove on sample**: small frame or few items both ways, then `\magick compare -metric AE full.png merged.png null:` (0 = identical). Measured: 203x117 Cycles frame, 3x2 uneven tiles, killed after 2 tiles & resumed -> 0 pixels differ.

## 3. Run, resume, merge
```bash
slices.py init ~/.cache/logo-anim --range 1-240 --size 10 --merge frames --final frames --max 4G \
    --cmd 'blender -b /abs/scene.blend -o {out}/frame_#### -s {start} -e {end} -a'
slices.py run ~/.cache/logo-anim       # background; again after a crash: the done slices are skipped
slices.py status ~/.cache/logo-anim    # done / pending / failed, time left
slices.py merge ~/.cache/logo-anim     # every slice done -> the final result
```
One tile of Blender frame (`--info` gives `WxH` for `init`):
```bash
slices.py init ~/.cache/poster --tiles 3x3 --image 3840x2160 --merge tiles --final poster.png --max 4G \
    --cmd 'blender -b /abs/poster.blend -P SKILL_DIR/scripts/blender_tiles.py -- --col {col} --row {row} --cols {cols} --rows {rows} --out {out}'
```
- Each slice writes into `{out}` (`parts/<id>.partial/`), renamed `parts/<id>/` on success; `.partial` left by crash deleted & slice reruns. Absolute paths in `--cmd`.
- Failed slice stops run: fix, `slices.py run` again; `slices.py reset DIR <id>` redoes one.
- Keep `DIR` until user has final result; say its path & size, then propose deleting parts.
