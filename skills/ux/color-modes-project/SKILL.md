---
name: color-modes-project
description: Add visual modes to any project, not only websites (desktop, terminal, mobile, CLI) - light / dark / follow system, on request high contrast, sepia, accent or several palettes - asked first via interactive questions (modes, default, where switch lives, palette) - built on semantic colour tokens not hard-coded colours, system scheme followed live (Qt 6.5+, GTK portal, Windows, macOS, Android, iOS, Electron, terminals), choice persisted & switched w/o restart, WCAG contrast checked per mode, icons / charts / highlighting / focus adapted, screenshots per mode. Use whenever user wants dark mode, light / dark switch, themes, high contrast, palettes - "add a dark mode", "mode sombre / clair", "theme sombre", "ajoute un dark mode"; for website or web app use color-modes-website (builds on this one).
metadata:
  summary: 'Light / dark / system (and high contrast, sepia, palettes, an accent) for any project: the modes asked, semantic colour tokens, WCAG contrast checked in each mode, the system scheme followed live (Qt, GTK portal, Windows, macOS, Android, iOS, terminals), persisted and switched without restart, icons / charts / highlighting adapted.'
---

# theming - light / dark and other visual modes

**Request w/ skill:** text after `/color-modes-project` if any. Website / web app -> load `color-modes-website` too.

## 1. Ask (skill `interactive-questions`, one round)
- **Modes** (multi choice + Other): light, dark, **follow system** (recommended default), high contrast, sepia / warm, dimmed, custom accent colour, several named palettes (Nord, Solarized...).
- **Default** (system recommended), **where switch lives** (settings, toolbar / header button, shortcut, CLI flag / env var / config key), brand palette to start from (or derive one: `previews` of palettes in popup).

## 2. Tokens first
- Replace every hard-coded colour w/ **semantic tokens**: `bg`, `surface` (cards, panels), `surface-2`, `text`, `muted`, `border`, `accent` + `on-accent`, `ok` / `warn` / `error` / `info` (+ their soft bgs), `focus`, `selection`, `shadow`, `link`, `code-bg`; components use only tokens. One value table per mode, in one place (style sheet, theme file, palette struct, `themes/*.toml`...).
- **Dark mode != inverted light**: dark grey surfaces (not pure #000 except OLED "black" mode), lighter surfaces for elevation instead of shadows, desaturated accents, text not pure white on large areas (~#e8e8e8).
- **Contrast in every mode** (WCAG 2.1 AA): 4.5:1 text, 3:1 large text & UI parts (field borders, icons, focus ring); high-contrast mode reaching 7:1. Check every token pair w/ script (WCAG relative luminance), not by eye; status not by colour alone (+ icon / word).

## 3. Follow the system, switch live, remember
- Toolkit signal: Qt 6.5+ `QGuiApplication::styleHints()->colorScheme()` + `colorSchemeChanged` (palette or style sheet rebuilt), GTK `gtk-application-prefer-dark-theme` / XDG portal `org.freedesktop.appearance color-scheme`, Windows `AppsUseLightTheme`, macOS `NSAppearance`, Android `Theme.Material3.DayNight` + `values-night`, iOS `traitCollection.userInterfaceStyle`, Flutter `ThemeMode.system`, Electron `nativeTheme`.
- **Terminals** (ftxui, curses, CLI colours): query bg w/ OSC 11 when terminal answers, else `COLORFGBG`, else setting; colours from 16 ANSI (user's terminal theme) or true colour palettes per mode; respect `NO_COLOR` / `--color=never` & non-TTY output.
- Setting: `system | light | dark | <others>`, **persisted** (config file / preferences), applied **w/o restart**, same for every app window; CLI flag / env var for one run when fits project.

## 4. Everything follows
- Icons: monochrome SVG drawn w/ text / accent token (or 2 variants); images & logos w/ transparent bg or variant per mode; doc screenshots per mode when they matter.
- Charts & graphs: palette per mode w/ same contrast checks; syntax highlighting: theme per mode; terminal / code views, scrollbars, selection, tooltips, menus, dialogs, splash screens, notifications.
- Mode transitions short or none (reduced motion respected).

## 5. Check
- Screenshots of main screens in **each mode** (offscreen / headless when possible) looked at, contrast script passing, live switching works, system change followed, saved choice restored at start.
- Recap: modes added, where tokens are, how to add palette, setting / flag names.
