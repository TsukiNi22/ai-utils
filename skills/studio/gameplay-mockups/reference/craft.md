# Building a scene that holds (learned in practice)

Read this while writing a scene, for any kind of output. Calls: [api.md](api.md); worlds and effects: [world.md](world.md).

## Composition
- **One clear subject, one secondary subject, and depth** (foreground, middle ground, background). No big blurred object stuck
  to the camera, no subjects piled up in the centre.
- **Say where the subject is**: return `subject: {at: [x, y, z], r}` and `focal: {at, r}` (world space, metres; `focal` inside
  `subject`) next to `{S, P, name}`. The media put their finest strokes there, the formats frame on it, the cut-out keeps it.
- **A scene made for several formats** keeps its focal point in the central square and quiet space on both sides.
- **For a painting or a drawing**: a few large quiet shapes behind the subject, clear groups of light and dark. Many
  small objects turn into noise.
- **Placing a subject on screen**: compose in the camera frame, `S.pushM(camFrame(cam)); S.at([x, y, -dist], ...); S.pop();`:
  x goes right, y up, -z forward. Far more reliable than world coordinates.
- **Planet**: only with `bg.mode = 'space'`, `P.earth = {R: 3000, alt}` matching `buildPlanet`, altitude 200 to 700 m.

## Exposure, light and shadows
- No large surface brighter than `#cdd1d6`, or it burns. `expo` around 0.9. Emissive (0.3 to 1) only on lamps, screens, thrusters
  and hot objects: the bloom acts only on them.
- `P.shadow = {c: centre, r: half-size}` encloses the main subjects; a zone too big gives blurry shadows.
- 16 lights at most. Shadows of point lights are costly (6 tiles each, 16 in all): give `shadow` to the one or two that matter
  (a campfire, a street lamp near the subject).
- `S.light(pos, col, power, range, {vol})`: at most 8 lights with `vol`, `vol` 0.05 or less, or the image fills with haze (an
  optic near the camera: 0.02). `S.flare` for a glow, `S.beam` for jets, cones and lasers, both in an `'add'` batch.
- **Outdoor**: `P.time: 'HH:MM'` or `P.preset` gives the sun, sky, fog and clouds that match.
- **Atmosphere**: `fog` 0.002 to 0.01 outside, 0.005 to 0.02 in halls; `P.shafts = {pos, k}` on a bright point of the screen, which
  must stay above the threshold `th`; `P.ao` is on by default; `grade.ca` and `grade.bloomWide` for a lens look, `grain`
  0.02 to 0.03.
- **Bloom greys black objects** in front of a strong emissive: lower the bloom, or move the object.

## Effects, water, worlds
- **Sparingly**: 2 to 4 effects per image, one of them the subject; 6 to 10 `sparks`, small and close to the contact, or they
  read as confetti; thin `S.streak`; `frost` and `heat` at 1 at most.
- An explosion reads best at `t` 0.15 to 0.3 (fireball, ring, sparks). Fires, explosions, lasers and magic light the scene by
  themselves.
- **Water**: `S.ocean({storm})` from calm (0) to storm (1); a boat on it with `S.floatOn`; a camera under the surface gets
  caustics and shafts by itself.
- **Big worlds stay cheap**: a wide shot is one `landscape(S, {...})`; `S.eye = cam.pos` before building (LOD); trees and props
  through `S.proto` / `S.inst` or `scatter`. A small ground is `terrain()` of 64 cells per side at most.

## Glass, glows, text
- Thin panes and holograms in an `'alpha'` batch; refracting glass and liquids in a `'glass'` batch (a liquid in its own glass
  batch created before the bottle's, or the bottle hides it); rays, grids and flames in an `'add'` batch, `S.use('fx', 'add',
  {noShadow: 1})` then `S.use('main')`.
- **Reflections** (`ssr`) need a low `r`; a curved glossy surface needs 64 to 96 segments, or its facets show.
- **Block signs**: `S.blockText('DEPOT', cell, depth, EM('#fff', 0.3))`. The pixel font covers A-Z, É, Ô, 0-9 and
  `. , - # : ! ? / + ' ( ) % =`; anything else is a space with one warning.
