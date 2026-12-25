#!/usr/bin/env python3
"""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""

 ██╗  ██╗ █████╗ ██████╗ ████████╗ █████╗ ███╗   ██╗██╗ █████╗
 ╚██╗██╔╝██╔══██╗██╔══██╗╚══██╔══╝██╔══██╗████╗  ██║██║██╔══██╗
  ╚███╔╝ ███████║██████╔╝   ██║   ███████║██╔██╗ ██║██║███████║
  ██╔██╗ ██╔══██║██╔══██╗   ██║   ██╔══██║██║╚██╗██║██║██╔══██║
 ██╔╝ ██╗██║  ██║██║  ██║   ██║   ██║  ██║██║ ╚████║██║██║  ██║
 ╚═╝  ╚═╝╚═╝  ╚═╝╚═╝  ╚═╝   ╚═╝   ╚═╝  ╚═╝╚═╝  ╚═══╝╚═╝╚═╝  ╚═╝

Edition:
##  08/12/2026 by MaxPeix

File Name:
##  gallery.py

File Description:
##  The online gallery of examples: the plan of every image (scene x look, medium or output kind, one entry per option of
##  the questionnaire), its estimate, the resumable build (shoot.py one batch at a time, nice 19, under memory-guard when
##  installed; WebP full size + JPG thumbnail + manifest.json), and on the person's side the examples of a question
##  downloaded on demand into a visible cache folder, printed as "option, page URL, image path" for the question previews.
"""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
import json # Used for dumps, loads
import os # Used for environ
import pathlib # Used for Path
import shutil # Used for which, copyfile
import subprocess # Used for run
import sys # Used for argv, exit
import time # Used for time
import typing # Used for Any
import urllib.request # Used for urlopen

GALLERY_URL = os.environ.get("GAMEPLAY_MOCKUPS_GALLERY_URL", "https://tsukini22.github.io/ai-utils/gameplay-mockups/")
SKILL_DIR = pathlib.Path(__file__).resolve().parent.parent
MEMGUARD = pathlib.Path.home() / ".claude/skills/memory-guard/scripts/memguard.py"
FULL_WIDTH, THUMB_WIDTH = 1920, 480
EST_FULL_KB, EST_MEDIUM_KB, EST_THUMB_KB = 130, 450, 32 # full size of a 3D render (measured), of a medium (guess: paper grain)
EST_SECONDS = {"still": 5, "medium": 12, "other": 30} # per image on a small graphics card, start of the browser included
LIMIT_IMAGES, LIMIT_MB = 400, 150 # over one of them, the build is asked first
USAGE = """usage: gallery.py <command> [options]
  plan [--json]                      every image of the gallery, by category, and the estimate (count, MB, time)
  build <workshop> <site> [--max N]  renders the missing images (resumable), writes <site>/img/ and manifest.json
        [--only CATEGORY]            the workshop holds the templates, game.js = game_example.js (+ the brand.js of a logo:
                                     the titles of the banners) and scenes.js = scenes_example.js + scenes_art.js +
                                     scenes_gallery.js
  fixture <site>                     placeholder images + the manifest of the whole plan, to check the site with no render
  preview <category> [--full]        the examples of a question: "option | page URL | image path" (downloaded on demand)
  fetch <id>... [--full]             downloads images of the gallery into the cache folder, prints their paths
  cache                              prints the cache folder ($GAMEPLAY_MOCKUPS_GALLERY, else Pictures/gameplay-mockups)
Categories: """

# ---------- the plan: every image of the gallery ----------

GENRES = {"debug": "Debug bench", "fps": "FPS", "village": "RPG village", "platformer": "2D platformer",
          "strategy": "RTS / strategy", "racing": "Racing", "shooter": "Space shooter", "horror": "Survival horror",
          "citybuilder": "City builder"}
SUBJECTS = {"portrait": "Portrait", "stilllife": "Still life", "landscape": "Landscape", "creature": "Creature",
            "interior": "Interior", "vehicle": "Vehicle", "emblem": "Emblem"}
