# Floor plan control check (2026-10-22)

Area: everything on a floor plan Sheet (B-series) and inside its Viewport: dock draw tools and their
placing bars, the command line and typed commands, picking, grips, snaps, nudges, undo and redo,
zoom and pan, Viewport enter and leave, added views on the desk, Devices and their tags, the right
panel for each kind of pick, and the desk's right-click menus.

Checked on the test site (`npm run site:build`), Sample School, B01, Chromium 1440x900. Each press
was timed: time to settle, longest task, full and patch paints (`__plotPaints`, `__plotPaintWhy`),
console errors and toast. Visual changes were filmed one frame per paint.
`scripts/check-floorplan-walk.mjs` proves the fixes (8 checks, all pass).

Source app: AutoCAD (docs/ui/interaction-rules.md).

## Controls

| Control | Where | Result | Note |
|---|---|---|---|
| Right-click menu, Esc or pick an item | plan desk | fixed | Focus fell to `<body>`, so Del, arrows and Ctrl+= did nothing afterward. Focus now goes back to the plan, as AutoCAD's shortcut menu does. |
| Right-click on a Device, a Shape, a cold grip, or empty plan | plan desk | ok | 20–140 ms, patch only. The items fit the target. |
| Done, Esc, double-click on the title block (leaving the plan) | mode strip | fixed | The plan pick stayed live in paper space. Now it is let go (AutoCAD: paper space cannot hold a pick of model objects). |
| Double-click into the plan | Sheet | ok | Mode flip patches in place (0 full paints). |
| Arming each dock tool (all groups and flyouts) | dock | ok | 50–100 ms, patch only. |
| Typed command names and aliases (L, REC, H, OP, ML, D and the Modify commands) | command line | ok | Each arms its tool. Space and Enter repeat the last command. |
| Line, Arrow, Polyline, Polygon, Rectangle, Circle, Arc, Cloud, Text, Callout, Measure, Matchline, Wall, Opening, Zone | draw tools | ok | Commit, then back on Select with the new piece picked (Once). It costs two patches: the second shows the "Drew a ..." toast after the save. |
| Dimension | draw tools | fixed | Three paints, 640 ms. Now one paint, about 150 ms. |
| Hatch (H) | draw tools | fixed | Three paints, about 240 ms. Now one paint, about 140 ms. A click with no closed area is still refused, and Hatch stays armed. |
| Move, Copy, Rotate, Scale, Mirror, Offset (Line, Rectangle, Circle), Trim, Extend, Fillet (and radius 0), Chamfer, Array, Polar array, Divide, Erase | command line | ok | 50–120 ms long tasks, no full paint. Typed distance, angle, factor and count work. |
| Explode, Join, and other one-step commands | command line | fixed | They painted the change, the pick, then Select. Now they finish in one paint. A refused step keeps the command armed. Explode on a large polyline still has a 477 ms task (the geometry). |
| Break | command line | fixed | Toast said "Broke it". It now says "Split the Shape" (writing-rules). |
| Tool prompts as toasts ("Click ...", "Pick ...", "Press ...") | toasts | fixed | A tool's own prompt showed as a toast too. It stays in the command bar now (writing-rules: Rayon toasts rarely). |
| Click pick, Shift+click to remove, window drag, crossing drag | plan desk | ok | cad-basics-walk passes. |
| Grips: drag, Tab between snaps | plan desk | ok | |
| Small Device's tag drag after picking it | plan desk | fixed | The grip pads reached over the tag, so dragging the tag resized the Device ("Undo Resize Device"). Now the tag moves. A drawn grip still wins a direct hit. AutoCAD text keeps its own grip. |
| Device drag, place from stencil, stack pick | plan desk | ok | |
| Device double-click | plan desk | ok | Picks it. No dialog, no flash, 100 ms. |
| Nudge arrows, Shift+arrows | plan desk | ok | Nudges merge into one undo step by design (fieldSession "nudge"). |
| Undo, Redo (Ctrl+Z, Ctrl+Y, Ctrl+Shift+Z, header buttons) | plan desk | ok | |
| Esc during a command, Space and Enter to repeat | plan desk | ok | |
| Zoom: Ctrl+=, Ctrl+-, wheel, zoom menu rows | plan desk, status bar | ok | |
| Pan: Space-drag, middle-drag | plan desk | ok | |
| Snap menu rows: Snapping, kinds, polar, object track, polar track, polar steps | status bar | fixed | Each switch rebuilt the whole app (150–300 ms full paint). Now in place, about 50 ms. The Snapping row's check now hides when off. |
| F10 (polar), F11 (object track) | keys | fixed | Same full paint as the menu. Now in place. |
| F8 (Ortho) | keys, Snap menu | fixed | Did nothing. Now AutoCAD's Ortho: lines, walls, grips, Move, Copy and dragged Devices and Shapes go only level or plumb. Shift held flips it, an object snap wins, and it turns polar tracking off. It has a Snap menu check and is saved with the tool settings. The help pages are cited in the commit. |
| Right panel fields: Device, Wall, Door, Window, Zone, Line, Arrow, Polyline, Rectangle, Circle, Cloud, Dimension, Text, Callout | right panel | ok | 60–150 ms long tasks, patch only, no errors. |
| Right panel: several Devices (Layer, Renumber, Typical, Cable, Align ×6, Distribute ×2) | right panel | ok | Patch only. "Align bottoms" took one 363 ms task once. Not repeatable. |
| Show in Layers | right panel | fixed | It rebuilt the app (150–300 ms) and its toast said "Layers". Now the pane opens in place, as the rail does, and the toast names the Layer. |
| Viewport panel: Sheet name, Floor, Faded/Color, Opacity, In the set, More | right panel | ok | Patch only, 40–280 ms. |
| Calibrate Drawing Scale | right panel, Viewport | fixed | Going in was a full paint (156 ms task). Now the chrome switches in place and only the desk is rebuilt (0 full paints, 100 ms task). The card works. |
| Opening placing bar: Door, Double, Sliding, Window | dock | ok | One patch each. Focus stays on the plan. |
| Added view (enlarged plan): double-click in | Sheet | fixed | The main plan went blank for about 500 ms while its picture was drawn. The picture is now drawn ahead in idle time, and the canvas is reused. The render dropped from 310 to 190 ms. |
| Added view: double-click when already picked | Sheet | fixed | It did not go in: the click repainted and replaced the frame between the two clicks, so the browser sent no double-click. A click on a picked view now paints nothing. |
| Added view: Esc with a view picked | Sheet | fixed | Esc did nothing. It now lets go of the view (AutoCAD: Esc clears the selection). |
| Added view cards: rename, move, pick | Sheet | ok | |
| Added view: enter and leave | Sheet | fixed | It was a full paint each way, and the plan went soft for 300 ms, then moved a pixel. Now the chrome switches in place and only the desk is rebuilt. The view's sharp picture stays in as the live plan's detail. Film: transient pixels in the plan went from 4,692 to 0. |
| Viewport to Title block switch | mode strip | fixed | The two strips showed stacked for about 150 ms (one folding, one dropping). A quick switch now holds the strip still. Film: 29,223 transient pixels to 0, both ways. |

