# Drawing media (`templates/media_draw.js`)

A drawing is redone line by line: construction, contours, then layers of hatching that turn with the form. Each layer adds
only the tone (or the hue) still missing on the sheet. Loaded after `media.js`; core and plan: [media.md](media.md).

## Names

| Code id | Readable name | Look of the same name | Default support | Other supports that suit it |
|---|---|---|---|---|
| `graphite` | Graphite pencil | yes | `cold` | `smooth rough laid toned` |
| `charcoal` | Charcoal | yes | `rough` | `laid toned newsprint kraft` |
| `pen` | Pen and ink, cross-hatching | yes | `smooth` | `cold laid kraft toned` |
| `ballpoint` | Ballpoint pen | yes | `smooth` | `cold newsprint laid` |
| `colored_pencil` | Coloured pencil | yes | `cold` | `smooth toned kraft` |
| `pastel` | Pastel, chalk on toned paper | yes | `toned` | `kraft rough laid` |
| `marker` | Alcohol marker | yes | `smooth` | `cold kraft` |

No aliases: the code ids are the only names. `--medium graphite`, or `P.medium='graphite'`, or `--look graphite`. Settings: `--set smudge=0.5,support=kraft`.

## Settings

Shared ones (`support paper palette colors size looseness detail progress unfinished focal key contrast sat split seed`):
table of [media.md](media.md). Own defaults and own settings:

| Setting | Media | Range | Default | Effect |
|---|---|---|---|---|
| `size` | all | 0.5..2.5 | 1 | Width and spacing of the strokes (a thicker tool, never a zoom of the picture) |
| `looseness` | all | 0..1 | 0.5; charcoal 0.7, pastel 0.65, ballpoint 0.55 | Wander of the lines, angle of the patches |
| `detail` | all | 0.4..2 | 1 | Number of fine strokes near the focal point |
| `unfinished` | all | 0..1 | 0.35; pen 0.3, marker 0.25 | Edges of the sheet left open |
| `backdrop` | all | 0..1 | 0.45; pastel, marker 0.6 | Tone kept behind the subject; 0 = bare paper |
| `cutout` | all | 0, 1 | 1 | `--transparent`: 1 = paper cut along the subject (shared `MC.GL_CUT`), strokes a few px past it; 0 = the strokes alone |
| `land` | all | 0, 1 | 1 | Open air without water read by planes (sky, far land, ground, one direction of strokes each), a straight open edge on walls; marker: its field greens and 3 tones per body. 0 = without these |
| `paper` | all | colour | rule and table below | Colour of the sheet; when given, it always wins |
| `color` | graphite, charcoal, ballpoint, pen; line of marker | colour | table below | Lead or ink (sanguine: `#8c3b22` with charcoal); lighter than the sheet, it draws the lights: `paper=#2c3038,color=#e9e4d8` |
| `construction` | graphite, charcoal, ballpoint, pen, coloured pencil, pastel | 0..2 | 1, 1, 0.6, 0, 0.6, 0.8 | Axes, ellipses and box lines under the drawing |
| `smudge` | graphite, charcoal, pastel | 0..1.6 | 1 | Rubbing with the finger; 0 = every stroke stays open |
| `eraser` | graphite, charcoal | 0..1.5 | 1 | Lights lifted with the eraser |
| `white` | all | 0..1 | auto: 1 on a dark or toned sheet, 0 on white | White chalk, gel pen or white pencil on the lights |
| `whiteColor` | graphite, charcoal, ballpoint, pen | colour | `#f7f3ea` | Colour of that white |
| `crossing` | pen | 0..1 | 1 | Layers crossed in the darks; 0 = parallel hatching only |
| `layers` | coloured pencil | 2..8 | 5 | Pencils laid over one another |
| `burnish` | coloured pencil | 0..1 | 0.25 | Wax pressed flat: 0 = paper shows, 1 = none |
| `bleed` | marker | 0..2.5 | 1 | Ink running past the end of the stroke |
| `streaks` | marker | 0..2 | 1 | Darker bands where two strokes overlap |
| `line` | marker | 0..2 | 1 | Width of the ink line; 0 = colour alone |