LOOK_SCENES = ["debug", "village", "fps", "strategy", "racing", "horror"]
MEDIUM_SCENES = ["debug", "village", "portrait", "stilllife", "landscape", "creature"]
# what suits each medium, by subject (the table of reference/media.md): a medium in none of the lists of a subject is good on it
MEDIA_FIT = {
    "portrait": {"best": ["comic", "oil", "pastel", "colored_pencil", "stencil", "watercolor"],
                 "fine": ["pen", "ballpoint", "charcoal", "linocut", "inkwash"], "avoid": ["graphite", "marker", "riso"]},
    "object": {"best": ["comic", "linocut", "riso", "oil", "pastel", "pen", "ballpoint", "colored_pencil"],
               "fine": ["graphite", "inkwash", "stencil"], "avoid": ["marker", "charcoal", "watercolor"]},
    "landscape": {"best": ["watercolor", "graphite", "oil", "pastel", "pen", "ballpoint", "comic"],
                  "fine": ["charcoal", "colored_pencil", "linocut", "stencil", "marker", "inkwash"], "avoid": ["storybook", "riso"]},
    "creature": {"fine": ["watercolor"], "avoid": ["inkwash"]},
}
SCENE_SUBJECT = {"portrait": "portrait", "stilllife": "object", "vehicle": "object", "landscape": "landscape", "village": "landscape",
                 "creature": "creature"}
# scenes left out for another reason: the portrait is a close-up, storybook only suits a flat and simple scene
MEDIUM_SKIP = {"linocut": ["portrait"], "storybook": ["portrait", "vehicle"]}
MEDIUM_SPARE = ["interior", "emblem"]
MEDIA = {"paint": {"acrylic": "Acrylic", "oil": "Oil", "gouache": "Gouache", "watercolor": "Watercolour", "inkwash": "Ink wash"},
         "draw": {"graphite": "Graphite pencil", "charcoal": "Charcoal", "pen": "Pen and ink", "ballpoint": "Ballpoint",
                  "colored_pencil": "Coloured pencil", "pastel": "Pastel", "marker": "Marker"},
         "print": {"riso": "Risograph", "linocut": "Linocut", "screenprint": "Screen print", "stencil": "Stencil",
                   "comic": "Comic", "storybook": "Storybook", "speedpaint": "Speed painting"}}
FAMILY = {medium: family for family, media in MEDIA.items() for medium in media}
# cells of the plan of a medium (MC.plan in media*.js), 560 when absent: media of one scene and one size share a cached plan
PLAN_CELLS = {"storybook": 520, "speedpaint": 520, "colored_pencil": 600, "pen": 640, "ballpoint": 640, "charcoal": 640, "graphite": 640}
# output kind: (format, scene, label)
KINDS = {"banner": ("banner_github", "landscape", "Banner (GitHub 1280x640)"), "picture": ("picture", "interior", "Picture"),
         "icon": ("icon_app", "emblem", "App icon"), "keyart": ("keyart", "creature", "Key art"),
         "poster": ("poster", "portrait", "Poster"), "wallpaper": ("wallpaper_desktop", "landscape", "Wallpaper"),
         "asset": ("asset", "vehicle_asset", "Asset (cut-out, transparent)")}
KIND_STYLES = {"real": "Realistic 3D", "toon": "Toon", "acrylic": "Acrylic", "graphite": "Graphite pencil"}
KIND_SPARE = ("colored_pencil", "Coloured pencil") # the drawing of a kind whose subject does not suit the medium above
LOGO_STYLES = {"flat": "Flat (SVG + PNG)", "forged": "Forged metal", "3d": "3D solid", "painted": "Painted", "drawn": "Drawn"}
LOGO_EMBLEMS = {"crown": "Emblem: crown", "wave": "Emblem: wave", "orbit": "Emblem: orbit"}
LOGO_NAME = "Kindrovar" # an invented name
# a setting of the media: (medium, scene, values)
SETTINGS = {"support": ("charcoal", "landscape", ["rough", "laid", "toned", "newsprint", "kraft"]),
            "progress": ("oil", "portrait", ["0.15", "0.35", "0.55", "0.75", "1"]),
            "looseness": ("acrylic", "landscape", ["0.1", "0.5", "0.95"]), "size": ("oil", "stilllife", ["0.6", "1", "1.8"]),
            "palette": ("oil", "portrait", ["zorn", "full"])}
RENDER_LOOKS = {"real": "Realistic 3D", "flat": "Matte low-poly", "toon": "Toon", "pixel": "Pixel", "voxel": "Voxel",
                "lowfi32": "Low-fi 32-bit", "clay": "Clay", "paper": "Paper", "anime": "Anime / cel", "manga": "Manga",
                "ukiyoe": "Ukiyo-e", "blueprint": "Blueprint", "synthwave": "Synthwave", "bit16": "16-bit",
                "miniature": "Tilt-shift miniature", "noir": "Noir"}
