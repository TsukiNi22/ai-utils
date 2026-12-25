# API reference (gameplay-mockups, `templates/`)

Read this while writing `game.js` / `scenes.js`. Worlds, water, VFX and loaded assets: `world.md`; looks and post
passes: `styles.md`; media: `media_paint.md`, `media_draw.md`, `media_print.md`; output formats: `formats.md`.

## A scene
`SCENES['01'] = () => { ...; return {S, P, name, subject, focal, theme, hud}; }` (may be `async`)

| Field | Content |
|---|---|
| `S`, `P` | The builder and the render parameters (below). |
| `name` | File name with `--name`. |
| `subject` | `{at: [x, y, z], r}`: sphere around the subject, in world metres. The formats frame it, the media give it more detail. |
| `focal` | `{at, r}`: where the eye must land (a face, a lit window). The finest strokes go there. |
| `theme`, `hud(r)` | HUD (last section). |

Without `subject` / `focal` the camera target is used: give them for a banner, an icon, a poster or a medium.

The game folder holds **all** of `templates/*.js` (`scenes_art.js` needs `keyAt` and `paintSurf` of `models.js`): copy them with
the one command of `SKILL.md`, never file by file.

## Scene builder (`engine.js`)
`const S = new Builder();` (set `S.eye = cam.pos` once: LOD, effects facing the camera, the ocean grid)

| Call | Effect |
|---|---|
| `S.at(pos, [rx,ry,rz]°, scale, fn)` | Draws `fn` in a local frame. Also: `push`, `pop`, `pushM(matrix)`. |
| `S.box(w,h,d,mat,chamfer)`, `S.cyl(rTop,rBottom,h,seg,mat,caps)` | Box (centered), cylinder or cone (from y 0 to h). |
| `S.tube(a,b,r,seg,mat)`, `S.boxBetween(a,b,w,h,mat)` | Bar or beam between two points. |
| `S.hull(points,mat)`, `S.rock(r,n,mat,[sx,sy,sz],var)` | Convex hull, faceted shards and rocks. |
| `S.sphere(r,detail,mat,jitter)`, `S.dish(r,depth,seg,rings,mat)` | Sphere, dish. |
| `S.quad(w,h,mat)`, `S.poly(pts,mat)`, `S.tri(a,b,c,mat)` | Free surfaces. |
| `S.blockText(txt,cell,depth,mat)`, `S.decal(w,h,canvas,{e,a,add})` | Block text, applied image. |
| `S.texture(name,img)`, `S.texQuad(w,h,name,{e,a,back})` | Image texture (4 slots), textured quad. |
| `S.streak(head,tail,width,mat,eye)` | Camera-facing speed streak. |
| `S.use(name,mode,{noShadow})`, `S.ovr` | Render batch (`opaque`, `alpha`, `add`, `glass`, `water`); forced material. |
| `S.proto(name,fn,{lod})`, `S.inst(name,pos,rot,scl)` | Instancing with LOD. |
| `S.voxelize(size, {c, r})` | Rebuilds the opaque batches as cubes, only within `r` of the centre `c` when given (the `voxel` look does it around the camera target). |
| `S.smoothNormals(crease 70, only, inflate 0)` | Averages the normals of shared vertices under the crease angle: every opaque batch, or the batches named in `only`; `inflate` (m) pushes the vertices along the new normals (the `clay` look: 180 degrees and a slight inflate). |
| `S.id(name, fn)` | Groups what `fn` draws as one object for the outlines and the strokes (else: one object per outermost `S.at`). |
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
| `S.light(pos,col,power,range,{shadow,flicker,vol,lens,size})` | Point light (16 at most; see `world.md`). |
| `S.spot(...)`, `S.areaLight(...)`, `S.heat(...)` | Spot light, glowing panel light, heat haze (see `world.md`). |
| `S.flare(pos,size,col,eye,{a})` | Glow facing the camera (in an `'add'` batch). |
| `S.beam(a,b,w0,w1,col,eye,{a0,a1,n})` | Light cone, jet or laser (in an `'add'` batch). |
| `S.part`, `S.emit`, `S.ocean`, `S.river`, `S.floatOn` | Particles, emitters, water (see `world.md`). |

## Materials and helpers
- Material: `'#hex'` or `{c:'#hex', e: emissive 0-1, a: alpha, j: variation per face}`. Also `EM(hex, e)`, `GLASS()`,
  `shade(mat, k)`. Starter kit of `game_example.js`: `env(zone)`, `merge(a, b)`, `HULL`, `PLATE`, `WORN`, `GRATE`, `EMI`.
