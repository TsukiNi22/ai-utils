---
name: setup-studio
description: Set up creative studio of user's computer - scans tools there for audio (music, sound effects, voice), image, video, 3D (modeling, CAD) and simulation / VFX / rendering (programs, flatpaks, Python packages, MCP servers, connectors, GPU), asks what to cover and whether work is commercial, searches online for free tools w/o subscription for what is missing (license and commercial use checked) and installs accepted ones, then generates a /studio router and one studio-audio / image / video / 3d / vfx skill saying which installed tool to use per task, how (MCP, command line, GUI) and why - in ~/.claude/skills or as a claude.ai skill; run again it refreshes them. Use whenever user wants to set up, scan or refresh their creative / media tools or MCP servers: "set up my studio", "scan my creative tools", "setup le studio", "trouve des outils gratuits pour la video", "refresh le studio", or /setup-studio.
metadata:
  summary: 'Scans the creative tools of the computer (audio, image, video, 3D, simulation / VFX / rendering: programs, flatpaks, Python packages, MCP servers, claude.ai connectors, GPU), asks what to cover and whether the work is commercial, finds free tools without subscription for what is missing (license checked, MCP servers too) and installs the accepted ones, then generates a `/studio` router and one `studio-<domain>` skill per domain (which tool for each task, where, how, why, commands, licenses) in `~/.claude/skills` or as a claude.ai personal skill; run again to refresh.'
---

# Setup studio: the creative tools of this computer, as skills

`SKILL_DIR` = dir of this file. Like `setup-writing-style`, skill **builds other skills**: finds what computer has for creative work, fills gaps w/ free tools user accepts, then writes `/studio` router + 1 skill/domain saying per task **which tool, where, how, why**.

|Domain|Generated skill|Roles (`reference/catalog.json`)|
|Audio: music, sfx, voice|`studio-audio`|edit, compose, synth, sfx, process, stems, voice, transcribe, generate, assets|
|Image: 2D, retouching, painting, vector, generation|`studio-image`|edit, paint, vector, photo, batch, optimize, generate, upscale, cutout, vectorize, assets|
|Video: editing, effects, motion, generation|`studio-video`|edit, cli, compositing, motion, record, subtitles, transcode, generate, download|
|3D: modeling, CAD, texturing|`studio-3d`|model, cad, mesh, texture, lowpoly, generate, realtime, assets|
|Simulation, VFX, rendering|`studio-vfx`|sim, render, compositing, cfd, physics, realtime|

`assets/` = studio look, copied into generated output: logo (`assets/logo.svg` flat any size, `assets/logo.png`, `assets/logo-3d.png` rendered in Blender: glass prism splitting ray into 5 domains under clapper) in router; 1 icon/domain (`assets/icons/<domain>.svg` / `.png`) as `assets/icon.svg` of each domain skill (all in combined claude.ai skill).

Catalog lists ~70 free tools w/ roles, detection, license, **commercial use** (yes / conditions / no), install cmds, known MCP servers, GPU needs, ready cmds. Starting point, not limit.

## 0. Where it runs
- **Claude Code on user's computer** (shell there): everything below. Work files in temp folder (`WORK=$(\mktemp -d)`, or job's tmp folder).
- **claude.ai / no shell on user's computer**: sandbox != their computer, never scan it. Ask what they have per domain (step 2, options from catalog) + use session connectors; then `inventory.py --declare <ids> --connectors <names>` makes inventory (its hardware lines = sandbox's: ask GPU, put in notes) & step 6 saves 1 combined skill.
- `$HOME/.claude/skills/studio/reference/state.json` exists -> **refresh** (step 7).

## 1. Scan
```bash
\python3 SKILL_DIR/scripts/inventory.py --json "$WORK/inventory.json" --connectors <Name,Name>
\claude mcp list                     # also the MCP servers of plugins, and whether each one answers
```
- `--connectors`: claude.ai connectors of this session, read from tool list (`mcp__claude_ai_<Name>__*`).
- Summary gives per domain what found + **roles nothing free covers**; JSON has paths, versions, flatpaks, MCP servers (never their env or tokens), GPU / VRAM, RAM, free disk, installers.
- MCP server or program unknown to catalog but looks creative: note for step 2 (its domain).

