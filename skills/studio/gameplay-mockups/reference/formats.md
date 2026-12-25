# Output kinds: banner, picture, logo, icon, key art, poster, wallpaper, asset

Kinds and their names: `banner`, `picture`, `logo`, `icon`, `keyart`, `poster`, `wallpaper`, `asset`. Every kind but the
logo is a format of `templates/formats.js`, run on any scene with any look or medium:

```sh
python3 scripts/shoot.py <game> landscape --format banner_github,keyart --gpu   # one image per format
python3 scripts/shoot.py <game> landscape --format banner_youtube --safe        # draws the safe zones
```

`formats.js` goes into the game folder next to `engine.js` (rules of `reference/engine_contract.md`). The file is
named `scene_..._format.png`.

A copied game folder works alone: put every `templates/*.js`, `templates/render.html` and the scripts in it, flat.
`logo.py` and `check_export.py` read the templates in `../templates/` first, then beside themselves.

## Sizes

Checked: 2026-12-24. "Official" = read on the page of the platform that day. "Convention" = no official figure, common
practice: verify before relying on it.

| Format | Size | Safe zone | Status, source |
|---|---|---|---|
| `banner_github` | 1280x640 | 40 px border | size official (min 640x320) [1]; border convention |
| `banner_readme` | 1280x320 | 5 % margin | convention |
| `banner_discord` | 960x540 | 6 % margin | size official (server banner) [2]; margin convention |
| `banner_youtube` | 2560x1440 | 1235x338 at 2048x1152, centred | official [3] |
| `banner_x` | 1500x500 | about 60 px top and bottom | official [4]; avatar corner approximate |
| `banner_steam_header` | 920x430 | - | size official (header capsule, library header) [5] [6] |
| `banner_steam_small` | 462x174 | - | official [5] |
| `banner_steam_main` | 1232x706 | - | official [5] |
| `banner_steam_vertical` | 748x896 | - | official [5] |
| `banner_steam_capsule` | 600x900 | - | official (library capsule) [6] |
| `banner_steam_hero` | 3840x1240 | 860x380, centred, no text | official [6] |
| `banner_itch` | 630x500 | - | official (min 315x250) [7] |
| `picture` | 1920x1080 | - | convention |
| `picture_square` | 2048x2048 | - | convention |
| `picture_tall` | 1440x2560 | - | convention |
| `icon_app` | 1024x1024 | centre 80 % (maskable) | size convention; safe circle of W3C manifest [8] |
| `icon_play` | 512x512 | 10 % margin | size official (32-bit PNG) [9]; margin convention |
| `keyart` | 3840x2160 | 5 % | convention |
| `keyart_cover` | 1600x2400 | 5 % | convention |
| `poster` | 2400x3600 | 4 % | 24x36 in at 100 dpi |
| `poster_a3` | 3508x4961 | 3.4 % (10 mm) | A3 at 300 dpi |
| `wallpaper_desktop` | 2560x1440 | bottom 5 % (taskbar) | convention |
| `wallpaper_4k` | 3840x2160 | bottom 5 % | convention |
| `wallpaper_ultrawide` | 3440x1440 | centre 16:9 | convention |
| `wallpaper_phone` | 1290x2796 | clock on top, dock at the bottom | convention |
| `asset` | 1024x1024 | 5 %, transparent | convention |

Sources:
1. https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/customizing-your-repositorys-social-media-preview
2. https://support.discord.com/hc/en-us/articles/360028716472-Server-Banners
3. https://support.google.com/youtube/answer/10456525
4. https://help.x.com/en/managing-your-account/common-issues-when-uploading-profile-photo
5. https://partner.steamgames.com/doc/store/assets/standard
6. https://partner.steamgames.com/doc/store/assets/libraryassets
7. https://itch.io/docs/creators/getting-started
8. https://www.w3.org/TR/appmanifest/#icon-masks
9. https://developer.android.com/distribute/google-play/resources/icon-design-specifications

## Composition

The camera is not cropped: it keeps its position, zooms and turns so that the focal point of the scene lands on the
chosen spot and the subject takes the chosen share of the frame. The data comes from the scene:

```js
return {S, P, name, subject:{at:[x,y,z], r}, focal:{at:[x,y,z], r}};
```

A scene without them keeps its camera. A scene may override one format:

```js
return {..., compose:{banner_github:{at:[0.3,0.5], fill:0.6, title:{box:[0.55,0.2,0.4,0.6], lockup:'stacked', align:'left', scrim:null}}}};
```

| Setting | Meaning |
|---|---|
| `at` | Where the focal point goes (fractions from the top left). |
| `fill` | Diameter of the subject / shorter side of the picture. |
| `zoom` | `[min, max]` of the field of view against the one of the scene. |
| `aim` | `subject`, `focal`, or both mixed (default). |
| `title` | `box`, `lockup` (`horizontal`, `stacked`, `wordmark`, `name`: the wordmark without tagline, `icon`), `align`, `scrim` (`left`, `top`, `bottom`), `glow` (`'r,g,b'`: light behind a brighter title). |

