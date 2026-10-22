# Riser controls: check of Oct 22, 2026

Area: every riser in the Sample School. That is the generated C1 riser (8 groups, MDF and IDF 1, one backbone) and the riser pages you add from the Sheet menu (network, paging, intercom, access, clock). The rule app is Visio. The test build is dist-site on port 8822, with Chromium at 1440x900. Proof: `node scripts/check-risers-walk.mjs` (45 checks, 5 filmed steps).

| Control | Where | Result | Note |
|---|---|---|---|
| Hover tip on a group, label, closet, backbone | C1 | ok | Shows after 700 ms. The closet tip now says "Drag it sideways to move it on its floor". The browser's second tip on a closet box is gone. |
| Click a group | C1 | fixed | It picked, but a toast said "12 Devices on B01" every time. Now it picks quietly, as a Visio shape does. |
| Click again: label or symbol member | C1 | ok | Visio's subselect. |
| Shift+click, Ctrl+click add or remove a group | C1 | ok | |
| Box select (drag on paper) | C1 | ok | |
| Ctrl+A | C1 | ok | |
| Tab / Shift+Tab between groups | C1 | fixed | After Ctrl+A or a box select they did nothing. Now they go on from the last group picked. |
| Arrow nudge, Shift+arrow | label member | ok | One undo step for each press. |
| Arrows on a locked page | C1 locked | fixed | They moved the labels. Now they say "This page is locked..." and change nothing. |
| Drag a label (guide, Shift locks the axis, Esc puts it back) | C1 | ok | |
| Label drag, typing, closet drag on a locked page | C1 locked | fixed | Same lock bug, same fix. |
| Type over a label | label pick | ok | Visio types over a picked shape. |
| F2, Enter, double-click label editor | label | ok | Shift+Enter adds a line. Esc keeps the typed words, as Visio does. |
| Click on paper while the editor is open | label | fixed | The editor stayed open and took later keys. Now the click keeps the words and closes the editor, as Visio does. |
| Delete / Backspace on a group | C1 | fixed | It did nothing. Now it asks "Delete 12 Devices?", like Delete on the bar. |
| Ctrl+C, Ctrl+X, Ctrl+D on a group | C1 | fixed | They said nothing, and the next Paste said "Copy something first". Now they say why: Plot draws the riser from your Devices. |
| Ctrl+V on the riser | C1 | ok | Nothing to paste: a riser has no pasted shapes. |
| Undo / redo (Ctrl+Z, Ctrl+Y, Ctrl+Shift+Z) | labels, closets | ok | |
| Esc (menu, member, group, nothing) | C1 | ok | Each press backs out one level. |
| Right-click a group label or symbol | C1 | ok | Put the label back, Use Plot's words, Edit the words, Show on plan. |
| Menu picks: Put the label back, Use Plot's words | menu | fixed | Their toasts popped up each time. Now they say "Moved the label back" and "Changed the label back to Plot's words", and they stay quiet like other edits. |
| Right-click a thin backbone line | C1 | fixed | It missed the 1 px line and opened the plan menu. The line now has an 8 px hit band (it picks from 3 px off) at any zoom. |
| Thin lines: click, hover | C1 | fixed | Same hit fix. |
| Shift+F10 / Menu key | any pick | fixed | They did nothing. Now they open the pick's menu. |
| Arrow keys, Home, End in a shape menu | menu | fixed | The arrows stopped at the ends. Now they wrap, and Home and End jump. (Shared file context-menu-bind.ts.) |
| Tip over an open menu | menu | fixed | A tip popped up over the menu. Now it waits until the menu closes. |
| Click a closet box | C1 | fixed | It did nothing. Now it outlines the closet as a Visio pick. |
| Enter / F2 on a picked closet | C1 | fixed | Opens its card, the same as a double-click. |
| Left / Right on a picked closet | C1 | fixed | Moves it one place along its floor in one undo step, the same as a drag. |
| Up / Down, Delete on a picked closet | C1 | fixed | Says it keeps its floor, or where to remove it. |
| Click a backbone, Enter / F2 | C1 | fixed | Picks it, and Enter opens the Closets pane. |
| Drag a closet sideways | C1 | ok | It settles in place, Esc cancels it, and "only closet on its floor" shows on the two-story job. |
| Branch lines follow a closet drag | C1 | ok | |
| Double-click a symbol | C1 | ok | Opens its plan with the Device picked. |
| Double-click a closet | C1 | ok | Opens its card. |
| Double-click a backbone, "Edit the backbone" | C1 | fixed | The app repainted and the pane popped in. Now the pane slides in, with no full paint. |
| Riser card's Closets / Backbones links | right panel | fixed elsewhere | These go through page-go.ts, which claude/check-sheets fixes the same way. I took my copy out so the two branches merge cleanly. |
| Double-click empty paper | C1 | ok | It does not enter the Viewport. |
| Ctrl+wheel, wheel, Shift+wheel, space drag, middle drag | C1 | ok | |
| Ctrl+0, Ctrl+=, Ctrl+- | C1 | ok | A 1 px settle after a zoom comes from the shared camera. |
| Right panel: Lock, Unlock, More, In the set | page pick | ok | |
| Right panel with several groups picked: Align | multi pick | fixed | Align showed and said "Pick something to align" in red. It is hidden now (shared file selection-panel.ts). |
| Selection bar: Move to Sheet, Send to closet, Typical, Status, Delete | group pick | ok | Filmed with no flash. |
| Riser closet flows: send to closet, undo | bar menu | ok | |
| First click on a Shape | paging, LENS, clock risers, system diagram | fixed | It picked the Viewport frame and needed a double-click into Viewport mode, where a zoom moved the drawing inside the frame. Now a click picks the Shape in Sheet mode, with the paper's own zoom, as on a Visio page. |
| Drag a Shape, drag on the paper (box select), Ctrl+A | same | fixed | They work in Sheet mode now. Before, they needed Viewport mode. |
| Tab / Shift+Tab | same | fixed | They pick the next or the last Shape; a group goes as one. Before, they moved focus to the rail buttons. |
| Type over a picked Text box | same | fixed | Your letters replace its words, as in Visio. Before, typing opened the command line. |
| F2, Enter, double-click on a Text box | same | fixed | They edit its words. A double-click no longer enters Viewport mode. |
| Shift+F10 / Menu key | same | fixed | Opens the picked Shape's menu (Edit text, Copy, Group...). |
| Arrows, Delete, Ctrl+Z, Esc | same | ok | They work on the pick. |
| Click again on a Shape in a group | same | fixed | The first click picks the group and the second picks that Shape alone, as in Visio. A drag, the arrows, Delete or typing then act on it alone, and Ctrl+Z puts it back. Esc goes back to the group. The model gained `selectItems` with `member: true`; every other pick still takes whole groups. |
| Floor plan B01: a click on a Device | B01 | ok | It still picks the frame (AutoCAD). The new rule covers only Section C plan Sheets with no Underlay. |
| First group pick on C01 | C1 | fixed | It took about 115 ms, because "Shown on" rebuilt the riser model and the schedules for each Device. That work is now kept once per job revision, and the first pick takes about 70 ms. |

## What is left, and why

- **Typing with nothing picked** on a diagram still opens the command line. That is a drawing tool, and it stays as it is.
- **A closet moved with the arrows lands in one frame.** Visio arrow nudges are instant too. A drag settles with an animation.
- **Closet undo and redo are instant**, as in Visio.
- **The selection bar floats over the riser drawing** (shared bar placement, owned by the Sheets checker).
- **A sub-pixel frame-border shimmer** shows in the film during the closet settle. You can't see it on screen.
- **The film check of a pane slide** can fail when the machine is busy: it then catches too few frames to see the slide.

Shared files touched:
- src/shell/selection-panel.ts
- src/styles/desk.css (riser section only)
- src/sheet/context-menu-bind.ts
- src/document/where-shown.ts: the per-job cache. The pick outline is left to claude/check-schedules.
- src/sheet/desk.ts and src/sheet/desk-tools.ts: one `isDiagramPage` test each. desk-tools.ts also keeps a member pick on a press.
- src/document/model.ts (`selectItems` gets an optional `member`), src/document/select.ts (`isMemberPick`) and src/sheet/edit-pick.ts (a member pick is not widened).

src/sheet/page-go.ts is back as it was, because claude/check-sheets fixes it.
