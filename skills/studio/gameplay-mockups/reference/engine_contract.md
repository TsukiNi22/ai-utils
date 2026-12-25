# Engine contract (`templates/engine.js`, `render.html`, `scripts/shoot.py`)

| Need | Call |
|---|---|
| Place a camera, many tries | `shoot.py game scene --quality draft` |
| The picture to deliver | `--quality final` |
| Other versions of a scene, then one of them | `--variants 9`, then `--variant 4 --quality final` |
| Real lens blur | `P.dof: {focus: 6, range: 3, max: 4}` (at `final`; `blades: 6` for a hexagonal iris) |
| Soft shadow of a lamp | `S.light(pos, color, power, range, {size: 0.3})`, `S.areaLight(w, h, color, power, range)` |
| Something that moves | `S.motion({v: [0, 0, 28]}, () => car(S))`, `S.motion({spin: 720, axis: [1, 0, 0], c: [0, 0.4, 0]}, () => ...)` |
| The camera moves | `P.camMotion: {v: [0, 0, -40], turn: [0, 0]}`, `P.shutter: 1/48` |
| Frosted glass, crystal ball, tinted glass, soap film | `S.use('g', 'glass', {frost: 0.5})`, `{ior: 1.5, disp: 1, thick: 1.2}`, `{abs: 1.2}`, `{film: 0.5}` |
| Metal that looks like metal | `P.env: 'studio'` (see Environments) |
| Lacquer, car paint, glaze | material `{c: '#8e1018', r: 0.5, coat: 1}` |
| Velvet, satin | material `{c: '#4a1668', r: 0.95, sheen: 1}` |
| White hit flash, flat silhouette | `S.flash('#ffffff', () => hero(S))`, `S.flash({c: '#ff3020', k: 0.5}, () => ...)` |
| Speed blur, the hero stays sharp | `P.post: [{fx: 'radialBlur', k: 0.25, mask: {c: [0.5, 0.45], r: 0.2}}]`, the same `mask` for `motionBlur` |
| Exposure by itself | `P.grade: {expo: 'auto'}` or `{expo: {auto: 0.5}}` (stops) |
| Colours kept as painted | `P.grade: {tone: 'neutral'}` (default with `P.env`; else `aces`; `agx` softer) |
| One effect off, or stronger | `P.fx: {gi: 0, bloom: 1.5}` |
| Tell the author about a mistake | `lint('text', 'title cut at 1920', 'size 48 or a shorter title')` |
| Refuse an unknown option | `checkOpts('myCall', o, 'size color')`, `needName('style', name, names)` |

For the files that draw on top of the engine without editing it. All optional, loaded when present, in this order:
`noise.js`, `materials.js`, `build.js`, `voxel.js`, `models.js`, `world.js`, `assets.js`, `hud.js`, `text.js`, `ui.js`, `juice.js`, `flat2d.js`,
`media.js` (core + paint), `media_draw.js`, `media_print.js`, `formats.js`, then `game.js`, `scenes.js`.
Each may register several entries. Copy them into the game folder next to `engine.js`.

Order of a render: scene -> G-buffers (when needed) -> lit 3D picture -> bloom, tone mapping -> **medium** -> `P.post`
passes -> **overlay** of the format -> HUD.

## Environments
`P.env: 'studio'`, `true` (= `studio`) or `{name, k, rot, show}`: what metals, varnish and glass mirror, at every quality level.

| Name | Mirrors |
|---|---|
| `studio` | Softbox, strips, black flags: the safe choice for a logo, an object, 3D letters |
| `dark` | Black room, thin cold strips, a warm edge |
| `warm` | The studio in amber light |
| `room` | Walls, a window, lamps, a wood floor |
| `day`, `sunset`, `city`, `forest` | Sky and field, lake at dusk, towers and neons at night, leaves and trunks |

| Option | Role |
|---|---|
| `k` | Strength, 1. |
| `rot` | Turn in degrees. The four rooms follow the camera unless it is given. |
| `show` | `true`: drawn behind the scene; `0` to `1`: drawn blurred (`0.3`: best for `city` and `forest`, big and flat when sharp). Left out: not drawn. |