Counts: 38 rows covering about 150 controls: 20 ok, 18 fixed, 0 left. Item 1 below is left: it is a cost across the whole plan, not a single control.

## What is left, and why

1. **Every command step costs one app render (60–100 ms).** `openCommandLine` and `runCommand`
   call `repaint`, and each prompt step paints the desk. All are patches, not full paints, so
   nothing flashes. Making a step cheaper means a command-line slot outside the render, a
   main.ts change too big for this pass.
2. **Idle page draws (fixed in the second pass).** A page can't be split (20 to 270 ms), so
   a page now starts only after the pointer and keys have been still for 800 ms. The
   mouse-down round trip while pages are drawn ahead (B01, 10 rounds): with a move before
   the click, p95 went from 28 to 11 ms and max from 33 to 19 ms. With no move before it,
   max went from 105 to 48 ms. A click with no move, during a page, can still wait up to
   about 50 ms; drawing pages in a worker would end that.

## Shared files touched

- `src/main.ts`: `modeDeskPaint()` (a mode switch the in-place patch can't do rebuilds only
  the desk, through `sheetPaint`, which takes the skeleton as shown); the still-hand guard on
  the idle page draws; `dropPlanPick()` when leaving the plan; `takeDeskTool()`; `editHost.run`
  takes `then: { pick, tool }`; the quiet-toast regex; `syncSnapMenu()` before render on a tool
  settings change.
- `src/sheet/desk-tools.ts`: one guard in `beginDeviceResize` (the tag under a grip pad);
  Ortho in the Shape drag.
- `src/shell/mode-strip-motion.ts`: a quick switch keeps the strip still.
- Ortho: `src/document/tool-settings.ts`, `src/sheet/tracking-ui.ts`, `src/sheet/draw-ui.ts`,
  `src/sheet/grip-drag.ts`, `src/sheet/device-drag.ts`, `src/shell/tracking-toggles.ts`,
  `src/shell/bind-chrome.ts` (F8 and the menu row), `src/shell/keymap.ts`,
  `src/shell/command-registry.ts`, `src/shell/shortcuts.ts`.
- `src/shell/zoom-control.ts`: `syncSnapMenu()`.
- `src/styles/chrome.css`: a check icon hides when its row is off.
- `src/sheet/context-menu-bind.ts`: focus goes back on close. The schedules checker adds keys in
  `onKey` in the same file. The two changes do not overlap.
- `src/sheet/edit-spec.ts`, `src/sheet/edit-command.ts`: the one-paint finish for one-step commands.
