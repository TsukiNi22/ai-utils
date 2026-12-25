---
name: gameplay-mockups
description: Makes images of any idea from real 3D scenes built in code (WebGL2 engine, headless Chrome), never an AI image generator - fake gameplay screenshots with an HTML HUD, concept art, model sheets, pictures, banners (GitHub, YouTube, Steam...), logos, icons, key art, posters, wallpapers, cut-out assets, product shots, turntables, sprite sheets - in realistic 3D, a 3D look (toon, anime, pixel, voxel, clay...), or redrawn stroke by stroke as acrylic, oil, gouache, watercolour, ink wash, pencil, charcoal, pen, pastel, marker, linocut, screen print, comic... - after a short questionnaire or from reference images. Use whenever the user wants to see an idea, or needs such an image: gameplay mockups, fake screenshots, a visual pitch, the images of a GDD, a banner, a logo, a painting, "maquettes de gameplay", "a quoi ressemblerait mon jeu", "un rendu 3d de", "fais une banniere / un logo / un fond d'ecran", "style peinture / crayon".
metadata:
  summary: 'Images of any idea from real 3D scenes built in code: fake gameplay screenshots with a HUD (~10 images and an art direction brief), pictures, banners, logos, icons, key art, posters, wallpapers, cut-out assets, turntables; realistic 3D, a composable look, or redrawn stroke by stroke in a natural medium (paint, drawing, print), after a questionnaire (with the images of its online gallery of examples) or from reference images.'
  author: MaxPeix
---

# Gameplay mockups

`SKILL_DIR` = the directory of this file.

Every image starts as a real 3D scene, written in code for the small WebGL2 engine of `templates/` and rendered in headless
Chrome. It is then shown as it is, in a 3D look, or **redrawn stroke by stroke** in a natural medium. No AI image generator
unless the person explicitly asks for one: the "AI" look is exactly what is avoided here.

All the text meant for the person (questions, HUD, names, titles, brief) is **in their language**.

**Gallery of examples**: https://tsukini22.github.io/ai-utils/gameplay-mockups/ (filters per question, compare side by side).

---

## 0. Prepare the workshop (without narrating it)

```bash
mkdir -p mockups/<name> && cp SKILL_DIR/templates/* SKILL_DIR/scripts/*.py mockups/<name>/
cd mockups/<name> && python3 check_env.py        # Windows: python
```
- **All** the templates are copied, always with this one command: the scenes and the media use functions of the other files.
  The folder works alone (scripts, `render.html`, templates): the person can render at home with it. Their own files go in `assets/`.
- `check_env.py` says what is missing and the command that installs it (Playwright, Chromium: about 150 MB), and whether a
  graphics card is used. Its warnings about `fontTools` and `fc-match` matter only for a logo.
- Render impossible (no network, no browser): say it in one sentence, still deliver the questionnaire and the brief.
- **Do not read the templates**: the references below are enough; open one only to check a detail.

---

## 1. Choose: kind, then style, then scene

**Load `interactive-questions`** and ask through the questions popup (**AskUserQuestion**, or the host's own question tool when
it replaces it, like the `ask` tool of xcluster), never a numbered list in the text; the recommended option first.

**Ask only what is open.** First take every answer the request, the project (GDD, README), reference images or an earlier run
(`mockups/<name>/`: `brief.md`, `game.js`, `scenes.js`) already give. "An acrylic logo" fixes the kind and the style. On a
re-run, ask only what is new. One picture, banner or logo: 1 or 2 calls. A game: 3 or 4. When the person lets you decide, take
the recommended options and say it in one line.

The idea itself is unclear or contradictory: `clarify` first. Only a vague wish, or variants wanted: `ideation` first.