PROJ_LOOKS = {"pixel-iso": ("iso", "Isometric pixel"), "real-iso": ("iso", "Isometric realistic"),
              "toon-iso": ("iso", "Isometric toon"), "voxel-iso": ("iso", "Isometric voxel"), "hd2d": ("hd2d", "HD-2D"),
              "side-25d": ("2.5d", "Side 2.5D toon"), "top-toon": ("top", "Top-down toon"), "map": ("top", "Map")}
PROJ_SCENES = {"proj_side": ("side", "Side (orthographic)"), "proj_top": ("top", "Top-down (orthographic)"),
               "proj_25d": ("2.5d", "2.5D (perspective side)")}
CAMERAS = {"cam_fp": "First person", "village": "Third person", "cam_iso": "Isometric", "cam_side": "Side (2D)",
           "cam_top": "Top-down"}
FUSED = {"arcade": "Arcade (isometric pixel, CRT)", "diorama": "Diorama (clay, tilt-shift)",
         "retroprint": "Retro print (flat, dither, sepia, paper)"}
LIGHTS = {"noon": "Noon", "morning": "Morning", "golden": "Golden hour", "sunset": "Sunset", "bluehour": "Blue hour",
          "night": "Night", "dawn": "Dawn", "overcast": "Overcast", "storm": "Storm", "studio": "Studio"}
MOODS = {"mood_bright": "Bright", "mood_pastel": "Pastel", "mood_dark": "Dark and contrasted",
         "mood_desaturated": "Desaturated", "grade_tealOrange": "Teal and orange", "grade_bleach": "Bleach bypass",
         "grade_noir": "Noir grade", "grade_sepia": "Sepia", "grade_warm": "Warm", "grade_cool": "Cool",
         "grade_faded": "Faded", "grade_vintage": "Vintage", "grade_night": "Night grade"}
HUDS = {"flat": "Flat", "scifi": "Sci-fi", "cartoon": "Cartoon", "fantasy": "Fantasy", "pixel": "Pixel"}
POSTS = ["radialBlur", "motionBlur", "tiltShift", "lensDirt", "halftone", "crt", "outline", "sharpen", "dither", "paper",
         "cutpaper", "ukiyoe", "blueprint", "synthwave"]
VFX = ["fire", "smoke", "explosion", "muzzle", "lightning", "laser", "shield", "magic", "trail", "rain", "snow", "sparks",
       "dust"]
QUALITY = {"draft": (["--quality", "draft"], "Draft (half size)"), "standard": (["--quality", "standard"], "Standard"),
           "high": (["--quality", "high"], "High (8 frames averaged)"), "4k": (["--4k"], "Print size (--4k)")}
SHOWCASE = {"anime": "foret", "manga": "battle", "ink": "vista", "ukiyoe": "storm", "blueprint": "product",
            "miniature": "city", "lowfi32": "horror", "noir": "horror", "paper": "preset", "synthwave": "racing",
            "clay": "campfire", "bit16": "side", "real": "real", "toon": "magic", "flat": "concept", "pixel": "espace",
            "voxel": "campfire"}
CATEGORIES = {
    "kind": ("Output kinds", "kind", "Banner, picture, icon, key art, poster, wallpaper, cut-out asset and logo, in several styles."),
    "logo": ("Logos", "kind", "The logo styles and a few emblems, on a light and on a dark ground."),
    "look": ("3D looks", "style", "Six scenes in every 3D look: the matrix to compare a look on the same scene."),
    "medium": ("Paint, drawing, print", "style", "Scenes redrawn stroke by stroke in every natural medium, each on the subjects that suit it."),
    "setting": ("Settings of the media", "style", "Support, progress, looseness, stroke size and palette of a medium."),
    "showcase": ("Look showcase", "style", "Each 3D look in the scene that suits it best."),
    "genre": ("Genre scenes", "scenes", "One scene per game genre, in its own style."),
    "subject": ("Subject scenes", "scenes", "The ready scenes of a picture, a banner or a medium, as plain 3D renders."),
    "camera": ("Camera / view", "camera", "The same village from each camera of the questionnaire."),
    "projection": ("Projection", "style", "The neutral bench in each projection: isometric, side, top-down, 2.5D, HD-2D."),
    "fused": ("Fused presets", "style", "A projection, a rendering and post passes saved under one name."),
    "light": ("Light / time of day", "light", "The light presets of the realistic style on the same village."),
    "mood": ("Palette / mood", "palette", "The moods of the questionnaire and the colour grades."),
    "hud": ("HUD themes", "hud", "The same HUD in each theme."),
    "post": ("Post passes", "style", "Each post pass alone on the village."),
    "vfx": ("VFX", "scenes", "Each effect of world.js on a dusk stage."),
    "quality": ("Quality levels", "quality", "Draft, standard, high and print size renders of the same view."),
    "outputs": ("Outputs", "quality", "Turntable GIF, sprite sheet and parallax layers."),
}

