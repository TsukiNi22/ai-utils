# Worlds, water, VFX and outside assets (gameplay-mockups)

Ready scenes to start from: `vista`, `valley`, `storm`, `under`, `city`, `campfire`, `battle`, `magic`
(`scenes_example.js`), `landscape`, `interior`, `creature` (`scenes_art.js`).

Read this for a landscape, a sea, a city, a crowd, an effect (fire, explosion, magic...) or a model / image / sky
loaded from a file. `world.js` and `assets.js` are loaded by `render.html` after `engine.js` and `models.js`; everything
goes through the Builder: same lights, shadows, fog, bloom, DOF, post passes and looks as the rest of the scene.
All the effects are custom code of the engine (no outside VFX tool).

## Noise and terrain (`world.js`)
- Noise (seeded with `noiseSeed(n)`): `simplex2(x, y)` (-1..1), `fbm2`, `ridged2` (crests), `worley2` (cells, cracks),
  `warp2(f, x, y, k, sc)` (swirled coastlines, folded ranges).
- `heightfield(fn(x, z), {size 400, res 192, c})` -> `{h(x, z), n(x, z), slope(x, z), g, size, res}`;
  `erode(hf, {drops 30000, k})` (hydraulic erosion: valleys, gullies), `smoothField(hf, {n, k})` (removes needles).
- `terrainMesh(S, hf, {res, eye, water, top, moist, biomes, jitter, skirt})`: mesh coloured by `BIOMES` rules (altitude,
  slope, moisture, first match wins, blended), denser near the eye; returns `{hf, top, biomeAt}`.
- `scatter(S, hf, {proto | fn, n, density(x, z), biomes, alt, slope, water, scale, tilt, sink, minDist, clump})`:
  places copies by density and biome rules.
- `forestKit(S, {leaf, trunk, far, impostor})`: prototypes `pine`, `broadleaf`, `birch`, `deadTree`, `rockA`, `bushA`
  with LOD and impostor cards far away.
- **A wide shot in a few lines**: `landscape(S, {size 900, seed, peaks 160, water, erosion, river: true, forest 0.7,
  rocks, snow 0.6, clouds, eye, far 4, ocean, trees (the `forestKit` options: leaf, broadleaf, trunk...)})` -> `{hf, ter, river}`
  (example `vista`, `valley`).
- `cloudBank(S, {c, size, n, s, col})`: big lit soft puffs (with `P.clouds` for the volumetric sky layer).
- The engine `terrain(S, w, d, n, hFn, cFn, j)` stays for small grounds (`j` colour jitter per facet, 0.03; 0 for the
  cel / ink looks).

## Water (`engine.js`)
- `S.ocean({y, size 600, res 150, c, storm 0..1, h, wind, q, deep, abs, foam, clarity, spray})`: from a calm sea
  (`storm 0`) to a storm (`storm 1`: tall sharp swell, foam streaks, spray, dark water); `P.t` animates it.
- `S.river(path, w, {flow, y, abs, deep, clarity, foam})`.
- `S.floatOn(x, z, fn, {L, B, yaw, k, t})`: a boat or a buoy riding the waves (`L` length, `B` beam: pitch and roll).
- Under water (camera below the surface): fog, caustics (`P.caustics`, on with a sea), light shafts from the surface.
- `boat`, `fish` in the vehicles / creatures below.

## Weather and lights
- `rain(S, {n, r, rmin, y, wind, speed, splash, c (centre), col, s, a})`, `snowfall(S, {n, r, y, c (centre), col})`, `dust(S, pos, {r, n})`; `P.wet` (wet ground,
  puddles), `P.snow` (snow cover), `P.wind`.
- `S.light(pos, col, power, range, {shadow, flicker, vol, lens, size, flare, eye})`: 16 lights at most; shadows share
  16 tiles (a point light takes 6, a spot 1); `lens` adds a lens flare (4 at most).
- `S.spot(pos, target, col, power, range, cone, {soft, shadow, vol})`: the cone shows in the fog with `vol`.
- `S.areaLight(w, h, col, power, range)`: a glowing panel lighting softly (windows, screens, softboxes).
- `S.heat(pos, r, k)`: heat haze over fires and exhausts (8 regions at most).