### 1. The kind
| Kind | Ask when open | Read | Command (in the folder, scene written) |
|---|---|---|---|
| **Game screenshots**, concept art, model sheet | camera, loop, systems, HUD, list of scenes | `game.md` | `python3 shoot.py . --name --preview` |
| **Picture**, illustration, product shot, interior, map | subject, place, mood | - | `python3 shoot.py . landscape --medium oil --format picture` |
| **Banner** | where it is posted, title or not | `formats.md` | `python3 shoot.py . landscape --format banner_github --safe` |
| **Logo** | exact name, tagline, emblem, style | `formats.md` | `python3 logo.py --name Kindrovar --emblem forge --style flat --out logo` |
| **Icon** | object or emblem | `formats.md` | `python3 shoot.py . emblem --format icon_app` |
| **Key art**, cover | subject, title | `formats.md` | `python3 shoot.py . creature --medium speedpaint --format keyart,keyart_cover` |
| **Poster** | subject, title | `formats.md` | `python3 shoot.py . portrait --medium screenprint --format poster` |
| **Wallpaper** | subject, desktop / phone / both | `formats.md` | `python3 shoot.py . landscape --format wallpaper_desktop,wallpaper_phone` |
| **Asset** (cut-out object, transparent) | object, angle | `formats.md` | `python3 shoot.py . vehicle_asset --medium gouache --format asset` |

Every command takes any scene and any style. `--safe` draws the safe zones to check a banner; render it again without it.

- **Logo**: 5 styles (`flat` with SVG, `forged`, `3d`, `painted`, `drawn`) and 8 emblems; each layout for a light and a dark
  ground, icons from 1024 to 16 px. The name is the person's, or an invented one that no known brand uses.
- **Title on a banner, a key art, a poster**: `cat logo/brand.js >> game.js`, then render. Without it there is no title. The logo
  style that suits each medium: `formats.md`.

### 2. The style
Give the gallery link in one line before this question. Two steps, so that the list stays short: the family, then the style in it.

| Family | Styles | How | Read |
|---|---|---|---|
| **Realistic 3D** | physically based light and materials | `style: 'real'` in the scene | `craft.md` |
| **3D look** | matte low-poly, toon, pixel, voxel, clay, paper, low-fi, anime, manga, ink, ukiyo-e, blueprint, synthwave, 16-bit, miniature, noir; isometric, side, top-down | `--look toon` | `styles.md` |
| **Paint** | `acrylic` `oil` `gouache` `watercolor` `inkwash` | `--medium oil` | `media_paint.md` |
| **Drawing** | `graphite` `charcoal` `pen` `ballpoint` `colored_pencil` `pastel` `marker` | `--medium graphite` | `media_draw.md` |
| **Print, graphic** | `riso` `linocut` `screenprint` `stencil` `comic` `storybook` `speedpaint` | `--medium linocut` | `media_print.md` |

- **Medium for a subject** (not listed = good; full table: `media.md`): say it when the medium picked is in "avoid".

  | Subject | Best | Avoid |
  |---|---|---|
  | Portrait | `comic` `oil` `pastel` `colored_pencil` `stencil` `watercolor` | `graphite` `marker` `riso` |
  | Vehicle, object | `comic` `linocut` `riso` `oil` `pastel` `pen` `ballpoint` `colored_pencil` | `marker` `charcoal` `watercolor` |
  | Landscape | `watercolor` `graphite` `oil` `pastel` `pen` `ballpoint` `comic` | `storybook` `riso` |
  | Creature | | `inkwash` |

  `storybook` is weak: only a flat, simple scene. The media files give the other weak points (light, support, detail).
- Support, palette, looseness, unfinished edges: `--medium charcoal --set support=kraft,looseness=0.7`. A coloured support (`kraft`,
  `toned`, `newsprint`) sets the colour of the sheet, an explicit `paper=#...` wins. Ask them only when the person cares.
- **Custom**: a look described in a few words is composed from the bricks of `styles.md`, or a medium with its settings; show one
  image before the set.