def entry(eid: str, scene: str, category: str, option: str, label: str, look: str = "", args: list[str] | None = None,
          tags: dict | None = None, kind: str = "still", medium: str = "", fmt: str = "") -> dict:
    """One image of the gallery: what to render and where it belongs in the questionnaire."""
    subject = scene.removesuffix("_asset")
    return {"id": eid, "scene": scene, "look": look, "medium": medium, "format": fmt, "args": args or [], "category": category,
            "option": option, "label": label, "question": CATEGORIES[category][1], "kind": kind,
            "tags": {"genre": subject if subject in GENRES or subject in SUBJECTS else "", "look": look, "medium": medium,
                     "family": FAMILY.get(medium, ""), "format": "", "support": "", **(tags or {})}}

def media_fit(medium: str, scene: str) -> str:
    """How a medium suits a scene: best, fine, avoid, or good when no list names it."""
    levels = MEDIA_FIT.get(SCENE_SUBJECT.get(scene, ""), {})
    return next((level for level, media in levels.items() if medium in media), "good")

def medium_scenes(medium: str) -> list[str]:
    """The scenes that show a medium: those of the matrix it suits, then others in the place of the ones it does not."""
    def suits(scene: str) -> bool:
        return media_fit(medium, scene) != "avoid" and scene not in MEDIUM_SKIP.get(medium, [])
    scenes = [scene for scene in MEDIUM_SCENES if suits(scene)]
    spare = (["vehicle"] if suits("vehicle") and media_fit(medium, "vehicle") == "best" else []) + MEDIUM_SPARE
    return scenes + spare[:len(MEDIUM_SCENES) - len(scenes)]

def media_entries() -> list[dict]:
    """The media x scenes matrix and their settings."""
    names = {medium: name for media in MEDIA.values() for medium, name in media.items()}
    out = []
    for medium, name in names.items():
        out += [entry(f"{scene}--{medium}", scene, "medium", medium, name, medium=medium) for scene in medium_scenes(medium)]
    for key, (medium, scene, values) in SETTINGS.items():
        out += [entry(f"set-{key}-{value.replace('.', '')}", scene, "setting", key, f"{names[medium]}, {key} {value}", medium=medium,
                      args=["--set", f"{key}={value}"], tags={"support": value if key == "support" else ""}) for value in values]
    return out

def kind_entries() -> list[dict]:
    """The output kinds in several styles, the logos."""
    out = []
    for kind, (fmt, scene, label) in KINDS.items():
        for style, name in KIND_STYLES.items():
            if style in FAMILY and media_fit(style, scene.removesuffix("_asset")) == "avoid":
                style, name = KIND_SPARE
            medium = style if style in FAMILY else ""
            out.append(entry(f"kind-{kind}--{style}", scene, "kind", kind, f"{label}, {name}", medium=medium, fmt=fmt,
                             look="" if medium or style == "real" else style, tags={"format": kind}))
    def logo(eid: str, category: str, option: str, label: str, style: str, emblem: str) -> dict:
        return entry(eid, "", category, option, label, kind="logo", tags={"format": "logo"},
                     args=["--name", LOGO_NAME, "--emblem", emblem, "--style", style, "--only", "horizontal"])
    out.append(logo("kind-logo", "kind", "logo", "Logo", "painted", "peak"))
    out += [logo(f"logo-{k}", "logo", k, v, k, "forge") for k, v in LOGO_STYLES.items()]
    out += [logo(f"logo-emblem-{k}", "logo", f"emblem-{k}", v, "flat", k) for k, v in LOGO_EMBLEMS.items()]
    return out

