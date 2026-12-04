---
name: gameplay-mockups
description: Makes about ten fake gameplay screenshots, concept art and model sheets (1920x1080, real 3D built in code in a small WebGL2 engine rendered in headless Chrome - realistic style with physically based materials, greebled megastructures, smooth characters and volumetric light, or matte low-poly, toon or pixel - with an HTML HUD on the screenshots) and an art direction brief for a game idea, after a questionnaire on the gameplay and the style or from reference images - images that look like a real game, not AI art. Use whenever the user wants to see what a game idea would look like, gameplay mockups / fake screenshots / concept screenshots / concept art renders of a game, a visual pitch, the images of a GDD or an art direction for a game, "maquettes de gameplay", "à quoi ressemblerait mon jeu", "fausses captures".
metadata:
  summary: 'Fake gameplay screenshots and concept renders of a game idea (~10 images 1920x1080: real 3D rendered in headless Chrome, realistic PBR / matte / toon / pixel, HTML HUD) and an art direction brief, after a questionnaire on the gameplay and the style or from reference images.'
  author: MaxPeix
---

# Gameplay mockups

`SKILL_DIR` = the directory of this file.

**What the skill produces:**
- **About ten 1920x1080 images** that look like **screenshots of a real game**, not like AI-generated art. They are real
  3D scenes built in code with the mini WebGL2 engine of `templates/`, rendered in headless Chrome, with the HUD drawn
  in HTML on top.
- When asked (a GDD, a pitch), **concept art and model sheets** made the same way, without HUD or labels.
- **An art direction brief** in Markdown, usable by a developer or by Claude Code.

Do not use an AI image generator for the screenshots unless the person explicitly asks for it: the "AI" look is
exactly what is avoided here.

All the text meant for the person (questions, HUD, names in the game, brief) is **in their language**.

---

## 0. Prepare the workshop (without narrating it)

1. Create a work folder `mockups/<short-game-name>/` and copy the engine and the scripts into it:
   ```bash
   mkdir -p mockups/<game> && cp SKILL_DIR/templates/* SKILL_DIR/scripts/*.py mockups/<game>/
   cd mockups/<game> && python3 check_env.py
   ```
   - On Windows, `python` instead of `python3`.
   - The folder is self-contained: the person can run the render at home with it.
2. `check_env.py` reports:
   - **Playwright missing**: `pip install playwright` (with `--break-system-packages` if pip asks for it). Without
     Chrome, add `python3 -m playwright install chromium`.
   - **Render impossible** (no network to install, no browser): say it in one sentence, still deliver the
     questionnaire and the brief, and offer the person to run the render at home with this same folder.
3. **Do not read the templates in full.** The API reference below is enough; open a file only to check a detail.

---

## 1. The questionnaire

**Load `interactive-questions`** and ask through the questions popup (**AskUserQuestion**), never a numbered list in the
text:
- 1 to 4 questions per call, 2 to 4 options each;
- the recommended option first, with "(Recommended)" in the person's language;
- `multiSelect: true` when the options add up;
- **ASCII previews** (`preview`) to compare cameras, layouts or HUDs.