- **From reference images**: look at them, run `python3 palette.py <images>`, sum them up in 4 to 6 bullets (rendering or medium,
  palette in hex, light, camera, detail), pick the closest style and have it confirmed in one question. Never copy their
  logos, characters or brands.

### 3. The scene
- **Ready scenes** to start from: `portrait` `stilllife` `landscape` `creature` `interior` `vehicle` `emblem` (`scenes_art.js`; each
  also as `<key>_asset`, the subject alone), and those of `scenes_example.js` and `scenes_gallery.js` (list in `game.md`). They show
  a style or a layout; the final image shows **the person's own subject**.
- Light and palette only when neither the request nor a reference gives them.
- A set of more than 3 images: show the list of scenes and have it confirmed.

### The images of the questions
```bash
python3 SKILL_DIR/scripts/gallery.py preview <category>   # option | page URL#anchor | image path
```
Categories: `python3 SKILL_DIR/scripts/gallery.py --help`. Put **both** lines in the `preview` of each option: the URL, then the
image path alone on its line (a terminal shows the link, a window draws the picture). The images go to a visible folder
(`$GAMEPLAY_MOCKUPS_GALLERY`, else `Pictures/gameplay-mockups`). Offline: the link and ASCII previews.

### Asked only in these cases
- **Quality**: never when a graphics card is found. In software, once, for a big set or a big size: `standard` (default) or `high`,
  several times slower (times in `engine_contract.md`).
- **Use of the images** (personal, commercial, public): only when a model, a texture or a sky is downloaded. CC0 fits every use;
  CC-BY only with its credit line; source, author and licence of each file go in the brief.
- **The person's own images**: what each one is for - a reference, a texture, a backdrop, or an object in the render.

Read the answers word for word: free text wins over any proposal.

---

## 2. Write the scene

1. `game.js`: start from `game_example.js` (palette `PAL`, light presets `env(zone)`, materials, then the models of the subject as
   functions `name(S, options)`).
2. `scenes.js`: `const SCENES={};` then one function per scene, returning `{S, P, name, subject, focal}`, plus `{theme, hud}` with a
   HUD. Keys `'01'`, `'02'`... for a set. To start from ready scenes:
   ```bash
   cp game_example.js game.js && cat scenes_example.js scenes_art.js scenes_gallery.js > scenes.js
   ```
   then name the scenes to render: without a name, all of them are.
   **Never build by hand what one call does** (a wrong option gives an error with the right names):

   | Need | Call | Read |
   |---|---|---|
   | HUD or whole screen | `hud: r => ui(r, 'survival')`, `'shop'`, `'map'` | `ui.md` |
   | Title, icon, 3D letters | `TEXT.draw(...)`, `TEXT.solid(S, 'FORGE', {h: 1, material: 'bronze'})` | `text.md` |
   | Metal, varnish that reflect | `P.env: 'studio'` | `craft.md` |
   | Extruded, turned, bent shape | `S.mesh(extrudeShape(SHAPE.gear(14, 0.4), {depth: 0.2, bevel: 0.02}), '#8a8f98')` | `build.md` |
   | 2D pixel game | `SCENES.x = () => flat2d(F => { F.view('forest').tiles(map); }, {h: 180, time: 'dusk'})` | `build.md` |
   | Hit, speed, level up, toast | `juice.use(r)`, then `juice.hit(target)` | `juice.md` |

3. While writing: `reference/craft.md` (composition, light, characters, pitfalls) and `reference/api.md`; for a landscape, a
   city, water, effects or loaded files `reference/world.md`.

**No brand, logo or existing character** in the images. No labels over a render: they go in a schematic next to it.

---

## 3. Render, look, fix

1. **Inspect before each render**: `python3 inspect_scene.py . 01` finds the mistakes of a scene in its code (things that cross
   or float, wrong names), in its picture (camera in a wall, subject hidden, small, unlit or out of focus) and in its HUD (out of
   the picture, one over another, unreadable) without a browser: fix each `error`, its line says how. `shoot.py` does it by itself
   and does not render a scene with an error (`--no-inspect` skips the check; a draft checks for about 1 s a scene and says what it
   left out). Give the scene a `subject: {at, r}`: it is what these checks look at. Codes and options: `reference/inspect.md`.
