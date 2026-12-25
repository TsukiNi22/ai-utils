# Styles, looks and post passes (gameplay-mockups)

Read this for a 3D look, a mix, or a post pass. A picture **redrawn stroke by stroke** (paint, drawing, print) is a medium,
not a look: `media_paint.md`, `media_draw.md`, `media_print.md`.

## Look or medium
| | Look (`--look`, `P.look`) | Medium (`--medium`, `P.medium`) |
|---|---|---|
| What it does | another projection, shading or filter of the 3D render | strokes, washes, lines or ink layers laid one by one on a support |
| Cost | that of the render | a few seconds more (about 5 to 10 s on an RTX 3050 at 1600x900), far more in software |
| Best for | games, isometric views, sets of many images | one picture, a banner, a poster, an illustration |

- To compare both, two calls: `--look toon,anime`, then `--medium oil,graphite`. Together in one call they combine: each
  look drawn in each medium. `--look` knows only some of the media: always give a medium with `--medium`.
- `watercolor` and `storybook` now give the medium; the old filters draw them only when the media files are missing.
- `ink` stays the comic pen look; the brush and ink wash medium is `inkwash`.
- The passes `painterly`, `watercolor`, `wash`, `halftone`, `paper` stay as light filters over a 3D render. For a real painting
  or print take the medium.

## Composable looks (`P.look`)
A look = **projection x rendering x post**, given as a name of `LOOKS` or as an object:
`P.look = {proj, render, post: [...], grade: {...}}`.
- `proj`: `persp` (the scene camera), `iso` (orthographic 35.26 degrees), `side` (orthographic, level), `top`
  (orthographic from above), `2.5d` (long lens, low angle), `hd2d` (tilt-shift diorama with big pixels).
  The camera of the scene is turned around its target: the same scene works in every projection.
- `render`: `real`, `flat`, `toon`, `pixel`, `voxel` (the opaque batches rebuilt as cubes), `clay`, `paper`,
  `lowfi` (low-fi 32-bit: ~240x135 inside, wobbling vertices, affine textures, 15-bit colour with ordered dither, a short blue-grey fog), `anime` (two cel bands, a lit
  rim, ink outlines, saturated colours, a painted blue sky).
- The heavy renderings (`anime`, `clay`, `lowfi`, `voxel`, `paper`), `manga`, `ink`, `ukiyoe` and the media own their look: the scene's post passes and grade are dropped (its `expo` kept) so the look
  stays recognisable on any scene; orthographic projections drop the fog; `voxel` rebuilds only the area around the
  camera target; `clay` smooths the normals over every crease and inflates a little (puffy shapes, fingerprints, waxy sheen, warm subsurface,
  a painted studio sweep, soft big light, plasticine palette); `paper` is flat cut-paper layers (the `cutpaper` pass).
- `post`: the passes below, applied in order after the built-in grade.

Named presets (`LOOKS`, extend it in `game.js` with `LOOKS.mine = {...}`):

| Name | Content |
|---|---|
| `pixel-iso`, `real-iso`, `toon-iso`, `voxel-iso` | isometric + that rendering |
| `hd2d` | real + big pixels + tilt-shift |
| `side-25d`, `top-toon`, `map` | side 2.5D toon, top-down toon, top-down flat map with outlines |
| `lowfi32`, `clay`, `paper` | the heavy renderings |
| `anime`, `manga`, `ink` | cel; toon + dot screentone in the shadows; flat + coloured ink on paper |
| `ukiyoe` | toon + woodblock + paper |
| `blueprint`, `synthwave`, `bit16` | technical drawing; neon grid + CRT; 16-bit pixels + outline + dither |
| `miniature`, `noir` | real + tilt-shift; real + noir grade + grain |

Several looks over the scenes: `python3 shoot.py . landscape --look anime,ink,clay --name` (files `landscape_anime.png`...).

- `ink` / `manga` / cel looks draw every facet edge of a jittered terrain: give the terrain `j = 0`
  (`terrain(S, w, d, n, hFn, cFn, 0)`) and a smooth height function.
- `voxel` turns everything opaque into cubes: keep the scene small (it multiplies the triangles).

## Style recipes
| Style | Settings | Example |
|---|---|---|
| Realistic 3D | `style:'real'`, `env(zone)` or `P.preset` / `P.time`, PBR materials, smooth shapes, `figure` | `real`, `concept`, `valley`, every scene of `scenes_art.js` |
| Matte low-poly | `style:'flat'` (default), flat boxes / hulls, soft fog | `espace` |
| Toon | `style:'toon'` (cel bands + outline), massive shapes | `foret` |
| Pixel | `style:'pixel'` (`grade.pixel` size, `poster` colors) | `iso` |
| Isometric | `cam:{pos:[30,30,30], target, ortho:14}` + pixel or toon, or `look:'pixel-iso'` | `iso` |
| 2D side view | `cam:{pos:[x,y,40], target:[x,y,0], ortho:7}`, play plane at z=0, layers at z<0 | `side` |
| Top-down | `cam:{pos:[0,40,10], target:[0,0,0], ortho:9.5}` + flat or toon | `top` |
| A named look | `P.look:'ukiyoe'` (or an object) over any scene | - |
| A medium | `P.medium:'oil'` or `{name:'oil', support:'linen'}`, or `--medium` | any scene |

