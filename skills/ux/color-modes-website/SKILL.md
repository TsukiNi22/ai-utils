---
name: color-modes-website
description: Light/dark (& other) modes for website/web app, on top of color-modes-project (modes asked via interactive questions, semantic tokens, WCAG contrast) - CSS custom properties per mode, prefers-color-scheme w/ system/light/dark switch on data-theme, no flash of wrong theme (inline head script), choice in localStorage, color-scheme & theme-color, light-dark(), images/SVG/charts/embeds/emails adapted, prefers-contrast, forced-colors & reduced motion respected, Tailwind & component libraries configured, accessible sun/moon toggle, screenshots & contrast checks of each mode. Use whenever site/web app needs dark mode, theme switch, high contrast or palettes - "dark mode for the site", "mode sombre sur le site", "theme sombre du site"; user's own pages use tokens of html-style.
metadata:
  summary: 'The web part of `color-modes-project`: CSS variables per mode, `prefers-color-scheme` + a system / light / dark switch on `data-theme`, no flash (inline head script), `color-scheme` / `theme-color`, `light-dark()`, `prefers-contrast` / `forced-colors` / reduced motion, images and charts per mode, Tailwind / component libraries, an accessible sun / moon toggle.'
---

# theming-web - visual modes for a website / web app

Load **`color-modes-project` first** (its questions, tokens, contrast rules apply as-is); this skill adds web.
User's own pages: colour tokens & sun/moon switch of `html-style` = reference.

## 1. CSS
- Tokens as custom properties: `:root { --bg: ...; --text: ...; }` for light, then dark under `@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { ... } }` **and** `:root[data-theme="dark"] { ... }` (explicit choice wins over system both directions); other modes as `[data-theme="sepia"]`.
- **Every token in every block** (light, both dark blocks, each other mode), same list: token missing from one = invalid `var()`, property silently dropped (black on black, transparent box). New token -> added in all at once.
- **`color-scheme` per theme**: `color-scheme: light` in light block & each light mode, `color-scheme: dark` in both dark blocks -> fields, scrollbars, default canvas & `light-dark(<light>, <dark>)` follow the **switch**. Never single `color-scheme: light dark` on `:root` of page w/ switch: they'd follow system (dark fields on page forced light, white on page forced dark). `accent-color` from token for checkboxes/radios.
- **Browser-drawn things get colours from tokens, both at once**: `input`, `select`, `textarea`, `button` (`color` & `background`, `::placeholder`, visible border), `mark`, `kbd`, `code`, `a`, `hr`, `blockquote`; `color` w/o `background` (or reverse) on thing w/ own default = half a theme. SVG text/shape w/o class has black fill -> token or `currentColor`, always. Chip (`code`, badge) in coloured banner gets own text colour.
- `<meta name="color-scheme" content="light dark">` & `<meta name="theme-color" content="..." media="(prefers-color-scheme: dark)">` (one per mode) for browser bar; meta follows system only -> updated by switch when choice forced.
- `@media (prefers-contrast: more)` -> high-contrast tokens; `@media (forced-colors: active)` -> system colours (`CanvasText`, `ButtonText`, `Highlight`), borders kept visible, no info carried by bg colour only.
- `@media (prefers-reduced-motion: reduce)` -> no theme transition/animation.

## 2. The switch and no flash
- **3 states**: system (default)/light/dark (+ other chosen modes) - radio group or menu button, labelled ("Theme: system"), `aria-pressed`/`aria-checked`, keyboard reachable, sun/moon icon w/ text alternative; in header or settings.
- Choice on `<html data-theme="...">` & in `localStorage` (wrapped in `try / catch`: private mode, blocked storage) - user-set preference: no consent needed; logged-in users: also on server (same theme every device, server-rendered).
- **No flash of wrong theme**: tiny inline `<script>` in `<head>`, before stylesheets paint, reads saved choice & sets `data-theme` (w/ CSP: its hash/nonce); SSR: cookie/account value written into HTML. System changes followed live: `matchMedia("(prefers-color-scheme: dark)").addEventListener("change", ...)` when choice = "system".

## 3. Content
- Images: `<picture><source srcset="logo-dark.svg" media="(prefers-color-scheme: dark)">` (+ class switch when user forced other mode), transparent bgs; inline SVG/icons w/ `fill: currentColor`.
- Charts (Chart.js, ECharts, D3, Recharts): read tokens from `getComputedStyle` & redraw on theme change; code highlighting: theme per mode (Shiki/Prism/highlight.js dual themes); maps: dark style; embeds/iframes (YouTube, maps, widgets): own theme param when available.
- Frameworks: Tailwind `darkMode: "selector"` (`dark:` variants driven by `data-theme`/class), MUI/Chakra/Vuetify/shadcn theme providers bound to same state, CSS-in-JS themes from same tokens (one source).
- Emails: `@media (prefers-color-scheme: dark)` in HTML emails + `color-scheme` meta, logos working on both.
- Print: light print style regardless of screen mode: `color-scheme: light` & light tokens re-set under `@media print`, on dark-block selectors too (`:root[data-theme="dark"]` wins over plain `:root`).

## 4. Check
- Screenshots of main pages in each mode (headless browser, `?theme=` or emulated `prefers-color-scheme`), first paint w/o flash (slow 3G throttling), contrast of every token pair (script; user's pages: `html-style/scripts/check_style.py`: tokens of each theme, `var()` defined nowhere, invalid colour), forced colours (Windows high contrast emulation), keyboard on switch, native field & open `select` in each mode w/ switch **against** system.
- What's really drawn: `html-style/scripts/check_render.py <page> [--themes light,dark] [--shots DIR]` on any page, 0 error: each text vs what's behind it in each mode (black on black, chip in banner, SVG text on its box), at 1280, 768 & 375px. `--shots` screenshot shows dark theme only on page reading `?theme=` (`html-style` pages do); others: screenshots of first line.
- Recap as in `color-modes-project` + files touched & how to add a mode.
