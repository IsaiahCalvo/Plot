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
| F8 (ortho) | keys | left | Does nothing. Plot has no ortho mode. Not invented. |
| Right panel fields: Device, Wall, Door, Window, Zone, Line, Arrow, Polyline, Rectangle, Circle, Cloud, Dimension, Text, Callout | right panel | ok | 60–150 ms long tasks, patch only, no errors. |
| Right panel: several Devices (Layer, Renumber, Typical, Cable, Align ×6, Distribute ×2) | right panel | ok | Patch only. "Align bottoms" took one 363 ms task once. Not repeatable. |
| Show in Layers | right panel | fixed | It rebuilt the app (150–300 ms) and its toast said "Layers". Now the pane opens in place, as the rail does, and the toast names the Layer. |
| Viewport panel: Sheet name, Floor, Faded/Color, Opacity, In the set, More | right panel | ok | Patch only, 40–280 ms. |
| Calibrate Drawing Scale | right panel, Viewport | left | Works, but going in is a full paint (150 ms task) because the Calibrate card and overlay are in the paint skeleton. |
| Opening placing bar: Door, Double, Sliding, Window | dock | ok | One patch each. Focus stays on the plan. |
| Added view (enlarged plan): double-click in | Sheet | fixed | The main plan went blank for about 500 ms while its picture was drawn. The picture is now drawn ahead in idle time, and the canvas is reused. The render dropped from 310 to 190 ms. |
| Added view: Esc with a view picked | Sheet | fixed | Esc did nothing. It now lets go of the view (AutoCAD: Esc clears the selection). |
| Added view cards: rename, move, pick | Sheet | ok | |
| Added view: enter and leave | Sheet | left | Still a full paint. The frame edge shifts about 3 px and the plan text is soft for one frame. See below. |
| Viewport to Title block switch | mode strip | left | The two mode strips overlap for one frame. |

Counts: 37 rows covering about 150 controls: 20 ok, 13 fixed, 4 left. Items 1 and 2 below are left too, but they are costs across the whole plan, not single controls.

## What is left, and why

1. **Every command step costs one app render (60–100 ms).** `openCommandLine` and `runCommand`
   call `repaint`, and each prompt step paints the desk. All are patches, not full paints, so
   nothing flashes. Making a step cheaper means a command-line slot outside the render, a
   main.ts change too big for this pass.
2. **Idle page draws can delay a click.** `warmSoon` in main.ts runs `warmSetPrintedWords`
   in idle time, and one draw takes 80–200 ms. A click that lands during one waits. Needs
   Isaiah's call: smaller idle slices, or stop warming while the plan is open.
3. **Entering or leaving an added view is a full paint.** `skeletonInMode` (mode-paint.ts) does
   not know a live view: the main viewport is redrawn as a picture, so the skeleton changes
   shape. The frame edge shifts about 3 px and the plan text is soft for one frame.
   Teaching mode-paint the live-view swap is a shared-core change; it needs Isaiah's go-ahead.
4. **Calibrate Drawing Scale goes in with a full paint.** The crosshair class, the stored scale
   line and the Calibrate card (a form bound at paint time) are all in the skeleton. I tried
   carrying the first two in place, but the card needs binding after the switch, so I reverted it.
5. **Viewport to Title block:** the two mode strips overlap for one frame during the switch.
   It is in the shared title-bar and mode-strip code.
6. **F8 (ortho) does nothing.** AutoCAD's F8 turns on Ortho mode. Plot has polar tracking (F10)
   but no ortho. I did not invent it; Isaiah decides whether Plot should have it.

## Shared files touched

- `src/main.ts`: `dropPlanPick()` when leaving the plan; `takeDeskTool()`; `editHost.run`
  takes `then: { pick, tool }`; the quiet-toast regex; `syncSnapMenu()` before render on a tool
  settings change.
- `src/sheet/desk-tools.ts`: one guard in `beginDeviceResize` (the tag under a grip pad).
- `src/shell/zoom-control.ts`: `syncSnapMenu()`.
- `src/styles/chrome.css`: a check icon hides when its row is off.
- `src/sheet/context-menu-bind.ts`: focus goes back on close. The schedules checker adds keys in
  `onKey` in the same file. The two changes do not overlap.
- `src/sheet/edit-spec.ts`, `src/sheet/edit-command.ts`: the one-paint finish for one-step commands.
