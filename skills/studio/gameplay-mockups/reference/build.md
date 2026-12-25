# Builders: 3D shapes, solids, reliefs and 2D scenes (gameplay-mockups)

| Need | Call |
|---|---|
| letters, logo, plate, gear with holes and a bevel | `extrudeShape(shapes, {depth, bevel})` |
| vase, wheel, bottle, column (turned around Y) | `turned([[r, y], ...])` |
| pipe, handle, horn, rope, frame along a path | `sweep(radius or shape, [[x, y, z], ...])` |
| skin from one form to another | `loftShapes([[shape, y, {turn, scale, x, z}], ...])` |
| cut a hole, melt two forms together | `SDF.box(1,1,1).cut(SDF.ball(0.6), soft).mesh()` |
| coin, medal, stone carving, picture in relief | `plaque(fn or image or shapes, {form, depth, rim})` |
| anything already drawn with the Builder | `meshOf(S => { S.box(...); PROPS.x(S); })` |
| copies: other side, row, circle, on a surface | `.mirror('x')` `.array(n, step)` `.ring(n, r)` `.places(n)` |
| change a form: curve, turn, thin out, wear | `.bend(deg)` `.twist(deg)` `.taper(k)` `.rough(amp, size)` |
| draw it | `S.mesh(mesh, material)` or `S.mesh(mesh, {part: material})` |
| 2D game picture in real pixels | `SCENES.x = () => flat2d(F => { ... }, {h: 180, time: 'dusk'})` |
| 3D prop as a pixel sprite | `spriteOf(PROPS.x, {h: 32})` |

A wrong option or name is an error that lists the right ones. Make a mesh once, draw it any number of times.

## Shapes and meshes (`build.js`)
A shape is `{pts: [[x, y], ...], holes}`, y up. Ready ones: `SHAPE.rect(w, h, r)` `circle(r)` `star(n, R, r)` `poly(n, r)`
`gear(n, R, depth, hole)` `heart(s)` `shield(w, h)`. Smooth line through points: `curve3(points, 8)`; round corners:
`roundCorners(pts, r)`.

| Builder | Options (defaults) |
|---|---|
| `extrudeShape` | `depth 0.2, bevel 0, bevelH = bevel, bevelSteps 4, profile round (chamfer cove step), grow 0, back true, crease 35, hollow true` |
| `turned` | `seg 48, round 0, crease 40` |
| `sweep` | `smooth 8 (0 = straight), closed false, scale 1 ([start, end] or fn(t)), twist 0, caps true, seg 16, up, crease 40` |
| `loftShapes` | `n 64, smooth 0, caps true, crease 40` |
| `plaque` | `w 1, h 1, depth 0.06, base 0.04, form rect (disc), res 128, rim 0, rimH 1, soft 0.08, split 0, invert false` |
| solid `.mesh` | `res 48 (cells on the longest side), crease 32` |
| `.places` | `seed 1, gap 0, up -1 (0.7 = flat tops only), stand false` |

- Every mesh: `.at(pos, rot, scale)`, `.stand()` (centred, feet on y 0), `.join(...)`, `.as('name')` (part name for its
  material), `.paint(p => colour)`, `.bounds`.
- Parts: `front bevel side back` (extrude), `front side back high` (plaque), the names given with `.as()` (solids).
- Chiselled letters: `profile: 'chamfer'` and a bevel wider than half the stroke (cut to the widest stroke: the ridge is `bevelH` high). Thin letters: `grow: 1`.

## Solids
`SDF.box(w, h, d, r)` `ball(r)` `cyl(r, h, round, topR)` `stick(a, b, r)` `ring(R, r)` `shape(shape, depth, round)`
`turned(points)` `fn(f, min, max)`; then `.add(o, soft)` `.cut(o, soft)` `.keep(o, soft)` `.shell(t)` `.round(r)`
`.rough(amp, size, seed)` `.at()` `.as()`, and `.mesh()` last. Use them for holes and melted joints only: `extrudeShape`
and `turned` are 10 times faster and sharper. Details thinner than size / `res` disappear: raise `res` (72: 3 times slower).

