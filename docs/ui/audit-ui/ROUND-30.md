# UI audit, round 30

2026-10-14, on `claude/gallant-brahmagupta-12ilw6`. First round 29's Left items 2 and 3 (a picked door), then a fresh pass on the area least recently audited: the Annotate tools on the plan (Dimension, Measure, Text box, Callout, Match line, Arrow, Pen, Freehand). No round had looked at Dimension, Match line or Freehand; Measure and Text box only in passing. The desk is compared with Rayon (`docs/ui/rayon-parity-audit.md`, Rayon's "Annotations: dimensions, leaders, text" and "Measurement: distance & area" pages in the reference folder) and the house rules (`docs/ui/writing-rules.md`). Nothing printed changes this round. Calls marked **made by Claude** are dated 2026-10-14, and Isaiah may overrule them (`docs/spec/v2/typicals-decisions.md`, "UI audit 30").

## How I checked

- **A dev server** on a throwaway jobs root inside the worktree holding the Sample School (`scripts/audit-ui-19-job.ts`), driven by `scripts/audit-ui-30-look.mjs` at 1366 x 768 (draw a room, place a door, pick it, right-click it; open the Annotate menu; place and pick a Dimension; measure a distance; arm Text box, Callout, Match line and Freehand) and at 390 x 844 (the phone's Tools drawer, Measure armed). No page errors at either size, and no sideways scroll at 390. Restarted after the edits for the after pictures; server and jobs folder deleted after.
- **Pictures** are in `round-30/`: `a*` the picked door, `b*` Annotate at 1366, `c*` the phone. `*-pair.png` crops show before on top, after under the red bar.

## Round 29's Left list

| # | Round 29 said | Now | Where | Picture |
|---|---|---|---|---|
| 2 | A picked door's Layer row reads grey, like a dead control. | **Fixed** with the smaller honest change: the Layer reads as plain words ("Openings"), as Host does under it. A door can't move to another Layer on its own: it lives inside its Wall, and the Layer move only knows Devices, Shapes, Markers and Notes, so a list would offer a choice that does nothing. Hover says "Doors and windows stay on Openings". **Made by Claude.** | `sheet/wall-panel.ts` | `a1-door-picked-1366` |
| 3 | The right-click menu says "Delete the opening", the panel "Delete door". | **Fixed.** The menu names the kind, as the panel does: "Delete door", "Delete double door", "Delete sliding door" or "Delete window". **Made by Claude.** | `sheet/context-menu.ts` | `a2-door-menu-1366` |
| 1, 4, 5 | L01's fail-secure sentence; B01's demo scale bar; title block Expand at 390 px, N01's pendant Ceiling Type, the Typicals panel on a phone, elevator Typicals, the Snap menu's F10 and F11. | **Left**, as asked. | | |

I stayed out of bug hunt 28's work (amplifier and speaker printing, site plan copies, the AD-400 device list), and did not add a panic-bar Typical.

## Fresh pass: the Annotate tools

### Found and fixed

- **A picked Dimension's "Not linked" sat in a grey box**, like a field you could type in, while Length above it reads as plain words. The box is there to hold the Unlink button, which only shows when the Dimension is tied to a Shape. With nothing to unlink, Linked now reads as plain words. A tied Dimension keeps its box and button. **Made by Claude.** (`shell/dimension-panel.ts`.) Pictures: `b4-dimension-picked-1366` (before), `b4-after-dimension-picked-1366`, `b4-dimension-picked-pair`.
- **Pen and Freehand said "Set the first point"**, but both draw as you drag; a click sets nothing. The bar now says "Drag to draw", as their hover help already said "Press and drag to draw". **Made by Claude.** (`sheet/draw-ui.ts`.) Pictures: `b10-freehand-armed-1366`, `b10-after-freehand-armed-1366`, `b10-freehand-armed-pair`.
- **The bold word in the command bar took its comma with it**: Match line read "Set the first **point,** where this plan stops". The comma or full stop after the word now stays plain. **Made by Claude.** (`shell/command-bar.ts`.) Pictures: `b9-matchline-armed-1366`, `b9-after-matchline-armed-1366`, `b9-matchline-armed-pair`.

### Looked at and working

- **The Annotate menu** (`b0-annotate-menu-1366`): Dimension D, Measure DI, Text box T, Callout K, Match line ML, Arrow A, Pen P, Freehand. DI is AutoCAD's DIST; Rayon uses DS for Distance and DI for Dimension, but Plot already gave D to Dimension, so DI stays.
- **Dimension** (`b1` to `b4`): the prompt steps as Rayon's does, "Click the start point", "Click the end point or type a distance", "Place the dimension or type an offset", with the Offset pill in ft/in. The bar carries Linear and Aligned, Single and Chained, Once and Loop. The right panel shows Next dimension (Text, Ends, Round to) while armed, and a placed Dimension stays picked, with Layer, Style, Offset, Length and Linked, as Rayon's dimension properties.
- **Measure** (`b5`, `b6`): Distance and Area on the bar; the total shows on the canvas and in the bar, with Keep as text, as Rayon's takeoff tools put the total in the toolbar.
- **Text box, Callout, Match line** (`b7` to `b9`): each has its Next panel (Next shape with Size and Background; Next match line with See Sheet and a one-line help), and a prompt that steps.
- **Phone** (`c1-phone-annotate-390`, `c2-phone-measure-armed-390`): the Tools drawer shows Measure, Text box, Callout and Pen; Measure armed fits its bar inside the width.

### Found, not fixed (see Left)

- **Dimension and Measure say "Click the start point" and "Click the first point"**, while every draw tool says "Set the first point". Both read fine; making them match is a word change across two tools and their tests.
- **With a door picked, the right-click menu still offers Hide, Lock, Isolate and Move to Layer**, which act on the Wall's Layer, not the door's.
- **Text box's Size list shows Schneider's measured sizes** (5.04 pt, 6.29 pt, 9.96 pt). They match the printed set on purpose, but read odd beside 8 pt and 12 pt.

## Gates

- `tsc`: clean.
- Full vitest, one worker: 4158 passed, 3 skipped, none failed. New: `test/ui-audit-30.test.ts` (the door's Layer and menu word, Drag to draw, the plain comma, Linked in plain words).
- `npm run test:walk`: 97 steps, 0 failures. `npm run test:rail`: 33 states at 1366 x 768, none scrolls.
- `npm run test:rebuild`: 25 of 25 pages match. `npm run site:build`: 37 files, 13.83 MB.

## Left, ranked by how much they cost

1. **L01's fail-secure sentence for A1** still waits on Isaiah. I recommend dropping it from A1's Typical, since A1 is fail safe.
2. **The right-click menu on a picked door** offers the Wall's Layer actions (Hide its Layer, Lock its Layer, Isolate its Layer, Move to Layer). Either hide them for a door, or name them for the Openings Layer.
3. **Dimension and Measure prompts say "Click"** where the draw tools say "Set". Make them match ("Set the start point", "Set the first point").
4. **Text box sizes** read 5.04, 6.29 and 9.96 pt. Consider rounding the words (5, 6.3, 10 pt) while keeping the sizes.
5. **B01's floor plan art prints its own scale bar** (demo PDF), left as asked.
6. **Title block Expand at 390 px, N01's pendant Ceiling Type, the Typicals panel on a phone, elevator Typicals, a panic-bar Typical, the Snap menu's F10 and F11**: left, as asked.
