# Control check, 2026-10-22: Sheets, Legend, title block and left panes

Every control below was pressed in Chromium (1440 x 900) on the built test site, timed (last DOM change after the press), counted for full paints (`__plotPaints`, `__plotPaintWhy`), watched for console errors, and filmed where it moves. Fixes are proved by `scripts/check-sheets-walk.mjs` (22 checks, all pass).

## Controls

| Control | Where | Result | Note |
| --- | --- | --- | --- |
| Tab click (all 25) | Page tabs | ok | patch, 90-240 ms |
| Double-click tab: rename, Enter | Page tabs | ok | |
| Rename, Esc | Page tabs | fixed | keyboard went to the page body; now back to the desk |
| F2 on desk renames tab | Page tabs | ok | |
| Ctrl+PgDn / Ctrl+PgUp | Page tabs | ok | |
| Arrow keys on a focused tab | Page tabs | fixed | did nothing, 25 Tab stops; now one Tab stop, Left/Right/Home/End move, Enter/Space opens (WAI-ARIA tabs pattern) |
| + (Add a Sheet card) | Page tabs | ok | fades in |
| All Sheets list | Page tabs | ok | |
| Right-click tab menu (open / other tab) | Page tabs | ok | |
| Drag a tab | Page tabs | ok | ghost and line (Excel's tab drag) |
| Views (split) | Page tabs | left | owned by the Menu/dialogs checker |
| Rail buttons, Alt+1 ... Alt+9, X | Left rail | ok | all slide, no full paint, under 300 ms |
| Esc closes a pane | Left rail | ok | only while the keyboard is in the pane (by design) |
| Row click / double-click | Sheets pane | ok | |
| Row right-click, row More, Section More | Sheets pane | ok | |
| Menu: Open, Rename, Duplicate..., Add Sheet after, Move earlier/later, Section, Floor, In the set, Delete... | Sheets pane | ok | each one undo step |
| Menu Rename, Esc | Sheets pane | fixed | keyboard back to the row |
| + per Section | Sheets pane | ok | adds and opens the Sheet |
| Row drag | Sheets pane | ok | Survey's page panel (ghost and line), cross-Section |
| Esc mid-drag | Sheets pane | fixed | also shut the pane |
| Scroll kept across Sheet switch and close/reopen | Sheets, Stencil, Closets panes | ok | |
| Row drag | Layers pane | fixed | was the browser's drag and drop; now Survey's list drag (row lifts, others slide), as the Legend |
| Print / Hide / Lock toggles (every row) | Layers pane | ok | |
| Color pill popover, swatches | Layers pane | ok | |
| More menu: Rename, Select everything, Isolate, Move up/down, Delete | Layers pane | fixed | items without icons sat 20 px left of Rename; all have icons now |
| Right-click row | Layers pane | ok | |
| Add a Layer, rename Enter / Esc | Layers pane | fixed | Esc dropped the keyboard on the body |
| Blocks / Libraries tabs | Stencil pane | ok | |
| Search, Esc clears, Enter arms top hit | Stencil pane | ok | |
| Category folds, tile click (arms), double-click, right-click (Add Unplaced) | Stencil pane | ok | |
| Library category boxes, search | Stencil Libraries tab | ok | |
| Closet fields Enter | Closets pane | ok | |
| Closet fields Tab / Shift+Tab | Closets pane | fixed | the repaint sent the keyboard to the desk; now field to field |
| Main / Make main, Kind, Add backbone, systems, Add closet, Show on plan | Closets pane | ok | |
| Markup rows | Markups pane | ok | |
| Links pane | Links pane | ok | read-only text on the sample job |
| Add note, Place marker | Notes pane | fixed | full paint (340 ms); now a desk swap, no full paint, filmed: no flash (Place marker's scroll to the Viewport is by design) |
| Insert page, library Add | Notes pane | ok | |
| History steps | History pane | ok | |
| Ctrl+F find, Enter picks, Esc | Find | ok | |
| Your Sheet fields: Name, Floor | Right panel (Sheet) | fixed | Floor kept "-1", "B2", "Mezz" after Enter though Plot stored P1, P2, M1 |
| Enter / Esc in any panel field | Right panel | fixed | keyboard went to the page body; now the desk (Excel hands it back to the sheet); in a window the field keeps it |
| Faded / Color, Opacity, In the set | Right panel (Sheet) | ok | |
| Section folds | Right panel | ok | slide |
| More: For Record, Duplicate Sheet..., Move plan, Lock plan, Trace, Map | Right panel (Sheet) | fixed | wording "Duplicate sheet" -> "Duplicate Sheet..." |
| A01 cover: double-clicks on lines, Project / Site / Submittal links | Right panel, A01 | ok | |
| A02: Lock / Unlock, Detach, In the set, Own Sheet / On Legend | Right panel, A02 | ok | |
| "12 kinds", "9 Typicals" | Right panel, A02 | ok | |
| "37 cable types" | Right panel, A02 | fixed | full paint, and opened the Typicals pane with Cable Types folded |
| Legend rows window: open, rename (prints), eye, Color/Line pick, drag, X | A02 window | ok | |
| Legend rows: Esc mid-drag | A02 window | fixed | shut the window and the drop landed in the hidden window |
| Legend rows: hide a row | A02 window | fixed | window re-centered and jumped 20 px; windows now keep their top |
| Legend sheet slide of a moved row | A02 sheet | fixed | names slid, symbols stood still then jumped |
| Abbreviations window: A to Z / Z to A, add, drag, arrows, Ctrl+Z | A02 window | ok | |
| Abbreviations / Cable Types window scroll | A02 window | fixed | list jumped 22 px when the scroll rails appeared |
| Title block: double-click in, type, Tab / Shift+Tab, Expand / Collapse, Done, Esc | Title block mode | ok | title-block-mode-walk passes |
| Floors below grade (P1, B2, -1, Mezz, R, refusals) | Right panel Floor | ok (after fix above) | |
| Zoom / Drawing Scale flyout | Bottom bar | ok | |

## Left, and why

- **Sheet setup paper size** lives in Project settings (Menu checker). There is no printed-scale lock control on a plan Sheet without a View; the View card's Lock is the floor-plan checker's.
- **Sheets pane row double-click** opens the Sheet (it does not rename, as the tab does). Left as is (coordinator, follow-up item 3).
- **G04 tab switch** still draws in 85 to 110 ms: about 40 ms of it is the browser styling and laying out the wall layout's own 2,500 drawn nodes. Cutting that is the wall-layout drawing's business.

## Follow-up: Notes pane and tab switch speed

**Notes pane.** `bindKey` slots 4 and 5 (the Note whose Marker is being placed, its puff) and 10 (a Note picked) joined `DESK_KEY_SLOTS` in `src/main.ts`, so Add note and Place marker swap and rebind the desk instead of rebuilding the app. Add note was a 340 ms full paint. Now there is no full paint, and the sync work takes 35 to 90 ms. Placing a Marker, Esc, picking a note row and clicking the empty desk all patch.

**Tab switch, all 25 tabs.** Timed from the press to the first frame after it (rAF, then a task). Two passes there and back, with the before and after builds open side by side and interleaved, because the box was shared (4 cores, load average 9 to 12):

| | same kind, median / p90 | cross kind, median / p90 | over 100 ms |
|---|---|---|---|
| before | 63 / 107 ms | 63 / 102 ms | 13 of 97 |
| after | 56 / 120 ms | 57 / 80 ms | 10 of 97 |

The paired median gain is 6 ms a switch. By target, the worst ones moved like this:
- A02, the Legend: 146 to 104 ms in the first run, and about 61 ms when warm.
- G04: 127 to 108 ms (paired medians).
- N01: 120 to 88 ms.
- O01: 139 to 57 ms.

In the walk, the median is 56 ms and p90 is 96 ms. None of the switches is a full paint.

What was cut:
- `src/sheet/desk.ts`: `sizedFor` read the new desk's size before `presize` set the zoom. That forced a whole-desk style and layout which presize then threw away. G04 laid out 3,234 objects twice, 15 to 25 ms. The size is now taken when the camera starts.
- `src/document/front-data.ts`: `legendSymbolRows` (3 ms) and `abbreviationsFor` (6 ms) were each worked out three times per Legend paint. Both are now kept per job, in a WeakMap keyed on the document; the abbreviations are also keyed on the drawing art. This follows the `overrides-list.ts` cache. A02's right panel build went from about 40 ms to 2 ms.

What is left on a switch is building the desk itself:
- parsing its HTML: 3 to 12 ms;
- styling and laying it out: 8 to 43 ms, depending on how much the Sheet draws;
- `bindDesk`'s querySelector calls over the whole page: about 5 ms.

## Shared files touched

- `src/shell/selection-panel.ts`: Enter/Esc hand-back and showing the stored value after Enter/Tab (every panel field).
- `src/shell/rail-more.ts` and `src/styles/right-rail.css`: rail windows keep their top; one-section title rule counts sections only; Esc mid-drag.
- `src/shell/legend-row-drag.ts`: `addRowDragKind` and `cancelRowDrag`.
- `src/document/page-sources.ts`: the Cables link names the Cable Types part.
- `src/shell/title-bar.ts`: tab `tabindex`.
- `src/main.ts`: `DESK_KEY_SLOTS` gains slots 4, 5 and 10 (follow-up).
- `src/sheet/desk.ts`: `sizedFor` taken at camera start (follow-up).
- `src/document/front-data.ts`: per-job cache for `legendSymbolRows` and `abbreviationsFor` (follow-up).