def plan() -> list[dict]:
    """Every image of the gallery, in the order of the pages."""
    out = kind_entries()
    out += [entry(f"{scene}--{look}", scene, "look", look, name, look=look) for look, name in RENDER_LOOKS.items() for scene in LOOK_SCENES]
    out += media_entries()
    out += [entry(k, k, "genre", k, v, tags={"look": "own"}) for k, v in GENRES.items()]
    out += [entry(k, k, "subject", k, v, tags={"look": "own"}) for k, v in SUBJECTS.items()]
    for look, (proj, name) in PROJ_LOOKS.items():
        out.append(entry(f"debug--{look}", "debug", "projection", look, name, look=look, tags={"projection": proj}))
    for scene, (proj, name) in PROJ_SCENES.items():
        out.append(entry(scene, scene, "projection", proj, name, tags={"projection": proj}))
    for look, scene in SHOWCASE.items():
        out.append(entry(f"show-{scene}--{look}", scene, "showcase", look, RENDER_LOOKS.get(look, "Ink"), look=look))
    for scene, name in CAMERAS.items():
        out.append(entry(f"camera-{scene}", scene, "camera", scene.removeprefix("cam_").replace("village", "tps"), name))
    out += [entry(f"fused_{k}", f"fused_{k}", "fused", k, v) for k, v in FUSED.items()]
    out += [entry(f"light_{k}", f"light_{k}", "light", k, v) for k, v in LIGHTS.items()]
    out += [entry(k, k, "mood", k.split("_", 1)[1], v) for k, v in MOODS.items()]
    out += [entry(f"hud_{k}", f"hud_{k}", "hud", k, v) for k, v in HUDS.items()]
    out += [entry(f"post_{k}", f"post_{k}", "post", k, k) for k in POSTS]
    out += [entry(f"vfx_{k}", f"vfx_{k}", "vfx", k, k) for k in VFX]
    out += [entry(f"quality-{k}", "village", "quality", k, v, args=a) for k, (a, v) in QUALITY.items()]
    out.append(entry("out-turntable", "turn", "outputs", "turntable", "Turntable GIF (24 frames)",
                     args=["--turntable", "24", "--gif"], kind="gif"))
    out.append(entry("out-sheet", "turn", "outputs", "sheet", "Sprite sheet (8 angles)",
                     args=["--turntable", "8", "--sheet", "4"], kind="sheet"))
    out.append(entry("out-layers", "side", "outputs", "layers", "Parallax layers (near, middle, far + sky)",
                     args=["--layers", "0-12,12-40,40-"], kind="layers"))
    return out

def estimate(entries: list[dict]) -> tuple[int, float, float]:
    """(images, MB, minutes) of a list of entries."""
    mb = sum(EST_THUMB_KB + (EST_MEDIUM_KB if e["medium"] else EST_FULL_KB) for e in entries) / 1024
    seconds = sum(EST_SECONDS["medium" if e["medium"] else "still" if e["kind"] == "still" and not e["args"] else "other"] for e in entries)
    return len(entries), mb, seconds / 60

# ---------- the build: one shoot.py batch at a time, then WebP + JPG + manifest ----------

def guarded(cmd: list[str]) -> list[str]:
    """cmd at the lowest priority, in a memory-limited scope when memory-guard is installed, through xcluster-run when present."""
    cmd = ["nice", "-n", "19", *cmd]
    if MEMGUARD.exists():
        cmd = [sys.executable, str(MEMGUARD), "run", "--max", "1500M", "--reserve", "1G", "--", *cmd]
    if shutil.which("xcluster-run"):
        cmd = ["xcluster-run", "--class", "gpu", "--name", "gallery", "--quiet", "--ram-mb", "1800", "--", *cmd]
    return cmd

def outputs(workshop: pathlib.Path, e: dict) -> list[pathlib.Path]:
    """The files written for an entry: shoot.py out/<scene>[_<look>][_<medium>][_<format>] + suffix, logo.py out/<id>/."""
    if e["kind"] == "logo":
        return [workshop / "out" / e["id"] / f"horizontal_{ground}.png" for ground in ("light", "dark")]
    stem = workshop / "out" / "_".join(filter(None, (e["scene"], e["look"], e["medium"], e["format"])))
    if e["kind"] == "gif":
        return [stem.with_suffix(".gif")]
    if e["kind"] == "sheet":
        return [stem.parent / (stem.name + "_sheet.png")]
    if e["kind"] == "layers":
        return [stem.parent / f"{stem.name}_layer{i}.png" for i in range(3)]
    return [stem.with_suffix(".png")]