- `sun`, `sunCol`, `sky`, `gnd`, `bg` come from the preset when the scene does not set them. The outdoor ones put their sun at `P.sun`.
- No `env`: the picture is the one of before. The check `metal` tells when smooth metal has nothing to mirror.
- With `env` the tone is `neutral` (colours stay near their hex) and only real highlights glow; `grade: {tone: 'aces', bloomTh: 1}` gives the softer look back.
- `S.flash` acts when the scene is built (no cost in the shaders); glass and water keep their look.
- `mask`: `c` in 0 to 1 (y up, like `radialBlur.c`), `r` in heights of the picture; sharp up to `r`, full blur from `1.5 r`.

## Medium
`registerMedium(name, {params, setup(P, m) -> P, draw(c), look, paper})`

| Key | Role |
|---|---|
| `params` | Default settings. |
| `setup(P, m)` | Changes the render parameters before the 3D picture (light, `exposure`, fog...); returns `P`. |
| `draw(c)` | The passes. Must write the output once at least (`to: 'out'`, the default target of `c.pass`). |
| `look` | Also registers `LOOKS[name]`, a look drawn by this medium; `look.medium = {...}` holds its settings. |
| `paper` | True: a light sheet is normal, no `washed out` warning. Default: true when the `support` setting is a paper (not `canvas`, `linen`, `panel`, `concrete`). A look of `LOOKS` takes the same `paper: true` (`ink` has it). |

Settings `c.m`: `params` < the medium of the look, or of the scene (`P.medium = 'name'` or `{name, ...}`) <
`P.media[name]` < `--set key=value` of the run. `progress` (0 to 1, default 1) and `seed` (default `P.seed` or 0) always exist.
A medium of the scene or of `--medium` wins over the medium of the look. Unknown name: a warning, the 3D picture alone.

Old looks with the name of a medium (`look: 'watercolor'`, `--look storybook`; scene files unchanged):

| Look | Medium file loaded | Without it |
|---|---|---|
| `watercolor` | The medium `watercolor` (`media.js`) | The old look (a filter) |
| `storybook` | The medium `storybook` (`media_print.js`), also when the scene file sets `LOOKS.storybook` | The `LOOKS.storybook` of the scene file |
| `ink` | The old look (the medium is `inkwash`) | The same |

Drawn by the medium, these looks drop the grade and the post passes of the scene (`expo` kept), like any look of a medium.
The `proj` of the `LOOKS` entry stays (`hd2d`: high view, without its blur); no `proj`: the camera of the scene.

Layers: `P.clip = [near, far, sky]` (metres; `sky`: the scene has one) cuts objects, decals, water and glass by distance; a particle
goes whole to the layer of its centre. Water and glass still show what lies behind the layer. The page sets it for `--layers`.

GLSL: `sampler2D` is `lowp` by default, 16 bits on some cards. Shaders compiled by the engine get `precision highp sampler2D;`;
code with its own `gl.compileShader` must declare it, or the depth comes in steps.

