# Voxels (`voxel.js`)

Models, sprites, lands and any mesh made of cubes. Loaded by `render.html` by itself. A wrong name or option stops with an error that lists the valid ones.

| Need | Call |
|---|---|
| A whole existing scene in cubes, no change in it | `--look voxel` (or `voxel-iso`): `S.voxelize`, nothing from this file |
| A ready model | `voxModel('house').draw(S)` |
| The same in another season / other colours | `voxModel('tree', {palette: 'autumn'})`, `voxModel('hero', {colors: {cloth: '#8a4a9c'}})` |
| A land with things on it | `voxLand({shape: 'island', trees: 8, things: [['house', -20, -14]]}).draw(S)` |
| One more thing on that land | `V.put('chest', x, z, {turn: 1})`; the height only: `V.stand(x, z)` |
| Pixel art in relief | `voxSprite(text or canvas, {depth: 2, puff: 0.5}).draw(S)` |
| A mesh model in voxels, same place and size | `voxMesh(S => car(S), {res: 48}).draw(S)` |
| My own model | `new Vox().box(...).ball(...).mirror().draw(S)` |
| Camera and light around it | `P: voxView(S, {yaw: 35, light: 'golden'})` |

Do not put the `voxel` look on a scene made with this file: it would cut the cubes again.

## Models

`tree pine palm bush flowers rock crystal mushroom cloud fence barrel chest lamp sword well house tower hero slime`: one scale (the hero is 21 cells tall), standing on y = 0, front towards +z.
Options of all: `seed`, `palette`, `colors {name: colour}`. Own options: `h` (tree pine palm mushroom lamp tower), `r` (rock slime), `w` (fence house), `d floors` (house), `moss: false` (rock), `open: true` (chest), `roof: false` (tower: battlements), `hold: 'sword' | 'lamp' | 'none'` (hero).

## Colours

`'#hex'`, a palette name, `'roof:0.8'` (name x brightness), `{c, e, r, m, a, j}` (j = variation from cell to cell), or a function `(x, y, z) => colour`; `null` carves.
Palettes: `meadow` (default) `autumn winter desert candy night dungeon`, all with the same names: `grass grass2 dirt sand snow stone stone2 wood wood2 plank leaf leaf2 pine flower flower2 water wall roof cloth cloth2 skin hair dark white metal gold light fire magic gem slime cloud`. `V.recolor('winter')` changes a finished model. `light`, `fire`, `magic` shine and light the scene.

## Grid: `new Vox(palette)`

Whole cells, y up, corners included. Every call returns the grid.

| Call | Does |
|---|---|
| `set(x, y, z, c)`, `box(a, b, c)`, `ball(p, r or [rx, ry, rz], c)` | cell, box, ball |
| `cyl(p, r, h, c, r2)`, `line(a, b, c, r)`, `text('OPEN', p, c)` | cylinder / cone, bar, block letters |
| `fill(a, b, (x, y, z) => colour)`, `paint((x, y, z) => colour)` | any shape; new colour of the filled cells (undefined = leave) |
| `layers(['.rr.\|rrrr', ...], keys, p)` | horizontal slices as text, bottom first |
| `mirror('x' or 'z')`, `add(V, p, {turn, under})`, `copy()` | half copied on the other side (x to -1 - x), another grid in this one |
| `bounds()`, `top(x, z)`, `get`, `each` | sizes and reading |

## Options

| `draw(S, {...})` | Default | |
|---|---|---|
| `size` | 0.1 (`voxMesh`: its cell) | side of a cell in m |
| `at`, `turn`, `center` | `[0,0,0]`, 0, false | place, degrees, middle of the footprint on the point |
| `ao`, `vary` | 0.5, 1 | dark corners 0..1, variation of the colours 0..2 (`vary: 0` = 2 to 3 times fewer triangles) |
| `bevel` | 0 | 0.08 .. 0.15 = cut edges on every cube, for close shots (10 times the triangles) |
| `lights`, `power` | 1, 1.4 | how many lamps are made from the shining cells |

| `voxLand({...})` | Default | |
|---|---|---|
| `shape` | `hills` | `island` (floating) `coast` (sea) `hills mountain flat` |
| `w d h base seed palette` | 72 72 12 7 | cells; base = thickness under the ground |
| `things`, `path`, `flat`, `water` | none | `[name or Vox, x, z, {turn, sink, ...}]`, `[[x, z], ...]`, `[[x, z, r], ...]`, level |
| `trees pines rocks flowers` | 0 | how many, never on or in front of a thing; trees leave the front (+z) open |

`voxSprite(src, {...})`: `depth` 2, `puff` 0 (0..1 = round instead of flat), `w` (cells wide, from an image), `back`, `keys {letter: colour}`, `colors` 12 (steps per channel of an image). Letters: `k` black `w` white `a` grey `r o y g c b p m n` (brown) `s` (skin), capital = darker, `.` empty.
`voxMesh(fn or Builder, {...})`: `res` 36 (cells on the longest side) or `cell` in m, `colors` 14, `fill`. Opaque parts only; thin parts need a high `res` (a face: 48 and more).
`voxView(S, {...})`: `yaw` 35, `pitch` 28, `fov` 22, `zoom`, `light` (a preset), `time`, `sun` (-55 = from the left of the camera), `tilt` 0..1 (miniature blur), `ortho`, `bg '#hex'`, `aspect`, `aim`.

## Examples

```js
SCENES.isle = () => { const S = new Builder();
  voxLand({shape: 'island', w: 110, d: 100, h: 16, trees: 8, rocks: 5, flowers: 80, path: [[-20, 4], [0, 20], [27, -4]],
    things: [['house', -20, -14], ['tower', 28, -22], ['lamp', -3, 10]]}).draw(S, {lights: 4});
  return {S, P: voxView(S, {light: 'golden', tilt: 0.3, bg: '#8cc4e8'})}; };
```
```js
const boat = new Vox().fill([0, 0, -12], [5, 5, 12], (x, y, z) => x <= 2 + y * 0.6 - Math.abs(z) * 0.15 ? 'plank' : undefined).mirror()
  .box([-1, 5, 0], [0, 24, 0], 'wood').box([-7, 9, 1], [6, 21, 1], 'white'); boat.draw(S, {at: [2, 0, 0], turn: 30});
```
```js
voxMesh(S => humanoid(S, {body: '#3d6fb5'}), {res: 56}).draw(S, {bevel: 0.1});
```
