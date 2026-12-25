# Interfaces: `ui()` and `uiScreen()` (`templates/ui.js`)

One call draws a whole interface: anchors, sizes, margins, safe area, colours of the scene and text that fits are worked
out. Write no pixel. A wrong name stops the render with the right names in the error; the layout is checked by itself
(`lint:` lines of `shoot.py`, last table).

## Need -> call

| Need | Call |
|---|---|
| HUD of a genre | `hud: r => ui(r, 'survival')`: `fps rpg survival racing platformer strategy puzzle horror fighting simulation` |
| HUD made of chosen blocks | `ui(r, 'free', {bars:[['Health',0.7,'heart']], score:'1 250'})` |
| Title, pause, end screen | `ui(r, 'title', {title:'Hollow Ridge'})`, `'menu'`, `'end'` |
| Inventory, shop, skill tree | `ui(r, 'inventory')`, `'shop'`, `'skills'` |
| Dialogue, map, settings | `ui(r, 'dialogue', {name:'Edda', text:'...'})`, `'map'`, `'settings'` |
| Program window, web page | `ui(r, 'app')`, `ui(r, 'web')` |
| Label, health bar or number on a thing of the scene | `tags:[[[x,y,z], 'Merchant', {hp:0.6, icon:'coin'}]]` |
| Screen, panel, hologram, sign **in** the 3D scene | `await uiScreen(S, [x,y,z], [0,yaw,0], {kind:'screen', ui:'map'})` |
| Title in gold, neon, a gradient, an arch | `fill:'gold'`, `fill:['#fff','#9fe0ff']`, `fill:{warp:{arch:25}}` |
| Icon made of a material | `'star:gold'` in place of `'star'`, anywhere |
| Font file of the user | `await TEXT.font('brand','assets/brand.woff2')`, then `font:'brand'` (also in `uiScreen`) |
| One notification over anything | `ui(...) + UIKIT.notify(r,{title:'Quest complete', text:'+250 XP', icon:'star', corner:'tr', index:0})` |
| Button hovered or pressed, notification that pops | `juice:0.7` or `juice:{state:'press', intensity:0.8}` |
| Two interfaces at once | `ui(r,'survival') + ui(r,'dialogue')` |

Everything has example content: give only what the scene changes, and give the words of the user's game.

## Options of every interface

| Option | Values (default) |
|---|---|
| `style` | `flat minimal glass scifi neon military cartoon fantasy paper cozy pixel` (`theme` of the scene when it is one of them, else `flat`) |
| `accent` | `'#e0a030'`, `'scene'` (from the picture), `'style'`. Default: from the picture, except `scifi military fantasy cozy` |
| `scale`, `margin` | Size of everything (1); part of the short side kept free (0.028) |
| `tags` | `[[x,y,z], text, {hp, icon, c, sub, kind:'tag' 'big' 'prompt', key:'E'}]`: moved apart by themselves |
| `cross` | `dot cross circle hit` |
| `at` | Moves a block of a HUD: `{minimap:'bl'}`, regions `tl t tr l c r bl b br` |
| `fill` | Lettering of the title (`title end sign`, `banner`): a material (`gold metal neon ice wood`...), a colour, `[top, bottom]`, or a style of `TEXT.box` ([text.md](text.md)). `fantasy`, `cartoon` and `neon` have one by default; `false` = plain |
| `font`, `css` | A font family or the name given to `TEXT.font`; extra CSS, limited to this interface |
| `juice` | Effects of `juice.js` on the chosen button or slot and on `toast` |

Colours by name anywhere: `acc acc2 ok warn bad cool fg mute`, or `#hex`. Icons: `Object.keys(ICON)`
and `TEXT.icons` (a wrong one is a lint line). With a material (`'coin:gold'`): those of `TEXT.icons` only.

## Blocks of a HUD (any genre; data replaces the example, `false` removes the block)

| Block | Data |
|---|---|
| `bars` | `[name, 0..1 or 0..100 or [value,max], icon, colour]`, a list |
| `hearts`, `level` | `[4,5]`; `[12, 0.62, 'Ranger']` |
| `stats` | `[icon, value, name]`, a list |
| `party` | `[name, 0..1, icon]`, a list |
| `objective` | `[title, [[step, done], ...], label]` |
| `minimap` | `true` or `{kind, name, pins:[[x,y,icon or colour]], seed, size, round}`; `kind:'land'` relief (default; `you:[x,y,degrees]` or `dir`), `'track'` circuit (default of `racing`): `path:[[x,y]...]` 4+ points, `you:0.3`, `cars:[[0.36,'warn'],[0.23]]` = fraction of the lap (0 = first point); `'rooms'` walls (default of `fps`): `rooms:[[x,y,w,h]...] doors:[[x,y]...] you:[x,y,degrees]`. Without `path` / `rooms`: drawn from `seed` |
| `compass`, `timer`, `clock` | `24` (degrees); `['1:24.306','Lap 2 / 3']`; `['Day 3','11 °C','sun']` |
| `score`, `ammo`, `speed` | `['18 420','Score','x3']`; `[24,120,'Rifle']`; `[214,'km/h','5',0.78]` |
| `hotbar`, `abilities` | `[icon, name, count, colour]` + `sel:2`; `[icon, key, 0..1 still to wait]` |
| `boss`, `versus` | `[name, 0..1, sub]`; `[[name,0..1,sub], [name,0..1,sub], time]` |
| `feed`, `toast`, `banner` | `[text, icon, colour]`, a list; `[icon, title, text]` or a list of them; `[title, sub]` |
| `prompt`, `buttons` | `['E','Open the drawer']`; `['Play','Quit']` + `sel` |
| `build`, `table` | `{tabs, items:[[icon,name,price,'lock']]}`; `{title, rows, on:1}` |
| `text`, `html` | Free text; own html |

