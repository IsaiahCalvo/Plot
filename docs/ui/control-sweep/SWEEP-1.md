# Control sweep 1 (2026-10-06)

Isaiah, 2026-10-06: "When I select a wall and I go to Style and see Fill, it says Solid, but it doesn't seem to have a solid fill. There's no difference between Solid and None. Can we ensure that everything in the app is working as it should be?"

## How it was checked

`scripts/control-sweep.mjs` opens the Sample School on the built test site (`npm run site:build` first) at 1440 x 900. For each surface it starts from a fresh copy of the job, sets the surface up (opens a panel or menu, draws and picks the thing), then presses or changes every control in it, one at a time. After each one it records what moved:

- **dom**: the app's markup
- **pixels**: anything on screen
- **desk**: the desk's own pixels
- **saved**: the job as saved in the browser
- **download**: a file or a new tab

A control that moves nothing is **dead**. A pick on a selected thing that changes the saved job but not the desk is **unseen** (the wall Fill bug's signature). A select gets one try per option it is not on (first six only); a long list of the same control (one Add per Typical, one row per Sheet) gets its first three. Results: `docs/ui/control-sweep/last-run.md` after each run.

Rerun all of it: `node scripts/control-sweep.mjs`. Rerun part: `--only "right panel: wall,views menu"`.

## Coverage

1,525 tries over 71 surfaces in the last run (`last-run.md`), plus 163 tries on the Sheets, Layers, Stencil and Schedules panels in an earlier pass (all fine). Surfaces:

- Page tabs, left rail, right panel with nothing picked, bottom dock
- Left panels: Sheets, Layers, Stencil, Schedules, Typicals, Closets and riser, Links, Notes, Markups, History
- Right panel for a picked Device, Wall, Door, Window, Zone, Line, Arrow, Polyline, Rectangle, Circle, Cloud, Dimension, Text, Callout, several Devices, the Viewport, the Title block, a table Sheet
- Right panel with each draw tool armed (Wall, Opening, Zone, Divider, Line, Polyline, Arc, Arrow, Rectangle, Circle, Polygon, Cloud, Dimension, Callout, Text, Pathway, Match line, Pen)
- Menus and dialogs: Main menu, Views, All Sheets, Add Sheet, Snap, Zoom and Drawing Scale, Issue, Keyboard shortcuts, Duplicate sheet, Map and outline, every dock group menu, the right-click menus on a page tab, the sheet, an empty spot on the plan, a Device, a Wall and the Viewport, split view, whole set, the selection bar

## What was dead or could not be seen

| Control | Where | Expected | What happened | Fixed? |
| --- | --- | --- | --- | --- |
| Fill: Solid vs None | Right panel, picked wall, Style | Solid fills the wall, None leaves it hollow | Solid painted the wall white, so on white paper it looked the same as None, on the desk and in the PDF | Yes. Solid is the architecture gray, Hatch is 45° lines, None is hollow, on desk and PDF; undo, redo and reload keep it (`3e8571e`). The fill/hatch work that followed (colors, hatch patterns) builds on it. |
| Fill on one wall of a closed room | Right panel, picked wall | That wall's Fill changes | The room's walls merge into one outline, and one Solid wall filled the whole outline, so changing one wall did nothing | Yes. Each wall paints its own Fill (`3e8571e`). |
| Stroke weight on one wall of a joined room | Right panel, picked wall, Style | That wall's faces get thinner or heavier | The joined outline drew at one weight, so a pick on one wall showed nothing, and the PDF ignored the pick | Yes. Each face draws at its own wall's weight, on the desk and in the PDF (`7e623ae`, `3e8571e`). |
| Wall faces too heavy for their Fill to show | Desk | A wall's Fill reads between its faces | The desk drew wall faces 0.020 in wide, about as wide as a 6 in wall at 3/64" = 1'-0", so any Fill was hidden | Yes. The desk draws wall faces at the printed weight (0.5 pt for the default). |
| Stroke weight on a picked Line, Arrow, Polyline, Rectangle, Circle, Cloud | Right panel, Style | The line gets thinner or heavier on the desk | A picked shape drew at least 2 screen px wide, so every weight under that looked the same while you changed it | Yes. A picked shape keeps its own weight and only turns blue (`bfba63c`). |
| Views, + and the Sheet list on the tab card | Top of the desk, 23 Sheets | Click Views to split or show the whole set | The tab card had grown past the desk and these three buttons sat under the right panel, where no click reached them | Yes. The tabs scroll inside the card again (`0ed0a6d`; the edit-strip work then kept the card to its width its own way, `9751e59`). |
| Wall tool: no Fill for the next wall | Right panel, Wall tool armed | Pick Solid, a hatch or None before drawing, as other shape tools let you | Only Thickness was there | Yes. Next wall has a Fill row; new walls take it (`7c5ffa5`). |
| Old Fill selects | `trace-panel.ts` `fillRowHtml`, wall Fill select handler | | Left behind when the new Fill row replaced them; nothing drew them | Removed (`7c5ffa5`). |
| Shift-click to add walls | Desk, Select tool | Adds the wall to the pick | Works. The report came from walks that pass `modifiers` to `page.mouse.click`, which Playwright ignores; they now hold Shift on the keyboard | Walks fixed (`0ed0a6d`); the app was fine. |

## Checked and not a bug

- **Layer on a picked Device, Wall or Shape** changes the saved job but not the desk. Right: a Layer is where a thing lives, not how it looks. It shows once you hide or lock that Layer.
- **Dimension Text size** at the fit-to-sheet zoom (31%): every size draws at the 9 screen px floor so the label stays readable. At 100% and closer, each size shows. The PDF always prints the true size.
- **The current tab, the current toggle (For Record On, Snap, Faded)**: pressing what is already on changes nothing, as it should.
- **Device tag height of 12.38 pt**: Plot refuses it and says the range. Right.
- **Disabled buttons** (Undo with nothing to undo, Move set up with one set): skipped.
- **File pickers** (Place floor plan, Replace): open the system file chooser, which the sweep cannot drive. Checked by hand in earlier walks.
- **Whole set**: the view opens and shows every Sheet; its page cards are not buttons, so the sweep does not press them one by one.

## Owned by other helpers, not changed here

None found dead in the panes the other helpers own (panel overrides, schedules, legend and notes, selection bar, views).

## What is left

- The sweep cannot see into a printed PDF per control. Every Fill and Stroke fix above has a unit test on the PDF's own drawing commands (`test/wall-fill.test.ts`), and `test/walls.test.ts` checks the issued set.
- The sweep reads the desk at the fit zoom. A pick whose effect is smaller than a screen pixel there (a 0.008 in vs 0.010 in line) only shows when zoomed in.