- **Posters**: `S.decal(w, h, makeCanvas(w, h, (g) => ...))`. Text on a hologram: a panel facing the camera, or the HUD.

## Realistic style (`style: 'real'`)
- **Materials**: the presets `METAL`, `PAINT`, `GREEBLE`, `CLOTH`, `SKIN` (`(color, overrides)`), or `{c, r, m, p, s, g, L}`. The
  pattern scale `s` is in world units: on a model scaled x40, raise `s` as much (6 to 8), or it looks like wicker.
  `p: 0` = a plain surface.
- **Shapes**: the smooth bricks (`sbox`, `scyl`, `ssphere`, `capsule`, `lathe`, `loft`, `torus`), not plain boxes, for characters
  and machines. `lathe` and `torus` turn around Y, `a0` / `a1` (degrees) for a part of a ring. A disc and its rim share the same axis.
- **Megastructures**: big surfaces in `GREEBLE` (lit by `P.greeble`), a few `greebleBlock` for the silhouette. The scale comes from
  human-sized details: railings, ladders, lit windows. Lights in rows or clusters, never at random. Close the space (walls, a
  ceiling): no empty void past a wall.
- **Characters** (`figure`): vary the cast (`body`, `age`, the six `SKIN_TONES`, `hairStyle`, `beard`, `iris`). Faces read from about 3 m
  with a fov of 50 or less; a model sheet at fov 22 to 30. For a close portrait start from the scene `portrait` of
  `scenes_art.js`, more detailed than `figure`.
- To put a camera or a climber on a model: build it first in a throwaway `new Builder()`, read its joints, then build the scene.
- **On a surface**: `S.pushM(M4.basis(side, normal, axis, origin))` orients anything on a slope; `S.wp(p)` = a point in the world.
- `tri` (triplanar) materials on big surfaces cost a lot of time (a third of a whole city): terrain and rocks only.

## Metal, varnish, cloth (`P.env`, materials)
| Need | Call |
|---|---|
| Metal that looks like metal | `P.env: 'studio'` (or `dark` `warm` `room` `day` `sunset` `city` `forest`): one line, every quality level |
| Stronger, turned, seen behind the scene | `P.env: {name: 'sunset', k: 1.2, rot: 40, show: 0.3}` |
| Lacquer, car paint, glaze | material `{c: '#8e1018', r: 0.5, coat: 1}` |
| Velvet, satin | material `{c: '#4a1668', r: 0.95, sheen: 1}` |
| Hit flash, silhouette | `S.flash('#ffffff', () => hero(S))` |
| Speed blur, sharp hero | `P.post: [{fx: 'radialBlur', k: 0.25, mask: {c: [0.5, 0.45], r: 0.2}}]` |
| One effect off or stronger | `P.fx: {gi: 0, bloom: 1.5}` |

- `city`, `forest`, `day` are flat or blobby as a sharp backdrop: `show: 0.3`, or not shown (the default).
- In `studio`, bright red and gold come out lighter than their hex: take a deeper base colour.
- Reflections hold what is on screen and the environment, nothing else (nothing behind the camera).
- Metal letters: judge them at `high`, not in `draft`.
- Smooth metal with no `env`: `lint: ... metal`.

## Looks
- Cel, ink and manga draw every facet edge: smooth or massive shapes, a terrain with `j = 0`.
- `pixel` and low-fi turn off the depth blur; the terrain must go past the frame, or the background shows in bands.
- The heavy renderings, the `own` presets and the media drop the post passes and the grade of the scene (its `expo` kept):
  tune them in `LOOKS` or with `--set`, not in the scene.
- Thin repeated patterns (`grate`, `hex`, `stripes`) fade to their mean colour below a pixel: no moiré.
- A custom GLSL pass: never a `//` comment in the middle of a line.

## Black or broken image
The engine guards against NaN (a surface with a NaN point is skipped with a warning, a bad camera throws a clear error, a bad
light is dropped). When an image still breaks, find the part by halves: comment out parts of the scene, or `return` early.