## Particles and VFX
- `S.part(pos, {kind, s, c, a, add, lit, soft, temp, vel, stretch})`: one particle; kinds `smoke`, `fire`, `spark`,
  `glow`, `ring`, `rain`, `debris`, `rune`; soft depth fade, sorted alpha or additive, lit smoke.
- `S.emit({shape: point|sphere|box|cone|ring|mesh|path, r, dir, angle, n, speed, life, time, gravity, drag, wind,
  spin, size, color, alpha, temp, kind, stretch})`: an emitter; `time` = the age of a burst, else a steady stream;
  `size` / `color` / `alpha` / `temp` are a value or a curve over life `[v0, v1, ...]`.
- Ready effects (positions local, the effects light the scene):
  - `fire(S, pos, {h, r, smoke, embers, light, flicker, heat, shadow})`, `smoke(S, pos, {h, r, c, wind})`;
  - `explosion(S, pos, {r, t 0..1, hot 1, arcs 0, debris, sparks, ring, scorch, smoke})`: fireball, shockwave, debris,
    sparks, smoke column, flash light, heat haze, scorch decal (`t`: from the flash to the smoke); `hot` < 1 cools the core (the
    flame shapes read instead of a white blob), `arcs` = burning chunks on ballistic paths with smoke trails;
  - `muzzleFlash(S, pos, dir, {s, eye})`, `lightning(S, a, b, {eye, branches})`, `laser(S, a, b, {eye, col, w})`;
  - `shield(S, pos, {r, col, hits, half})` (fresnel hex dome with impact ripples);
  - `magicCircle(S, pos, {r, col, motes, trail})`, `trail(S, path, {col, w, eye})` (ribbons, glows, runes).
- The effects facing the camera need `eye` (or `S.eye = cam.pos` once at the top of the scene).

## Cities, interiors, props, vehicles, creatures, crowds
- `building(S, {floors, fh, style: modern|brick|glass|old, lit, shop, balconies, roof})`: a wall palette, window
  shape, ledges and trims per style, balconies, AC units, shop fronts with doors, awnings and signs, lit windows of
  varied colour with blinds, whole floors lit together.
- `cityBlock(S, {nx, nz, block, street, night, cars, parked, props, people, eye})`: roads, sidewalks, lamps, buildings,
  crossings, traffic lights, benches / bins / hydrants, driving and parked cars (example `city`).
- `room(S, {w, d, h, window, furniture, lamp, night})` (open to +Z).
- Props: `table`, `chair`, `shelf`, `bench`, `trashBin`, `hydrant`, `crateStack`, `signPost`, `trafficLight(S, {h, on: 0 red | 1 amber | 2 green})`.
- Vehicles (front +Z): `boat`, `plane`, `truck`, plus `car` of `models.js`.
- Creatures (head +Z): `quadruped(S, {kind: dog|wolf|horse|deer|cat, walk})`, `bird`, `fish`.
- `crowd(S, {area, n, eye, near 25, poses, keep})`: cheap people far away, posed `figure`s close to the eye.

## Instancing
`S.proto(name, fn, {lod: [[distance, fnLow], ...]})` then `S.inst(name, pos, rot, scale)`: the copies reuse the
geometry, the far ones take the cheaper versions (needs `S.eye`).

## Outside assets (`assets.js`)
Every loader is async: the scene becomes `SCENES.x = async () => { const A = await loadGLTF('assets/ship.glb'); ... }`.
Keep the files in `<game>/assets/`.
- Models: `loadGLTF('a.glb' | 'a.gltf')` (static: no skin, morph or animation), `loadOBJ('a.obj')` (+ its MTL); draw
  with `S.model(A, {fit, ground, center, mat, tint, flat, smooth})`.
- Images: `loadImage(url)` -> `S.texture(name, img)` (4 slots), then `S.texQuad(w, h, name, {e, a, back})` (posters,
  screens, a backdrop far behind the scene) or a material `{tex: name}`.
- Skies: `P.hdri = await loadHDR('sky.hdr')` (Radiance .hdr) or `{img, k, rot}` (an equirect jpg); it lights the scene
  (IBL) too.
- The person's own images: a **reference** (palette, look: `palette.py`), a **texture**, a **backdrop** or a poster
  **in the render**; ask which.
- Licences: CC0 by default (Poly Haven, ambientCG, Kenney); CC-BY only when the use allows it, with its credit line.
  Write the source, author and licence of every file in the brief.
