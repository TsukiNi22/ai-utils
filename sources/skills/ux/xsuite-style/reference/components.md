# Components of the xsuite style

Colors by token name (`templates/palette.md`). Sizes in px at 100 %; a terminal keeps the roles, not the sizes.

## Measures

|What|Value|
|---|---|
|Radius|`radius` 3 (controls), `radius-l` 4 (cards, dialogs), 2 (badges, segments)|
|Spacing|`gap-s` 8 (inside), `pad` 12 (padding), `gap` 14 (between blocks)|
|Heights|control 32 (44 on touch), card head 40, top bar 48, side bar 232 wide|
|Text|`font` (system) 14 / 1.5; 13 secondary; 11 uppercase bold 1 px spacing for card titles and table heads; titles 22 and 16|
|Code|`mono` (JetBrains Mono first)|
|Borders|1 px `border`; 3 px `accent` bar for the selected item and callouts; 2 px under a tab|
|Shadow|floating only: `0 6px 20px rgba(0,0,0,.25)`; behind a dialog `rgba(0,0,0,.55)`|
|Icons|line icons on a 16 px grid in the text color; no emoji, no filled colored set|
|Motion|0.15 s on what slides, nothing else; none when reduced motion is asked|

## States

|State|Look|
|---|---|
|Hover|button border `accent`; main button `accent-hover`; field border `border-hover`; row `row-hover`|
|Focus|2 px `accent` ring (field: border `accent`); on an `accent` plate the ring is `text`|
|Selected / current|`accent-soft` background, 3 px `accent` bar, `text`|
|Pressed / checked choice|`accent` background, `accent-text`|
|Disabled|`muted` on `surface`, no hover|
|Invalid|border `danger` + a message in `danger` saying what to do|

## Components

|Component|Look|
|---|---|
|Button|`code-bg`, `border`, bold 600. Variants: primary (`accent` / `accent-text`, one per view), danger (outline `danger`, filled on hover), ghost (no border, `muted`)|
|Input, select|`code-bg`, `border`, 4 x 8 padding, placeholder `muted`; label on the left|
|Checkbox, radio|18 px, `accent` when checked|
|Switch|36 x 20, square knob, `accent` when on (not in libx: derived from the tokens)|
|Segmented choice|one `code-bg` box, the chosen part `accent` / `accent-text`, others `muted`|
|Tabs|`muted` text, the active one `text` with a 2 px `accent` underline|
|Card|`surface`, `border`, head `surface-head` with a small uppercase title|
|List|rows of control height, selection as above|
|Table|`surface`, sticky head `surface-head` in small `muted`, row lines `border`|
|Badge|mono 11, `code-bg` / `muted`; state: `ok-soft` / `ok`, `warn-soft` / `warn`, `danger-soft` / `danger`|
|Callout|3 px bar `accent` on `accent-soft`; warn and danger alike|
|Toast|bottom center, `surface`, `border-hover`, 3 px bar of its tone, short sentence|
|Dialog|520 px at most, `surface`, `border-hover`, actions right: ghost cancel then the action|
|Menu|`surface`, `border`, hover `accent-soft` with a 2 px bar, disabled `muted`, destructive `danger`|
|Header|`surface`, bottom `border`, brand weight 800 with 1 px spacing, controls on the right|
|Side bar|`sidebar`, items `muted`, current one as selected|
|Code block|`code-bg`, `border`, mono 13; a big code to read aloud: mono 40 `accent`, 3 px bar|
|Embedded terminal|`terminal-bg` / `terminal-fg`, the 16 `ansi` colors of the mode|
|Screen or video viewer|`stage` around it, dark in both modes|
|Empty state|`muted`, centered, says what to do|
|Charts|not in libx (derived): the series that matters `accent`, the others `line` / `muted`, grid `border`; status colors only for a status; several equal series: the `ansi` colors, with labels|

## Keys and texts

Shortcuts and common texts (EN and FR) live next to the colors: `libx/design/shortcuts.json` and `texts/`
(`Ctrl+Q` quit, `Ctrl+W` close, `Escape` cancel, `F1` help, `Ctrl+,` settings).