2. **Calibrate on one scene, without the medium**: `python3 shoot.py . 01 --quality draft --preview`. Fix the scale, the exposure,
   the composition: a medium does not save a weak picture. Then once with the look or the medium. `--variants 9`: nine other
   seeds on one sheet, then `--variant 4`.
3. **Everything in one call**: `python3 shoot.py . --name --preview`, then `python3 sheet.py .` (`out/sheet.jpg`).
4. **Look at every image**, fix, render only what changed: `python3 shoot.py . 04 07 --name --preview`. Deliver nothing you have
   not looked at.
5. **Test in `draft` or `standard`, one `--quality final` at the end** (real lens blur, soft lamps, bounced light): `draft`,
   `standard` and `high` draw in 10 to 50 ms, `final` in 350 to 1050 ms (1080p, graphics card).

Other options (sizes, turntable, sprite sheet, layers, live preview, metrics): `reference/render.md`.

**Fewer tokens, same quality**: never one call per scene; look at the sheet or the previews first, at full size only where a
detail is judged (text, faces, hands, strokes); a line `ok` without `warn:` or brackets needs nothing more.

---

## 4. Check before delivering

- the subject reads even as a thumbnail; no object through another; no cut or unreadable text;
- **every answer is respected**: read them again; names, numbers and palette are the same from one image to the next;
- in a medium: the strokes read at full size, the focal area is the sharpest, nothing important is lost;
- nothing looks like an "AI image"; no metrics warning left, or a deliberate one (a night may be `dark`);
- a banner, a cover: nothing that matters outside the safe zone; an asset or a logo: looked at on a light **and** a dark ground;
- a logo, an icon, a banner: `python3 check_export.py out logo` (sizes, alpha, SVG);
- every outside file has its source and licence in the brief.

---

## 5. Deliver

1. The final images with `--name`, sent with the session's file sending tool (or their paths).
2. For a game or a set: **`brief.md`**, filled from `brief_template.md` (art direction, sources and licences, use).
3. A short message: what the images show, what you invented and can be changed (names, numbers), one offer (redo a scene, another
   medium or format, or the development plan of the game).

---

## References (`SKILL_DIR/reference/`, read on demand)

| File | For |
|---|---|
| `game.md` | questions, list of scenes, HUD, views and consistency of a game |
| `craft.md` | composition, exposure, light, glass, characters, broken images |
| `build.md` | your own 3D shapes (gear, vase, pipe, relief, holes), 2D pixel scenes and sprites |
| `voxel.md` | voxel models and terrain |
| `text.md` | titles, fonts, icons, 3D letters, 33 materials, the person's logo |
| `noise.md` | seamless patterns, scatter, variants, weather |
| `ui.md` | whole interfaces in one call: HUD per genre, menus, shop, map, screens in the 3D scene |
| `juice.md` | hit, impact, speed lines, damage numbers, toast, button states |
| `inspect.md` | the check before the render: codes of the scene, the picture and the HUD, one pair of objects, names, helpers that put things in place |
| `render.md` | every way to render: files, metrics, animation, layers, live preview |
| `styles.md` | 3D looks, style recipes, post passes |
| `media_paint.md`, `media_draw.md`, `media_print.md` | names, supports, settings, best and weak subjects of the media |
| `formats.md` | sizes and safe zones of the output kinds, title, logo |
| `api.md`, `world.md` | builder, materials, models, `P`, HUD; worlds, water, weather, VFX, loaded files |
| `engine_contract.md`, `media.md` | only to write a new medium or format, or for the times of the quality levels |

The gallery itself: `scripts/gallery.py plan | build` renders it (resumable), `gallery/` is its site.
