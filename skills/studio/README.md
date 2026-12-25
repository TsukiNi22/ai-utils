# Studio skills

<img src="setup-studio/assets/logo-3d.png" alt="studio" width="160">

Creative work with the tools of the computer: `setup-studio` scans what is installed for audio, image, video, 3D and
simulation / VFX / rendering (programs, flatpaks, Python packages, MCP servers, claude.ai connectors, GPU), fills the
gaps with free tools the user accepts, then **generates** the skills that use them. Those generated skills describe
one computer, so they live in `~/.claude/skills` (or as a claude.ai personal skill), never in this repository.
`gameplay-mockups` (by [MaxPeix](https://github.com/MaxPeix)): a game idea (or a product, a place, a landscape, a map) as ~10
fake screenshots or renders - real 3D built in code with realistic light, sky and water, procedural worlds, cities, people
and custom VFX, or a composable look (toon, anime, ink, watercolor, pixel, voxel, clay...) - plus turntables, sprite
sheets, 4k, model sheets and a brief with the licences of any outside file.
Its [gallery of examples](https://tsukini22.github.io/ai-utils/gameplay-mockups/) shows every look, projection, camera,
light, mood, HUD theme, post pass and VFX on the same scenes; the questionnaire shows them as image previews.

## Skills
<!-- generated:skills -->
| Skill | What it does | Installs with it |
|---|---|---|
| [`gameplay-mockups`](gameplay-mockups/SKILL.md) | Images of any idea from real 3D scenes built in code: fake gameplay screenshots with a HUD (~10 images and an art direction brief), pictures, banners, logos, icons, key art, posters, wallpapers, cut-out assets, turntables; realistic 3D, a composable look, or redrawn stroke by stroke in a natural medium (paint, drawing, print), after a questionnaire (with the images of its online gallery of examples) or from reference images. | [`interactive-questions`](../ai/interactive-questions/SKILL.md), [`clarify`](../ai/clarify/SKILL.md), [`ideation`](../ai/ideation/SKILL.md) |
| [`setup-studio`](setup-studio/SKILL.md) | Scans the creative tools of the computer (audio, image, video, 3D, simulation / VFX / rendering: programs, flatpaks, Python packages, MCP servers, claude.ai connectors, GPU), asks what to cover and whether the work is commercial, finds free tools without subscription for what is missing (license checked, MCP servers too) and installs the accepted ones, then generates a `/studio` router and one `studio-<domain>` skill per domain (which tool for each task, where, how, why, commands, licenses) in `~/.claude/skills` or as a claude.ai personal skill; run again to refresh. | [`interactive-questions`](../ai/interactive-questions/SKILL.md), [`clarify`](../ai/clarify/SKILL.md), [`better-clarify`](../ai/better-clarify/SKILL.md), [`ideation`](../ai/ideation/SKILL.md), [`better-ideation`](../ai/better-ideation/SKILL.md), [`memory-guard`](../system/memory-guard/SKILL.md), [`sliced-work`](../system/sliced-work/SKILL.md), [`gameplay-mockups`](../studio/gameplay-mockups/SKILL.md) |
| [`video-method`](video-method/SKILL.md) | Picks the method of a video shoot / production in the popup (classic 3 phases, vertical short, interview, tutorial / screen capture, documentary, trailer / gameplay, animation, AI-generated) or the user's own one restated and confirmed, then follows it step by step for the chat, writing the documents of each step (brief, script, shot list, storyboard, shooting plan, checklists) with a one-line reminder. | [`interactive-questions`](../ai/interactive-questions/SKILL.md) |
<!-- /generated:skills -->

The *Installs with it* column comes from each `requires.txt`: `./setup.sh install <skill>` installs them too.

## What it generates

| | Skill | For |
|---|---|---|
| <img src="setup-studio/assets/logo.png" alt="" width="40"> | `/studio` | router: reads a creative request and loads the domain skills it touches |
| <img src="setup-studio/assets/icons/audio.png" alt="" width="40"> | `studio-audio` | music, sound effects, voice, transcription, stems |
| <img src="setup-studio/assets/icons/image.png" alt="" width="40"> | `studio-image` | retouching, painting, vector, photo, batch, web compression, generation, upscaling |
| <img src="setup-studio/assets/icons/video.png" alt="" width="40"> | `studio-video` | editing, command-line cuts and encodes, compositing, motion graphics, subtitles, generation |
| <img src="setup-studio/assets/icons/3d.png" alt="" width="40"> | `studio-3d` | modeling, CAD, mesh processing, materials, low-poly, image-to-3D, real-time |
| <img src="setup-studio/assets/icons/vfx.png" alt="" width="40"> | `studio-vfx` | fluids / smoke / cloth / particles, rendering, compositing, CFD, physics from code |

The logo (a glass prism splitting a ray into the five domains, under a clapper) and the icons are in
[`setup-studio/assets/`](setup-studio/assets): `logo.svg` (flat), `logo.png`, `logo-3d.png` (rendered in Blender),
`icons/<domain>.svg` / `.png`; `setup-studio` copies them into the skills it generates.

Each one has a *Which tool for what* table (the installed tool chosen per task and why), how to drive each tool (MCP
server, command line headless, GUI), ready commands, license and **commercial use** of each tool, and what is still
missing with the free tool to install. The catalog behind it (`setup-studio/reference/catalog.json`) lists ~70 free
tools with their license, install commands and MCP servers.

## Examples
- */setup-studio* (first run: scan, questions, installs, generation; later runs: refresh)
- */studio add music under this video, ducked under the voice, and French subtitles*
- */studio a parametric box for 3D printing, 80 x 60 x 40 mm*
- *render the animation of scene.blend on the GPU*
- */gameplay-mockups a cozy farming game on a floating island*
- */gameplay-mockups a product shot of my perfume bottle, then a turntable GIF*

[All the categories](../README.md) · [Installation](../../INSTALL.md)