### Context `c`
| Member | Content |
|---|---|
| `W`, `H`, `px` | Size drawn, in pixels; `px` = min(W, H) / 1080: multiply every stroke width and spacing by it. |
| `m`, `P`, `seed`, `progress`, `t` | Settings, render parameters, seed, progress, time (s). |
| `transparent` | True: write alpha (no paper outside the subject, or a cut-out paper). |
| `cam`, `view`, `proj`, `VP`, `invVP` | Camera (`pos`, `target`, `fov` or `ortho`, `near`, `far`); column-major matrices. |
| `project(p)` | World point -> `[x, y, depth]`, pixels, y down. |
| `disc(f)` | Sphere `{at, r}`, `'focal'` or `'subject'` -> `{x, y, r, depth, given}`: centre and radius in pixels, y down. |
| `light` | `{sun (unit, towards the sun), sunCol, sky, gnd}`. |
| `objects` | `[id] -> {name, p (world position)}`; 0 = sky, 1 = geometry outside any `S.at`. |
| `rng(key)` | Seeded random stream: same seed and key = same numbers. One per object id keeps its strokes stable. |
| `target(name, {w, h, fmt, nearest, repeat})` | Cleared render target, one per name. `fmt`: `rgba16f` (default), `rgba8`, `r8`, `rgba32f`. |
| `pass(glsl, {to, u, tex, blend, clear})` | Full-screen pass; `glsl` holds `vec4 fx(vec2 uv)`. |
| `strokes(list, {to, blend, clear, u, tex, brush})` | Instanced curved strokes, drawn in list order. |
| `present(target)` | Premultiplied target -> output. |
| `canvas(w, h)`, `upload(canvas, {repeat})` | Canvas 2D (y down) and its texture (premultiplied, mipmaps). |
| `read(what, {w, h})` | Buffer or target on the CPU: `{w, h, data, at(x, y) -> [4]}`, floats, row 0 = top. |
| `gl`, `program(vs, fs)`, `bind`, `begin`, `quad` | Raw access for your own geometry. |

**Focal point and subject**: `P.focal` and `P.subject`, `{at: [x, y, z], r}`, world space, metres, copied from the scene
(`return {S, P, focal, subject}`) before `setup` of the format and of the medium; a value already in `P` wins. Without
them in the scene both are `undefined`: test before reading, or use the helper, which always answers for a name:
- `c.disc('focal')`: the focal point, else the subject x 0.45, else the camera target with r = 0.2 x min(W, H).
- `c.disc('subject')`: the subject, else the focal point x 2.2, else the camera target with r = 0.44 x min(W, H).
- `given`: false when it was guessed. `c.disc({at, r})`: any sphere, `null` when missing or behind the camera.
- The centre may be outside the picture (cropped format).

- `u`: numbers, vectors, mat4, arrays (`arr.stride = 2, 3, 4`). `tex`: `{uName: texture, target or name of a buffer / target}`.
- `blend`: `over`, `add`, `multiply`, `erase`; none = replace. `clear`: `true` or `[r, g, b, a]`.
- A pass with a `blend` returns premultiplied colors, also to the output. For `--transparent`, blend in a target, then `present`.
- **Targets are premultiplied, the output is straight sRGB with straight alpha.** Never read a target while writing it.
- Stroke object: `{x, y, a, len, w, bend, seed, id, c: [r,g,b], al, from, to, k}`; or a `Float32Array`, 16 floats each:
  `x y a len | w bend seed id | r g b al | from to k 0`. `x y` = centre, `a` = angle (radians, y down), `bend` = total turn
  (radians), `from` / `to` = part drawn (0 to 1: a stroke in progress).
- `brush`: `vec4 brush(vec2 s, vec4 col, vec4 k)` returns a straight color. `s.x` along 0..1, `s.y` across 0..1, `col` the stroke
  color, `k` = seed, id, k, 0; `vLW` = length and width in pixels, `vP` = pixel on the page (y down).

### Available in every pass and brush
| GLSL | Range, space |
|---|---|
| `vec4 image(uv)` | Finished 3D picture, sRGB 0..1. |
| `vec3 color(uv)` | Lit scene before tone mapping, linear HDR (0 to 10 or more). |
| `float gDepth(uv)` | Metres along the view axis; sky 1e6. |
| `vec3 gNormal(uv)` | World space, unit, towards the camera; 0 on the sky. |
| `vec3 gAlbedo(uv)` | Color without light, linear 0..1. |
| `float gEmissive(uv)` | 0..1. |
| `float gId(uv)` | Object id (integer value); 0 = sky. |
| `float gCover(uv)` | 1 on a surface, 0 on the sky. |
| `vec3 gLight(uv)` | r: sun visibility (cast shadow) 0..1; g: direct sun with the angle 0..1; b: total light, HDR. |
| `luma`, `hash`, `noise`, `fbm` | Helpers, 0..1. |
| `uRes`, `uPx`, `uTime`, `uSeed`, `uProgress`, `uAlphaOut`, `uOrtho`, `uCam`, `uSun`, `uVP`, `uInvVP` | Uniforms already set. |