## Data of the screens

| Screen | Data |
|---|---|
| `title`, `menu` | `title sub items sel`; `title` also `foot`, `align:'center'` |
| `settings` | `rows:[[name, value]]`: text, `0.6` slider, `[90,120]` slider with its number, `true` switch; `tabs tab sel` |
| `inventory` | `items:[[icon, name, count, colour]]`, `cols rows sel gold gear item:{...}` |
| `shop` | `items:[[icon, name, text, price, 'own' or 'lock']]`, `gold cols sel` |
| `skills` | `nodes:[[id, icon, column, row, 'own' 'open' 'lock', parent, name]]`, `sel points item:{...}` |
| `dialogue` | `name text choices sel portrait:'user' key` |
| `map` | `pins:[[x, y, icon, name, colour]]` (0..1), `you:[x,y,degrees] legend seed zoom`; `kind` and its options as `minimap` (no pins nor legend by default with `track` / `rooms`; `zoom` = relief only) |
| `end` | `title sub stars:[2,3] stats:[[name,value]] buttons win:false` |
| `app` | `title heading button nav stats chart:[...] kind:'line' 'bar' rows` (first row = heads) |
| `web` | `url brand nav title text buttons cards:[[icon,title,text]] browser:false` |
| `sign` | `title sub icon rows:[[icon, name, distance]]` |

Every screen but `dialogue` has `dim` (0..1, the scene darkened behind), and `foot:[[key, action]]` when it has a footer.

## In the 3D scene: `uiScreen`

`pos` = middle of the picture, in metres. Every interface and its options work; it is drawn before the picture, so its
accent comes from its style (or `accent:'#hex'`). Lit, reflected and hidden by things like any object.

| `kind` | Looks like | Default |
|---|---|---|
| `screen` | Display with a black frame, gives light | `ui:'app'`, 1.6 x 0.9 m, no foot |
| `panel` | Metal terminal | `ui:'menu'`, 0.9 x 1.2 m, `foot:'post'` |
| `hologram` | See-through, scan lines, two sides | `ui:'map'`, 1.6 x 1 m, `foot:'projector'` |
| `sign` | Wooden board, no light of its own | `ui:'sign'`, 1.6 x 1 m, `foot:'posts'` |

Options: `w h` (metres), `foot:false`, `scale` (1.9, made smaller until all fits; `sign` 1.25), `ground` (height under its
feet; found by itself), `frame:false` (on a model that has its own), `glow` (brightness), `light` (0 = none), `px` (long
side of its texture, 1024). About six share one texture; a scene has four.

## Examples

```js
SCENES.camp=async()=>({...await SCENES.campfire(), hud:r=>ui(r,'survival',{style:'cozy', bars:[['Warmth',0.4,'fire','warn']], minimap:true,
  tags:[[[0,1,0],'Fire',{hp:0.6,icon:'fire'}]]})});
SCENES.trade=async()=>({...await SCENES.village(), hud:r=>ui(r,'shop',{style:'paper', title:'Mill store', gold:'85', juice:0.6})});
SCENES.lab=async()=>{ const sc=await SCENES.village(); await uiScreen(sc.S,[2.6,1.7,-2],[0,-0.1,0],{kind:'hologram', ui:'app', title:'Core'}); return sc; };
```

## What the lint says

| Code | Meaning |
|---|---|
| `ui-frame`, `ui-safe` | Out of the picture, out of the safe zone of the format |
| `ui-overlap`, `ui-cut` | One block over another; text longer than its box |
| `ui-small`, `ui-contrast` | Text too small to read; contrast under 3 (2.2 for big text) |
| `ui-crowded`, `ui-behind` | Does not fit even 37 % smaller; a tag behind the camera |
| `icon`, `hud-theme` | Unknown icon, unknown theme |
| `ui-juice`, `ui-fill` | `juice.js` or `text.js` + `materials.js` not loaded; no title to fill |

The old helpers of `hud.js` (`hudPanel hudBar hudSlots ...`) still work and are checked the same way: use them for one
odd panel next to `ui()`. Interfaces outside a scene: a scene with a plain background, or `dim:1`.
