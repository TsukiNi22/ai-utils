# Text, materials, 3D letters (`text.js`, `materials.js`)

| need | call |
|---|---|
| your font file | `await TEXT.font('brand', 'assets/brand.woff2')` |
| a title, filled | `TEXT.draw(g, 'Iron Harbour', x, y, {px: 90, font: 'brand', fill: 'gold'})` |
| text inside a box (UI) | `TEXT.box(g, 'Buy now', x, y, w, h, {align: 'center'})` |
| an icon | `TEXT.draw(g, TEXT.icon('coin'), x, y, {px: 48, material: 'gold'})` |
| arch, wave, perspective | `{warp: {arch: 40}}` in the style |
| 3D letters | `S.at(pos, rot, 1, () => TEXT.solid(S, 'FORGE', {h: 1, material: 'bronze'}))` |
| text painted on a wall, a sign | `TEXT.decal(S, 'OPEN LATE', {h: 0.4, material: 'neon'})` |
| your logo image (PNG with alpha, or SVG) | `const L = await TEXT.image('assets/logo.png')`, then `TEXT.decal(S, L, {own: true})` or `TEXT.solid(S, L.shapes, {h: 2})` |
| your logo as the emblem of a logo | `python3 scripts/logo.py --name X --emblem path/to/logo.png --out out` |
| reflections for metals and glass | `P: {...studio(), cam}` (`dark warm room day sunset city forest`) |
| a surface on a model | `S.box(1, 1, 1, matOf('gold'))` |

The font is read from the file you give and never copied into the skill. Its licence must allow the use (mockup, public
pictures); this stays yours to check.

A missing font only warns in the console and a system fallback is drawn. To ship one, put the file (ttf, otf, woff, woff2) in the game folder and load it with `await TEXT.font(name, path, {weight, style})`, then `font: name`.

## Materials

33 names.

Light (own of `materials.js`): `metal chrome gold bronze copper iron glass plastic lacquer velvet neon`. Surfaces, textured by the seamless
patterns of `noise.js`: `ice stone marble wood fabric paper rust lava`, and every other pattern name (`bricks leather
camo scales`...). A wrong name gives the list.

## Styles of `draw`, `box`, `paint`, `decal`

| option | value |
|---|---|
| `px` | height of a capital, px (`size` is read as `px`) (`decal`: resolution, 220) |
| `font` `weight` `style` `track` `line` `align` | lettering |
| `fill` | `'#hex'`, `['#a', '#b']` gradient, `{image}`, `{noise: [...], scale}`, a material name |
| `material` | relief, reflections and texture of that material |
| `bevel` | cap heights, or `{w, depth, profile: 'round' \| 'chisel'}` |
| `outline` | `{w, color}` |
| `glow` / `inner` | `{r, color, a}` |
| `shadow` | `{x, y, blur, color, a}` |
| colours | any CSS colour: `#rgb #rrggbb #rrggbbaa`, `rgb()`, `hsl()`, names; an unknown option name is only a lint (`option`) |
| `wear` `seed` `opacity` | 0..1, number, 0..1 |
| `warp` | `arch`, `curve` (degrees), `perspective` (width of the top / bottom), `wave` (amp or `{amp, len, phase}`), `vary` (0..1) |

`TEXT.icons`: coin heart sword shield gear lock star bag map arrow gem potion bolt key check cross play pause home user
bell flame. `TEXT.iconSVG(name, size)` for HTML.

`solid` options: `h` (capital height, m), `depth`, `bevel`, `bevelH`, `profile` (`round chamfer cove step`), `material`, `side`,
`textured`, `warp`.
By default a letter keeps a flat face with a narrow round edge (metals 0.06 h, lacquer and glass 0.09 h): read at a
glance, on heavy sans letters too. `profile: 'chamfer'` chisels it, a bevel cut to each stroke up to a ridge 0.14 h high
(`bevelH`): for serif fonts, its facets turn dark on heavy sans ones. `bevel` / `bevelH` / `profile` override.
Judge them in high quality: a draft speckles on metal. Needs `build.js`; each letter mesh is built once and reused.

## Three examples

```js
// 1. a shop sign with your font on a wall
await TEXT.font('brand', 'assets/brand.woff2');
S.at([0, 2.4, 0], [0, 0, 0], 1, () => TEXT.decal(S, 'Harbour Bakery', {font: 'brand', h: 0.35, fill: '#f4e3b5'}));

// 2. a metal title standing on the ground, with something to mirror
S.at([0, 0.6, 0], [0, 0, 0], 1, () => TEXT.solid(S, 'FORGE', {h: 1, material: 'gold', side: 'bronze'}));
// glass shows what is behind it: a dark or coloured background, never a mid grey
S.at([0, 1.9, 0], [0, 0, 0], 1, () => TEXT.solid(S, 'GLASS', {h: 0.7, material: 'glass'}));
return {S, P: {...studio(), bg: {mode: 'solid', color: [0.01, 0.02, 0.05]}, cam: {pos: [1, 2.5, 8], target: [0, 1.2, 0], fov: 44}}};

// 3. an arched label over a HUD
TEXT.box(g, 'LEVEL UP', 480, 80, 960, 200, {align: 'center', fill: ['#fff3b0', '#e07a1f'],
  outline: {w: 0.08, color: '#2a1408'}, warp: {arch: 30}});
```

## Limits

- Flat letters: reflections are painted by `text.js`. 3D letters mirror the environment of `studio()`; glass letters use
  the glass layer of the engine.
- A logo picture must be a PNG with alpha or an SVG (a busy background gives a wrong outline). On an opaque picture every area
  of the background colour is cut, inside the shapes too (a white centre of a mark on white).
- 3D metal needs `studio()` (`style: 'real'`, an `env`, a key sun): in the default style `flat` it mirrors nothing and
  reads as painted plastic.
