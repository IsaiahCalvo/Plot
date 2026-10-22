# Control check, 2026-10-22: Sheets, Legend, title block and left panes

Every control below was pressed in Chromium (1440 x 900) on the built test site, timed (last DOM change after the press), counted for full paints (`__plotPaints`, `__plotPaintWhy`), watched for console errors, and filmed where it moves. Fixes are proved by `scripts/check-sheets-walk.mjs` (16 checks, all pass).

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
| Add note, Place marker | Notes pane | left | full paint (selection of the Notes frame is in the desk's bind key); filmed, nothing visible replays |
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

- **Notes pane Add note / Place marker** make a full paint: picking the Notes frame changes `bindKey` slot 10 in `src/main.ts`. Nothing visible replays on film, so it is within the rule; taking it off the full-paint path is a desk core change.
- **Sheet setup paper size** lives in Project settings (Menu checker). There is no printed-scale lock control on a plan Sheet without a View; the View card's Lock is the floor-plan checker's.
- **Sheets pane row double-click** opens the Sheet (it does not rename, as the tab does). No source says which Rayon does; left as is.

## Shared files touched

- `src/shell/selection-panel.ts`: Enter/Esc hand-back and showing the stored value after Enter/Tab (every panel field).
- `src/shell/rail-more.ts` and `src/styles/right-rail.css`: rail windows keep their top; one-section title rule counts sections only; Esc mid-drag.
- `src/shell/legend-row-drag.ts`: `addRowDragKind` and `cancelRowDrag`.
- `src/document/page-sources.ts`: the Cables link names the Cable Types part.
- `src/shell/title-bar.ts`: tab `tabindex`.