**Custom**: mix the bricks for the look described: a look object, `grade` (tint, sat, con, poster, pixel, outline) and
`P.post` passes. Examples: retro console = `pixel` + `dither` + `crt`; noir = any + `grade`
`noir`. Show one calibration render before the set.

## Post passes (`P.post`)
`P.post = [ 'name' | {fx:'name', ...params} | {glsl, p, q, r, s, t, u} ]`:

| Pass | Parameters (defaults) |
|---|---|
| `grade` | `look` (`tealOrange`, `bleach`, `noir`, `sepia`, `warm`, `cool`, `faded`, `vintage`, `night`), `lift`, `gamma`, `gain` ([r,g,b]), `sat`, `con`, `temp`, `shadows` / `shadowsK`, `highs` / `highsK` |
| `radialBlur` | `c` center ([0.5,0.5]), `k` strength (0.05) |
| `motionBlur` | `dir` (px), `depth` (scale with depth), `ref` |
| `tiltShift` | `y` (0.45), `w` (0.1), `blur` (10), `sat`, `con` |
| `lensDirt` | `k`, `scale`, `seed` |
| `halftone` | `size`, `angle`, `k`, `color`, `paper`, `ink` |
| `painterly` | `r` (1 to 6, Kuwahara radius), `grain` |
| `crt` | `curve`, `scan`, `mask`, `vig`, `line` |
| `outline` | `w` (px), `th`, `colorK`, `col`, `a` |
| `sharpen` | `k` |
| `dither` | `levels`, `size` (Bayer) |
| `paper` | `k`, `scale`, `edges`, `col` |
| `cutpaper` | `levels` (3), `wobble` (1), `shadow` (22 px at 1080p), `dark` (0.55): flat paper layers, a drop shadow from each nearer layer, a light cut edge, ragged edges, fibre |
| `ink` | `w` (1.7), `th`, `color` (keep the colours), `hatch` (1), `ink`, `paper` |
| `manga` | `w` (1.3), `dot` (5 px screentone), `th` |
| `watercolor` | `wobble` (1), `r` (3), `levels` (3), `gran` (0.14), `pencil` (0.4): flat transparent washes, paper white in the lights, the sky and ragged gaps, pigment pooling, colour bleed, a pencil line |
| `wash` | `wobble`, `r`, `levels` (5), `gran`: the softer watercolor over the shading, for a fused look (`storybook`) |
| `ukiyoe` | `levels` (4), `w` (1.8), `grain`, `sky` (the Prussian blue band), `paper` |
| `blueprint` | `grid` (32), `w`, `fill`, `bg` |
| `synthwave` | `k` (0.7), `edge` (0.8) |

A **custom pass** is a GLSL function `vec3 fx(vec2 uv)` given as `{glsl:'...', p:[4 floats], q, r, s, t, u:{name: value}}`:
- reading a buffer of the scene (`gNormal(uv)`, `gAlbedo(uv)`, `gId(uv)`...) turns it on: list in `engine_contract.md`;
- uniforms: `uTex` (the image), `uDepth`, `uBloomT`, `uRes` (px), `uTime`, `uNear`, `uFar`, `uOrtho`, and `uP` to `uT`
  (vec4, from `p` to `t`); declare any extra uniform yourself and set it in `u`;
- helpers: `tex(uv)` (rgb), `depth(uv)` (linear distance, 1e6 for the sky), `luma(c)`, `hash(p)`, `noise(p)`, `fbm(p)`;
- never a `//` comment in the middle of a GLSL line (the string is joined: the rest of the shader is commented out);
- to posterize, step the lightness and keep the hue (`c*q(l)/l`) with a little noise on the step: `floor(c*n)` per channel
  turns the vignette and the fog gradients into rainbow rings;
- the result is clamped to 0..1 and a NaN becomes black. Example (a light radius around the player):
  `{glsl:'vec3 fx(vec2 uv){ vec3 c=tex(uv); float d=length((uv-uP.xy)*vec2(uRes.x/uRes.y,1.)); return c*mix(1.,uP.w,smoothstep(uP.z,uP.z+.3,d)); }', p:[0.5,0.5,0.32,0.35]}`.

An unknown pass is dropped with a warning; a GLSL error stops the render with the compiler message.
