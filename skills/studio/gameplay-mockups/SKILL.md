---
name: gameplay-mockups
description: Makes about ten fake gameplay screenshots, concept art, model sheets or other 3D renders (product shots, archviz, maps, UI mockups, landscapes, turntables, sprite sheets) of any idea - real 3D built in code in a small WebGL2 engine rendered in headless Chrome: realistic light, sky, water from calm to storm, procedural worlds, cities, people, custom VFX, or a composable look (toon, anime, ink, watercolor, pixel, voxel, clay, low-fi...) with an HTML HUD - and an art direction brief, after a questionnaire or from reference images, so it looks like a real game, not AI art. Use whenever the user wants to see what a game or scene idea would look like: gameplay mockups, fake screenshots, concept renders, a visual pitch, the images of a GDD, a product shot, "maquettes de gameplay", "a quoi ressemblerait mon jeu", "fausses captures", "fais des screens de mon jeu", "un rendu 3d de".
metadata:
  summary: 'Fake gameplay screenshots, concept art and other 3D renders of any idea (~10 images 1920x1080 or 4k, turntables, sprite sheets: real 3D rendered in headless Chrome, realistic light / water / worlds / VFX or a composable look, HTML HUD) and an art direction brief, after a questionnaire or from reference images.'
  author: MaxPeix
---

# Gameplay mockups

`SKILL_DIR` = the directory of this file.

**What the skill produces:**
- **About ten 1920x1080 images** that look like **screenshots of a real game**, not like AI-generated art. They are real
  3D scenes built in code with the mini WebGL2 engine of `templates/`, rendered in headless Chrome, with the HUD drawn
  in HTML on top.
- When asked (a GDD, a pitch), **concept art and model sheets** made the same way, without HUD or labels.
- The same engine serves **any theme**, not only games: product shots, archviz and interiors, maps, UI mockups over a
  scene, landscapes, illustrations; and other outputs: turntable GIF / MP4, sprite sheets, parallax layers, 4k.
- **An art direction brief** in Markdown, usable by a developer or by Claude Code.

**Reference files** (read on demand, not up front):
- `reference/api.md`: the builder, materials, models, poses / IK, the render parameters `P` and the HUD - while
  writing `game.js` / `scenes.js`;
- `reference/world.md`: landscapes, terrain, water, weather, lights, particles and VFX, cities, crowds, instancing,
  loaded models / images / skies and their licences;