`uv`: 0,0 at the **bottom** left. CPU data (`read`, strokes, canvas, `project`): 0,0 at the **top** left.
Names for `read` and `tex`: `image color albedo normal depth light bloom` (`depth`: r = metres, g = id; `normal`: a = cover;
`albedo`: a = emissive) and your targets. A `P.post` pass may call the same `g*` readers.

### Smallest example (runs as is)
```js
// smallest useful medium: hatching that follows the form, on paper (example of reference/engine_contract.md)
registerMedium('demo_hatch',{
  params:{ink:[0.13,0.12,0.16], paper:[0.95,0.92,0.85], step:9, len:26},
  look:{keepGeo:0},                                         // also makes the look 'demo_hatch'
  draw(c){ const m=c.m, px=c.px, st=m.step*px, w=Math.ceil(c.W/st), h=Math.ceil(c.H/st);
    const N=c.read('normal',{w,h}), D=c.read('depth',{w,h}), L=c.read('light',{w,h}), r=c.rng('strokes'), list=[];
    for(let y=0;y<h;y++) for(let x=0;x<w;x++){ const n=N.at(x,y), d=D.at(x,y); if(n[3]<0.5) continue;
      const dark=1-Math.min(L.at(x,y)[2]*0.8,1); if(r()>dark*1.3) continue;
      const v=c.view, nx=v[0]*n[0]+v[4]*n[1]+v[8]*n[2], ny=v[1]*n[0]+v[5]*n[1]+v[9]*n[2];      // normal in view space (x right, y up)
      const a=Math.hypot(nx,ny)>0.15?Math.atan2(-ny,nx)+Math.PI/2:0.6;                          // along the surface; the page has y down
      list.push({x:(x+r())*st, y:(y+r())*st, a:a+(r()-0.5)*0.2, len:m.len*px*(0.6+r()*0.8), w:Math.max(2.2*px,1.2), bend:(r()-0.5)*0.6, id:d[1], c:m.ink, al:0.55+0.4*dark}); }
    const n=Math.round(list.length*c.progress);
    c.target('ink'); c.strokes(list.slice(0,n),{to:'ink', brush:`vec4 brush(vec2 s, vec4 col, vec4 k){ float w=abs(s.y-.5)*2., taper=smoothstep(0.,.25,s.x)*smoothstep(1.,.6,s.x);
      return vec4(col.rgb,col.a*(1.-smoothstep(taper*.4,taper+.01,w))*(.75+.25*noise(vP/uPx*.3+k.x))); }`});
    c.pass(`uniform sampler2D uInk; uniform vec3 uPaper; vec4 fx(vec2 uv){ vec4 k=texture(uInk,uv); vec3 p=uPaper*(.96+.08*fbm(uv*uRes/uPx*.12));
      float e=0.; vec2 q=max(1.4*uPx,1.)/uRes; for(int i=0;i<4;i++){ vec2 o=i==0?vec2(q.x,0):i==1?vec2(-q.x,0):i==2?vec2(0,q.y):vec2(0,-q.y); e=max(e,step(.5,abs(gId(uv+o)-gId(uv)))); }
      float a=max(k.a,e*.8); vec3 ink=k.a>0.?k.rgb/k.a:vec3(.13,.12,.16); if(uAlphaOut>.5) return vec4(ink,a); return vec4(mix(p,ink,a),1.); }`,{u:{uPaper:m.paper},tex:{uInk:'ink'}}); }
});
```
`python3 scripts/shoot.py <game> product --medium demo_hatch --set step=7,progress=0.5`

## Output formats
`registerFormat(name, {w, h, transparent, hud, safe, setup({P, S, sc, w, h, f}) -> P, overlay(g, info)})`

