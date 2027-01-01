# Plot design system

Plot's chrome is Rayon's chrome, measured in the live app (`docs/research/rayon-live-study.md`). This page is the contract: which token or class each thing uses, and which Rayon measurement it copies. A new panel, card or control is built from these pieces. It does not restyle its own button, tab, scrollbar or color.

Three files hold the system:

| File | Holds |
|---|---|
| `src/styles/tokens.css` | Every color, font, size, radius, shadow, duration and z-index. The only stylesheet allowed a raw hex, `rgb()` or a font family name. |
| `src/styles/scroll.css` + `src/shell/scroll-area.ts` | The one scroll area. The only stylesheet allowed a scrollbar rule. The desk's pair (`src/sheet/scrollbars.ts`) uses its classes and numbers. |
| `src/styles/components.css` | The shared button, segmented toggle and tab rules, with their aliases in the same selectors. |

The other components below live in `chrome.css` and `panels.css` under the class names listed; they are single definitions already, so they stay where their owner put them.

## The guard

`test/design-system.test.ts` fails when a stylesheet under `src/`:

- writes a raw color (`#hex`, `rgb()`, `rgba()`, `hsl()`) anywhere but `tokens.css`;
- names a font family (`font-family: Arial`, or a family inside a `font:` shorthand) instead of a `--font-*` token;
- writes a scrollbar rule (`scrollbar-width`, `::-webkit-scrollbar`, `.scroll-rail`, `.scroll-thumb`) anywhere but `scroll.css`;
- moves a scroll token off Rayon's measured number.

