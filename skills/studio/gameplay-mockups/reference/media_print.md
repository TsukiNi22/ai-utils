# Print and graphic media (`templates/media_print.js`)

Each medium redraws the picture: it smooths it without crossing the objects, groups the values into a few masses, traces
simplified shapes and form directions, then rebuilds it with the tools and the faults of its process. Loaded after
`media.js`: the setting names are those of the core (`reference/media.md`), `speedpaint` and the pencil of `storybook`
use its strokes.

## Names

| Code id | Readable name | Look of the same name |
|---|---|---|
| `riso` | Risograph | yes |
| `linocut` | Linocut | yes |
| `screenprint` | Screen print | yes |
| `stencil` | Spray stencil | yes |
| `comic` | Comic | yes |
| `storybook` | Storybook illustration | yes |
| `speedpaint` | Concept-art speedpaint | yes |

`storybook`: the name of the present look stays valid and now selects the medium (no alias, one `storybook` only).

Supports (`support`): `smooth`, `cold`, `rough`, `laid`, `kraft`, `toned`, `newsprint`, `canvas`, `linen`, `panel`,
`rice`, `concrete`.

## Shared settings

| Setting | Range | Default | Effect |
|---|---|---|---|
| `support` | name above | by medium | Paper or ground under the print |
| `paper` | colour | of the support | Colour of the bare sheet |
| `palette` | `free`, pigment palette of the core, or list of `#rrggbb` inks | `free` | Colours allowed (not `linocut`, `stencil`) |
| `colors` | 0, 2..24 | 0 (by medium) | Number of inks, sheets or flat colours |
| `size` | 0.4..2.5 | 1 | Grain of the tool: screen cell, cut spacing, bridge, brush |
| `detail` | 0.3..2 | 1 | Small shapes and lines kept |
| `looseness` | 0..1 | 0.5 (by medium) | Bigger simplifications, rougher outlines |
| `key` | 0..1 | 0.6 | Opening of the value range (full from 0.6) |
| `contrast` | 0.5..1.6 | 1 | Contrast before the grouping |
| `sat` | 0..2 | 1 (by medium) | Colour strength |
| `split` | 0..1 | 0 (`speedpaint` 0.6) | Warm lights, cool shadows |
| `progress` | 0..1 | 1 | Drums, screens, sheets, cuts or strokes done so far |
| `unfinished` | 0..1 | 0 (`speedpaint` 0.1) | Border left undone around the focal area |
| `focal` | `[x, y, r]` fractions or `0.5x0.4x0.2` | scene, else guessed | Where the detail stays (`r` of the short side) |
| `seed` | number | scene seed | Another pull of the same print |
| `margin` | 0..0.2 of the short side | by medium | White border (none on a transparent background) |

Every medium takes any size and `--transparent` (the subject stays as a cut-out sheet, nothing outside).

## Settings of each medium

| Medium | Setting | Range | Default | Effect |
|---|---|---|---|---|
| `riso` | `inks` (or `palette`) | `process` `sunset` `garden` `sea` `duo` `night` `mono`, or colours | `process` | Spot inks, lightest first |
| `riso` | `colors` | 1..3 | 3 | Number of drums |
| `riso` | `regions` | 4..24 | 10 | Flat colour regions |
| `riso` | `screen` | `dots`, `grain` | `dots` | Screen of the tone steps |
| `riso` | `registration` | 0..3 | 1 | Misregistration between drums |
| `riso` | `density` | 0.5..1.3 | 1 | Amount of ink |
| `linocut` | `ink`, `second` | colour | black, none | Block ink, optional second block in the half tones |
| `linocut` | `chatter` | 0..1 | 0.6 | Gouge marks left in the cleared areas |
| `screenprint` | `colors` | 2..12 | 8 | Number of screens |
| `screenprint` | `sat` | 0..2 | 1.3 | Strength of the inks |
| `screenprint` | `registration` | 0..3 | 1 | Offset between screens |
| `stencil` | `colors` | 1..3 | 3 | Cut sheets (the light one only on a dark support) |
| `stencil` | `ink`, `mid`, `light` | colour | black, red, cream | Spray colours |
| `stencil` | `bridge` | 3..16 | 7 | Width of the ties holding the islands |
| `stencil` | `overspray`, `drips` | 0..1 | 0.6, 0.35 | Faults of the spray |
| `comic` | `colors` | 3..20 | 12 | Flat colours |
| `comic` | `line` | 0.5..2 | 1 | Weight of the ink line |
| `comic` | `blacks` | 0..0.3 | 0.13 | Share of spotted blacks |
| `comic` | `dots` | 0..1 | 0.7 | Dot screen in the shadows |
| `storybook` | `colors` | 4..20 | 11 | Shapes of colour |
| `storybook` | `warmth`, `texture`, `line` | 0..1.5 | 0.5, 1, 1 | Warm lights, paint texture, pencil accents |
| `speedpaint` | `ground` | colour | warm brown | Toned ground seen in the gaps |

## Subjects and cost

Done by the media themselves: bare skin near the focal point gets its own light tints (`riso`, `screenprint` without a
listed `palette`); in an open daylight landscape the values are stepped by depth (dark near woods, hazed distance, light
sky: `screenprint`, `storybook`, `speedpaint`), and `speedpaint` lays the big silhouettes back over its block-in.

| Medium | Suits | Weak on |
|---|---|---|
| `riso` | vehicle, still life, emblem, creature, interior | a face, a landscape |
| `linocut` | vehicle, object, landscape, interior, emblem | a face in close-up, a creature against a busy sky |
| `screenprint` | poster, still life, landscape, emblem, interior | many small objects |
| `stencil` | portrait, emblem, vehicle, creature | interiors, many small objects, dark on dark |
| `comic` | portrait, vehicle, object, landscape, creature, interior | plain dark backdrops |
| `storybook` | a flat, simple scene: creature, still life | landscapes, hard-surface machines, anything rich in detail |
| `speedpaint` | portrait, creature, still life, landscape, vehicle | small flat emblems |

Cost, image of 1600 x 900, the scene included: 2 to 14 s on a GPU (`--gpu`), about 43 s on software WebGL.

## Example

```sh
python3 scripts/shoot.py <game> portrait --medium linocut --set second=#b5452f,chatter=0.3 --gpu
```

The focal area comes from the setting `focal`, else from `focal` / `subject` (`{at, r}`, world space) of the scene.

Titles under a print medium: a 2D overlay drawn after the medium, or 3D letters matte and dark on a light ground; never emissive (bloomed or light-on-light letters are lost).