- `w`, `h`: any size; `--w` / `--h` win. Missing: the size of the run. `hud: true` keeps the HUD (hidden otherwise).
- `transparent: true`: no sky, alpha of the geometry, glass, particles and glow (un-premultiplied PNG).
- `safe`: `[{name, x, y, w, h}]` as fractions from the top left; drawn by `--safe`, in pixels in `info.safe`.
- `setup` (may be async) gets the scene object `sc` whole, so also its own data (focal points). It returns the parameters:
  another `cam`, or `P.crop = [x, y, w, h]` (fractions, top left): the picture is that part of a bigger frame.
- `overlay(g, info)`: canvas 2D of the picture size, over the picture; `info = {w, h, P, project(p), sc, safe}`.

```js
registerFormat('demo_banner', {w: 1128, h: 191, safe: [{name: 'title', x: 0.1, y: 0.1, w: 0.4, h: 0.8}],
  setup({P}){ return {...P, cam: {...P.cam, fov: P.cam.fov*0.6}}; }});
```

## `shoot.py`
`shoot.py <game> [scene...]` + the options of the skill (`--help`), and for this contract:

| Option | Effect |
|---|---|
| `--look a,b`, `--medium a,b`, `--format a,b`, `--buffer a,b` | Every combination, one image each: `scene_look_medium_format_buffer.png`. |
| `--set key=value,...` | Settings of the medium (number, `true`, text); the value `u` goes 0 to 1 over `--frames N`. |
| `--w`, `--h` | Any size. |
| `--transparent` | Alpha instead of the sky, no HUD; the name ends with `_alpha`. |
| `--safe` | Draws the safe zones of the format. |
| `--quality LEVEL` | `draft`, `standard`, `high` (table below). Without it: `high` on a graphics card, `standard` in software. |
| `--ss N`, `--accum N` | Supersample (0.5 = half size) and number of jittered frames averaged; both win over the level. |
| `--tiles` | Draws the picture in parts of 2048 px; by itself above 10 million pixels (not for 4K). |
| `--cpu` | Software renderer, the same picture on every computer. |
| `--gpu` | Only a check: warns when no card is found. The card is looked for by itself (the NVIDIA one when a Linux laptop has two). |
| `--timeout S` | Limit of one image at 1080p in `standard` (180); grows with the pixels, x 4 in `high`. The error names the cause. |

The last line names what drew: `on NVIDIA GeForce..., high` or `on software (SwiftShader), standard`.

Buffers: `depth normal albedo id light sun shadow cover`.

### Quality levels
Never a question to the user when a card is found: it is `high`. In software it costs time, `standard` unless asked.

| Level | What it does | For |
|---|---|---|
| `draft` | Half size, smaller sun shadow map. | Placing a camera, many tries. |
| `standard` | 1 frame. Jagged edges stay on liquids, thin shadows, particles. | Software. |
| `high` | 8 jittered frames averaged, sharper lamp shadows: smooth edges, sun shadows softer with distance, no noise. | Default on a card. |
| `final` | 64 frames (16 in software), each from another point of the lens, of the lamps, of the shutter. | The picture to deliver. |

`normal` is another name of `standard`. More frames alone (24 against 8) show no difference: `final` is better by its effects.

### Effects (`P.fx`, or `fx` in a look)
`0` = off, `1` = as made, another number = its strength. An unknown name is an error that gives the right one.

| Effect | What it does | On by itself |
|---|---|---|
| `lens` | Blur of a real lens from `P.dof`: right behind edges and through glass. Off with a first-person weapon (`camFrame`). | `final` |
| `lamps` | Each frame lights from another point of the lamp: shadow sharp at the contact, soft far from it. | `final` |
| `gloss` | Reflections blurred by the roughness. | `final` |
| `gi` | Light bounced by the surfaces in the picture (`P.giR`: reach in metres, 1). | `final` |
| `shutter` | Blur of `S.motion` and `P.camMotion`. | `final` |
| `ao` `contact` `ssr` `bloom` `shafts` `vol` `ca` `grain` `vig` | As set by the scene and its style. | every level |

The first five need several frames: ask them at `high` with `P.fx: {lens: 1}`, 8 frames show steps on a strong blur.
A pattern in space (`p: 'rock'`) keeps to an object that moves. Water is not moved by `S.motion`.

