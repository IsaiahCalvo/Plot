# Split view

**For Isaiah, in short:**

- The work area splits left and right, top and bottom, or into four. Each pane shows any Sheet (plan, cover, legend, riser, wall layout, panel layout, schedule Sheet, detail) or any schedule table.
- Every pane follows every change at once. Tables in a pane are the real grid: type in them, paste, pick rows. A pick in one pane outlines the same Device in every pane that shows it.
- You draw in one pane at a time, the one with the blue edge. Click any other pane and it becomes that pane, with its own zoom kept (Revit's rule: the view you click is the view you work in).
- One click (or the command "One view") puts it back to a single view. Plot keeps the layout per job in this browser.
- The phone never splits. It shows one view, as today.
- The schedule strip under the plan stays. It sits under the whole split area, and any table can also go into a pane of its own.

## The job

Tile the work area into panes with gutters you can drag, give each pane its own content and camera, and keep one model, one selection and one undo line under all of them. That is a **tiling split view**, not a docking system: no tabs inside panes, no floating windows, no drag-to-dock.

## How others do it

| App | What it does | What Plot takes |
|---|---|---|
| **Revit** | View > Tile Views (`WT`) tiles every open view; Tab Views (`TW`) goes back. Each tile is a live view with its own zoom. The active view has a highlighted frame; the ribbon and Properties follow it. A pick shows in every view that shows the element. | The active pane with a frame, independent zoom per pane, shared selection, one command back to tabs. |
| **Bluebeam Revu** | Window > Split Vertical / Split Horizontal, again inside a pane for four. Each pane has its own document tabs. **Sync** ties pan and zoom across panes (Page, Zoom, both) for comparing two sets. | Left and right, top and bottom, four. The pane picker. Sync is a later step (below). |
| **Figma** | One infinite canvas; you compare frames by putting them side by side on the canvas, not by splitting the window. Dev Mode and prototypes open in their own tab. | The later "several viewports on one infinite canvas" path. |
| **Rayon** (the chrome contract) | One canvas. Pages are frames placed on the model canvas (the Page tool, Page or Point mode); the Page panel lists them. No split window in its UI. | Nothing to copy for the split itself; the pane header uses Rayon's 28 px controls, 12 px type and Lucide icons. Pages on one canvas is the later step. |

## The library: split-grid (vendored)

| Option | Size (min+gz) | License | No-framework fit | Keyboard | Verdict |
|---|---|---|---|---|---|
| **split-grid** (Nathan Cahill, the Split.js author) | ~3 KB | MIT | Vanilla, CSS grid, no deps | None (we add it on the gutter) | **Chosen** |
| Split.js | ~2 KB | MIT | Vanilla, flexbox | None | One axis per instance; four panes need nested instances and two gutters that do not line up. |
| dockview-core | ~60 KB | MIT | Vanilla TS core | Some | A docking system: tabs, groups, floating, popout. Its own chrome fights Rayon's; far more than a split. |
| golden-layout 2 | ~40 KB | MIT | Vanilla TS | Little | Docking with tab stacks; last release 2023. Same chrome problem. |
| Lumino (JupyterLab) | ~100 KB+ | BSD-3 | Vanilla, but every pane must be a Lumino `Widget` | Yes | Takes over the widget lifecycle of the whole desk. |
| allotment | ~20 KB | MIT | React only | Yes | Plot has no React. |
| react-mosaic | ~40 KB+ | Apache-2.0 | React only | Little | Plot has no React. **Its model is stolen** (below). |

Why split-grid: four panes are a 2 x 2 CSS grid with one column gutter and one row gutter that cross, which is exactly Revit's and Bluebeam's four-up. split-grid drags grid gutters and does nothing else, so the pane header, the active frame and the content stay Plot's. It has no dependencies and has been stable since 2022.

It is **vendored** in `vendor/split-grid/` (MIT notice kept) rather than installed from npm, so the helpers building in parallel on this branch do not need a new `npm install` to keep compiling. Keyboard is ours: each gutter is a `role="separator"` with `aria-valuenow`; arrow keys move it 2% (Shift 8%), Home and End go to the limits, Enter or double-click resets to the middle, the same grammar as the schedule strip's edge (`schedule-dock.ts`).

## The pane model

Stolen from react-mosaic, cut down to the three shapes he asked for: a layout is a mode plus two ratios plus one content per pane.

```ts
type SplitMode = "single" | "columns" | "rows" | "quad";
type PaneContent =
  | { kind: "sheet"; sheetId: string }
  | { kind: "table"; table: OpenScheduleKind }   // camera, door, patching, access, cable, ...
  | { kind: "empty" };
type SplitLayout = {
  mode: SplitMode;
  ratioX: number;        // left column share, 0.2 to 0.8
  ratioY: number;        // top row share, 0.2 to 0.8
  panes: PaneContent[];  // 1, 2, 2 or 4, reading order
  active: number;        // the pane the desk works in
};
```

Pure functions in `src/shell/split-layout.ts`: pane rects from a mode, ratios and area; changing mode keeps the panes that survive (two to four adds the next Sheets, four to two keeps the active pane and its neighbour); a Sheet deleted from the job turns its pane empty; parse rejects anything malformed and falls back to one view. Tested in `test/split-view.test.ts`.

## One desk, many live panes

The desk (`src/sheet/desk.ts`, `desk-tools.ts`, `main.ts`) is one instance with module state: its cameras, its gesture handlers, its paint slots, and more than fifty `document.querySelector("[data-desk]")` calls across the code. Four copies of it would mean rewriting every one of those, and four sets of drawing gestures fighting for the same keys.

So the split keeps **one working desk and draws the other panes as live views of the same model**:

- **The active pane is the real desk.** The desk region keeps its place in the frame; the split sets four insets on it (`--split-t/r/b/l`) so it covers only the active pane's rectangle, as the schedule strip already shrinks it with `--sc-dock-h`. The desk's own resize observer fits the Sheet again. Every tool, mode, double-click and key works there unchanged, including Viewport mode's two cameras (AGENTS.md).
- **Other panes are live views.** A Sheet pane draws the same paper the desk draws (the paper markup is pulled out of `renderDeskRegionHtml` into `renderPaperHtml`, with no side effects on the desk's cameras or Move plan) plus the PDF plan from the same raster cache. It repaints on the next frame after every paint of the app, so an edit, an undo or a pick shows in every pane in the same frame. It is drawn inside a **shadow root**, so none of the desk's global lookups (`[data-desk]`, `[data-device-id]`, `[data-underlay]`) can ever land on it; the app's style sheets are adopted into the root, so it looks the same.
- **Each pane has its own camera.** Wheel pans, Ctrl+wheel or a pinch zooms about the cursor (the desk's `wheel.ts` rule), a drag with the middle button or Space pans, and the pane opens at Fit. The camera is the pane's, not the Sheet's: B01 can be in two panes at two zooms.
- **Click a pane to work in it.** A press in a view pane makes it the active pane: the desk moves to that rectangle and opens that Sheet at the pane's own zoom, and the Device under the press is picked in the same click. The pane that was active becomes a view of its Sheet at the zoom it had. This is Revit's active view.
- **One press does it.** A drag that starts on a Device in a view pane makes the pane the desk and drags the Device in the same press: the desk lands at exactly the pane's view, enters Viewport mode on the plan under the press (as a double-click does), and the press goes on there. With a tool armed (a draw tool, a Device being placed), a press in a view pane moves the desk there and starts drawing at that point. A press on empty paper with Select still pans the pane, and a click still just moves the desk. `src/shell/press-handoff.ts`, shared with the whole set.
- **Tables are live and editable in place.** A table pane mounts its own Jspreadsheet CE grid (`mountPaneGrid` in `schedule-grid.ts`): same columns, keys, sort, paste and Plot actions as the schedule strip, one undo step per edit, Ctrl+Z from the grid walks Plot's one timeline. It never needs to become the active pane.

- **The dock fits the active pane.** The tool dock is as wide as the active pane at most. When the pane is narrower than the dock, each group folds to its lead tool and its caret menu (Rayon's fold, `dock-fit.ts`); narrower still, the folded groups wrap onto a second row. It is never cut off and never scrolls sideways.
- **Pasting new rows works in a pane.** A block pasted into a table pane with rows past the last Device (with a Tag header) adds them as the schedule strip does: new Devices go to Unplaced, a clash opens the same Keep mine or Take Excel dialog, one undo step. The paste leaves the strip as it was.

## Zoom plans together

Bluebeam's Sync, as a choice in the view menu (and the command "Zoom plans together"): when it is on, zooming or panning one plan pane moves every other plan pane of the same scale and paper size to the same spot at the same zoom, the desk included. Plans of another scale, and Sheets that are not plans (risers, schedules, the cover), keep their own zoom. The paper point at the middle of each pane is what lines up, so panes of different sizes still match. It is kept in this browser (`plot.split.sync.v1`), off until you turn it on. While the desk is in Viewport mode its sheet camera is frozen (two cameras), so it neither leads nor follows.

## Shared selection

The selection stays the model's one `PlotSelection` (`document.selection`), so there is nothing to keep in step:

- A pick on the desk outlines the Device in every view pane that shows its Sheet (they repaint from the same selection) and washes its row in every table pane.
- A row picked in a table pane picks its Device. If the desk shows the Device's Sheet, the desk outlines it as today. If only a view pane shows it, the pick lands on that Sheet without moving the desk, and the view pane pans to it. If no pane shows it, the desk opens its Sheet, as the strip does today.
- Undo, redo and Delete come from the desk's global keys, so they work whichever pane holds the focus.

This is the same rule as slice 3 of `../ux-architecture/BUILD-PLAN.md` ("one selection"): the split adds no second selection model. When slice 3 lands Refs and `whereShown`, a view pane outlines riser groups, wall boxes and panel ports by Ref the same way.

## What each pane can show

- **Any Sheet** in the job, grouped by Section in the picker: plans, cover, Drawing List, legend, risers, wall layouts, panel layouts, schedule Sheets, details.
- **Any schedule table** from the Schedules pane: Camera, Door, Patching, Access Control Point, Cable, AV and Paging, BOM, LENS, Paging Zone, Amplifier, Station, Clock.
- The active pane picks its Sheet with the Sheet tabs, as today. A table in the active slot is not possible: the desk is always a Sheet. Picking a table for the active pane moves it to a view pane.

## The pane header

Each view pane has a 28 px header (Rayon's control height, 12 px type, tokens only): a picker button with the content's name and a chevron (opens the canvas menu: a Tables submenu, then every Sheet by Section), then "Work here" (Lucide `pencil`) for a Sheet, then close (Lucide `x`). Closing a pane in four goes to two; closing in two goes to one view. The active pane has no header; it has a 2 px accent frame, and the Sheet tabs above it are its picker.

## Commands and keys

- Command bar: **Split left and right**, **Split top and bottom**, **Split in four**, **One view**, **Next pane**, **Previous pane**.
- **F6** and **Shift+F6** move the focus to the next or previous pane (the Windows key for "next pane"). On a view pane, Enter makes it the active pane.
- A split button (Lucide `columns-2`) sits in the bottom strip after the zoom control and opens the same four choices; it turns blue while the view is split.
- On a view pane: + and - zoom, 0 fits the Sheet, Enter works there. A drag pans, Ctrl+wheel or a pinch zooms.

## Saving the layout

Per job, per browser: `localStorage["plot.split.v1:<job path>"]` holds the layout as JSON. Every read and write is in `try/catch`; a private window or blocked storage just starts at one view. Not in the PLT: two people opening the same job want their own split, and the PLT stays a drawing, not a window state. A layout that names a Sheet the job no longer has comes back with that pane empty.

## The schedule strip

The strip (`schedule-dock.ts`, slice 4) stays as it is: a band under the canvas you open from the Schedules pane. The split lives above it, in what is left of the work area, so the two never overlap. The strip's ... menu gets "Open in a pane", which moves its table into a pane of its own and closes the strip: one view splits top and bottom with the table below, two panes put it in the pane the desk is not in, four put it bottom right.

## Phone

Under 768 px there is no split: the layout is kept but drawn as one view, the active pane's Sheet on the desk, as today. The split commands say "Split view needs a wider window." The pane picker is the Sheet tabs.

## Performance

A view pane repaints only when the document or the selection changed since its last paint (identity check), at most once a frame. The PDF plan comes from the same raster cache as the desk and is never rasterised twice for one Sheet at one size. During a press-and-drag that starts outside the panes the view panes wait for the release, so four live panes on the Sample School cost one desk drag plus three repaints on release.

## Later: several viewports on one infinite canvas

The pane model is a list of panes, each with content and a camera. The infinite canvas is the same list with a position on a board instead of a grid cell:

1. `PaneContent` stays. A board item is `{ content, x, y, scale }` in board units; a pane is one board item seen through a fixed window.
2. The view-pane renderer already draws any Sheet as a self-contained paper at a transform. On a board it draws each item at its board position under one board camera (Figma, Rayon's pages on the model canvas).
3. The working desk becomes the item you double-click, exactly as a view pane becomes active today.
4. Sync (Bluebeam): a pane camera can follow another pane's camera in paper inches, which is a one-line link once cameras are pane state.

Nothing in the split stores grid cells in the model, so this path changes no saved data.

## Files

- `vendor/split-grid/` (MIT, vendored)
- `src/shell/split-layout.ts` (pure model, storage)
- `src/shell/split-view.ts` (host, gutters, headers, activation, keys, commands)
- `src/sheet/split-pane.ts` (a Sheet view pane: paper, plan, camera)
- `src/sheet/desk.ts` (`renderPaperHtml` pulled out, no behavior change)
- `src/sheet/schedule-grid.ts` (`mountPaneGrid`: a second grid instance)
- `src/main.ts` (install, one sync call per paint, pane grid handlers)
- `src/styles/split-view.css`
- `test/split-view.test.ts`

## A narrow pane's Sheet tabs (2026-10-06)

**For Isaiah, in short:** when you drag the active pane narrow, its Sheet tabs no longer shrink to a sliver and a bare "+". Once fewer than about three tabs would show, they fold into one page picker: the open Sheet's number and name ("B01 First Floor Plan") with a chevron. Click it for the list of every Sheet, grouped as on the strip, and pick one. "+" and Views stay beside it. Drag the pane wider and the tabs come back.

- `sheet-strip.ts` `foldIntoPicker` measures the strip with the tabs shown (so it never flips back and forth), and folds when they overflow into less than 140 px. It runs after every paint and when the card or its pane changes width (the same ResizeObserver, now on the pane too).
- The picker is `[data-tab-picker]` in `title-bar.ts`, a `data-sheets-menu` button, so it opens the list the strip's list button already opens (Excel's sheet list, Chrome's tab search). Rayon's narrow page bar does the same: one page name with a chevron.
