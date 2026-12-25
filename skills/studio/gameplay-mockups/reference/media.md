# Natural media: the shared core (`templates/media.js`)

A medium paints the picture again, it does not filter it: `MC.plan` reads the scene (values, colours, form, objects, focal
area), then layers of strokes are placed on it and drawn as ribbons on a support. Works on top of
[engine_contract.md](engine_contract.md). Settings of the paints: [media_paint.md](media_paint.md).

Load order: `engine.js`, ..., `media.js`, `media_draw.js`, `media_print.js`. Everything is under the global `MC`.

## Smallest medium

```js
registerMedium('mypen',{params:{support:'cold',looseness:0.5},draw(c){
  const sup=MC.support(c,c.m.support,c.m.paper), p=MC.plan(c);                          // the sheet, the plan
  const lines=MC.drawnLines(p,{w:2.4,gesture:140,al:0.9}), tone=MC.hatch(p,{thr:0.4,gap:5,len:80,w:1.8});
  c.target('d'); MC.ribbons(c,MC.partOf([...lines,...tone],c.progress),{to:'d',blend:'add',brush:`
    void brush(Stroke S,out vec4 col,out vec4 aux){ float th=texture(uSup,gl_FragCoord.xy/uRes).a;
      float a=(1.-smoothstep(.4,1.,abs(S.t)))*smoothstep(-.2,.3,S.pr-(1.-th)*.9); col=vec4(vec3(a),a); }`});
  c.pass(`uniform sampler2D uSup,uD; vec4 fx(vec2 uv){ return vec4(mix(texture(uSup,uv).rgb,vec3(.1),1.-exp(-1.4*texture(uD,uv).r)),1.); }`,{tex:{uSup:sup.t,uD:'d'}});
}});
```

## Plan: what the painter sees

`p=MC.plan(c,{cells=480, calm=0, planes=0, edge=0})`: a grid of `p.w` x `p.h` cells (`cells` on the short side), one cell = `p.s` pixels, row 0 at
the top. `p.at(xpx,ypx)` = cell under a pixel. Computed once by a draw; a finer grid costs in proportion.

The last plan is kept for the next medium of the same page when picture, camera and `cells` are the same. Several media: one `shoot.py` run
per scene, `--medium` sorted by cells: `storybook,speedpaint` (520), paints, other prints, `pastel,marker` (560), `colored_pencil` (600),
`pen,ballpoint,charcoal,graphite` (640) last.

| Field | Content |
|---|---|
| `L A B` | The picture in Oklab, values already set (`key contrast sat split`) |
| `aL aA aB` | Own colour of the surface (Oklab), without light |
| `nx ny nz` | Normal seen from the camera (x right, y down, z to the eye) |
| `id`, `reg` | Object; merged shape a painter would see (0 = background). `p.lut`: Map id -> reg |
| `dep`, `sun`, `cov` | Distance (m), sun 0..1, 1 inside the picture (subject only when transparent) |
| `ang`, `coh` | Direction of the form (radians, y down) and how sure it is, 0..1 |
| `wat`, `plane` | 1 on a water surface (its cells have the id of their object + 32768); 0 sky, 1 land and things, 2 water (strokes never cross from one to another). Small patches the shader takes for water by their light (a crack in a road) stay land unless they lie at the height of a large water |
| `rim` | 0..1 near a border between two planes (ridge, shore): kept sharper |
| `calm` | 0..1, the option of the call: strokes of the sky lie near the horizontal and never cross |
| `out`, `level` | Outdoors only (sky, plus ground, water or far land): `out` true, `level[i]` 1 on level ground. Thin pale scratches of the ground are already painted out. The rows below down to `edge` are missing elsewhere |
| `bg` | 0 near things, 1 sky, 2 far water, 3.. one number for each plane of far land, each with a value apart from what is behind it |
| `ridges` | `[{P, kind, bg}]`: one clean line for each `ridge`, `horizon` or `shore` (weak); `MC.contours` holds them already (`l.far` = the kind) |
| `way`, `wayK` | Direction of a hand (radians, NaN = use `ang`): ground along the road, sky and water level, far land down its slope; 0..1 how clear the lines of the ground are |
| `planes` | 1, option of the call: the far planes are also regions (`reg` = 70000 + `bg`), which the shaders do not know |
| `edge` | 1, option of the call: `unfinished` leaves a nearly straight painted border instead of a halo around the subject |
| `room`, `far01` | Widest stroke that suits a cell (cells); 0..1 land in the distance (12 to 45 m): smaller strokes there |
| `F`, `D` | Focal weight 0..1, local detail 0..1 |
| `focus`, `subject` | `[x, y, r]` in pixels |
| `keep(xpx,ypx,k)` | False = left bare (`unfinished`); `k` 0 first washes .. 1 last details |
| `noise(x,y)`, `rng(key)` | Stable value noise 0..1; stable random numbers |