### Checks (lint)
`lint(code, what, fix)` stops nothing: `shoot.py` prints `lint: <scene> <code>: <what> -> <fix>` once per scene. For a check of the finished
page (HUD, text): `LINT_CHECKS.push(({hud, r, sc, P, w, h, safe}) => ...)`, run once the fonts are loaded. In an optional file, test
`typeof lint === 'function'`. The engine tells the unknown keys of `P`, `grade`, `dof`, `cam` and the unknown material patterns.

### Variants
`--variants 9` draws the scene with 9 other seeds (`draft` unless `--quality`) on one numbered sheet, 0 = as written. Every `seed()` follows by itself;
other seeded code: `vseed(s)`. `variantOf()` of `noise.js` (light, weather, palette) follows it too, through `window.SEED`. The number is the argument of the scene: `SCENES.camp = v => ({... time: ['16:30', '20:10', '6:40'][v % 3] ...})`.

Seconds per image, drawing and PNG, scene already seen once (the first image of a scene adds 0.5 to 3 s):

| Renderer, size | `draft` | `standard` | `high` |
|---|---|---|---|
| RTX 3050, 1920x1080 | 0.2 to 0.7 | 0.3 to 1.2 | 0.3 to 0.8 |
| RTX 3050, 3840x2160 | 1.1 to 2.1 | 0.9 to 6.2 | 0.9 to 4.8 |
| Software, 1280x720 | 0.8 to 1.7 | 2.1 to 4.6 | 12.7 to 32.2 |

`final` at 1920x1080 on the RTX 3050: 1.2 to 3.6 s with the PNG (drawing alone: 0.4 to 1.1 s).

Measured on a busy computer (2 to 4 scenes, 2 runs each): orders of magnitude. On the card the spread of the runs hides the cost of a level.

Scene settings: `P.sunAngle` (radius of the sun disc in degrees, for `high`), `P.smap` / `P.lmap` (size of the shadow map of the sun /
of a lamp), `P.contact` (contact shadows, 0 to 1), `grade.tone: 'agx'` (softer highlights than the default) or `'neutral'`.

## Examples
```js
// product shot: real lens blur, soft light of two panels, a frosted bottle
S.use('bottle', 'glass', {frost: 0.4}); S.lathe(profile, {c: '#eef4f5', r: 0.3, m: 0.35}); S.use('main');
S.at([-3, 3, 2.5], [-35, -130, 0], 1, () => S.areaLight(2.4, 1.6, '#fff1e0', 6, 14));
return {S, P: {style: 'real', cam, dof: {focus: 6.5, range: 3, max: 4}}};

// race: the cars and the camera move
S.motion({v: [0, 0, 28]}, () => car(S, {body: '#d23a32'}));
return {S, P: {style: 'real', cam, camMotion: {v: [0, 0, -45]}, shutter: 1 / 60}};

// night room: exposure by itself, colours as painted, no grain
return {S, P: {style: 'real', cam, grade: {expo: {auto: -0.5}, tone: 'neutral'}, fx: {grain: 0}}};
```

## Limits
- Reflections, bounced light and glass see only what is in the picture (and the sky): nothing behind the camera.
- Ids: 65,535 objects; one per outermost `S.at` / `push`, instances included. `S.id(name, fn)` groups or names a part.
- G-buffers hold opaque surfaces, water, glass and its liquid, one sample per pixel (hard edges: antialias in the medium).
  Other transparent batches, particles, decals and fog are only in `image` / `color`.
- `read` stalls the GPU: read once at the size needed, not in a loop.
- A medium is drawn once, on the averaged 3D picture (its G-buffers: one frame). For smoother strokes use `--ss 2` (`px` follows).
- Tiles do not go with a look, a medium, `P.post`, `--buffer`, light shafts or lens effects: a warning, the picture is drawn whole.
- Longest side of a picture drawn whole: 8192 px in software, 16384 on an Intel chip, 32768 on an RTX 3050 (measured).