The title is `window.BRAND`: append `brand.js` (written by `logo.py`) to `game.js`. No `BRAND`: no title.
`BRAND.theme = 'light'` shades the picture light and writes the dark lockup. A `brand.js` of a rendered style (not `flat`)
also holds `BRAND.art`, the horizontal, stacked and wordmark pictures: titles are then drawn with them, so a banner carries the
forged logo by appending that `brand.js` instead of the flat one.

## Title and medium

A rendered logo with dim letters (`forged`) on a dark background gets a warm glow and brighter letters by default. The
Steam capsules write the `wordmark`, `banner_steam_small` the `name` alone across its width; the titles of `banner_x`
and `banner_youtube` fill their safe zone, the subject framed under them.

On any format, a tagline whose letters would be under 10 px at the size of the image is dropped.

A title is drawn after the medium, so it stays sharp. Pick the logo that belongs to the medium, with these settings
appended to `game.js` after `brand.js`:

| Medium | Logo | Settings |
|---|---|---|
| none (3D render) | `forged`, `3d` | - |
| `oil`, `acrylic`, `gouache` | `painted` | - |
| media of `media_draw.js` | `drawn` | - |
| `watercolor`, `inkwash` | `flat` | `BRAND.theme='light'; BRAND.shadow=false;` |
| `linocut`, `screenprint`, `riso` | `flat` | `BRAND.theme='light'; BRAND.panel='#f3ecdc';` |

`BRAND.shadow=false` removes the soft shadow of the lettering. `BRAND.panel` is a flat paper block with an ink rule in
place of the soft shade. Wallpapers carry no title.

```sh
python3 scripts/shoot.py <game> creature --format poster --medium linocut --gpu
```

A model alone for `asset` or `icon_app`:

```js
SCENES.lantern = assetScene(S => S.box(1, 1.4, 1, {c:'#c98b3a', m:0.8}), {at:[0,0,0], r:1});
```

## Logo

```sh
python3 scripts/logo.py --name Kindrovar --tagline "tales of the last forge" --emblem forge --style flat --out logo
```

| Option | Values |
|---|---|
| `--style` | `flat` (SVG + PNG), `forged` (engraved metal: bevels, chasing, worn edges, embers in the cuts), `3d` (tarnished metal solid: gold bevel, chased groove, engine), `painted` (flat shape modelled in the engine, then the `oil` medium of `media.js`: visible brush strokes), `drawn` (engraving: washes, contour and cross hatching, inked thickness) |
| `--emblem` | `forge`, `peak`, `shard`, `orbit`, `bolt`, `leaf`, `wave`, `crown`, or your logo file (`.png` `.jpg` `.webp` `.svg`) |
| `--font`, `--sub-font` | `anton`, `montserrat`, `playfair`, `comfortaa`, `inter`, `mono`, or your font file (`.ttf` `.otf` `.woff` `.woff2`) |
| `--colors` | primary,secondary; `--ink` / `--paper`: title on light / dark |
| `--tagline`, `--sub-font`, `--no-caps` | second line, its font, keep the case of `--name` |
| `--out` | output folder (required) |
| `--track`, `--slant`, `--cut` | lettering: spacing, lean, slice through the letters (0 = none; default 0.075 with `--emblem forge`, else 0) |
| `--only` | layouts to make (`horizontal,stacked,...`) |
| `--width`, `--seed`, `--gpu` | PNG width, strokes of painted / wobble of drawn, `3d` and `painted` on the graphics card |

Files: `horizontal`, `stacked`, `wordmark`, `icon`, each `_light`, `_dark` (flat also `_black`, `_white`: one colour),
`icon_1024` to `icon_16` (always flat: the only ones readable that small) and `brand.js`. With `--cut`, the `forge` emblem carries the same slanted slit as the lettering. All transparent; "on light" and
"on dark" name the background the colours are made for. Names are invented: no existing brand.

Fonts are installed system fonts under the SIL Open Font License 1.1 (free for commercial use, outlines in a logo
allowed); the SVG holds paths, no font. A new font needs an entry in `FONTS` with its licence.

## Dependencies

| Dependency | Needed by | Without it |
|---|---|---|
| Playwright + Chromium | `shoot.py`, `logo.py` (every style) | required: nothing is rendered |
| `fontTools` (Python) | `logo.py` | required: no lettering, no logo |
| `fc-match` (fontconfig) and the fonts `anton`, `montserrat` | `logo.py` | required: stops on a missing font |
| Pillow (Python) | `check_export.py` | optional: empty or fully opaque cut-outs go unnoticed |

## Check

```sh
python3 scripts/check_export.py <out folder>   # sizes by format name, alpha, SVG validity, icon sizes
```