## Strokes

A stroke = `{P:[x,y,...] pixels (y down), w: width px, wf:[width factor by point], pr:[pressure by point], c, c2: sRGB 0..1,
al, seed, load, body, id, soft, thin, key}`. `soft` 0..1 = how blurred the edges and ends, `thin` 0..1 = how much the support shows through (dark, thin paint). `key` 0..1 = its turn inside its stage (see `partOf`). Widths, gaps and lengths given to the
functions below are in pixels of a 1080 px picture: they follow the size of the output by themselves.

| Function | Gives |
|---|---|
| `MC.contours(p,{crease,colour,tone,min})` | Lines of the drawing: `[{P,K,k,dark,id,reg,len}]`, `k` 1 outline .. 0.3 slight change of tone; longest first |
| `MC.drawnLines(p,{w,gesture,wander,over,twice,min,c,al,finish,key})` | Contours as gestures: cut, a little off, overshooting, some said twice, pressure by light and focus |
| `MC.hatch(p,{dark(i),thr,gap,len,w,turn,angle,arc,c,al,finish,key})` | Patches of parallel strokes across the form, where `dark(i)` > `thr`; several calls = several tones / crossings |
| `MC.layer(p,sim,{w,len,step,thr,tol,turn,cross,lost,load,body,colour,second,pick,finish,focusW,key})` | A layer of paint strokes along the form; `thr` 0 covers everything, else corrects only what differs from `sim` by more |
| `MC.canvasSim(p,lab)` | State of the canvas for `layer` (which updates it) |
| `MC.trace(p,x,y,{len,step,tol,turn,lost,bend})` | One line along the form from a cell (cells, not pixels) |
| `MC.partOf(strokes,g)`, `MC.stage(progress,a,b)` | Strokes done at `g` 0..1 of their stage, the focal area first; `g` of the stage between `a` and `b` |

`MC.ribbons(c,strokes,{to,to2,blend:'over'|'add'|'max',clear,u,tex,brush})` draws them in order. `brush` is GLSL,
`void brush(Stroke S,out vec4 col,out vec4 aux)`: straight colour + alpha; `aux` goes to `to2` (height, wetness...).
`S.s` along (px), `S.t` across (-1..1), `S.L` length, `S.hw` half width, `S.pr` pressure, `S.c S.c2 S.al S.seed S.load S.body
S.id`, `S.dir`, `S.p`. In reach: `uSup` (support), the G-buffer readers, `noise fbm hash luma`, `uPx uRes`.

## Support, colour, arrays

