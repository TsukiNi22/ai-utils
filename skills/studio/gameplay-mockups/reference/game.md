# A game, or a set of screenshots

Read this when the kind is *game screenshots* (or the concept art and model sheets of a game). Building and lighting the
scenes: [craft.md](craft.md).

## Questions of a game
After the kind and the style (`SKILL.md`). Skip what the request, a GDD or an earlier run already answers; options
**specific to this game**, concrete and vivid ("A towed net that grows behind you", not "Inventory").

**The core**
- **Camera / view**, only when the style leaves it open (isometric, side and top-down fix it): first person, third person,
  isometric, side (2D), top-down. It can change in a vehicle or in build mode.
- **Main loop**: what the player does minute by minute; **goal** and what moves the player forward.
- **Tone**: humour, serious, cozy, tense...

**The systems** (one call, two when the idea is rich), only those that apply:
- what is harvested, fought, broken or built, and in how many steps; tools and weapons, their progression;
- resources; building and automation (machines, chains, grid or free placement); vehicles and mounts;
- progression: shop, tree, levels, ranks; solo or multiplayer;
- dangers and constraints: is there health, damage? What blocks the player?

**The look of the set**: palette and mood (bright, pastel, dark and contrasted, desaturated, or per zone), light (day,
sunset, night, space), HUD (`flat`, `scifi`, `cartoon`, `fantasy`, `pixel`, with ASCII previews of the layout).

Free text and notes often hold whole mechanics: take them as they are into the scenes and the brief. With "no health",
no health bar at all in the screenshots.

## The list of scenes
About ten, unless asked otherwise. It covers:
- the main action (2 scenes), each big system, a danger or a constraint;
- the hub, shop or progression menu; the build or management mode; the vehicles, if any;
- the late game or the automation; a wide mood shot.

Show it in the preview of a single-choice question: "This list works for me (Recommended)" / "I want to change it".

## Starting points
| Genre | Scene (file) |
|---|---|
| First person in space, matte low-poly | `espace` (`scenes_example.js`) |
| Third person, toon forest | `foret` (`scenes_example.js`) |
| Isometric pixel, side view, top-down | `iso`, `side`, `top` (`scenes_example.js`) |
| Realistic sci-fi hall | `real` (`scenes_example.js`) |
| Fight, camp at night, magic | `battle`, `campfire`, `magic` (`scenes_example.js`) |
| Cast of characters, turnaround | `concept`, `turn` (`scenes_example.js`) |
| FPS, RPG village, RTS, racing, space shooter, survival horror, city builder | `fps`, `village`, `strategy`, `racing`, `shooter`, `horror`, `citybuilder` (`scenes_gallery.js`) |

## Consistency of the set
- The same HUD numbers progressing from one scene to the next (credits, rank, level); the same names and palette everywhere.
- A game screenshot carries the HUD. Concept art and model sheets have no HUD and no labels: the information (parts, flows,
  numbers, states) goes in a readable schematic next to the image (an SVG), never over a render.
- HUD text in the person's language, with its accents.

## Views and screens of a game
- **First person**: `fpArm` with `scale` 0.6 to 0.75; the default fist `[0.3, -0.33, -0.6]` and forearm `[0.5, -0.55, 0.62]`
  show the sleeve crossing the lower right corner. The tool must not cover the centre of the screen. A crosshair and the
  card of the target make the image believable.
- **Build modes**: `gridLines` for the grid, `ghost(S, () => model(S))` for the cyan ghost, machine cards in the HUD.
- **Menus** (shop, progression): a simple blurred room, `P.grade.blurAll` 8 to 10, then `hudDim()` and big HTML panels.
- **Labels**: `hudTag(r.project(point), text)`, 5 at most per image, never overlapping. Raise the point if needed.
- **HUD in HTML**: no double quotes inside a `style="..."` attribute (`font-family:DejaVu Sans Mono,monospace`); shared
  styles in one `<style>` string with classes.