## 2. Ask (`interactive-questions`; `clarify` for real doubts, `ideation` when the user wants proposals)
Never ask what scan answered. Round 1, 1 popup:
1. **Domains** to cover (multi, all 5 recommended).
2. **Commercial use**: `Oui, travail commercial` (tools marked *no* left out) · `Non, usage perso` · `Selon le projet` (asked each time, commercial-safe tools first). Saved as `commercial`: `yes` / `no` / `ask`.
3. **Installs allowed** (multi): system packages (root, user's way: `SUDO_ASKPASS=... sudo -A dnf ...`), Flatpak (`--user`, no root), Python tools (`\uv tool install`, isolated), MCP servers, AI models (big downloads), none.
4. **Local AI generation**: show what GPU allows (VRAM: 4 GB = SD 1.5 / SDXL w/ offloading, Whisper small, no local video; 8 GB = FLUX, Stable Audio Open; 12 GB+ = video models) - yes / no / only light ones.

Round 2, only where it matters: several installed tools for same role & choice changes work (2 video editors, 2 DAWs): which first (`prefer`, ex: `video.edit = kdenlive`). Unknown MCP server: its domain.

## 3. Fill the gaps (online search)
Per chosen domain & each missing role (+ roles covered only by connector spending credits):
- Start from catalog candidates (free, commercial-compatible when needed, fit GPU & free disk).
- **Search online** (WebSearch) for better/newer free options: `best free open source <role> linux <year>`, `<tool> license commercial use`, `<tool> MCP server`. Keep tool only when checked **at its source** (official site, repo `LICENSE`): free, **no subscription** (freemium / credits stated as such, never proposed as main choice), installable on this system (dnf / Flatpak / pip / AppImage), released in last 2 years. MCP server: its repo read (license, activity, what it runs, local only, no paid API key unless user wants).
- Present per domain in QCM (multi): label = name, description = what for, license, **commercial yes / no / conditions**, install method + size, GPU; recommended first; `Rien pour ce domaine`. Refused -> `declined` (not re-proposed at next refresh unless user asks).

## 4. Install (only what was accepted)
- Packaged in distro: dnf (root, user's way); else `\flatpak install --user -y flathub <id>`; Python tools `\uv tool install <pkg>`; models in folder user names, size stated first. Check each name before (`\dnf info`, `\flatpak remote-info flathub <id>`), never `\curl | sh` from unknown site.
- MCP server: `\claude mcp add -s user <name> -- <command>` (or `--transport http <name> <url>`), then `\claude mcp list` until it answers; + its own steps (ex: `blender-mcp` needs its `addon.py` installed in Blender & *Connect* clicked). Works next session.
- After each install: its `--version` or smoke run; failure reported as is, never hidden. Then rescan (`inventory.py --json`).

## 5. Choices
Write `$WORK/choices.json` from answers:
```json
{"commercial": "yes", "domains": ["audio", "image", "video", "3d", "vfx"],
 "prefer": {"video.edit": "kdenlive"}, "skip": [], "declined": ["houdini-apprentice"],
 "mcp": {"my-daw": "ardour", "other-server": "domain:audio"},
 "howto": {"kdenlive": "MCP kdenlive: open_project, add_clip, render ... (read with ToolSearch)"},
 "extra": [{"id": "x", "name": "X", "kind": "cli", "domains": {"audio": ["sfx"]}, "where": ["bin:/usr/bin/x"],
            "license": "MIT", "commercial": "yes", "why": "...", "recipes": [["what", "command"]]}],
 "notes": {"audio": "- a first note of the user"}}
```
`howto` = what scan can't know (real tools of MCP server: load w/ ToolSearch, name main ones); `extra` = tool found online & installed, not in catalog (license checked).

## 6. Generate and save
```bash
\python3 SKILL_DIR/scripts/generate.py --inventory "$WORK/inventory.json" --choices "$WORK/choices.json"
```
Writes `$HOME/.claude/skills/studio` (router `/studio`, its `state.json` for refresh) + `studio-<domain>` per domain, from `templates/router.md` & `templates/domain.md`. Never overwrites skill it didn't generate (`--force` only after asking), keeps notes between `studio:keep` markers, removes generated domains user dropped; `--dry-run` shows what it would write. Then **read every generated file** & fix what scan couldn't know (wrong pick, tool used differently here): change `choices.json` & regenerate rather than hand-edit.

Save like `setup-writing-style`, per what session has:
1. **Claude Code**: files above, nothing else (new skills listed from next session at latest).
2. **claude.ai w/ `save_skill` tool**: `generate.py --single --out "$WORK/single"` (1 skill `studio` w/ every domain), then `save_skill` w/ `name: "studio"`, its description + body (all below frontmatter); `overwrite: true` only when `studio` skill already listed (exact name). 1 skill: spares quota.
3. **claude.ai / Cowork w/o it**: `generate.py --single --zip "$WORK/zip"` & give `studio.zip` to upload (Customize > Skills > Upload); also from Claude Code when user wants same studio on claude.ai (programs then run on their computer, connectors in claude.ai). `state.json` never put in zip.

## 7. Refresh (run again)
```bash
\python3 SKILL_DIR/scripts/inventory.py --json "$WORK/inventory.json" --connectors <Name,Name> \
    --compare "$HOME/.claude/skills/studio/reference/state.json"
```
Start from `choices` of `state.json`: ask only about changes (tools added/removed, new missing roles, domain to add); `declined` stays declined. Then step 6 again (notes kept).

## 8. Report
In user's language, short: per domain tools used (MCP / command line / GUI), what installed now, what still missing or declined, licenses limiting commercial use, where skills are (or save still pending), how to use: `/studio <request>` or just the request (domain skills self-load).

## Rules
- Nothing installed, no MCP server added, no model downloaded w/o a yes; nothing paid/subscription proposed as solution (only mentioned when nothing free exists).
- License never guessed: unknown = `check`, told to user.
- No secret in files: MCP env, headers & URL queries never read into them.
- Generated skills describe this computer only: never committed to a repo.