- Realistic material fields:
  - `r` roughness (0.65), `m` metal;
  - `p` pattern: `none`, `panels`, `greeble`, `grate`, `fabric`, `suit`, `rust`, `skin`, `rock`, `hex`, `stripes`,
    `hair` (any other name is plain);
  - `s` pattern scale in world units, `g` grime, `L` tiny lights of the greeble (1 by default);
  - `w` wear 0-1 (chipped paint, worn edges, streaks), `tri` triplanar pattern from the world position (terrains,
    rocks: no stretching), `tex` a texture of `S.texture`, `shield` (fresnel energy surface).
- Glass and liquids: a `'glass'` batch refracts what is behind it, with `m` = thickness and the tint `mix(1, c, a)`.
  A liquid inside a bottle goes in its **own** glass batch created **before** the bottle's (example `product`).
- Presets: `METAL(hex, over)`, `PAINT`, `GREEBLE`, `CLOTH`, `SKIN`; `SKIN_TONES` (6 skin colors, light to dark).
- Randomness and noise: `seed(n)`, `rnd(a,b)`, `rndi`, `pick(list)`, `vnoise`, `fbm`, `relief(x, z, scale, amplitude)`
  (and the 2D noises of `world.js`).
- Vectors: `add`, `sub`, `mul`, `norm`, `cross`, `lerp3`, `dot`, `len`. Frames: `M4.basis(x, y, z, origin)`.
- Camera: `camFrame(cam)`, `camToWorld(cam, p)`.
- Scenery: `buildPlanet(S, {R, alt, detail:7, capY:0.85, rot, colors, clouds})`,
  `terrain(S, w, d, n, hFn(x,z), cFn(x,y,z,slope), j)`.

## Model library (`models.js`)
- Technical: `panelGrid`, `truss`, `lamp`, `cable`, `sparks`, `gridLines`, `ghost`, `conveyor`.
- Nature: `pineTree`, `roundTree`, `bush`, `rockPile`, `cloudPuff(S, r, col)` (soft puffs),
  `water(S, w, d, n, col, a, {round, rim, wave})` (calm pond with a bank).
- Organic, close up (examples `portrait`, `stilllife`):
  - `portraitHead(S, {skin, lips, brow, blush, iris})` and `portraitHair(S, {col, hi, n, length, wave})`: a head to be seen
    near, finer than the one of `figure`;
  - `fruit(S, 'apple'|'pear'|'lemon'|'orange'|'plum'|'fig', r, {leaf})` (stands on y = 0), `leafBlade(S, p, L, yaw, col)`;
  - `strand(S, path(s), up(p), w, th, mat, {n, seg, taper, col})`: a tapered lock, ribbon, stem or blade along a path;
  - `paintSurf(S, nu, nv, fn(u, v), colFn(p), mat)`: a free surface with one colour per vertex.
- Objects: `crate`, `barrel`, `gem`, `coin`, `house`, `lampPost`, `fence`, `car` (with `{hover}`).
- Character: `humanoid(S, {body, legs, skin, accent, helmet, pack, armL:[rx,rz], armR, legL, legR, toolL, toolR})`
  (`toolR: fn(S)` drawn in the fist, -Y along the arm, +Z ahead).
- Smooth character (realistic): `figure(S, {...})`:
  - feet on y = 0, facing +Z;
  - body: `h` (height), `build:'f'|'m'`, `body:'slim'|'average'|'athletic'|'heavy'`, `age:'child'|'teen'|'adult'|'elder'`;
  - materials: `suit`, `plate`, `skin`, `glove` (`false` = bare hands with nails), `boot`, `jacket` (outer layer with
    collar, zip, hem and cuffs), `belt`; `seams` (true), `folds` (0 to 2, 1);
  - face and hair: `hair` (color, grey for an elder by default), `hairStyle:'short'|'long'|'tail'|'bun'|'buzz'|'curly'|'bald'`,
    `beard`, `iris`, `lips`, or `helmet` + `visor`;
  - gear: `plates`, `accent` (emissive piping), `led`, `slots`, `backpack` (true), `collar`, `spine`, `head`;
  - limbs: `armL` / `armR` `{fwd, abd, el, tw, grip}`, `legL` / `legR` `{fwd, abd, knee}`, `false` = torn off;
  - `toolL` / `toolR` = `fn(S)` drawn in the fist (+Z where the thumb points, -Y towards the finger tips), `eye` = the
    camera position;
  - returns the world joints `{head, eyes, led, chest, back, handL, handR, footL, footR, hip}`.
- Poses: `figure(S, {...pose('walk', {phase}), suit, ...})`; names `idle`, `walk`, `run`, `talk`, `point`, `wave`,
  `aim`, `carry`, `cheer`, `fight`, `crouch`, `sit`, `kneel`, `jump` (`side: 'L'|'R'` for the one-arm poses);
  `sit` / `crouch` / `kneel` / `jump` return `y`, the lift to give the figure.