Colour of the sheet, first that applies: `paper` when it is given; the own colour of a coloured `support` (`kraft` `#b38d62`, `toned` `#a99f92`,
`newsprint` `#d9d2c0`, `linen` `#b59f7d`, `concrete` `#aaa7a0`: `MC.SUPPORTS`); the paper of the medium (table), which stays on every white support and on the
default support of the medium (pastel). On a mid-tone sheet the paper is the middle value and `white` lays the lights by itself; newsprint is light enough to do without.
Charcoal on kraft: `--medium charcoal --set support=kraft`.

| Medium | `paper` | `color` | `palette` | Seconds, 1400 x 1400 |
|---|---|---|---|---|
| `graphite` | `#f4f1ea` | `#35363c` | none | 5.7..6.9 |
| `charcoal` | `#e9e1d0` | `#1b1918` | none | 4.9..7.8 |
| `pen` | `#f7f3e8` | `#17151a` | none | 4.9..5.8 |
| `ballpoint` | `#f3f1ea` | `#1f2f86` | none | 4.8..5.5 |
| `colored_pencil` | `#f6f3ea` | the pencils | `studio` | 6.4 |
| `pastel` | `#8d8176` | the sticks | `studio` | 4.4 |
| `marker` | `#faf8f3` | line `#1c1a20` | `studio` | 5.4..7.5 |

## Which one for what

| Medium | Suits | Weak on | Example |
|---|---|---|---|
| `graphite` | Landscape, still life, vehicle, creature sheet | A face; pictures whose sense is in the colour | `--medium graphite --set smudge=0.6,construction=1.4` |
| `charcoal` | Strong light, landscape, interior, large masses | Vehicles and objects, small mechanical detail; a face gets a heavy nose shadow | `--medium charcoal --set support=laid,color=#8c3b22` |
| `pen` | Landscape, architecture, vehicle, object, book plate, map picture | Soft skies, fog | `--medium pen --set crossing=0,support=kraft` |
| `ballpoint` | Vehicle, object, landscape, notebook study, creature | Large flat backdrops | `--medium ballpoint --set color=#17161c,unfinished=0.6` |
| `colored_pencil` | Portrait, fruit, objects, animals, children's book | Night scenes; dark paper (its wax is transparent) | `--medium colored_pencil --set layers=7,burnish=0.8` |
| `pastel` | Portrait, landscape, object, warm light on a dark sheet | Thin lines, lettering | `--medium pastel --set paper=#4a5560,smudge=0.4` |
| `marker` | Landscape, costume, storyboard | Faces, vehicles and objects, smooth skies, fine texture; dark paper (its ink is transparent) | `--medium marker --set colors=8,bleed=0.4` |

## How a sheet is built

- `progress` (0..1): construction lines to 0.12, contours to 0.30, layers of tone from light to dark to 0.85, then the lifted
  lights, the white and the last pressed lines; the marker has its first flat colours from 0.14, the pen its hatching
  from 0.32. A film of the drawing: one picture per value, same `seed`.
- The tone range is read on the subject (`P.subject`, `P.focal`), so a white object keeps mid tones; the backdrop gets one
  even, directional tone, quieter than the subject.
- A wide view with water (over 4 % of the picture) is drawn by zones: level strokes and bare bands on the water, upright strokes and a lighter tone on the ground in
  front, a paler and cooler land beyond, upright trees on the shore. Nothing to set.
- A view under the sky without water (road, field, yard) is drawn by planes: empty sky, paler far land, one direction and one mean tone per plane of the
  ground; no round patch of tone behind the subject. `land=0` turns it off.
- White of the sheet is never painted: on a white support the lights are bare paper, on a toned one they are `white`.
- Strokes follow the surface normals. A shape without an id (fog, sky, glass) is drawn from its lightness alone.
- `size` is relative to the short side of the picture: the same drawing at 1080 and at 4000 px, with finer grain.