```js
// a padlock body: a rounded box, a plate, a key hole, each with its material
const hole=SDF.cyl(0.055,0.3).at([0,0,0.2],[90,0,0]).as('hole');
S.mesh(SDF.box(0.62,0.52,0.24,0.07).as('body').cut(hole).mesh({res:72}), {body:{c:'#c79a3f',m:1,r:0.32}, hole:'#0b0b0d'});
// bolts around a rim, a bent plate
S.mesh(extrudeShape(SHAPE.circle(0.04),{depth:0.03,bevel:0.01}).ring(10,0.33,'z'), {c:'#d9a03a',m:1,r:0.25});
S.mesh(extrudeShape(SHAPE.shield(0.9,1.15),{depth:0.06}).bend(-50,'x','z'), {c:'#8f2f2a',r:0.5});
```

## 2D scenes (`flat2d.js`)
`flat2d(F => {...}, {h 180 (pixels from top to bottom), time day (dawn dusk night), cam 0, seed 0, hud, P})`. One pixel is
always a whole number of screen pixels, at every size and format; the width follows the format (`F.w`: 384 at 16:9, 135 in
portrait for h 216).
- One scene for every format: `F.follow(hero, [0, map width])` first, then places of the world through `F.x(x)`.
- Camera move: `cam` in pixels, the far layers follow slower; a map wider than the view, things placed with `F.x(x)`.

```js
SCENES.ruin=()=>flat2d(F=>{ F.view('forest').tiles(`......oo..
.....####.
*.........
####~~####
DDDD~~DDDD`);
  F.put(sprite(HERO,{},{outline:'auto'}),60,{shadow:true}).put(spriteOf(PROPS.lantern,{h:22}),112).light(112,90,46);
  F.dark(0.35).motes('fireflies',12).back('leaves').text('MOSSGATE',10,10); }, {h:180, time:'dusk'});
```

| Call | What |
|---|---|
| `F.view(kind)` | whole background: `forest mountains plains desert city sea` |
| `F.back(kind, {depth 0 near..1 far, h, col, seed})` | one layer: `sky stars sun clouds mountains hills dunes pines trunks city sea haze leaves` (leaves: in front, last) |
| `F.tiles(map, {size 16, x 0, y, legend, seed})` | letters, edges join by themselves: `# grass D dirt A sand I snow S stone B brick W wood M metal X crystal = plank ~ water L lava ^ spikes H ladder C crate o coin * flowers T torch`, `.` empty. Back walls (behind a pit, a cave, a room, else the far trees show under a bridge): `d dug earth s stone b brick`; water, planks and things beside them get it too |
| `F.follow(x, [left, right])`, `F.x(x)` | camera centred on a place of the world, before `view`; world x to view x |
| `F.put(sprite, x, {from, flip, k, shadow, flash, alpha})` | stands on the first ground under `from` (0) |
| `F.draw(sprite, x, y, {anchor foot (mid top), ...})` | free place |
| `F.light(x, y, r, colour)`, then `F.dark(a)` | lamps, then night around them |
| `F.motes(kind, n)` | `dust fireflies snow rain leaves sparks` |
| `F.text(str, x, y, {align, col, k})`, `F.px(x, y, w, h, colour)` | pixel letters, a raw rectangle |

`spriteOf(model, {h, view, levels, outline})`: made once per model and options, then kept; a model that changes with the time is
written in the call (`spriteOf(S => {...})`), not as a named function.
`sprite(rows, {letter: colour}, {outline: 'auto'})`: rows of letters, a palette is ready (lower case light, upper case
dark: `r R` red, `n N` green, `b B` blue, `c C` teal, `o O` orange, `y Y` yellow, `p P` purple, `s S` skin, `t T` wood,
`g G` grey, `w W` white, `k K` black, `m` pink). A hero over a busy background: free ground behind, or
a light line around the dark one: `outline: ['auto', '#f0b98e']`.

## Limits
- Solids (`SDF`): 0.25 to 1 s each, only for holes and melted joints.
- A 3D prop turned into a sprite loses its detail under about 25 px high: draw the rows of letters instead.
- No helper animates a sprite: one `sprite(...)` per pose.