def checkerboard(size: tuple[int, int]) -> typing.Any:
    """A grey checkerboard, the ground of a transparent image."""
    from PIL import Image, ImageDraw # pylint: disable=import-outside-toplevel
    step = max(8, size[0] // 32)
    board = Image.new("RGB", size, "#3a3d42")
    draw = ImageDraw.Draw(board)
    for y in range(0, size[1], step):
        for x in range(0, size[0], step):
            draw.rectangle((x, y, x + step, y + step), fill="#55585e" if (x + y) // step % 2 else "#44474c")
    return board

def flatten(image: typing.Any) -> typing.Any:
    """The image without transparency: over a checkerboard when it has some."""
    image = image.convert("RGBA")
    if image.getchannel("A").getextrema()[0] == 255:
        return image.convert("RGB")
    board = checkerboard(image.size)
    board.paste(image, (0, 0), image)
    return board

def logo_board(files: list[pathlib.Path], dest: pathlib.Path) -> None:
    """The logo for light grounds and the one for dark grounds, one above the other on their ground."""
    from PIL import Image # pylint: disable=import-outside-toplevel
    logos = [Image.open(f).convert("RGBA") for f in files]
    w, h = 1280, 360
    board = Image.new("RGB", (w, h * 2))
    for i, (logo, ground) in enumerate(zip(logos, ("#f2f0eb", "#16181c"))):
        logo.thumbnail((w - 160, h - 100))
        board.paste(ground, (0, i * h, w, i * h + h))
        board.paste(logo, ((w - logo.width) // 2, i * h + (h - logo.height) // 2), logo)
    board.save(dest)

def layers_board(files: list[pathlib.Path], dest: pathlib.Path) -> None:
    """The parallax layers side by side over a checkerboard (their transparency visible)."""
    from PIL import Image # pylint: disable=import-outside-toplevel
    w, h = 960, 540
    board = Image.new("RGB", (w * len(files), h))
    for i, path in enumerate(files):
        board.paste(flatten(Image.open(path).convert("RGBA").resize((w, h))), (i * w, 0))
    board.save(dest)

def publish(e: dict, files: list[pathlib.Path], site: pathlib.Path) -> dict:
    """WebP full size (the GIF kept as it is) + JPG thumbnail in <site>/img/, the urls of the entry."""
    from PIL import Image # pylint: disable=import-outside-toplevel
    full_dir, thumb_dir = site / "img/full", site / "img/thumb"
    full_dir.mkdir(parents=True, exist_ok=True)
    thumb_dir.mkdir(parents=True, exist_ok=True)
    source = files[0]
    if e["kind"] in ("layers", "logo") and len(files) > 1:
        source = files[0].parent / f"{e['id']}_board.png"
        (layers_board if e["kind"] == "layers" else logo_board)(files, source)
    image = Image.open(source)
    if e["kind"] == "gif":
        full = f"img/full/{e['id']}.gif"
        shutil.copyfile(source, site / full)
        image.seek(0)
    else:
        full = f"img/full/{e['id']}.webp"
        alpha = image.mode == "RGBA" and image.getchannel("A").getextrema()[0] < 255
        still = image if alpha else image.convert("RGB")
        keep = e["option"] == "4k" or e["kind"] in ("sheet", "layers")
        if not keep and still.width > FULL_WIDTH:
            still = still.resize((FULL_WIDTH, round(still.height * FULL_WIDTH / still.width)), Image.Resampling.LANCZOS)
        still.save(site / full, "WEBP", quality=78, method=5)
    thumb = flatten(image)
    thumb.thumbnail((THUMB_WIDTH, THUMB_WIDTH * 3))
    thumb.save(site / f"img/thumb/{e['id']}.jpg", "JPEG", quality=80, optimize=True, progressive=True)
    return {"full": full, "thumb": f"img/thumb/{e['id']}.jpg", "w": image.width, "h": image.height}

def write_manifest(site: pathlib.Path, entries: list[dict]) -> None:
    """manifest.json (and manifest.js for pages opened from file://) of the images already published."""
    done = [e for e in entries if (site / e.get("full", "-")).exists()]
    data = {"url": GALLERY_URL, "categories": {k: {"title": t, "question": q, "desc": d} for k, (t, q, d) in CATEGORIES.items()},
            "images": [{k: e[k] for k in ("id", "scene", "look", "medium", "format", "category", "option", "label", "question", "kind", "tags",
                                           "full", "thumb", "w", "h", "args")} for e in done]}
    text = json.dumps(data, indent=1)
    (site / "manifest.json").write_text(text, encoding="utf-8")
    (site / "manifest.js").write_text(f"window.GALLERY={text};\n", encoding="utf-8")

def fixture(site: pathlib.Path) -> int:
    """Every entry of the plan published as a small grey placeholder: the site, its checks and tests/test_browse.py with no render."""
    from PIL import Image # pylint: disable=import-outside-toplevel
    entries, path = plan(), site / "fixture.png"
    site.mkdir(parents=True, exist_ok=True)
    Image.new("RGB", (FULL_WIDTH // 4, FULL_WIDTH * 9 // 64), (96, 104, 112)).save(path)
    for e in entries:
        e["kind"] = "still"
        e.update(publish(e, [path], site))
    path.unlink()
    write_manifest(site, entries)
    print(f"{len(entries)} placeholder images in {site}")
    return 0

def medium_order(medium: str) -> tuple[int, int]:
    """The place of a medium in a batch: by the size of its plan, so that the cached one is not built again, graphite last."""
    return PLAN_CELLS.get(medium, 560), [*PLAN_CELLS, *(m for m in FAMILY if m not in PLAN_CELLS)].index(medium)

def render_order(entries: list[dict]) -> list[dict]:
    """The entries as they are rendered: the media by scene, then by size of plan; the others keep the order of the pages."""
    scenes = list(dict.fromkeys(e["scene"] for e in entries))
    media = iter(sorted((e for e in entries if e["medium"]), key=lambda e: (scenes.index(e["scene"]), e["format"], e["args"], medium_order(e["medium"]))))
    return [next(media) if e["medium"] else e for e in entries]

def commands(workshop: pathlib.Path, scene: str, args: list[str], group: list[dict]) -> list[list[str]]:
    """The runs of a batch: the plain render, all its looks in one, all its media in one (or the one of its logo)."""
    scripts = SKILL_DIR / "scripts"
    if group[0]["kind"] == "logo":
        return [[sys.executable, str(scripts / "logo.py"), *args, "--out", str(workshop / "out" / group[0]["id"])]]
    runs = [[]] if any(not e["look"] and not e["medium"] for e in group) else []
    for key in ("look", "medium"):
        names = sorted({e[key] for e in group if e[key]}, key=medium_order if key == "medium" else None)
        runs += [[f"--{key}", ",".join(names)]] if names else []
    return [[sys.executable, str(scripts / "shoot.py"), str(workshop), scene, "--force", *args, *run] for run in runs]

def build(workshop: pathlib.Path, site: pathlib.Path, limit: int, only: str | None) -> int:
    """Renders the entries without a published image, by batches of one scene, one format and one set of options; returns the failures."""
    old = {}
    if (site / "manifest.json").exists():
        old = {i["id"]: i for i in json.loads((site / "manifest.json").read_text(encoding="utf-8"))["images"]}
    entries = plan()
    for e in entries:
        e.update({k: old[e["id"]][k] for k in ("full", "thumb", "w", "h") if e["id"] in old})
    todo = render_order([e for e in entries if not (site / e.get("full", "-")).exists() and (not only or e["category"] == only)])[:limit or None]
    batches: dict[tuple, list[dict]] = {}
    for e in todo:
        batches.setdefault((e["id"] if e["kind"] == "logo" else e["scene"], e["format"], tuple(e["args"])), []).append(e)
    failed, start = 0, time.time()
    for (scene, fmt, args), group in batches.items():
        for cmd in commands(workshop, scene, [*(["--format", fmt] if fmt else []), *args], group):
            result = subprocess.run(guarded(cmd), capture_output=True, text=True, check=False)
            if result.returncode:
                print(f"FAIL {' '.join(cmd[2:])}: {(result.stdout + result.stderr).strip().splitlines()[-1:]}")
        used: set[pathlib.Path] = set()
        for e in group:
            files = outputs(workshop, e)
            if not all(f.exists() for f in files):
                failed += 1
                print(f"FAIL {e['id']}: no {files[0].name}")
                continue
            e.update(publish(e, files, site))
            used.update(files)
            print(f"ok {e['id']}")
        for f in used:
            f.unlink(missing_ok=True)
            shutil.rmtree(f.parent / (f.stem.removesuffix("_sheet") + "_frames"), ignore_errors=True)
        write_manifest(site, entries)
    write_manifest(site, entries)
    left = sum(1 for e in entries if not (site / e.get("full", "-")).exists())
    print(f"{len(todo) - failed}/{len(todo)} published in {time.time() - start:.0f}s, {left} left")
    return failed

# ---------- the person's side: examples downloaded on demand into a visible folder ----------

def cache_dir() -> pathlib.Path:
    """Visible cache folder (the question previews refuse hidden paths): the env override, else Pictures, else home."""
    if os.environ.get("GAMEPLAY_MOCKUPS_GALLERY"):
        return pathlib.Path(os.environ["GAMEPLAY_MOCKUPS_GALLERY"]).expanduser()
    pictures = None
    if shutil.which("xdg-user-dir"):
        pictures = subprocess.run(["xdg-user-dir", "PICTURES"], capture_output=True, text=True, check=False).stdout.strip()
    if pictures and pathlib.Path(pictures).is_dir() and pathlib.Path(pictures) != pathlib.Path.home():
        return pathlib.Path(pictures) / "gameplay-mockups"
    return pathlib.Path.home() / "gameplay-mockups-gallery"

def download(url: str, dest: pathlib.Path) -> pathlib.Path:
    """url saved to dest once (the cache), the path."""
    if not dest.exists():
        dest.parent.mkdir(parents=True, exist_ok=True)
        with urllib.request.urlopen(url, timeout=30) as response: # nosec - fixed https gallery url
            data = response.read()
        dest.write_bytes(data)
    return dest

def manifest(refresh: bool = False) -> dict:
    """The manifest of the online gallery, cached for a day."""
    path = cache_dir() / "manifest.json"
    if refresh or not path.exists() or time.time() - path.stat().st_mtime > 86400:
        path.unlink(missing_ok=True)
    return json.loads(download(GALLERY_URL + "manifest.json", path).read_text(encoding="utf-8"))

def fetch(images: list[dict], full: bool) -> list[tuple[dict, pathlib.Path]]:
    """The images saved in the cache folder, with their paths."""
    out = []
    for image in images:
        rel = image["full" if full else "thumb"]
        out.append((image, download(GALLERY_URL + rel, cache_dir() / rel)))
    return out

def preview(category: str, full: bool) -> int:
    """For each option of a question: 'option | page URL#anchor | image path' (one image per option, the first one)."""
    data = manifest()
    seen, picked = set(), []
    for image in data["images"]:
        if image["category"] == category and image["option"] not in seen:
            seen.add(image["option"])
            picked.append(image)
    if not picked:
        sys.stderr.write(f"no image in category {category!r}\n")
        return 1
    print(f"gallery: {GALLERY_URL}{category}.html")
    for image, path in fetch(picked, full):
        print(f"{image['label']} | {GALLERY_URL}{category}.html#{image['id']} | {path}")
    return 0

def main() -> int:
    args = sys.argv[1:]
    if not args or args[0] in ("-h", "--help"):
        print(USAGE + ", ".join(CATEGORIES))
        return 0
    command, rest = args[0], args[1:]
    full = "--full" in rest
    rest = [a for a in rest if a != "--full"]
    if command == "plan":
        entries = plan()
        if "--json" in rest:
            print(json.dumps(entries, indent=1))
            return 0
        for cat, (title, question, _) in CATEGORIES.items():
            n, mb, minutes = estimate([e for e in entries if e["category"] == cat])
            print(f"{cat:11} {n:4} images {mb:6.1f} MB {minutes:5.1f} min  ({title}, question: {question})")
        n, mb, minutes = estimate(entries)
        ask = " -> over the limits: ask before the build" if n > LIMIT_IMAGES or mb > LIMIT_MB else ""
        print(f"total       {n:4} images {mb:6.1f} MB {minutes:5.1f} min{ask}")
        return 0
    if command == "build" and len(rest) >= 2:
        limit = int(rest[rest.index("--max") + 1]) if "--max" in rest else 0
        only = rest[rest.index("--only") + 1] if "--only" in rest else None
        return 1 if build(pathlib.Path(rest[0]).resolve(), pathlib.Path(rest[1]).resolve(), limit, only) else 0
    if command == "fixture" and rest:
        return fixture(pathlib.Path(rest[0]).resolve())
    if command == "preview" and rest:
        return preview(rest[0], full)
    if command == "fetch" and rest:
        index = {i["id"]: i for i in manifest()["images"]}
        missing = [i for i in rest if i not in index]
        for image, path in fetch([index[i] for i in rest if i in index], full):
            print(f"{image['id']} | {GALLERY_URL}{image['category']}.html#{image['id']} | {path}")
        for i in missing:
            print(f"unknown {i}")
        return 1 if missing else 0
    if command == "cache":
        print(cache_dir())
        return 0
    sys.stderr.write(USAGE + ", ".join(CATEGORIES) + "\n")
    return 2

if __name__ == "__main__":
    sys.exit(main())
