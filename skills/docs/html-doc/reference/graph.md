# The project graph page (html-doc)

Read before changing `templates/graph.html`, `scripts/build_graph.mjs` or `scripts/build_explorer.mjs`, or to explain
what the graph page does.

## What the page does

Interactive graph drawn on a canvas by an embedded engine (no library); the panel starts with the eyebrow
"Architecture", and the categories / groups / relations are **two-column legends** (dot swatch for the nodes and the
groups, line swatch for the relations, count on the right, disabled entries faded: a readable grey text, a pale swatch, `all` / `none` buttons; a
long name wraps in its column, a very long one takes both columns, nothing is cut; hovering
an entry highlights its nodes / relations; clicking it shows / hides them, a relation toggle doesn't move the
layout): 2D (pan, zoom, drag nodes) and
3D (rotate, Shift+drag to move the target in the screen plane, drag a node to place it, zoom; spheres lit by a
light fixed in the scene, depth fog, floor grid following the camera, X/Y/Z gizmo ball resetting the angle on
click; arrow heads on the relations in both styles; bottom right switch **Realistic** (default) / **Technical** = the nodes of context-forge (3d-force-graph): 8 x 8 faceted sphere, Lambert light per pixel with
an ambient 0.8 + a directional 0.6 from the top, opacity 0.95) + cone arrows, no fog / floor,
remembered); key **F** centers and zooms the camera on the selected node, framed with its close neighbours (2D and 3D) and keeps the focus on it while you only zoom / dezoom (another move of the camera ends it); the 3D orbit pivots around the nearest nodes in front of the camera; 2D: the scroll zooms towards the mouse (or the selected node);
3D: free flight, the scroll moves the camera forward / backward towards the mouse (or the selected node), no limit;
keys (physical positions, labels read from the keyboard layout): arrows = move in the screen plane, ZQSD (WASD on
QWERTY) = move along the floor, A / E (Q / E) = height (zoom in 2D), Shift = faster; click on the axes = reset the angle, double
click on the axes or key R = reset the whole view (position, zoom, angle; R also in 2D);
limits: in 3D the camera stays in a box around the nodes (the floor is its bottom), whose walls appear as an accent
grid when the camera gets close; in 2D the view center stays near the graph and the zoom out is limited; the hover
card follows the view when it moves under a still mouse; hovering a node shows a card (kind in the node colour mixed with the
text colour, readable in both themes, with the file extension, name, path); a name is drawn on the canvas and on the boxes of the diagrams up to 48 characters (the
whole name is in the hover card and the details); slightly transparent nodes in 3D, a near plane (nodes the camera passes are
clipped like behind a WebGL camera, the camera can fly through the graph); no hint text: a **"?" button** (bottom left, key ? or H) opens a card listing the
controls of the current mode, each with a small drawing of the gesture (mouse / wheel / keys) and its description, search, presets (overview, files & includes, classes & inheritance,
classes & methods, tests, build, all), toggles per **category** (header, source, test file, class, struct,
interface, abstract, enum, function, method, test, test helper, executable, library, external), per **group**
(module folder) and per **relation** (includes, defines, member, inherits, implements, compiled-into, links,
tests, **calls**: read in the bodies of the functions / methods, resolved by name, by the type of the local variables
and of the class fields, `make_unique<T>`; the GoogleTest macros are not functions; `main()` is a node marked entry), colour by category or group, cluster by group, labels, isolate the selection, details panel with
clickable in/out relations, and an **"Animate the direction of the relations"** option (off by default) moving dots along every
relation from the source to the target.
**Diagram mode** (third button after 2D / 3D, bar at the top left of the graph): readable diagrams built from the
relations, drawn as boxes with the 2D camera:
- **Execution**: the calls from an entry point (list: `main()` first, then the uncalled functions, the biggest
  first), one level per call depth, the methods of a class grouped in a dashed box, dashed arrows back to an earlier
  level; double click a box to start from it;
- **Inheritance**: the class tree of the sources (bases on top, UML hollow triangles), wide levels wrap;
- **Flame graph**: the static call tree (width = size of the subtree, not a measured time), double click a frame
  to zoom into it, the ancestor rows below to go back.
  The boxes can be moved (a box, a dashed class group, or several selected boxes: Ctrl / Shift + click, Shift /
  Ctrl + drag on the background for an area).
  In this mode the filters of the panel (views, categories, groups, relations, graph options, "Color by": the boxes
  use the category colours) are greyed (`aria-disabled`); the search stays active (matching boxes outlined, Enter centers the first one or starts the diagram from it);
  on a narrow stage the details card starts under the bar of the views.
Every control has a **tooltip** (short description after 0.45 s of hover) and a **help card on double click** (longer
description + an animated SVG example, the names of its relations placed by `diagram()` where nothing is), defined in the `HELP` / `EX` tables of the page: when a category, relation or
option is added, add its entry there too.

## The extractor

Regex parsers, no AST, in `extractGraph()` of the template (between the `// <extractor>` markers), shared by
`build_graph.mjs` and the update of the page:

- The extractor (regex parsers, no AST) reads:

| Stack | Files | What is extracted |
|---|---|---|
| C / C++ | `.hpp .h .cpp .c...`, `CMakeLists.txt` | includes, namespaces, classes + bases, methods, functions, bodies, CMake targets (`add_subdirectory`, `foreach`, `set(SRC ...)`), linked libraries |
| Python | `.py`, `pyproject.toml`, `setup.py`, `requirements*.txt` | imports (relative / package / `src/`), classes + bases (ABC / Protocol), methods, functions, `if __name__ == "__main__"` |
| JS / TS / web | `.js .ts .jsx .tsx .vue .svelte`, `.html`, `.css .scss`, `package.json` | import / require / dynamic import (`@/` alias), classes / interfaces (extends / implements), functions / arrow functions, methods; pages (script / link / a) and stylesheets (@import, partials) |
| Java / Kotlin | `.java .kt .scala`, `pom.xml`, `build.gradle` | imports (packages), classes / interfaces / records / objects, methods, `main` |
| C# | `.cs`, `*.csproj` | `using` (namespaces of the project), classes / interfaces / records, methods, `Main` |
| Go | `.go`, `go.mod` | imports (packages of the module), structs / interfaces, functions, methods (receivers, even in another file) |
| Rust | `.rs`, `Cargo.toml` (workspaces: one package per crate) | `mod` / `use crate::` / `self::` / `super::` / sibling modules, structs / enums / traits (+ their methods), `impl` (trait for type = base, std traits ignored), functions, methods (even in another file), `Self::f()` calls, raw strings `r#"..."#` skipped, `#[test]` |
| PHP | `.php`, `composer.json` | `use` (PSR-4 paths), require / include, classes / interfaces / traits, methods |
| Ruby | `.rb`, `Gemfile`, `*.gemspec` | require / require_relative, classes (`<` base), modules, methods (`def ... end`) |
| Zig | `.zig`, `build.zig.zon` | `@import`, `const X = struct / enum / union`, functions, methods, `test "..."` blocks |
| Swift | `.swift`, `Package.swift` | imports (modules), classes / structs / protocols / actors, `extension` (methods + conformances), functions |
| Dart / Flutter | `.dart`, `pubspec.yaml` | `package:` / relative imports, classes (extends / with / implements), mixins, extensions, functions |
| Lua | `.lua`, `*.rockspec` | require, `function M.f` / `Class:method` (OOP tables, `class()` / `:extend()` / `:subclass()`), `... end` blocks |
| Julia | `.jl`, `Project.toml` | include / using, modules, structs `<:` base, abstract types, functions (long and short form) |
| Elixir | `.ex .exs`, `mix.exs` | alias / import / use, `defmodule` / `defprotocol` / `defimpl`, `def` / `defp`, `Module.fn()` calls |
| Haskell | `.hs`, `*.cabal` | imports (modules), data / newtype / class / instance, top-level functions, calls without parentheses |
| Objective-C | `.m .mm .h`, `*.podspec` | `#import`, `@interface` / `@protocol` / `@implementation`, methods, message sends `[obj msg]` |
| Shell | `.sh .bash .zsh` | `source` / `.`, functions, commands calling the functions |
| C / C++ (Meson) | `meson.build` | `executable()` / `library()`, their sources (lists and `files()`), `dependency()` |

Common to all: test files (`tests/`, `__tests__/`, `*_test.*`, `*.test.*`, `*Test.java`...) and test cases
(GoogleTest, pytest, Jest / Vitest, Go, Rust, JUnit, xUnit / NUnit, PHPUnit, RSpec / Minitest), the classes /
functions of the tests as test helpers, the **calls** (by name, `this` / `self` / receiver, the type of the local
variables and fields, constructions), one **package** per manifest folder (its files compiled into it, its
dependencies as externals, an import of a package of the repository points to it, a package with an entry point
is an executable), the externals deduplicated by name, the groups from the folders (generic ones skipped: `src`,
`lib`, `main`, `java`, `com`...). Ignored folders: `node_modules`, `dist`, `build`, `target`, `venv`, `vendor`,
`__pycache__`, `.next`, `coverage`, `bin`, `obj`, `docs`... (`extractGraph.wanted()`, shared by the script and the
update of the page). Another language: add its regexes in `extractGraph()` of the template and keep the rest.

## Graph explorer (any public repository)

`scripts/build_explorer.mjs --out graph.html` builds the graph page without embedded project: at the first visit it
asks for a public **GitHub or GitLab** repository (`owner/repo`, `github.com/...(/tree/<branch>)`,
`gitlab.com/...(/-/tree/<branch>)`, a self-hosted GitLab, or `?repo=` in the address), reads its sources from the
browser (GitHub: 3 API requests per load, raw files from `raw.githubusercontent.com`; GitLab: API v4) and builds the
graph with the same extractor. The link stays editable in the panel (Open / Update), is remembered by the browser
with the graph of each repository until **Ctrl + Shift + R** (forgets them and reloads the page, which asks again). It is published on the
`gh-pages` branch of the ai-utils repository (`graph.html` + `index.html` redirecting to it):
https://tsukini22.github.io/ai-utils/ - regenerate it after a change of the template.
- Big graphs (thousands of nodes): Barnes-Hut repulsion above 300 nodes (typed arrays; the exact loop below, same
  look), the simulation in a Web Worker above 3000 nodes (the page stays fluid while it settles), cached sphere
  sprites (rebuilt per ~1.5° of camera angle, fog baked in), and above 2000 nodes / 2500 relations: relations batched
  as hairlines (off-screen and < 3 px skipped, readable arrow heads only), tiny nodes batched per colour, 150 names
  at most; while the view or the layout moves, a light drawing (square nodes, part of the relations, no heads /
  names) and the full drawing as soon as it is still. Smaller graphs keep the exact drawing.
- Fetch of the sources: GitHub raw files 32 at a time; GitLab file list pages in parallel and the contents by batches
  of 90 files through GraphQL (~12 requests for 1000 files; the archive endpoint refuses cross-origin pages), the
  limits of the APIs waited and retried.