- `reference/styles.md`: the composable looks, the style recipes and the post passes.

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
   - Outside files (the person's images, models, HDRI skies) go in `mockups/<game>/assets/`.
2. `check_env.py` reports the GPU (`--gpu` renders about 2x faster when it works) and ffmpeg (MP4 / GIF outputs), and:
   - **Playwright missing**: `pip install playwright` (with `--break-system-packages` if pip asks for it).
   - **No browser**: it prints the install command (`python3 -m playwright install --only-shell chromium`, about
     150 MB); run it (through the memory guard on a small machine), or set `CHROME_PATH`.
   - **Render impossible** (no network to install, no browser): say it in one sentence, still deliver the
     questionnaire and the brief, and offer the person to run the render at home with this same folder.
3. **Do not read the templates in full.** The API reference below is enough; open a file only to check a detail.

---

## 1. The questionnaire

**Load `interactive-questions`** and ask through the questions popup (**AskUserQuestion**, or the host's own question
tool when it replaces it, like the `ask` tool of xcluster), never a numbered list in the text:
- the sizes of the popup are those of `interactive-questions` (per call, per question);
- the recommended option first, with "(Recommended)" in the person's language;
- `multiSelect: true` when the options add up;
- **ASCII previews** (`preview`) to compare cameras, layouts or HUDs.

**Before the questions - reuse the context:**
- Read what already exists first: a GDD or design doc given or in the project, a `brief.md`, `game.js` and `scenes.js`
  of an earlier run (`mockups/<game>/`). Take every answer they hold (camera, style, palette, names, HUD, licences).
- **On a re-run, ask only what is new** (the new scenes, what to change); never the whole questionnaire again.

**Branch on what is asked**: the rounds below are for a game. For another subject, keep their spirit with questions
of that subject:
- a product shot: the product, the material, the backdrop (studio, in context), the angles, the light;
- archviz / an interior: the place, the time of day, the furniture and the mood;
- a map: the area, the projection (top, isometric), the labels next to it (never over the render);
- a landscape or an illustration: the place, the season and the weather, the time, the look;
- UI mockups: the screen over which scene, the HUD theme.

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

### Style first - when the request does not give it
When neither the request nor reference images fix the look, the **first question** is the rendering style (one
single-choice question with previews), among:
- **Realistic 3D** (physically based materials, greeble, fog, light shafts, believable people);
- **Matte low-poly** (flat shading, soft colors);
- **Toon** (cel shading and outlines);
- **Pixel** (big pixels, few colors);
- **Isometric** (orthographic 3/4 view, pixel or toon);
- **2D side view** (orthographic side camera, parallax layers);
- **Top-down** (orthographic camera from above, flat or toon);
- **A named look** over any of them (`reference/styles.md`): anime / cel, ink / manga, watercolor, ukiyo-e, blueprint,
  synthwave, 16-bit, tilt-shift miniature, noir, and the heavier low-fi 32-bit, clay, paper and voxel;
- **Custom**: the person describes a look in a few words; compose it (projection x rendering x post, see
  `reference/styles.md`) and show one calibration render before the set.

The camera of the gameplay is then asked only when the style leaves it open (isometric, side and top-down fix it).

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
  - rendering (when not asked yet, see *Style first*): realistic, matte low-poly, toon, pixel, isometric, 2D side
    view, top-down or custom, with previews;
  - palette and mood: bright, pastel, dark and contrasted, desaturated, or per zone;
  - light: day, sunset, night, space;
  - HUD: `flat`, `scifi`, `cartoon`, `fantasy` or `pixel`, with ASCII previews;
  - color variations per zone, if the game has zones.

### Quality - only when it changes the render time noticeably
When the set asks for more than the default (a 4k print, anti-aliasing for a close-up, many frames of a turntable or
sprite sheet), ask once, with the time of each option:
- **Standard** (Recommended): 1920x1080, about 3 to 8 s per image (20 s for a city);
- **High**: `--accum 4` or `--ss 2` (smooth edges, about 4x the time);
- **Print**: `--4k` (+ `--accum 2`), about 4 to 8x the time;
- **Fast drafts**: `--gpu` when `check_env.py` found a working GPU (about 2x faster, same image).

### Use and licences - only when outside files are used
When a model, a texture or a sky is downloaded, ask the use of the renders: **personal**, **non-commercial**,
**commercial** or **public** (posted online). CC0 files fit every use (the default); CC-BY only with its credit line in
the brief; nothing under a licence that the use breaks. Write each file's source, author and licence in the brief.

### The person's own images
Ask what each image is for: a **reference** (palette and look: `palette.py`, see the style round), a **texture** on a
surface, a **backdrop** behind the scene, or an object **in the render** (a poster, a screen).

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

For another subject, the list covers its own needs instead (the angles of a product, the rooms of a house, the
seasons of a landscape...).

Show it in the preview of a single-choice question: "This list works for me (Recommended)" / "I want to change it" (in
the person's language).

---

## 2. Prepare the scenes

Write `game.js` in the folder, starting from `game_example.js` (the starter kit):
- a palette `PAL` (short keys -> hex);
- `env(zone)`: light presets `outside`, `hall`, `studio`, `space` of the realistic style, used as
  `P = merge(env('hall'), {cam, ...})` (`merge` merges `grade`, `ao`, `bg`... key by key); add the zones of the game;
- material wrappers named for the game: `HULL` (greeble structure), `PLATE` (metal plates), `WORN` (old paint),
  `GRATE` (floor grating), `EMI` (light source);
- **the models of the game itself**, as functions `name(S, options)` built from the bricks of the library.

Then write `scenes.js`: `const SCENES={};` then one function per scene, with the keys `'01'`, `'02'`... Each function
returns `{S, P, theme, hud, name}` (`name`: the short name of the image file with `shoot.py --name`).

Start from `scenes_example.js`:
- one example per style: `espace` (matte low-poly, first person in space), `foret` (toon, third person, `grade` post
  pass), `iso` (isometric pixel), `real` (realistic sci-fi hall, post passes), `concept` (model sheet of a cast: body
  types and ages, studio light), `turn` (turnaround of one character), `side` (2D side view, orthographic) and `top`
  (top-down, outline and a custom GLSL pass);
- showcase scenes of the worlds and effects: `storm` (storm sea, a boat on the swell), `under` (under water: caustics
  and light shafts), `valley` (eroded valley at sunset, instanced forest, river), `vista` (wide procedural landscape:
  mountains, forest, clouds, river), `city` (city block at blue hour, cars, crowd), `preset` (a named look:
  watercolor), `product` (product shot: glass bottle with a liquid on a podium, studio light), `battle` (explosion,
  lasers, a shield, muzzle flashes, fires), `campfire` (a night lit by a fire with shadows), `magic` (rune circle, trails,
  motes).

Any scene renders in any look (`--look`), so a style x scene batch needs no new code.

**Keep the images consistent**: the same HUD numbers progressing from one scene to the next (credits, rank, level), the
same names and the same palette everywhere.

**Screenshot or concept art**:
- A game screenshot carries the HUD.
- A concept art, a model sheet or a logo has no HUD and no labels.
- The information (parts, flows, numbers, states) goes in a readable schematic next to the image (an SVG), never as
  labels over a render.

---

## 3. Render, look, fix

1. **Calibrate on one scene**: `python3 shoot.py . 01 --preview`. Look at the preview, then fix the scale, the
   exposure, the palette and the composition.
2. **Render everything in one call**: `python3 shoot.py . --name --preview`. Then `python3 sheet.py .` makes
   `out/sheet.jpg`, an overview.
3. **Look at every image** (see *Token economy*) and fix what is wrong. Deliver nothing you have not looked at.

`shoot.py <folder> [scene...] [options]`:
- all the scenes in **one browser page** (each scene gets a fresh canvas, the WebGL memory of the previous one is
  released), the screenshot taken when the fonts are loaded and two frames are drawn;
- `--name`: `out/NN_name.png` (NN: the key when it is a number, else the position in `scenes.js`; name: the `name` the
  scene returns, else its key); `--preview [W]`: a small jpg (640 px wide) in `out/preview/`;
- quality: `--w` / `--h`, `--4k` (3840x2160, the HUD scaled), `--ss N` (supersample), `--accum N` (N jittered frames
  averaged: anti-aliasing), `--gpu` (the real graphics card instead of the software renderer: about 2x faster);
- styles: `--look a,b` renders every scene in every look (`name_look.png`);
- animated outputs: `--turntable [N]` (N frames around the target), `--frames N --fps F` (over time: `FRAME.t`),
  then `--gif`, `--mp4` (ffmpeg) or `--sheet [COLS]` (a sprite sheet, no HUD); `--layers 0-20,20-80,80-` (parallax
  layers by distance, alpha PNGs, the last one with the sky); `--no-hud`;
- the **render cache** (`out/.cache.json`): an image whose scene code, files and options did not change is skipped;
  `--force` renders again;
- `--watch` renders again on every save; `--serve [PORT]` opens a live preview in the browser (drag: orbit, wheel:
  zoom, the page reloads on save);
- `--timeout S` (180): a scene stuck longer fails alone, the batch goes on in a new page;
- output: one line per scene (`ok espace 3.1s 26k tris -> out/01_espace.png [dark]`), with the **image metrics** in
  brackets when something is off (`dark`, `washed out`, `clipped N%`, `crushed blacks N%`, `flat contrast`), the stack
  only on error, up to 4 `warn:` lines (blockText glyphs, skipped NaN shapes, unknown post passes or looks), then
  `N/M ok in Ts`.

An image takes about 3 to 8 s in software rendering (about 20 s for a city block, half with `--gpu`). Render **one call
at a time**: `shoot.py` holds a headless Chrome of about 1 GB. On a small machine, run it through the memory guard of
the computer (`memory-guard` skill) and `nice`.

### Token economy (same quality, fewer tokens)
- **One guarded batch call** for the whole set; never one call per scene.
- **Re-render only what changed**: `python3 shoot.py . 04 07 --name --preview`, never the whole set for one scene.
- **Check small first**: the contact sheet or the previews; open a full-size image (or a crop of it) only where a detail
  must be judged (text, faces, hands, a seam).
- Read the one-line results; ask for nothing more when a scene is `ok` without `warn:` and without metrics in brackets.
- The metrics catch an exposure problem without opening the image; the composition still needs a look.
- The render cache makes a whole-set call cheap: only the changed scenes render.

### Recipes and pitfalls (learned in practice)
- **Placing a subject on screen**: compose in the camera frame, with `S.pushM(camFrame(cam)); S.at([x, y, -dist], …);
  S.pop();`. In this frame, x goes right, y up, and -z forward. Far more reliable than world coordinates.
- **One image = one clear subject, one secondary subject and depth** (foreground, middle ground, background). No big
  blurred object stuck to the camera, no subjects piled up in the center.
- **First-person view**: `fpArm` with `scale` between 0.6 and 0.75; the default fist `[0.3, -0.33, -0.6]` and forearm
  `[0.5, -0.55, 0.62]` show the sleeve crossing the lower right corner. The tool must not cover the center of the screen. A crosshair and the card of the target make the image believable.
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
  - thin glass panes and holograms go in an `'alpha'` batch; refracting glass and liquids in a `'glass'` batch (a liquid
    in its own glass batch created before the bottle's, or the bottle hides it);
  - rays, grids and flames go in an `'add'` batch, with `S.use('fx', 'add', {noShadow: 1})` then `S.use('main')`.
- **Text in the world**:
  - block signs: `S.blockText('DEPOT', cell, depth, EM('#fff', 0.3))`. The pixel font covers A-Z, É, Ô, the digits
    0-9 and `. , - # : ! ? / + ' ( ) % =`; any other character is drawn as a space with one console warning (shown by
    `shoot.py`). Each run of lit pixels is one box (fewer triangles);
  - posters: `S.decal(w, h, makeCanvas(w, h, (g) => …))`.
- **Build modes**: `gridLines` for the grid, and `ghost(S, () => model(S))` for the cyan ghost, plus machine cards in the
  HUD.
- **Menus** (shop, progression): a simple blurred room, with `P.grade.blurAll` between 8 and 10, then `hudDim()` and big
  HTML panels.
- **Labels**: `hudTag(r.project(point), text)`, 5 at most per image, never overlapping. Raise the point if needed.
- **Planet**: only with `bg.mode = 'space'`, with `P.earth = {R: 3000, alt}` matching `buildPlanet`. The altitude is
  between 200 and 700 m for R = 3000.
- **Outdoor**: `P.time: 'HH:MM'` or `P.preset` (`golden`, `sunset`, `bluehour`, `storm`...) gives the sun, the sky, the
  fog and the clouds that match; a wide shot is one `landscape(S, {...})` call (`reference/world.md`); a small ground is
  `terrain()` of 64 cells per side at most.
- **Big worlds stay cheap**: `S.eye = cam.pos` before building (LOD of the terrain, the trees and the instances), trees
  and props through `S.proto` / `S.inst` or `scatter`, never thousands of separate builds.
- **Effects** (`reference/world.md`): fires, explosions, lasers and magic light the scene by themselves; 2 to 4 effects
  per image, one of them the subject. An explosion reads best at `t` 0.15 to 0.3 (fireball + ring + sparks).
- **Lights**: 16 at most; the shadows of point lights are costly (6 tiles each, 16 tiles in all): give `shadow` to the
  one or two lights that cast the shadows that matter (a campfire, a street lamp near the subject).
- **Water**: `S.ocean({storm})` from calm (0) to storm (1); a boat on it with `S.floatOn`; a camera under the surface
  gets caustics and shafts by itself.
- **Reflections** (`ssr`) work on glossy surfaces (low `r`); a curved glossy surface needs enough segments (64 to 96),
  or the facets show in the reflection.
- **Styles**:
  - `toon` draws outlines from the depth: prefer massive shapes;
  - `pixel` turns off the depth blur, reduces the colors and enlarges the pixels. The terrain must go past the frame,
    or the background shows in bands.
- **No brand, logo or existing character** in the images.
- **Black or broken image**: the engine guards against NaN (a surface with a NaN point is skipped with a warning, a
  zero-length capsule becomes a sphere, NaN pixels are zeroed, a bad camera throws a clear error, a bad light or sun
  is dropped with a warning). When an image still breaks, find the part by halves: comment out parts of the scene or
  `return` early.
- **Thin repeated patterns** (`grate`, `hex`, `stripes`) fade to their mean color when they get smaller than a pixel:
  no moiré far away.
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
- **Characters** (`figure`, see the API):
  - a real face (eyes with iris and lids, nose, lips, ears, brows), hands with fingers (`grip` 0 open .. 1 fist), hair
    volumes, cloth folds and seams, an optional `jacket` layer and `belt`, skin with a soft subsurface look;
  - vary the cast: `body` (`slim`, `average`, `athletic`, `heavy`), `age` (`child`, `teen`, `adult`, `elder`), the six
    `SKIN_TONES`, `hairStyle`, `beard`, `iris`;
  - faces read from about 3 m with a fov of 50 or less: closer for a portrait, a model sheet at fov 22 to 30;
  - poses each limb (`{fwd, abd, el, grip}`, `{fwd, knee}`, `false` = torn off) and returns its joints.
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

### Styles and post passes
The composable looks (`P.look`: projection x rendering x post, and the named presets), the recipe of each style and
the post passes with their parameters: `reference/styles.md`. Pitfalls of the looks:
- cel / ink / manga draw every facet edge: smooth shapes, a terrain with `j = 0`;
- `pixel` and low-fi looks turn off the depth blur; the terrain must go past the frame, or the background shows in bands;
- a custom GLSL pass: never a `//` comment in the middle of a line;
- the heavy renderings and the `own` presets drop the scene's post passes and grade (its `expo` kept): tune them in
  `LOOKS`, not in the scene;
- triplanar materials (`tri`) on big surfaces cost a lot of render time (a third of a whole city): keep them for terrain
  and rocks.

---

## 4. Check before delivering

Check each image, small first (sheet or preview), at full size where a detail must be judged:
- the subject reads even as a thumbnail;
- no object going through another, no flickering;
- no cut or unreadable text;
- **every answer of the questionnaire is respected**: read them again;
- the HUD is consistent from one image to the next, and its text is in the person's language, with its accents;
- nothing looks like an "AI image";
- no metrics warning left in the last render lines (or a deliberate one: a night scene may be `dark`);
- every outside file has its source and licence in the brief, and its licence fits the use asked.

When the subagent tool is available and the stakes justify it, have the contact sheet and the answers reviewed by a
fresh agent that has not seen the work.

---

## 5. Deliver

1. Render the final set with `--name` (`out/NN_scene-name.png`, plus the GIF / MP4 / sheets / layers asked), then send
   them all with the session's file sending tool (or give their paths).
2. Send **`brief.md`** too, filled from the template `brief_template.md` (with the sources and licences of the outside
   files, and the use they were chosen for).
3. End with a short message:
   - what the set shows;
   - what you invented and the person can change: names, numbers, ranks, prices;
   - a one-line offer: redo a scene, or prepare the development plan for Claude Code (`CLAUDE.md`, roadmap in steps,
     reference screenshots).

---

## API reference

- `reference/api.md`: the builder (`engine.js`), materials and helpers, the model library (`models.js`: figures, poses,
  IK), the render parameters `P` and the HUD (`hud.js`).
- `reference/world.md`: `world.js` (noise, terrain, landscapes, scatter, forests, clouds, weather, VFX, cities,
  vehicles, creatures, crowds), water, lights, particles, instancing and `assets.js` (glTF / OBJ / images / HDR skies).
- `reference/styles.md`: looks, style recipes, post passes.
