# Noise, patterns, variants (`templates/noise.js`)

| need | call |
|---|---|
| a seamless texture on a mesh | `S.texture('t', patternCanvas('bricks',{seed:2}));` then material `{c:'#fff', tex:'t'}` (4 textures per scene) |
| the `tex` of a `MATERIALS` entry | `tex: patternTex('wood', {scale:1.5})` |
| terrain / colour variation | `fractal(x, z, {type:'ridged'})` -> 0..1 |
| cells, cracks, stones | `worley(x, y)` -> `{f1, f2, edge, id}` |
| organic distortion | `warpAt(x, y, {k:1})` -> `[x, y]` |
| swirling flow (smoke, strands) | `curl2(x, y)`, `curl3(x, y, z)` |
| even random scatter | `poissonDisk(w, h, r, seed)` -> `[[x, y], ...]` |
| dithering without clumps | `blueMask(64)` -> `Float32Array` 64x64 |
| variants of a scene | `const V=variantOf();` ... `V.light(S,P)` |
| weather on a finished scene | `weather(S, P, 'rain')` |

All functions are pure: the seed is an argument. `px, py` = period in lattice cells (the result tiles).

## Noises

| function | options | result |
|---|---|---|
| `valueNoise(x,y,seed,px,py)`, `perlin(x,y,seed,px,py)` | | 0..1 |
| `perlin3(x,y,z,seed)` | | -1..1 |
| `fractal(x,y,o)` | `type` fbm / ridged / turbulence / billow, `oct`, `gain`, `seed`, `px`, `py` | 0..1 |
| `worley(x,y,o)` | `seed`, `px`, `py`, `jitter`, `metric` euclid / manhattan / chebyshev | object |

## Patterns: `PATTERNS.<name>(u, v, seed, o)` -> `[r, g, b]` 0..1, seamless over 0..1

`wood planks marble granite cobble bricks tiles hexes metal rust fabric leather paper concrete sand grass water ice lava clouds camo scales`

`o.colors` replaces the palette (same order as `PATTERNS.<name>.colors`); `patternCanvas(name, {size:256, seed, colors, k})`.
`wood` and `planks`: knots and tones never repeat with `patternTex`; a canvas of several tiles: `patternCanvas('wood',{span:3})` with material `s:3` (span 1: no knots).
A function `(u, v, seed)` of your own works wherever a name does.

## Seeded variants

`shoot.py --variants N` draws the scene N times (`--variant K`: one of them). `seed()` moves with it, `vseed(s)` for your own noise seeds.
Variant 0 is the scene as written. `const V=variantOf(moods)`:

| call | variant 0 | variant K |
|---|---|---|
| `V.cycle(list, def)` | `def` | one of the list, neighbours differ |
| `V.rnd(a, b, def)` | `def` | a value in the range |
| `V.lit`, `V.dark`, `V.snow` | false | windows on / dusk or night / snow mood |
| `V.light(S, P, {keepSun, cover, ground, r, n})` | nothing | light and weather of the mood |

Moods (`VARIANT_MOODS`, pairs [preset or 'HH:MM', weather]): morning mist, sunset, dusk, night, snow, noon, rain, morning.
`cover:false`: no snow of the engine (it also lands on characters): lay your own on ground and roofs.
Weathers: `clear cloudy overcast mist rain snow`. `rain` and `snow` need `S.eye`.

## Examples

```js
// 1. textured floor
S.texture('floor', patternCanvas('cobble', {seed:4, size:512}));
S.box(12, 0.2, 9, {c:'#ffffff', r:0.85, tex:'floor'});

// 2. variants of a scene: placement, one palette, light
SCENES.shop=()=>{ const V=variantOf(); seed(12); const S=new Builder();
  const awning=V.cycle(['#c0473a','#3f6fb0','#4a8a4a'], '#c0473a');   // V.lit: switch the windows on
  /* ... */
  V.light(S, P, {r:30}); return {S, P}; };

// 3. scatter without clumps
for(const [x,z] of poissonDisk(40, 40, 1.8, 7)) S.inst('bush', [x-20, 0, z-20]);
```