**Before the questions:**
- The idea is unclear, contradictory or missing a key point (no genre, two readings of a mechanic, "like X but
  different" without saying what): **`clarify`** first, one short round on what the idea really is.
- The person has only a vague wish, or wants variants of the concept, of its names or of its theme: **`ideation`**
  first (a few concepts to choose from), then the questionnaire on the one kept.

**Rules:**
- **Do not ask what the idea already says.** Ask questions **specific to THIS game**, with concrete, vivid options
  ("A towed net that grows behind you" rather than "Inventory").
- **Read the answers word for word.** The free text and the notes often hold whole mechanics: take them as they are into
  the scenes and the brief. When an answer contradicts another one, or a proposal, the answer wins. Ex: with "no
  health", no health bar at all in the screenshots.
- **3 to 5 calls in total**, no more than needed. When the person wants you to decide alone, take the recommended
  options and say it in one line.

### Round 1 - The core of the game
- **Camera / view**, with previews: first person, third person, isometric, side (2D), top-down. Depending on the game,
  a camera can also change in a vehicle or in build mode.
- **Main loop**: what the player does minute by minute.
- **Goal and what moves the player forward.**
- **Tone**: humor, serious, cozy, tense...

### Round 2 (and 3 when the idea is rich) - The systems of THIS game
Cover what applies, with options invented for this concept:
- what is harvested, fought, broken or built, and in how many steps;
- tools and weapons, and their progression;
- resources and materials;
- building and automation (machines, chains, grid or free placement);
- vehicles and mounts;
- progression: shop, tree, levels, ranks;
- dangers and constraints: is there health, damage? what blocks the player?
- solo or multiplayer.

### Style round - two paths
- **When reference images were given:**
  1. Look at them.
  2. Run `python3 palette.py <images>` to get their dominant colors.
  3. Sum them up in 4 to 6 bullets: kind of rendering (realistic / matte low-poly / toon with outlines / pixel),
     palette in hex, light and shadows, camera and focal length, detail density, UI style if any.
  4. Pick the closest preset, then **have it confirmed in one question**: what is kept and what is adapted to the game.
  5. Never copy their logos, characters or brands.
- **Otherwise, ask:**
  - rendering: realistic (physically based materials, greeble, fog and light shafts), matte low-poly, toon with
    outlines, or pixel, with previews;
  - palette and mood: bright, pastel, dark and contrasted, desaturated, or per zone;
  - light: day, sunset, night, space;
  - HUD: `flat`, `scifi`, `cartoon`, `fantasy` or `pixel`, with ASCII previews;
  - color variations per zone, if the game has zones.

### Last question - The 10 scenes
Compose a list that covers:
- the main action (2 scenes);
- each big system;
- a danger or a constraint;
- the hub, shop or progression menu;
- the build or management mode, if any;
- the vehicles, if any;
- the late game or the automation;
- a wide mood shot.

Show it in the preview of a single-choice question: "This list works for me (Recommended)" / "I want to change it" (in
the person's language).

---

## 2. Prepare the scenes

Write `game.js` in the folder:
- a palette `PAL` (short keys -> hex);
- a function `env(zone)` returning the shared render parameters (sun, ambient lights, color filter);
- **the models of the game itself**, as functions `name(S, options)` built from the bricks of the library.

Then write `scenes.js`: `const SCENES={};` then one function per scene, with the keys `'01'`, `'02'`... Each function
returns `{S, P, theme, hud}`.

Start from `scenes_example.js` (and `game_example.js`): a scene in space, a toon forest, an isometric pixel view and a
realistic sci-fi hall (`real`). In the realistic style, share the light presets in `env(zone)` (one per kind of place:
outside, hall, studio...) and wrap the material presets in names of the game (`HULL`, `PLATE`...).

**Keep the images consistent**: the same HUD numbers progressing from one scene to the next (credits, rank, level), the
same names and the same palette everywhere.

**Screenshot or concept art**:
- A game screenshot carries the HUD.
- A concept art, a model sheet or a logo has no HUD and no labels.
- The information (parts, flows, numbers, states) goes in a readable schematic next to the image (an SVG), never as
  labels over a render.

---

## 3. Render, look, fix

1. **Calibrate on one scene**: `python3 shoot.py . 01`. Look at the image at full size, then fix the scale, the
   exposure, the palette and the composition.
2. **Render everything**: `python3 shoot.py .`. Then `python3 sheet.py .` makes `out/sheet.jpg`, an overview.
3. **Open each image at full size** and fix what is wrong. Deliver nothing you have not looked at.

An image takes about 3 to 8 s in software rendering (5 to 15 s in the realistic style). When a scene crashes,
`shoot.py` prints the JavaScript stack.

Render **one call at a time**: each `shoot.py` holds a headless Chrome of about 1 GB. On a small machine, run it
through the memory guard of the computer (`memory-guard` skill) and `nice`. A small `r.sh` in the folder that renders,
names `out/NN_name.png` and writes a small preview saves turns on a long series.

### Recipes and pitfalls (learned in practice)
- **Placing a subject on screen**: compose in the camera frame, with `S.pushM(camFrame(cam)); S.at([x, y, -dist], …);
  S.pop();`. In this frame, x goes right, y up, and -z forward. Far more reliable than world coordinates.
- **One image = one clear subject, one secondary subject and depth** (foreground, middle ground, background). No big
  blurred object stuck to the camera, no subjects piled up in the center.
- **First-person view**: `fpArm` with `scale` between 0.6 and 0.75, the fist towards `[0.36, -0.4, -0.62]`. The tool
  must not cover the center of the screen. A crosshair and the card of the target make the image believable.
- **Exposure**: no large surface brighter than `#cdd1d6`, or it burns. Keep `expo` around 0.9. Put emissive (0.3 to 1)
  only on lamps, screens, thrusters and hot objects: the bloom acts only on them.
- **Effects sparingly**:
  - 6 to 10 sparks (`sparks`);
  - thin streaks (`S.streak`);
  - `frost` and `heat` at 1 at most;
  - a light fog (`fog` between 0.002 and 0.01).
- **Shadows**: `P.shadow = {c: center, r: half-size}` must enclose the main subjects. A zone too big gives blurry
  shadows.
- **Transparency and glows**:
  - glass and water go in an `'alpha'` batch;
  - rays, grids and flames go in an `'add'` batch, with `S.use('fx', 'add', {noShadow: 1})` then `S.use('main')`.
- **Text in the world**:
  - block signs: `S.blockText('DEPOT', cell, depth, EM('#fff', 0.3))`. The pixel font covers A-Z, É, Ô, the digits 0
    to 4 and 7, and `.`, `-` and `#`;
  - posters: `S.decal(w, h, makeCanvas(w, h, (g) => …))`.
- **Build modes**: `gridLines` for the grid, and `ghost(S, () => model(S))` for the cyan ghost, plus machine cards in the
  HUD.
- **Menus** (shop, progression): a simple blurred room, with `P.grade.blurAll` between 8 and 10, then `hudDim()` and big
  HTML panels.
- **Labels**: `hudTag(r.project(point), text)`, 5 at most per image, never overlapping. Raise the point if needed.
- **Planet**: only with `bg.mode = 'space'`, with `P.earth = {R: 3000, alt}` matching `buildPlanet`. The altitude is
  between 200 and 700 m for R = 3000.
- **Outdoor**: `bg.mode = 'sky'`, `terrain()` of 64 cells per side at most, and `fogCol` of the horizon color.
- **Styles**:
  - `toon` draws outlines from the depth: prefer massive shapes;
  - `pixel` turns off the depth blur, reduces the colors and enlarges the pixels. The terrain must go past the frame,
    or the background shows in bands.
- **No brand, logo or existing character** in the images.
- **Black or broken image**: a NaN from a degenerate shape (tube or capsule of length 0, zero normal) blacks out the
  bloom. Find it by halves: comment out parts of the scene or `return` early.
- **HUD in HTML**:
  - no double quotes inside a `style="..."` attribute (`font-family:DejaVu Sans Mono,monospace`);
  - styles shared through one `<style>` string with classes, instead of repeating them on every element.

### Realistic style (`style: 'real'`)
- **Materials**:
  - Use the presets of `models.js`: `METAL`, `PAINT`, `GREEBLE`, `CLOTH`, `SKIN` (`(color, overrides)`), or
    `{c, r, m, p, s, g, L}` (see the API).
  - The pattern scale `s` is in world units. On a model scaled x40, raise `s` as much (6 to 8), or the pattern looks
    like wicker or bricks.
  - `p: 0` gives a plain surface (containers, crates).
- **Shapes**:
  - Use the smooth bricks (`sbox`, `scyl`, `ssphere`, `capsule`, `lathe`, `loft`, `torus`), not plain boxes, for
    characters and machines.
  - `lathe` and `torus` turn around Y and take `a0` / `a1` (degrees) for a partial ring.
  - A disc and its rim must share the same axis, or the rim shows as a hoop.
- **Megastructures**:
  - Big surfaces in `GREEBLE` (its cells light up with `P.greeble`), plus a few `greebleBlock` for the silhouette.
  - The scale comes from human-sized details: railings, ladders, lit windows, lamps.
  - Lights go in rows or clusters, never scattered at random (it looks like confetti).
  - Close the space (walls, a ceiling) so no empty void shows past a wall.
- **Characters**:
  - `figure(S, {...})` poses each limb (`{fwd, abd, el}`, `{fwd, knee}`, `false` = torn off) and returns its joints.
  - To put a camera or a climber on a model, build the model first in a throwaway `new Builder()` (a dry run), read
    its joints, then build the real scene.
- **On a surface**: `S.pushM(M4.basis(side, normal, axis, origin))` orients anything on a slanted surface, and `S.wp(p)`
  reads a point in the world.
- **Lights**:
  - `S.light(pos, col, power, range, {vol})`. At most 8 lights with `vol`, keep `vol` at 0.05 or less, or the image
    fills with haze (an optic near the camera: 0.02).
  - `S.flare` for a glow, `S.beam` for jets, light cones and lasers, both in an `'add'` batch.
- **Atmosphere**:
  - `fog` between 0.005 and 0.02 in the halls;
  - `P.shafts = {pos, k}` on a bright point of the screen (an opening, a jet), which must stay bright enough to pass
    the threshold `th`;
  - `P.ao` is on by default;
  - `grade.ca` (chromatic aberration) and `grade.bloomWide` for a lens look, `grain` 0.02 to 0.03.
- **Bloom greys black objects** in front of a strong emissive: lower the bloom, or move the object.
- **Text on a hologram**: draw it on a panel facing the camera (`S.decal`, or the HTML HUD). On a strongly slanted panel
  it cannot be read.
- **Sparks**: 6 to 10, small and close to the contact, or they read as confetti.

---

## 4. Check before delivering

Check each image at full size:
- the subject reads even as a thumbnail;
- no object going through another, no flickering;
- no cut or unreadable text;
- **every answer of the questionnaire is respected**: read them again;
- the HUD is consistent from one image to the next, and its text is in the person's language, with its accents;
- nothing looks like an "AI image".

When the subagent tool is available and the stakes justify it, have the contact sheet and the answers reviewed by a
fresh agent that has not seen the work.

---

## 5. Deliver

1. Rename the images `NN_scene-name.png`, then send them all with the session's file sending tool (or give their
   paths).
2. Send **`brief.md`** too, filled from the template `brief_template.md`.
3. End with a short message:
   - what the set shows;
   - what you invented and the person can change: names, numbers, ranks, prices;
   - a one-line offer: redo a scene, or prepare the development plan for Claude Code (`CLAUDE.md`, roadmap in steps,
     reference screenshots).

---

## API reference (in `templates/`)

### Scene builder (`engine.js`)
`const S = new Builder();`

| Call | Effect |
|---|---|
| `S.at(pos, [rx,ry,rz]°, scale, fn)` | Draws `fn` in a local frame. Also: `push`, `pop`, `pushM(matrix)`. |
| `S.box(w,h,d,mat,chamfer)`, `S.cyl(rTop,rBottom,h,seg,mat,caps)` | Box, cylinder or cone (cylinder along Y). |
| `S.tube(a,b,r,seg,mat)`, `S.boxBetween(a,b,w,h,mat)` | Bar or beam between two points. |
| `S.hull(points,mat)`, `S.rock(r,n,mat,[sx,sy,sz],var)` | Convex hull, faceted shards and rocks. |
| `S.sphere(r,detail,mat,jitter)`, `S.dish(r,depth,seg,rings,mat)` | Sphere, dish. |
| `S.quad(w,h,mat)`, `S.poly(pts,mat)`, `S.tri(a,b,c,mat)` | Free surfaces. |
| `S.blockText(txt,cell,depth,mat)`, `S.decal(w,h,canvas,{e})` | Block text, applied image. |
| `S.streak(head,tail,width,mat,eye)` | Camera-facing speed streak. |
| `S.use(name,'opaque'/'alpha'/'add',{noShadow})`, `S.ovr` | Render batch; forced material. |
| `S.wp(p)` | Local point -> world. |

Smooth shapes (realistic style):

| Call | Effect |
|---|---|
| `S.sbox(w,h,d,mat,r=0.15,seg)` | Box with rounded edges (`r` = roundness). |
| `S.scyl(rTop,rBottom,h,mat,seg,caps)` | Smooth cylinder or cone. |
| `S.ssphere(r \| [rx,ry,rz],mat,seg)` | Smooth sphere or ellipsoid (`ellipsoid` = alias). |
| `S.capsule(a,b,r0,r1,mat,seg)` | Capsule between two points, tapered (`limb` = alias). |
| `S.lathe(profile,mat,{seg,a0,a1,caps,flip})` | Profile `[[r,y]...]` turned around Y (`a0` / `a1`: partial, degrees). |
| `S.loft(rings,mat,{caps,out,flip})` | Skin through rings of points. |
| `S.surf(nu,nv,fn(u,v),mat)` | Free parametric surface (`fn` returns a point). |
| `S.torus(R,w,t,mat,{seg,ss,p,sx,sz,a0,a1})` | Ring around Y; `p` 2 = round to 12 = square; `sx` / `sz` = oval. |
| `S.light(pos,col,power,range,{vol})` | Point light (`vol`: volumetric glow, 8 at most). |
| `S.flare(pos,size,col,eye,{a})` | Glow facing the camera (in an `'add'` batch). |
| `S.beam(a,b,w0,w1,col,eye,{a0,a1,n})` | Light cone, jet or laser (in an `'add'` batch). |

### Materials and helpers
- Material: `'#hex'` or `{c:'#hex', e: emissive 0-1, a: alpha, j: variation per face}`. Also `EM(hex, e)`, `GLASS()`,
  `shade(mat, k)`.
- Realistic material fields:
  - `r` roughness (0.65), `m` metal;
  - `p` pattern: `none`, `panels`, `greeble`, `grate`, `fabric`, `suit`, `rust`, `skin`, `rock`, `hex`, `stripes`;
  - `s` pattern scale in world units, `g` grime, `L` tiny lights of the greeble (1 by default).
- Presets: `METAL(hex, over)`, `PAINT`, `GREEBLE`, `CLOTH`, `SKIN`.
- Randomness and noise: `seed(n)`, `rnd(a,b)`, `rndi`, `pick(list)`, `vnoise`, `fbm`, `relief(x, z, scale, amplitude)`.
- Vectors: `add`, `sub`, `mul`, `norm`, `cross`, `lerp3`, `dot`, `len`.
- Frames: `M4.basis(x, y, z, origin)` (a matrix for `S.pushM`).
- Camera: `camFrame(cam)`, `camToWorld(cam, p)`.
- Scenery: `buildPlanet(S, {R, alt, detail:7, capY:0.85, rot, colors, clouds})`,
  `terrain(S, w, d, n, hFn(x,z), cFn(x,y,z,slope))`.

### Model library (`models.js`)
- Technical: `panelGrid`, `truss`, `lamp`, `cable`, `sparks`, `gridLines`, `ghost`, `conveyor`.
- Nature: `pineTree`, `roundTree`, `bush`, `rockPile`, `cloudPuff`, `water`.
- Objects: `crate`, `barrel`, `gem`, `coin`, `house`, `lampPost`, `fence`, `car` (with `{hover}`).
- Character: `humanoid(S, {body, legs, skin, accent, helmet, pack, armL:[rx,rz], armR, legL, legR})`.
- Smooth character (realistic): `figure(S, {...})`:
  - feet on y = 0, facing +Z;
  - options: `h`, `build:'f'|'m'`, materials `suit` / `plate` / `skin` / `glove` / `boot`, `hair`,
    `hairStyle:'short'|'long'|'tail'`, `helmet`, `visor`, `plates`, `accent`, `led`, `slots`, `spine`, `head`;
  - limbs: `armL` / `armR` `{fwd, abd, el, tw}`, `legL` / `legR` `{fwd, abd, knee}`, `false` = torn off;
  - `toolL` / `toolR` = `fn(S)` drawn in the fist, `eye` = the camera position;
  - returns the world joints `{head, eyes, led, chest, back, handL, handR, footL, footR, hip}`.
- Greebled machine: `greebleBlock(S, w, h, d, {mat, parts, seed, lights, lightCol})`.
- First-person view: `fpArm(S, cam, {tool:'hammer'|'sword'|'pistol'|'torch'|'pickaxe'|fn, fist, handle, fore, scale,
  sleeve, glove})`, which returns `{tip}`.

### Render parameters `P`
- `cam: {pos, target, fov | ortho: half-height, near, far, up}`
- `bg: {mode:'space'|'sky'|'solid', zenith, horizon, below, sunSize, color}`, `stars`
- `earth: {R, alt}` (with `buildPlanet`), `atmo`, `atmoH`
- `sun` (direction towards the sun), `sunCol`, `sky` (ambient light from above), `gnd` (from below), `fogCol`, `fog`,
  `emisK`
- `shadow: {c, r}`
- `style: 'real' | 'flat' | 'toon' | 'pixel'`
- `dof: {focus, range, max, sky, nearSharp}`
- `grade: {tint, lift, sat, con, vig, expo, bloom, bloomTh, bloomWide, ca, frost, heat, blurAll, grain, pixel, poster,
  outline, outlineTh, outlineCol}`
- Realistic style:
  - `ao: {r, rk, pow, k} | false` (ambient occlusion, on by default), `rim`, `bump`, `shadowSoft`;
  - `greeble: {k, density, c1, c2}` (the tiny lights of the `greeble` pattern);
  - `shafts: {pos, k, th, decay, len, col}` (light shafts from a bright point), `vol`, `volSky` (the volumetric lights);
  - space: `space` (color), `sunDisc`, `galaxy: {k, n, core, w, col, dust, galaxies}`.

### HUD (`hud.js`)
- Theme chosen by the scene with `theme: 'flat'|'scifi'|'cartoon'|'fantasy'|'pixel'` (and `themeOver` to override it).
  Positions in px on 1920x1080.
- In `hud(r)`, `r.project(p)` returns `[x, y, depth]`.
- Components: `hudPanel(style, html)`, `hudStat`, `hudBar`, `hudHearts`, `hudHotbar([[icon, name, qty?, locked?]], sel)`,
  `hudCross`, `hudTarget`, `hudFeed`, `hudPrompt(x, y, key, text, subtext)`, `hudTag`, `hudBig` (onomatopoeia),
  `hudBanner`, `hudObjective(x, y, title, items, label)` (`label` in the person's language, `Objective` by default),
  `hudMinimap`, `hudDialog`, `hudCards`, `hudDim`, `icon(name)`.
- Icons: hammer, sword, shield, heart, coin, gem, gear, box, bolt, star, lock, pickaxe, wrench, potion, map, user,
  build, vacuum. To add one, create `ICON.name = '<path…>'` (viewBox 34).
