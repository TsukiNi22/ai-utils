# Paints (`templates/media.js`)

## Names

| Code id | Readable name | Default support | Other supports that suit it | Best subjects | Weak on |
|---|---|---|---|---|---|
| `acrylic` | Acrylic | `canvas` | `panel cold concrete` | Portraits, still lifes, bold posters | Fine far detail (the backdrop goes loose) |
| `oil` | Oil / impasto | `linen` | `canvas panel` | Portraits, dark interiors, still lifes, evening landscapes, old-master mood | Flat, pale, graphic scenes |
| `gouache` | Gouache | `cold` | `smooth toned kraft` | Everything readable by shapes: concept art, landscapes, characters, book pages | Subjects made of glass or smoke |
| `watercolor` | Watercolour | `cold` | `rough smooth` | Landscapes and portraits first; interiors, creatures, plants | Vehicles and objects, night scenes (large darks) |
| `inkwash` | Ink wash | `rice` | `cold rough` | Mountains, trees, portraits, single objects with much bare paper | Creatures, subjects read by colour alone |

`--medium watercolor`, or `P.medium='watercolor'`; settings: `--set looseness=0.7,palette=zorn` or `P.mediumOver={...}`.

## Old looks of nearly the same name

| Old look (`--look`) | Medium | Verdict |
|---|---|---|
| `watercolor` | `watercolor` | The medium replaces it: the look is a filter (white holes, dark double contours). The name stays valid for old scenes |
| `ink` | `inkwash` | Both stay: the look is a comic pen (black lines, hatching screens), the medium is a brush and grey washes |

## Settings

Shared settings and their defaults here (what they do: table of [media.md](media.md)):

| Setting | Range | `acrylic` | `oil` | `gouache` | `watercolor` | `inkwash` |
|---|---|---|---|---|---|---|
| `support` | 12 names | `canvas` | `linen` | `cold` | `cold` | `rice` |
| `palette` | name, `a+b`, `free` | `studio` | `studio` | `box` | `box` | (one ink) |
| `size` | 0.5..2 | 1 | 1 | 1 | 1 | 1 |
| `looseness` | 0..1 | 0.5 | 0.6 | 0.35 | 0.5 | 0.7 |
| `detail` | 0.3..2 | 1 | 1 | 1 | 1 | 1 |
| `unfinished` | 0..1 | 0 | 0 | 0 | 0.3 | 0.4 |
| `key` | 0..1 | 0.6 | 0.7 | 0.8 | 0.85 | 0.9 |
| `contrast` | 0.6..1.5 | 1 | 1.12 | 1 | 1 | 1.1 |
| `sat` | 0..1.6 | 1.1 | 1.1 | 1.15 | 1.25 | 0 |
| `split` | 0..1.5 | 0.6 | 0.6 | 0.6 | 0.35 | 0 |
| `colors` | 0, 3..24 | 0 | 0 | 0 | - | - |

Own settings:

| Setting | Media | Range | Default | Effect |
|---|---|---|---|---|
| `ground` | acrylic, oil, gouache | colour | `#a8683c`, `#7a4a2a`, `#d9b98a` | Tone laid on the support first; shows between the strokes |
| `groundK` | same | 0..1 | 1 | Opacity of the ground |
| `sketch` | all | 0..1 | 0.8, 0.4, 0.6, 0.7, 0 | Drawing under the paint |
| `sketchColor` | all | colour | brown; grey pencil (watercolour) | Colour of that drawing |
| `paletteK` | acrylic, oil, gouache | 0..1 | 0.85 | How strictly the palette is kept |
| `dry` | same | 0..2 | 1 | Dry brush: 0 = full strokes, 2 = broken ones |
| `relief` | same | 0..2.5 | 1 | Height of the paint in the side light |
| `body` | same | 0..2 | 1 | Thickness of the strokes themselves |
| `gloss` | acrylic, oil | 0..3 | 1 | Varnish: reflections on the ridges |
| `dark` | oil | 0..2 | 1 | Depth of the darks; they open by themselves outdoors in daylight |
| `wet` | acrylic, oil, gouache | 0..1.8 | 1 | How much a stroke drags the paint under it |
| `wet` | watercolour, ink wash | 0..1.5 | 1 | Share of soft, wet-in-wet edges |
| `pool` | watercolour, ink wash | 0..2 | 1, 0.6 | Pigment gathered at the dry edges |
| `grain` | same | 0..2 | 1 | Granulation in the hollows of the paper |
| `blooms` | same | 0..2 | 1 | Backruns: in the sky, indoors beside the subject |
| `strength` | same | 0.5..1.6 | 1 | Amount of pigment |
| `ink` | ink wash | colour | `#1b1d24` | Colour of the ink (`#4a2c1a` = sepia) |
| `line` | ink wash | 0..2 | 1 | Width of the brush lines (0 = washes only) |

`gouache` paints a calm sky (level strokes, close colours) and lights that keep a tint. Water at the left and right sides of
the picture takes the colour of the water further in: the scene has no reflection there.

## Cut out (`--transparent`)

- `acrylic`, `oil`, `gouache`: the paint goes a few pixels over the contour, unevenly, and never further.
- `watercolor`, `inkwash`: cut at the contour, no sheet around; pale washes stay partly transparent.
- Specks alone in the empty sky (sparks, stars) are left out, unless the focus is on them; a moon stays whole.

## Cost

Seconds per picture at 1600x900, scene included, laptop RTX 3050 (`--gpu`, level `high`), three scenes (gouache: also `landscape`); a loaded computer can
take four times as long (the strokes are planned on the processor).

| `acrylic` | `oil` | `gouache` | `watercolor` | `inkwash` |
|---|---|---|---|---|
| 7 - 10 | 9 - 13 | 6 - 15 | 8 - 10 | 5 - 9 |

## Settings that go well together

- Quick acrylic study: `--medium acrylic --set looseness=0.9,size=1.4,unfinished=0.4`
- Portrait in four pigments: `--medium oil --set palette=zorn,ground=#6b4a35`
- Book page: `--medium gouache --set colors=9,looseness=0.2,support=smooth`
- Travel notebook: `--medium watercolor --set unfinished=0.6,sketch=1,support=rough`
- Sepia mountains: `--medium inkwash --set ink=#4a2c1a,unfinished=0.6`
- The painting being made (frames): `--medium oil --set progress=u --frames 24 --gif`

## How each one is painted

- Opaque (`paintOpaque`): toned ground, drawing, then layers of strokes from 130 px down to 7 px (at 1080 px). A layer only
  corrects what the canvas still gets wrong, more strictly near the focus: the backdrop stays large.
  Ridges and shores are never crossed, water is painted with level strokes,
  far land and narrow bands with a smaller brush; the paint runs over the sides of the picture. Acrylic: flat loaded
  strokes with dry ends, the weave catching the paint. Oil: strokes dragged through the paint under them, the subject blended
  wet into wet, thin darks, thick paint kept for the lights. Gouache: shapes evened and cut in flat values, almost no relief.
- Transparent (`paintWash`): the light is the bare sheet. Four or five washes from pale to dark, each with its own edge, pigment
  gathered where it dried; what lies beyond the subject is wet and melted; highlights spared; small darks last. Ink wash: one
  ink, graded washes that bleed in rice paper, paper left bare round the subject, then a dozen brush strokes that land full and
  run dry, only where a shape ends. The subject comes from `P.subject` / `P.focal`: set it. The ground is one
  calm wash, two with a clear step when it has two colours (road and verge); the subject's shadow sets it down.
