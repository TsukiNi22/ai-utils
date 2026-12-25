# Rendering: `shoot.py` beyond the core commands

`shoot.py <folder> [scene...] [options]`; `--help` lists them all. Media and formats, quality levels, tiles, time per
image: tables of [engine_contract.md](engine_contract.md) (sections *shoot.py* and *Quality levels*).

## What a run does
- All the scenes in **one browser page**; a scene drawn again in another look, medium or format is not built twice.
- The graphics card is found by itself (the last line names what drew). `--cpu`: software, the same picture everywhere.
- **Render cache** (`out/.cache.json`): an image whose scene code, files and options did not change is skipped; `--force`
  renders it again. A whole-set call is therefore cheap.
- A scene stuck longer than `--timeout` fails alone, the batch goes on.

## Files
| Option | File |
|---|---|
| none | `out/<scene>.png`, then `_look`, `_medium`, `_format`, `_buffer`, `_alpha` when used |
| `--name` | `out/NN_name.png`: NN = the key when it is a number, else the position in `scenes.js`; name = the `name` the scene returns |
| `--preview [W]` | also a small jpg (640 px wide) in `out/preview/` |
| `python3 sheet.py <folder>` | `out/sheet.jpg`, every image on one sheet |

## The result line
`ok espace 3.1s 26k tris -> out/01_espace.png [dark]`, then `N/M ok in Ts` and the renderer.
- In brackets, only when something is off: `dark`, `washed out`, `clipped N%`, `crushed blacks N%`, `flat contrast`. They catch an
  exposure problem without opening the image; the composition still needs a look. A night may be `dark` on purpose.
- `lint: <scene> <code>: <what> -> <fix>`: a mistake found in the scene or the HUD, with what to write instead: do it.
- Up to 4 `warn:` lines (letters missing from `blockText`, skipped NaN shapes, unknown pass, look or medium). The stack only on
  error.

## Sizes and finish
- `--w` / `--h`: any size; `--4k`: 3840x2160, the HUD scaled. A format gives its own size.
- `--quality draft` or `standard` for the tests (10 to 50 ms a picture on a card, like `high`), then **one** `--quality final` to
  deliver (350 to 1050 ms at 1080p). Nothing given: `high` on a card, `standard` in software.
- `--variants 9`: the scene with 9 other seeds on one numbered sheet; `--variant 4 --quality final`: that one alone.
- `--ss 2`: finer strokes of a medium.

## Animated outputs and layers
| Wanted | Options |
|---|---|
| Turntable | `--turntable 24 --gif` (or `--mp4`, needs ffmpeg) |
| Animation | `--frames 48 --fps 12 --mp4`; the scene reads `FRAME.t`, `FRAME.u` |
| A painting being made | `--medium oil --set progress=u --frames 24 --gif` |
| Sprite sheet | `--turntable 8 --sheet 4` (4 columns, no HUD) |
| Parallax layers | `--layers 0-20,20-80,80-` (metres; alpha PNGs, the last one with the sky) |
| Cut-out | `--transparent` |
| No HUD | `--no-hud` |

## Live work
- `--watch` renders again on every save.
- `--serve [PORT]` opens a live preview (8765): drag to orbit, wheel to zoom, the page reloads on save.

## On a small or shared computer
One call at a time: `shoot.py` holds a headless Chrome of about 1 GB. Run it through the memory guard of the computer
(`memory-guard` skill) and `nice`.
