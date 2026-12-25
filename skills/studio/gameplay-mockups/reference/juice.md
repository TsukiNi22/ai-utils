# Juice: game feel frozen at its best moment (`templates/juice.js`)

2D layer over the render, under the HUD panels. Colours come from the picture, print media get flat inks.
In the `hud` function of a scene: `juice.use(r)` once, then the calls (each returns `''`).

| need | call |
|---|---|
| a blow lands | `juice.hit(target)`; white flash on the struck model, at build time: `juice.hit(S,()=>foe(S))`; burst beside the target, `center:true` on the contact point |
| the big blow (impact frame) | `juice.impact(target)` |
| sparks, a jet of them | `juice.sparks(target,{dir:-90,spread:100})` |
| dash, speed lines | `juice.speed(target,{dir:0})`; no `dir`: lines converge on the target. Engine blur, hero sharp, at build time: `juice.speed(P,{at,r},{dir:0})` (`mask:false`: all blurred) |
| camera shake | `juice.shake(null)` |
| ghosted motion | `juice.smear(target,{dir:0})` |
| weapon arc, projectile path | `juice.trail([p1,p2,p3])` |
| squash and stretch of a model | `juice.squash(S,[x,0,z],-0.4,()=>{ ...parts around 0... })` |
| damage, crit, heal numbers | `juice.damage(target,{value:[842,97],crit:true})`, `{heal:true}` |
| combo counter | `juice.combo([1600,330],{n:27,label:'COMBO'})` |
| loot drop with rarity | `juice.loot(target,{rarity:'epic',label:'Sunblade'})` |
| level up | `juice.levelUp(target,{level:12})` |
| toast | `juice.notify(null,{title:'Quest complete',text:'+250 XP',corner:'tr',index:0})` (`ui.js` loaded: its `UIKIT.notify` draws it) |
| button hover / press | `juice.hover(box)`, `juice.press(box)` |
| motion around a panel already drawn | `juice.pop(box)` |
| damage at the screen edges | `juice.hurt(null,{from:[1700,800]})` |
| frost | `juice.frost(null)` |

**Target**: `[x,y]` or `r.project(p)` (1920 wide page) · `{at:[x,y,z], r:metres}` · `{x,y,w,h}` · `{obj:'name', r}` (`S.newObj`).

| option (every call) | default | effect |
|---|---|---|
| `intensity` | 0.6, or `juice.use(r,{intensity})` | 0..1: size, count, strength |
| `color` | from the picture | main colour of this effect |
| `seed` | 7 | another draw |
| `over` | by effect | above / under the HUD panels |

`juice.use(r,{palette:{accent,ink,light,hot,gold,cool}})` overrides the picked colours. A wrong name or option
throws with the valid ones; a target outside the frame or a moved text prints a `lint:` line.

```js
// a hit that hurts
hud:r=>{ juice.use(r); juice.hit({at:[-2,1.6,-8],r:0.8}); juice.damage({at:[-2,1.7,-8]},{value:842,crit:true}); return ''; }
// a dash
hud:r=>{ juice.use(r); const hero={at:[-2,1.3,0],r:1.1}; return juice.smear(hero,{dir:0})+juice.speed(hero,{dir:0}); }
// menu with a hovered button
hud:r=>{ juice.use(r); const b={x:760,y:760,w:400,h:86}; return hudPanel(`left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px`,'Continue')+juice.hover(b); }
```

Build-time forms take `intensity`; `dir` (motion blur, else radial) and `mask` for speed, `color` for the flash. Use them with their `hud` call for the full effect.

Print media: a hit on a black area is cut in the light ink; a pressed button turns into the light ink with dark letters; the toast keeps its digital look.

Titles under a print medium: a 2D overlay drawn after the medium, or 3D letters matte and dark on a light ground; never emissive (bloomed or light-on-light letters are lost).
