# Components of the xsuite style

Colors by token name (`templates/palette.md`). Sizes px @100%; terminal keeps roles, not sizes.

## Measures

|What|Value|
|---|---|
|Radius|`radius` 3 (controls), `radius-l` 4 (cards, dialogs), 2 (badges, segments)|
|Spacing|`gap-s` 8 (inside), `pad` 12 (padding), `gap` 14 (between blocks)|
|Heights|control 32 (44 touch), card head 40, top bar 48, side bar 232 wide|
|Text|`font` (system) 14 / 1.5; 13 secondary; 11 uppercase bold 1px spacing for card titles & table heads; titles 22 & 16|
|Code|`mono` (JetBrains Mono first)|
|Borders|1px `border`; 3px `accent` bar for selected item & callouts; 2px under tab|
|Shadow|floating only: `0 6px 20px rgba(0,0,0,.25)`; behind dialog `rgba(0,0,0,.55)`|
|Icons|line icons, 16px grid, text color; no emoji, no filled colored set|
|Motion|0.15s on what slides, nothing else; none if reduced motion asked|

## States

|State|Look|
|---|---|
|Hover|button border `accent`; main button `accent-hover`; field border `border-hover`; row `row-hover`|
|Focus|2px `accent` ring (field: border `accent`); on `accent` plate ring=`text`|
|Selected / current|`accent-soft` bg, 3px `accent` bar, `text`|
|Pressed / checked choice|`accent` bg, `accent-text`|
|Disabled|`muted` on `surface`, no hover|
|Invalid|border `danger` + message in `danger` saying what to do|

## Components

|Component|Look|
|---|---|
|Button|`code-bg`, `border`, bold 600. Variants: primary (`accent` / `accent-text`, 1/view), danger (outline `danger`, filled on hover), ghost (no border, `muted`)|
|Input, select|`code-bg`, `border`, 4x8 padding, placeholder `muted`; label left|
|Checkbox, radio|18px, `accent` when checked|
|Switch|36x20, square knob, `accent` when on (not in libx: derived from tokens)|
|Segmented choice|one `code-bg` box, chosen part `accent` / `accent-text`, others `muted`|
|Tabs|`muted` text, active `text` + 2px `accent` underline|
|Card|`surface`, `border`, head `surface-head` w/ small uppercase title|
|List|rows of control height, selection as above|
|Table|`surface`, sticky head `surface-head` small `muted`, row lines `border`|
|Badge|mono 11, `code-bg` / `muted`; state: `ok-soft` / `ok`, `warn-soft` / `warn`, `danger-soft` / `danger`|
|Callout|3px bar `accent` on `accent-soft`; warn & danger alike|
|Toast|bottom center, `surface`, `border-hover`, 3px bar of its tone, short sentence|
|Dialog|max 520px, `surface`, `border-hover`, actions right: ghost cancel then action|
|Menu|`surface`, `border`, hover `accent-soft` w/ 2px bar, disabled `muted`, destructive `danger`|
|Header|`surface`, bottom `border`, brand weight 800 w/ 1px spacing, controls right|
|Side bar|`sidebar`, items `muted`, current as selected|
|Code block|`code-bg`, `border`, mono 13; big code to read aloud: mono 40 `accent`, 3px bar|
|Embedded terminal|`terminal-bg` / `terminal-fg`, 16 `ansi` colors of mode|
|Screen or video viewer|`stage` around, dark in both modes|
|Empty state|`muted`, centered, says what to do|
|Charts|not in libx (derived): series that matters `accent`, others `line` / `muted`, grid `border`; status colors only for status; several equal series: `ansi` colors w/ labels|

## Keys and texts

Shortcuts & common texts (EN & FR) live next to colors: `libx/design/shortcuts.json` & `texts/` (`Ctrl+Q` quit, `Ctrl+W` close, `Escape` cancel, `F1` help, `Ctrl+,` settings).