Quoted strings do not count, so an attribute selector such as `[stroke="#1f4e79"]` (matching a color a Block's SVG was drawn with) is fine. On the tree before this pass it found 80 raw colors, 22 raw font families and 21 scrollbar-rule lines; all are now tokens or the scroll component.

## Tokens

All in `src/styles/tokens.css`. Names are kept from version 2; values are Rayon's.

| Group | Tokens | Rayon value |
|---|---|---|
| Surfaces | `--chrome`, `--panel` (white), `--fill` (#f5f5f5), `--desk` (#f4f4f6) | `neutral-00`, `neutral-100`, `hover-on-bg-elevated` |
| Lines | `--hairline` (#f0f0f0 divider), `--hairline-mid` (#ececec), `--hairline-strong` (#d4d4d4) | `divider`, `neutral-200`, `neutral-300` |
| Ink | `--ink` #131313, `--ink-strong` #363636, `--ink-body` #4b4b4b, `--ink-muted` #666666, `--ink-faint` #666666 (text-3, as words must read), `--ink-inverse` white (on the accent) | measured text colors, study §2 |
| Accent | `--accent` #ba4f2c, `--accent-hover` #a64525, `--accent-press` #8f3a1e, `--accent-wash` (the accent at 10% on the panel, solid), `--accent-soft`, `--accent-mid`, `--focus-ring` (light values; dark ones sit under `html[data-theme="dark"]`) | study §3 |
| Semantic | `--ok`, `--warn`, `--error`, `--error-text` | one set |
| States | `--pressed` (a grey control while the mouse is down), `--edge` (the only line that shows a control is there) | `docs/suite/SUITE-RULES.md` |
| Grid glyphs | `--glyph-*`: the schedule grid's arrows, tick and filter button as pictures, one copy per mode | a picture cannot read a colour name |
| On-canvas feedback | `--select`, `--snap-mark`, `--guide`, `--marquee-*` | pixel samples, study §6 |
| Paper (prints) | `--paper`, `--paper-ink`, `--record`, `--underlay-gray`, `--sheet-ink`, `--sheet-text`, `--sheet-device`, `--sheet-markup`, `--sheet-notes-fill`, `--sheet-table-head`, `--sheet-table-rule` | Plot's own; not Rayon |
| Type | `--font-ui` (Geist), `--font-mono` (Geist Mono); paper faces `--font-paper`, `--font-paper-text`, `--font-notes`, `--font-marker`; sizes `--text-*` 13/16, quiet notes 12, badge 9 | 13/400/16, tracking 0.1px, study §2 |
| Space | `--sp-05` 2 … `--sp-8` 32 | 2px steps, 4px rhythm |
| Size | `--h-control` 28, `--h-icon-button` 24, `--h-bar` 38 | study §3 |
| Radius | `--r-small` 4, `--r-menu-row` 5, `--r-thumb-seg` 6, `--r-control` 6, `--r-tooltip`/`--r-card`/`--r-edit-bar`/`--r-menu`/`--r-panel`/`--r-dock` 8, `--r-dialog` 10, `--r-side` 15, `--r-chip` 20 (matched to Survey, KAL-792) | study §3 radius table |
| Elevation | `--shadow-float` (every floating surface), `--shadow-paper`, `--overlay`; paper extras `--shadow-text-lift`, `--shadow-drag-ghost` | `0 0 0 .5px #00000008, 0 1px 3px #0000000d, 0 2px 10px #0000001a` |
| Motion | `--dur-fast`/`--dur-fade` 75ms, `--dur-slow` 300ms, `--slide` 3px, `--tooltip-delay` 700ms, `--dur-scroll-track` the shared 150ms (`--motion-state`) | study §5 |
| Scroll | `--scroll-rail` 8px, `--scroll-thumb-rest` 4px, `--scroll-thumb-min` 18px, `--scroll-inset` 2px, `--scroll-hit` 22px, `--scroll-hold` 700ms, `--scroll-thumb` #d4d4d4, `--scroll-track-hover` rgba(0,0,0,.1) | study §11 |
| Legacy | `--legacy-ink`, `--legacy-accent`, `--legacy-accent-hover`, `--legacy-focus`, `--named`, `--legacy-desk` | version 1 forms only; nothing new uses them |

## Components

| Component | Classes | Where | Rayon measurement it copies |
|---|---|---|---|
| Button, secondary (default) | `.p-btn` (alias `.pp-btn`; a `.secondary` button in `.dialog-actions` / `.calibrate-actions`) | components.css | Survey's outlined button (KAL-810): 28 tall, no fill, 1px `--edge` line, 11/600, radius 6, padding 0 8, gap 6, 11px icon; hover `--fill`; pressed `--pressed`, at once |
| Button, primary | `.p-btn.is-primary` (a bare button in `.dialog-actions` / `.calibrate-actions`) | components.css | coral line and fill, `--ink-inverse` 11/600; hover `--accent-hover`; pressed `--accent-press`, at once; off: `--panel` fill in a `--hairline-mid` line |
| Button, ghost | `.p-btn.is-ghost` | components.css | Survey's tertiary: no box, `--ink-body`; hover firms the word to `--ink` |
| Button, ghost icon | `.p-btn.is-icon`, `.icon-btn` (28), `.icon-btn.is-small` (20, radius 4) | components.css, chrome.css | 28 square, glyph `#737373`; hover `#f5f5f5`, glyph `#4b4b4b` |
| Button, on | `.p-btn.is-on`, `.p-btn[aria-pressed="true"]` | components.css | tinted: `--accent-wash` fill, `--accent` text |
| Disabled, focus | `:disabled` opacity .4; `:focus-visible` `--focus-ring` | components.css, chrome.css | opacity 0.4; `0 0 0 2px var(--accent-mid)` |
| Segmented toggle | `.seg` > `.seg-item` (inline, in bars); `.p-seg` > `.p-seg-btn` or `label.p-seg-item > input + span` (fills a row) | components.css | Survey's ButtonGroup (KAL-810): `--panel`, 1px `--hairline-mid` line round the row and between items, radius 6; items 26 tall, 13/500 `--ink-body`; hover `--fill`; chosen `--fill-2`, `--ink` at 600 |
| Tabs | `.stencil-tab`, `.cl-tab` (in `.stencil-tabs`, `.cl-tabs`) | components.css | 28 tall, padding 2 12, radius 7, 12/**400** `#737373`; open tab `#f5f5f5` + `inset 0 0 0 1px #ececec`, ink (re-measured 2026-09-29) |
| Text input | `.pp-input input`, `.p-field input`, `.pp-input.pp-text textarea` | panels.css | Survey's field (KAL-810): `--panel`, 1px `--edge` line, radius 6, padding 4 6; hover `--fill`; focus `--ink-muted` line on `--fill-2`, never coral |
| Select | `.pp-select > select` + `.pp-caret` | panels.css | `#f5f5f5`, radius 7, padding 2 7 2 8, chevron right |
| Checkbox | `label.p-check > input` | panels.css | Survey's row check (KAL-810): 14 x 14, no fill, 1.4px `--edge` line, radius 3; ticked coral; hover line `--ink-body` |
| Menu | `.popover` > `.menu-item` (`.is-check`, `kbd` for the shortcut) | chrome.css | white, radius 8, padding 4, gap 2, float shadow; items 28 tall, 13 px, padding 0 10, gap 6, hover `#f5f5f5` radius 5; check items pad left 25; shortcut Geist Mono `#999` |
| Canvas menu | `.canvas-menu` > `.menu-item` (`data-canvas-item`, `data-canvas-sub`) | edit.css, context-menu-rows.ts | 220 wide; each row a 14 px glyph in `--ink-muted`, gap 10, before its words, as Survey's mark menu (KAL-792); a row with no glyph keeps its room; Delete red |
| Color popover | `.fs-color-pop` | color-picker.css, color-popover.ts | 224 wide; drafting, recent and Survey's 8 by 6 grid in eight columns of 20 px swatches; a grid / spectrum switch in the head, the grid in the spectrum's 148 px; Opacity bar; eyedropper, hex and % row |
| Tooltip | `[data-tip]` on the anchor; one `.tooltip` node (`src/shell/tooltip.ts`) | chrome.css | Survey's chip (KAL-810): `--panel`, 1px `--hairline-mid`, radius 6, padding 4 8, `--shadow-tip`, 11.5/400 `--ink-body`, wraps at 320px; ~700ms open, instant swap, no fade |
| Dialog | `.dialog-backdrop` > `.dialog` (`.dialog-head`, `.dialog-sub`, `.dialog-actions`, `.dialog-foot`) | chrome.css, panels.css | radius 15, float shadow, overlay black at 0.1; title 12/600, description 12/400 `#737373`; primary first in markup, last on the right |
| Card (floating) | `.command-card` (dock slot), `.sc-card` (Schedules list), `.lib-card` (Libraries), the Schedule card | chrome.css, panels.css, library.css | float shadow; radius 12 (bars), 9 (template cards `#f9f9f9`), 15 (side popovers) |
| List row | `.sl-row` (Sheets), `.layer-row` (Layers), `.hl-row` (History), Notes and Markups rows | panels.css, sheets-history.css | 28 tall, radius 7, padding 0 12 0 8; hover `#f5f5f5`; current row `#f5f5f5` 12/500 |
| Property row | `.pp-row` (label, value), `.p-row` (in dialogs and cards) | panels.css | 28 tall rows, 76px label column `#737373`, value column 65%, 6px gap, 34px pitch |
| Panel header | `.panel-head` > `h2` + `.icon-btn` | chrome.css | 48 tall, title 12/600, 10px inset |
| Toast | `.toast-stack` > `.toast` | chrome.css | Survey's toast card (KAL-810): `--panel`, 1px `--hairline-mid`, radius 8, padding 7 14, `--shadow-tip`, 13/500 `--ink`; trouble and caution a wash inside a 45% red or amber edge. Top centre under the Sheet tabs, so it never covers the dock |
| Badge | `.ip-badge`, `.renumber-badge` | chrome.css, workflow.css | 9/600 uppercase, radius 9, padding 0 5 |
| Scroll area | automatic on every scroller; `.scroll-rail` > `.scroll-thumb` | scroll.css, scroll-area.ts | see below |

## Scroll area

Rayon uses one component for every scroller: Radix ScrollArea with `type="scroll"`, restyled (study §11). Plot copies it exactly and paints it on every scroller without anyone opting in.

- **Overlay.** The browser's bar is hidden everywhere in the chrome (`scrollbar-width: none`), so content never reflows for a bar. What is drawn on the Sheet (a Notes list, a table on the paper) keeps the browser's bar and its width, so no paper geometry moves.
- **Lists, panels and menus (KAL-810):** no bar at all, as in Survey. `scroll-area.ts` still adds its rails, but `.scroll-rail.is-floating` never paints. Only the desk shows the pill below.
- **At rest:** nothing.
- **Scrolling:** an 8px track appears at once, flush to the scroller's right (or bottom) edge, full length. Inside it, 2px from every side, a 4px `#d4d4d4` pill, radius 8. Length is `viewport / content x (track - 4)`, never under 18px. Its hit area is at least 22px.
- **Hover or drag:** the whole track tints `rgba(0, 0, 0, 0.1)` over 160ms ease-out. The thumb does not grow or darken. Pressing the track jumps the thumb's center there and keeps dragging.
- **Hide:** about 700ms after the last scroll, with no fade, unless the pointer is on the track or dragging.

How it is built: `bindScrollAreas()` (called once from `main.ts`) listens for `scroll` on the document in the capture phase. Whatever scrolled gets two `.scroll-rail.is-floating` elements appended inside it, `position: fixed` and placed from the scroller's box, so they hold still on the compositor while the content moves, and a menu's "press outside closes me" check still counts a press on its own bar as inside. They are removed when the bar hides. The desk keeps its own pair (`bindScrollbars` in `src/sheet/scrollbars.ts`, which also shows them when the pointer nears the edge) with the same classes and numbers; there only the thumb takes a press and it has no enlarged hit area, so a click on the title block at the paper's edge is never eaten. The 30px Sheet tab strip opts out (`[data-scroll='none']` does the same for anything else).

## Adding something

1. Use a class from the table. If the thing is new, measure it in Rayon first and add the number to the study.
2. New color, size or duration: add a token to `tokens.css` with the Rayon value in a comment, then use `var()`.
3. A second copy of a component is a bug. Put the new selector into the existing rule in `components.css` instead.
4. `npx vitest run test/design-system.test.ts` must stay green.