| Function | Gives |
|---|---|
| `MC.support(c,name,colour)` | Target `support` (rgb bare sheet, a tooth 0..1), returned as `{t,col,k: strength of the tooth,lum}` |
| `MC.GL_TOOTH` | GLSL `float tooth(vec2 p,float kind)` alone |
| `MC.paletteOf(name \| [pigments] \| 'a+b').near(L,a,b)` | Nearest colour these pigments can mix (Oklab) |
| `MC.mixPigments([[name or hex,weight],...])` | sRGB of a mix (Kubelka-Munk on our own reflectance curves, no third-party data) |
| `MC.labOf(r,g,b)`, `MC.rgbLab(L,a,b)` | sRGB <-> Oklab |
| `MC.gridTex(c,p,name,[arrays])` | Grid arrays as a texture (r, g, b, a), smooth between cells |
| `MC.smooth(p,[arrays],passes)` | Smoothed inside each shape only |
| `MC.GL_REGION` + `MC.regionTex(c,p)` | `float region(vec2 uv)` in a shader (texture `uReg`): merged shapes, sharp at any size |
| `MC.GL_CUT` + `MC.cutTex(c,p)` | `float cutout(vec2 uv,float over)` in a shader (texture `uCut`): share of a pixel kept in a transparent picture; `over` 1 = paint a few pixels beyond the contour |
| `MC.blur(array,w,h,r)`, `MC.blurred(p,r)` | Blur in place; blurred copies of `L A B` |

Supports: `smooth cold rough laid kraft toned canvas linen panel rice newsprint concrete`. Palettes: `full studio box limited zorn
primary earth cool sepia ink`. Pigments: `white black lemon yellow ochre orange red crimson sienna umber violet ultramarine
cobalt cerulean turquoise viridian sap`.

## Shared settings (read by the core)

| Setting | Range | Default | Effect |
|---|---|---|---|
| `support` | name above | by medium | Paper, canvas or panel |
| `paper` | colour | of the support | Colour of the bare sheet |
| `palette` | name, `a+b+c`, list, `free` | `studio` | Pigments the colours are mixed from |
| `colors` | 0, 2..24 | 0 | Number of mixes prepared (0 = free) |
| `size` | 0.4..2.5 | 1 | Size of the strokes |
| `looseness` | 0..1 | 0.5 | Freer angles, lost edges, bigger simplifications |
| `detail` | 0.3..2 | 1 | How much the last layers correct |
| `progress` | 0..1 | 1 | Ground, sketch, masses, small strokes, details |
| `unfinished` | 0..1 | 0 | Bare support left around the subject |
| `focal` | `[x, y, r]` fractions, or `0.5x0.4x0.15` | scene, else target of the camera | Where the detail goes |
| `key` | 0..1 | 0.6 | Range of values opened (0 = as rendered) |
| `contrast`, `sat` | 0.5..1.6, 0..2 | 1, 1.1 | Values, saturation |
| `split` | 0..1 | 0.6 | Warm lights, cool shadows |
| `seed` | number | of the scene | Another hand on the same picture |

The focal area comes from `focal`, else `focal{at,r}` / `subject{at,r}` returned by the scene.

## Which medium for which subject

| Subject | Best | Fine | Avoid |
|---|---|---|---|
| Portrait | `comic` `oil` `pastel` `colored_pencil` `stencil` `watercolor` | `pen` `ballpoint` `charcoal` `linocut` (not in close-up) `inkwash` | `graphite` `marker` `riso` |
| Vehicle, object | `comic` `linocut` `riso` `oil` `pastel` `pen` `ballpoint` `colored_pencil` | `graphite` `inkwash` `stencil` | `marker` `charcoal` `watercolor` |
| Landscape | `watercolor` `graphite` `oil` `pastel` `pen` `ballpoint` `comic` | `charcoal` `colored_pencil` `linocut` `stencil` `marker` `inkwash` | `storybook` `riso` |
| Creature | | `watercolor` | `inkwash` |

`acrylic`, `gouache`, `screenprint`, `speedpaint`: good on all four. `storybook` is weak: only a flat, simple
scene, say so when it is asked. The same lists are `MEDIA_FIT` of `scripts/gallery.py`: change both together.