- IK: `ikArm(side, target, {h, build, grip})` / `ikLeg(side, target)` give the limb options that bring the hand / the
  ankle to a point of the figure's own space (left on +X, +Z ahead).
- Greebled machine: `greebleBlock(S, w, h, d, {mat, parts, seed, lights, lightCol})`.
- First-person view: `fpArm(S, cam, {tool:'hammer'|'sword'|'pistol'|'torch'|'pickaxe'|fn, fist, handle, fore, scale,
  sleeve, glove})`, which returns `{tip}`.

## Render parameters `P`
- `cam: {pos, target, fov | ortho: half-height, near, far, up}`
- Light, in three ways: `P.preset` (`noon`, `morning`, `golden`, `sunset`, `bluehour`, `night`, `dawn`, `overcast`,
  `storm`, `studio`), `P.time: 'HH:MM'` (sun, moon, sky colours and fog from the solar time; `lat`, `day`, `sunAz`), or by
  hand: `sun` (direction towards the sun), `sunCol`, `sky`, `gnd`, `fogCol`, `fog`, `fogH` (height fog), `emisK`.
  Any field given in `P` wins over the preset.
- `bg: {mode:'atmo'|'space'|'sky'|'solid', zenith, horizon, below, sunSize, color}`, `stars`; `earth: {R, alt}` (with
  `buildPlanet`), `atmo`, `atmoH`
- Sky and environment: `clouds: {cov, den, h, t}` (volumetric layer, its shadows on the ground: `cloudShadows`),
  `hdri` (see `world.md`), `ibl` / `iblK` (sky lighting, on with `atmo` or `hdri`), `volSun` (sun god rays in the air),
  `lens` (sun lens flare)
- Weather: `wet`, `snow`, `wind`; water: `caustics`; `t` (time in s: waves, particles, flicker)
- `shadow: {c, r}` (sun shadow zone; a far cascade covers the rest)
- `style: 'real' | 'flat' | 'toon' | 'pixel'`, `look` (see `styles.md`)
- `medium: 'oil' | {name, ...settings}`; `media: {oil: {...}}` = settings of this scene for each medium, used when the run asks for it
- `post: [...]` (see `styles.md`)
- `dof: {focus, range, max, sky, nearSharp}` (focus on the target by default; off with an orthographic camera and in the
  pixel style)
- `grade: {tint, lift, sat, con, vig, expo (0.92), bloom, bloomTh, bloomWide, ca, frost, heat, blurAll, grain, pixel,
  poster, outline, outlineTh, outlineCol, tone}` (`tone: 'agx'`: softer highlights than the default)
- Realistic style:
  - `ao: {r, rk, pow, k} | false` (ambient occlusion, on by default), `rim`, `bump`, `shadowSoft`;
  - `ssr` (screen-space reflections on glossy surfaces, on), `contact` (contact shadows, 0 to 1, 0.6), `gi` (bounce light, off);
  - `greeble: {k, density, c1, c2}` (the tiny lights of the `greeble` pattern);
  - `shafts: {pos, k, th, decay, len, col}` (light shafts from a bright point), `vol`, `volSky` (the volumetric lights);
  - space: `space` (color), `sunDisc`, `galaxy: {k, n, core, w, col, dust, galaxies}`.
- Scene functions may be `async` (loaded assets) and read `FRAME = {i, n, u, t}` for the animated outputs
  (turntable, frames, sprite sheets).

## HUD (`hud.js`)
- Theme chosen by the scene with `theme: 'flat'|'scifi'|'cartoon'|'fantasy'|'pixel'` (and `themeOver` to override it).
  Positions in px on 1920x1080 (scaled for `--4k`).
- In `hud(r)`, `r.project(p)` returns `[x, y, depth]`.
- Components: `hudPanel(style, html)`, `hudStat`, `hudBar`, `hudHearts`, `hudHotbar([[icon, name, qty?, locked?]], sel)`,
  `hudCross`, `hudTarget`, `hudFeed`, `hudPrompt(x, y, key, text, subtext)`, `hudTag`, `hudBig` (onomatopoeia),
  `hudBanner`, `hudObjective(x, y, title, items, label)` (`label` in the person's language, `Objective` by default),
  `hudMinimap`, `hudDialog`, `hudCards`, `hudDim`, `icon(name)`.
- Icons: hammer, sword, shield, heart, coin, gem, gear, box, bolt, star, lock, pickaxe, wrench, potion, map, user,
  build, vacuum. To add one, create `ICON.name = '<path…>'` (viewBox 34).
