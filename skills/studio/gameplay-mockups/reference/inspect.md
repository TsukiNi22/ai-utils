# Check before the render (`inspect_scene.py`, `inspect.js`)

Finds the mistakes of a scene from its triangles in node: no browser, no GPU, about 1 s a scene (a big landscape: some seconds). `shoot.py` runs it by itself
before each render (at most 5 lines a scene, result kept until the scene changes); a scene with an error is not rendered.
Before a draft the slow checks stop 1 s after the scene is built, and a line says which ones were left out; the next render at
another quality, or `inspect_scene.py`, does them all. The cheap checks always run: on a very big scene they alone can pass 1 s.

| Need | Call |
|---|---|
| Check scenes | `python3 scripts/inspect_scene.py <game> [scene...]` |
| Does a cross b, by how much, which move parts them | `... <game> interior --pair curtain,sill` (one name: with everything) |
| What is in the scene: sizes, places, picture rectangle, visible part | `... <game> hero_shot --list` |
| Small ones too / one JSON line a scene / ignore kept results | `--all` / `--json` / `--force` |
| Stop the slow checks of a scene after a time | `--budget 1000` (ms) |
| Render in spite of an error | `shoot.py ... --no-inspect` |
| Name a thing, so that the lines and `--pair` say it | `S.part('curtain', () => {...})` |
| Crossing is meant (stuck in, worn, planted) | `S.part('sword', fn, {touch: ['stone']})`: the name printed in the line; `['*']` = everything |
| Held from above, or in the air on purpose | `{hang: true}`, `{fly: true}` |
| Pieces of one model that float on purpose | `{loose: true}` |
| Put a on b, whatever their sizes | `INSPECT.rest(S, 'ball', 'table')` |
| Push a against a wall | `INSPECT.against(S, 'chest', 'back wall', gap)` |
| Move a out of b (sideways; `{up: true}` = also up) | `INSPECT.pushOut(S, 'stool', 'table')` |
| Move a out of several | `INSPECT.clear(S, 'stool', ['table', 'chest'])` |

The helpers move what is already drawn: call them after the `S.part` of both. They only exist in a page that loads `inspect.js`
(`render.html` does).

## A line
`level scene code: object problem number (size in the picture at x,y) [+n alike] -> fix to copy`

    error interior overlap: sill goes 8 cm into curtain (11 px at 704,491) -> move sill by [0, 0, -0.082], or {touch:['curtain']} if it is meant

Pixels are those of a picture 1920 wide. Worst first. A defect of a model function is told once, with the other scenes that show it.

| Level | Means | Render |
|---|---|---|
| `error` | wrong for sure, and seen | stopped, exit 1 |
| `warning` | small, or could be meant: look | goes on |
| `info` | hidden, under a few pixels, plants in plants | goes on, only with `--all` |

## Codes

| Code | Found |
|---|---|
| `overlap` | two things cross where it is seen; resting on or against is no overlap |
| `flying` | no chain of contacts down to the ground (a book on a shelf that touches no wall: both) |
| `loose` | a piece of one model touches nothing of it (a head over its neck); numbers in the coordinates of the model |
| `sunk` | a thing more than 8 % under the ground (a post: 40 %) |
| `feet` | a leg or wheel that does not reach what is under it |
| `flicker` | two faces in the same plane, both seen |
| `NaN`, `zero scale`, `empty`, `normals` | points lost, flat object, `S.part` that draws nothing, lit from the wrong side |
| `code` | exception with file and line, unknown option, name already declared by a template |
| `name` | preset, environment, look, medium or post pass that does not exist, with the closest one |
| `hud`, `icon`, `engine` | wrong names in the HUD, warnings of the engine, a scene that stops node (with the real error) |

The picture (all `warning`, except a camera inside a thing that fills the picture or under the ground):

| Code | Found |
|---|---|
| `camera` | inside a thing, or under the ground |
| `near`, `far` | a thing cut open by the near plane, cut or not drawn after `cam.far` |
| `subject` | outside the picture, behind the camera, or under 0.4 % of it |
| `hidden` | more than half of the subject behind something |
| `shadow` | subject out of the shadow zone, or shadows in big steps |
| `focus` | subject blurred by `dof` (3 px or more) |
| `light` | no light reaches the subject |
| `contrast` | subject of the value and colour of what is behind it |
| `exposure` | a quarter of the picture burnt white by the sun and the sky |
| `metal` | smooth metal with nothing to mirror |
| `medium` | `P.medium`, `--medium` or `--look` that the table of `gallery.py` says to avoid for this subject |

The HUD:

| Code | Found |
|---|---|
| `ui-frame` | a box that goes out of the picture |
| `ui-overlap` | a box over another one, or over half of the subject |
| `ui-small` | letters under 9 px |
| `ui-contrast` | a text too close to the colour of its own panel |

`(to confirm)`: an estimate (width of a text without its font, light without the shadows). Look at the image.

## The subject
`subject: {at: [x, y, z], r}` returned by the scene next to `S` and `P` (or in `P`), else `focal`, else the being or thing at
`cam.target`, else the one clearly the biggest. None of them: nothing is said about the subject. Light, contrast and exposure are
only judged when they can be computed: no medium, look, `P.env`, textured subject, post pass or automatic exposure.

## Names without `S.part`
Model functions (`car(S)`, `S.inst('tree')`) and functions of the scene that draw (`const plank=(x,y)=>S.at(...)`) have their name,
copies get `#2`. The rest takes the comment at the end of its line or above it (3 words at most), else
`object@55` (line of the scene file) with the start of its code. A name also tells how a thing is judged: birds, drones, coins,
lamps with light... may fly; plants and rocks may cross each other and the ground; body parts and clothes may cross; pieces of a
building may cross. So name a thing for what it is.

## Not checked
- Glass, additive effects, particles, painted or 2D scenes (`flat2d`), the inside of one model except `loose`.
- Holes that show the inside of a thing: a glass, a horn or a lamp hood has one on purpose, no number tells them apart.
- What the picture hides: `--all` lists it (slower: up to a minute on a landscape full of plants).
- Interfaces of `ui.js`: their boxes are checked in the page, at the render (same rules).
- A HUD text over the 3D picture, without a panel: its contrast is only known in the image.
- Fonts: a name is looked up with `fc-list`; without it the line says `not checked`.
- Taste, style, composition, fine light: they still need one look at the image.
