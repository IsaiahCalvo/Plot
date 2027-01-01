# Several viewports on one Sheet

**For Isaiah, in short:**

- A plan Sheet can hold more than one view of the same floor: the whole floor at 1/8", the MDF blown up at 1/4" in a corner, a small key view. Each view is a window on the one plan, not a copy.
- Move a Device in any view and it moves in every view. A Device shown in two views is still one Device: the schedules, the tags, the counts and Issue count it once.
- Double-click a view to work inside it, as you double-click the plan today. Only that view's plan zooms and pans; the paper holds still. Esc goes back to the Sheet.
- Click a view to pick it. Drag it to move it, drag its corner to resize it, and use its card to name it, pick its scale, turn it, lock its scale, hide layers in it, or delete it. Its edges snap to the other views and to the plan's edge.
- Each added view prints its title and scale under it, the way Schneider titles a drawing: **Enlarged Plan - MDF (120)** in bold, `1/4" = 1'-0"` under it.
- Agents get the same thing on the command line: `plot viewport list | add | set | remove`.

## How others do it

| App | What it does | What Plot takes |
|---|---|---|
| **AutoCAD** layouts | A layout is paper with a title block. `MVIEW` cuts any number of viewports into it; each is a clipped window into the one model space at its own scale (`XP` zoom, or the viewport scale list). Double-click inside a viewport (`MSPACE`) to work in model space through it; double-click outside (`PSPACE`) to go back. **Display locked** stops a pan or zoom from changing the scale. `VPCLIP` swaps the rectangle for a polygon or a closed polyline. `VPLAYER` / VP Freeze hides a layer in one viewport only. `VPROTATEASSOC` turns the view with its content. | All of it: many windows, one model; double-click in, double-click or Esc out; lock; rectangle clip now and a polygon later; per-view layer hiding; rotation. |
| **Revit** sheets and views | A view (Level 1 plan, Enlarged Plan - MDF) is placed on a sheet as a viewport. The viewport's **title** under it carries the view's name and its scale. A **callout** on the parent view draws a box with a bubble that names the enlarged view and its sheet; the enlarged view is the child. A view goes on one sheet only. Elements are counted once in schedules no matter how many views show them. | The title-and-scale under each view; callouts as the stretch goal; schedules read the model, never the views. |
| **Rayon** views | A View is a crop of the model with an origin, a scale and a lock, placed on a Page. Double-click a view to edit the model through it; the Page stays put. | The verbs and the chrome: View card in Rayon's 28 px controls, 12 px type, Lucide icons. |
| **QCAD Pro** | Layout blocks with viewports: paper plus holes into model space at a scale; contents are not copied; the viewport border can be hidden on print. | The same "a hole, not a copy" model (`docs/research/oss-building-blocks.md` §1). |

No open-source library ships paper-space viewports for the browser (LibreCAD has none, QCAD is a desktop app). Plot already owns the camera: the Sheet camera and the Viewport camera (`src/sheet/viewport-camera.ts`, AGENTS.md "two cameras"). Each extra viewport is that same Viewport camera with a fixed translate and zoom, so nothing new is invented: no new zoom, no new draw kernel.

## What Plot has today

- `Sheet.viewport` holds the plan's Underlay and typed Drawing Scale. Its box on the paper is fixed by the template (`viewportBoxInches`). Every Device, Shape, Pathway and Text box on the Sheet is stored in **Viewport inches**: paper inches inside that box, origin at its top left.
- `Sheet.enlargedPlans` (ledger G14, `src/document/enlarged-plans.ts`): extra frames on the paper, each with a paper frame, the plan point at its middle, and its own scale. They print and paint (underlay crop plus Devices) but you cannot work inside them.
- `Sheet.views` (`sheet-view.ts`): paper boxes that show a zoomed crop of the Underlay only. They are a look-at tool, not views of the model. They stay as they are.
- The key plan (`plan-furniture.ts`) is a schematic: one hatched box per plan Sheet of the floor. It is not a view of the plan.

## Data model

`sheetViewports(sheet)` in `src/document/viewports.ts` is the one list every caller reads:

```ts
type PlotViewport = {
  id: string;              // "main" for the first, else the stored id
  number: number;          // 1, 2, 3 on the Sheet: "B01/1" is the main view
  kind: "main" | "enlarged";
  title: string;           // "" for the main view (its title is the title block's)
  frame: PaperRect;        // paper inches
  center: PlanPoint;       // plan point at the frame's middle, Viewport inches
  k: number;               // paper inches per Viewport inch: 1 for the main view
  paperInPerWorldIn: number | null; // its real scale, null when the plan has none
  rotationDeg: number;     // clockwise, the content turns inside the frame
  locked: boolean;         // scale and center cannot change
  hiddenLayerIds: string[];// VP Freeze: layers this view does not show or print
  clip: { kind: "rect" };  // { kind: "polygon", points } later
};
```

- `viewports[0]` is the main view, built from what the Sheet already stores: frame `viewportBoxInches(sheet)`, `k = 1`, center the box's middle, scale `planScaleOf(sheet)`. Nothing new is saved for it.
- `viewports[1..]` are the stored extra views. **They stay in the PLT field `enlargedPlans`**, grown with optional fields: `rotationDeg`, `locked`, `hiddenLayerIds`. The field keeps its name so every job saved since G14 opens unchanged, every helper's code that reads it still compiles, and the PLT needs no version step. A field that is absent reads as its default (0, unlocked, no layers hidden), so an old PLT opens unchanged and saves byte for byte the same until he touches a view.
- The mapping is pure and lives with the type: `planToPaper(vp, p) = frameMid + k * R(p - center)`, `paperToPlan` its inverse, `viewportCamOf(vp)` the Viewport camera that shows it inside its own frame, `inView(vp, p)` the clip test.
- Every change is one undo step through the existing `enlargedPlan` action, with new ops `center`, `rotate`, `lock`, `layers` beside `add`, `frame`, `scale`, `rename`, `delete`. No new action type.

## Migration

Nothing to migrate. A PLT with no `enlargedPlans` has one view, the main one, exactly as today. A PLT saved with G14's enlarged plans has those as views 2, 3 and on, with no rotation, unlocked, every layer shown. Opening and saving a job without touching a view writes the same JSON.

## One renderer for the desk and the PDF

- **Print** (`print-enlarged.ts`, called from `print.ts`) draws the main view as today, then each extra view: a white frame, clipped to its rectangle, the content turned by `rotationDeg` about the frame's middle (one `cm` in the page), the Underlay crop, the Shapes, Pathways and Devices that fall inside, the border, then the title and scale under it. Devices print at their own paper size in every view, so a symbol is the same size at 1/8" and at 1/4", as Schneider's sets and AutoCAD's annotative blocks do.
- **Desk, not working inside it.** Every view that is not the live one is a passive picture on the paper (`viewport-paint.ts`): the Underlay crop drawn by pdf.js at the frame's own pixel size (sharp at 4x), the Sheet's Shape and Pathway layers (the same SVG the live plan uses, with its `data-` hooks taken off so no desk lookup can land on it), and each Device's symbol and tag at paper size. Pointer events go to the frame only (pick, move, resize). The split view's live panes draw the same paper markup, so they show the views too.
- **Desk, working inside it** (Viewport mode). There is still exactly one live plan: the `.viewport-hit` element with its layers, tools and gestures. Entering a view's Viewport mode moves that element onto the view's frame, sets its world to the main box's size, and sets the Viewport camera to `viewportCamOf(vp)`. Every tool already turns a pointer into plan inches through that element's rectangle and the Viewport camera (`viewportInchesFromClient`), so placing, dragging, drawing, picking, the marquee and dimensions all work in the view with no change. The main view becomes a passive picture while you work in another one, so the edit shows there at once. Devices inside a live view are drawn at paper size too (`scale: 1 / k`), so they look the way they print.

## Hit testing and Viewport mode

- The extra views lie over the main view on the paper. A press on a view's frame picks that view; a press elsewhere in the main box is the main view, as today.
- Double-click (or double-tap) on an extra view enters Viewport mode in that view; on the main view it enters the main view, as today. The double-click handler asks `viewportAt(sheet, paperPoint)` (topmost extra first) which one, then calls the same `onFocus("viewport")` slice 2's page dispatch uses, with the view id set first. Esc, Done or a click outside the live view leaves. An added view goes back to its printed framing; the floor plan's main view keeps the view he left, and that view is what prints (see "The main view works as AutoCAD's" below).
- Wheel and pinch inside a live view zoom only that view's plan about the cursor; the Sheet camera is frozen (two cameras). The zoom limits are taken relative to the view's own `k`, so a 4x enlarged view can still zoom in and out by the same steps as the main view.
- A view whose `rotationDeg` is not 0 opens Viewport mode turned, as it prints, and stays turned while you work in it (see "Working inside a turned view" below).

- **Ctrl+0 (Cmd+0) inside a Viewport fits the plan, as AutoCAD's ZOOM Extents does** (Isaiah, 2026-12-27, KAL-1020): all that is drawn on the plan, without the page's blank margins, stands in the middle of the frame with a thin even edge (`src/sheet/plan-extents.ts`). It glides there in 220 ms and every press does the same. Where the scale it prints at is as good a fit it stays, and the plan is only centered. As with any zoom in here, leaving takes the view as what prints, and leaving halfway takes the fit. The page moves only when part of the frame is out of sight: then it fits too. Fit width and Fit height fit the plan that one way. A locked view fits the page. A page Plot lays out itself (schedules, the riser) goes back to how it prints. What is left of a trackpad swipe does not move a fit (`src/sheet/wheel-tail.ts`).
- **A page can be zoomed out past Fit page and stays there** (Isaiah, 2026-12-27: "It doesn't just let me scroll out"). It used to spring back to the fit.

## Polish (2026-10-06)

- **The main view keeps its full tags.** While you work inside an added view, the main view is a picture, and it now draws each Device exactly as the plan does: the symbol and its full tag bubble, laid out by the same tag code (`stillDeviceLayerHtml`: the live device layer with every desk hook taken off). It used to show a symbol and a small name.
- **Hidden layers stay hidden.** A layer a view hides (its Layers list, AutoCAD's VP Freeze) is hidden while you work inside that view too, the floor plan included. The live plan draws from the Sheet as that view sees it (`sheetSeenBy`).
- **The readout reads the view.** Inside an added view the bottom strip shows that view's scale (`1/4" = 1'-0"`) and 100% at its printed framing; it used to show the plan's scale and 200% or 400%. Zoom to 100% goes back to the printed framing.
- **A turned view stays turned** (built 2026-10-06, see the last section).

## Adding, moving, sizing, snapping

- **Add**: the command "Add a view" (and the existing "Add an enlarged plan") asks for a box drawn on the main plan. The new view lands at the top right of the main box at 1/2" = 1'-0" (or the largest standard scale bigger than the plan's whose frame fits; G14's rule), and the card's Scale list offers every architectural scale, smaller than the plan's too (a key view), titled for the closet on this floor when there is one ("Enlarged Plan - MDF (120)"), and picked so its card opens.
- **Move and resize**: drag the frame; drag the corner grip. The frame stays inside the main box with room for its title.
- **Snap and align**: while dragging, each edge and middle of the frame snaps to the edges and middles of the other views and of the main box within 0.12 in, and to the nearest 1/8 in otherwise (`snapFrame`, pure, tested).
- **Card**: Name, Closet, Scale, Turn (0, 90, 180, 270), Lock, Pan (drag inside the frame to slide what it shows), Layers (one checkbox per layer), Delete. Changing the scale keeps the frame's size, so the view shows more or less of the plan, as AutoCAD does. Alt while dragging turns snapping off. A locked view refuses scale and pan with words that say how to unlock it.

## Titles and scale labels

Schneider's drawing titles inside a frame are Arial Bold 10 pt, Title Case, no underline (`docs/design/schneider-guide/README.md`, type table; `wall-layout.md` titles). Its plan titles read "Floor Plan - Floor 3" (`floor-plan.md`). So an extra view prints, left under its frame:

```
Enlarged Plan - MDF (120)        Arial Bold 10 pt
1/4" = 1'-0"                     Arial 8 pt
```

and "Not to scale" when the plan has no scale. The main view prints no title: its title is the title block's drawing title, as on every Schneider plan. The title block's Drawing Scale stays the main view's scale; it never says "As noted" unless a later ruling asks.

## The key plan

The key plan stays Plot's schematic furniture (one box per plan Sheet of the floor, this one heavy). It is not a view because it shows Sheets, not the plan. A later step can make "Key plan" a view kind: the whole floor at a tiny scale with the part this Sheet shows hatched, built from the same `PlotViewport` with `kind: "key"`, devices hidden by `hiddenLayerIds`. Nothing in this model blocks it.

## Never counting twice

A view shows Devices; it never holds them. Every schedule, tag, count, the Patching Schedule, the BOM, the checker and Issue read `document.devices`, where each Device is stored once with one placement. A view draws a tag for each Device inside it, so a Device in two views shows its tag twice on paper, which is what the drawing is for, and it is still one row everywhere. `test/viewports.test.ts` adds a view over Devices and checks the device list, the schedules' row counts and the Issue warnings do not change.

## Command line for agents

Views are named by the Sheet and their number: `B01/1` is the main view, `B01/2` the first added view.

```
plot viewport list <job> [--sheet B01]
plot viewport add <job> --sheet B01 --crop x,y,w,h [--scale 1/4"] [--title "Enlarged Plan - MDF"] [--at x,y] [--size w,h]
plot viewport set <job> B01/2 [--title ..] [--scale ..] [--at x,y] [--size w,h] [--center x,y] [--rotate 90] [--lock|--unlock] [--hide-layer L] [--show-layer L]
plot viewport remove <job> B01/2 [B01/3 ...]
```

`--crop` and `--center` are Viewport inches (like Device spots); `--at` and `--size` are paper inches. `list` gives each view's frame, scale label, center, rotation, lock, hidden layers and the tags of the Devices it shows. The main view refuses `set` for frame, scale and rotation: its box is the template's and its scale is the plan's calibrated scale.

## The split view

`docs/ui/split-view/DESIGN.md` tiles the window into panes, each a live picture of a Sheet with its own camera; the active pane is the one real desk. The two fit without touching each other:

- A view pane draws the paper markup, and the extra viewports are part of the paper markup, so every pane shows them. Only the real desk has a live viewport.
- Viewport mode (main or extra) is desk state, so it lives in the active pane only. Making another pane active leaves Viewport mode, as a click outside the plan does.
- The split's "later: several viewports on one infinite canvas" is a board of Sheets; this design is several viewports on one Sheet. A board item that is a Sheet carries its viewports with it.

## Stretch: callouts (built, see "Callouts" below)

A callout on the main view (a box or cloud around the area, a leader, and a bubble naming the enlarged view's number and Sheet) is a Shape kind that points at a viewport id, so it follows the view's crop when the view moves or is deleted. Not built in this round.

## Files

- `src/document/viewports.ts`: the list, the mapping, snapping, titles (pure, tested).
- `src/document/enlarged-plans.ts`, `enlarged-plan-actions.ts`: stored fields and ops grown.
- `src/document/print-enlarged.ts`: print every extra view, turned, with Shapes and Pathways, titled.
- `src/sheet/enlarged-plan-ui.ts`, `-bind.ts`, `-paint.ts`, `viewport-paint.ts`: passive pictures, card, snapping, live view.
- `src/sheet/desk.ts`: which view is live, the live element on its frame, double-click dispatch.
- `src/agent/commands-viewport.ts`: the CLI.
- `test/viewports.test.ts`.

## Polygon clip (2026-10-06)

**For Isaiah, in short:** a view's frame can be any closed shape now, not only a rectangle. Pick the view, then in its card's **Shape** list pick **Notch top right** (or any corner) to step it around a title or a table, or **Draw a shape** and click each corner on the paper. Click the first point or press Enter to close it; Backspace takes the last point back; Esc stops. Drag a corner handle to move it, click the small round handle in the middle of an edge to add a corner there, double-click a corner to remove it. **Rectangle** puts the plain box back. The plan outside the shape is hidden on the desk, while you work inside the view, and in the PDF.

- **Model.** `EnlargedPlan.clip` holds the shape as points from 0 to 1 across the frame's box (`view-shape.ts`). The box is always the shape's bounds, so moving the frame moves the shape and resizing it stretches the shape, and every old job (no `clip`) is a rectangle and saves byte for byte the same. `PlotViewport.clip` is `{ kind: "polygon", points }` in paper inches.
- **One step, plan held still.** The `shape` op takes paper points (or null for the rectangle). The box becomes the shape's bounds and the view's middle becomes the plan point that was drawn at the new box's middle, so the plan does not jump on the paper when the edge changes, turned views too. A shape that is just its box saves as the rectangle.
- **Refused, in words.** Fewer than three points: "A view's shape needs at least three points." Edges that cross (a bow tie): "The shape's edges cross. Draw it so no edge crosses another." Under 1 in either way: "The shape is too small. Make it at least 1 in across each way." The view stays as it was.
- **Desk.** A shaped frame lets presses through its box and takes them only inside the shape (`clip-path` on a hit layer, the plan layers and the Devices), with its edge drawn as an SVG outline. Working inside it, the live plan is cut to the same `clip-path` and the live edge follows the shape.
- **Print.** `print-enlarged.ts` clips to the shape's path (`W n`) instead of the rounded box and strokes the same path. Square corners: AutoCAD's polygonal viewports have none.
- **Hits and Devices.** `insideView` tests the shape (even-odd), so `viewportAt`, `viewShows`, the Devices a view draws and the CLI's device list all leave out what falls in a notch.
- **CLI.** `plot viewport set B01/2 --notch tr[,w,h] | --shape "x,y x,y x,y" | --rect`; `add` takes `--shape` and `--notch` too; `list` gives `shape` as "rectangle" or the points in paper inches.

## Callouts (2026-10-06)

**For Isaiah, in short:** pick a view and set its card's **Callout** to **Box** or **Cloud**. The main plan then shows a box (or cloud) around the part that view blows up, with a leader to a round tag that reads **1** over **B01**: the view's number over the Sheet it is on. The view's title wears the same tag, so you can match the two at a glance. It draws and prints by itself and follows the view: pan it, change its scale, turn it, reshape it, and the callout moves; delete the view and it goes; renumber the Sheets and the tag changes. **None** takes it off.

- **Model.** `EnlargedPlan.callout` is `"box"`, `"cloud"` or absent. Nothing else is stored: `view-callout.ts` works the outline out each time from the view (`paperToPlan` of the view's outline, so a turned or shaped view's callout is its real area), so it never goes stale.
- **Number.** The first view added is **1**, the next **2** (the main view has no number on paper). The CLI still names views `B01/2` (the Sheet's second view); `plot viewport list` gives both `viewport: "B01/2"` and `tag: "1/B01"`.
- **Look.** Revit's callout: a box with round corners around a square-on area (a cloud follows Plot's revision-cloud scallops, `cloud.ts`), a straight leader from the nearest corner to a detail bubble set up and to the right (left or down when the plan's edge is near), the bubble split across, number in bold over the Sheet. The title's bubble sits left of the title. Schneider's sets have no callouts; this follows AutoCAD and Revit, the way Plot's key plan follows a drafter's habit.
- **One renderer.** The callout and the title bubble are typical-drawing prims, drawn by `generatedColumnSvg` on the desk (in the live plan's world, so they pan and zoom with the main view, and in the main view's picture while you work in an added view) and by `drawGeneratedColumn` in the PDF, inside the main view's clip and under the added views.
- **CLI.** `plot viewport add|set ... --callout box|cloud|none`.

## The key plan as a view (2026-10-06)

**For Isaiah, in short:** when one floor is too big for one Sheet and you cut it across two or more Sheets from the same floor plan, each Sheet's key plan now shows the real floor, small: the floor plan itself, each Sheet's part outlined with its number, and this Sheet's part hatched. It redraws by itself when a plan moves or changes. Sheets cut from different drawings (one PDF page per part) share no picture of the whole floor, so they keep the old key plan of numbered boxes.

- **What counts as one floor.** The Sheets the key plan already listed (`keyPlanSheets`: Section B plans on the same floor and building, two or more, no site plan) whose floor plan is the same file and page. Each Sheet's part is its main view's box mapped onto that page through its own placement; the key shows every part together.
- **A view, worked out.** `keyPlanView` (`key-plan-view.ts`) builds a `PlotViewport` of `kind: "key"`: its frame sits where the key plan always sat (lower right, left of the north arrow), at most 2.4 by 1.5 in, its middle the middle of the parts, its zoom the tiny one that fits them. Nothing is stored, so it never goes stale and old jobs save the same. Key plans print no scale, as drafters set them ("Not to scale" in `viewport list`).
- **One renderer.** The floor plan is painted into the key's frame by the same code as any view: `enlarged-plan-paint.ts` on the desk (the desk hands the key view in) and `viewportCm` plus the plan code in the PDF (`drawKeyView`), the floor plan alone, no Shapes, pathways or Devices. The frame, outlines, numbers, hatch and KEY PLAN are plan furniture prims over it, drawn by `generatedColumnSvg` and `drawGeneratedColumn`. The furniture now sits over the plan on the desk too (z 4), as it prints last.
- **CLI.** `plot viewport list` adds `B01/key` with each Sheet's part; `set` on it says the key follows the Sheets by itself. To cut a floor across Sheets: `plot sheet plan <job> B01 --file plan.pdf --scale ... --at x,y` and the same file on B02 `--at` its own part (`--at` is the plan's top left corner, Viewport inches).

## Working inside a turned view (2026-10-06)

**For Isaiah, in short:** double-click a turned view and it stays turned while you work in it, the way it prints. Drag a Device and it follows your cursor. Draw a wall with Shift and it snaps to 15° steps of the plan, so it stays square to the building. Drag a box to pick and it picks what you see inside the box. Move plan, resizing, a camera's aim and a library drop all follow the cursor too. Device tags stay upright, as on the PDF. Nothing prints differently.

**One shared transform.** The Viewport camera (`viewport-camera.ts`) now carries the view's turn: `local = (xIn, yIn) + R(turn)(plan × zoom)`, the same mapping `planToPaper` prints with. `viewportCamOf(vp)` builds it for a turned view, so its center sits on the frame's middle, turned. The live `.viewport-hit` never turns (the frame is square on the paper); only `.viewport-world` does (`rotate()` in `viewportWorldTransform`). So the frame's client rect is still the right origin and `clientToViewportWorldInches` only has to undo the turn. Zoom about the cursor, Fit and zoom to a box (`viewportCamCentered`) keep the turn; a pan is already in screen space.

Every place that turned a screen move into plan inches on its own now goes through the same camera:

| Where | Now |
|---|---|
| `device-drag.ts` (Device drag, Shift hold) | `screenDeltaToPlan`; Shift holds a plan axis. A tag drag stores the paper move (tags stand upright). |
| `move-plan.ts` (drag, Shift, arrows, screen scale) | `screenDeltaToPlan`, `arrowToPlanAxis`, `paintedScale`. |
| `desk-tools.ts` (Device resize, Underlay nudge, guide pull, arrows) | `screenDeltaToPlan`, `paintedScale`, `arrowToPlanAxis`. |
| `library-place.ts`, `stencil.ts` (drops and the ghost) | `viewportInchesFromClient`, both cameras and the turn. They ignored the plan camera before, so a drop in a zoomed view landed off too. The ghost is sized by both cameras and turned with the view. |
| `view-cone-drag.ts` | `headingToward(..., turnDeg)`: the plan's heading, Shift snapping 15° of the plan. |
| `desk-tools.ts` marquee, `edit-pointer.ts`, `edit-pick.ts`, `select-ui.ts` | `turnedMarquee` / `pickByMarquee({ turnDeg })` in `select.ts`: the screen box as a turned box on the plan, Window or Crossing read on screen, drawn as a polygon. |
| `manage-drag.ts` (Marker drag, arrows) | measures with a length, not an x; `paintedScale`, `arrowToPlanAxis`. |
| `dimension-ui.ts`, `text-edit.ts`, `underlay-detail.ts` | `paintedScale` (a turned box paints a wider client rect); the Underlay's sharp detail finds the part on screen through the turn. |
| `key-place.ts` (place from the keyboard) | inverts the map from three probes, not two. |
| `canvas-feedback.ts` (length pills) | upright on screen. |

`liveViewportTurn()` is the live view's turn for the gestures that measure pixels; the desk sets it with its camera (`rememberViewportCam`, and on every paint). Outside a turned view it is 0, and every function hands its input back unchanged, so the main view and unturned views behave as before.

**Words.** Device tags and their leaders counter-turn (`.viewport-world[data-turned]`, CSS `rotate`), so they stand upright like the PDF, which lays tags out on the paper. A tag may take a different side than on the PDF: the desk lays tags out in the plan and the PDF on the paper. Text boxes, room names and dimension words turn with the plan, as `print-enlarged.ts` turns them (one `cm`). At 180° they read upside down on the desk exactly as on the paper.

**Not changed, on purpose.** A selection frame and its handles are square to the plan, so in a 30° view they sit turned with it, as in AutoCAD. The marquee picks plan things inside the box even where the frame's clip hides them, as it did before in any view. The card's Turn offers quarter turns; `plot viewport set --rotate 30` gives any turn.

**Proof.** `test/turned-view.test.ts` (30° and 90°): the camera puts each plan point where the PDF does, a click maps back, Device and tag drags follow the cursor, zoom and Fit keep the point still, a cone's heading and Shift snap are the plan's, the marquee picks what looks inside and reads Window on a left-to-right drag, arrows step along plan axes. `scripts/turned-view-look.mjs` on the built site at 1440 x 900, 30° then 90°: the view opens turned; Issue before and after working in it prints the view's frame pixel for pixel the same; a Device drag lands 0 px off the cursor; a resize handle grows the Device; a Shift line lands on a 15° plan step; the marquee picks SW-1-01; Move plan moves the plan 40, 18 px for a 40, 18 px drag; a library drop's middle lands 0 px off the click; undo takes it back; after a reload the view still opens turned.

## Plot's own pages (2026-10-22)

Isaiah: a double-click on a plan said "Viewport", the same double-click on a riser, a wall layout, a schedule or a detail page said nothing, so he could not tell what he could change. One rule now, AutoCAD's: a double-click inside any page's Viewport goes into Viewport mode, with the same strip, blue frame and Done. Ctrl+wheel zooms and the wheel pans inside the frame, and the view stays after Done, as on a plan; it never changes what prints. On Plot's own pages the double-click still opens what is under it too (the door type in Typicals, the row in its table, the closet card), so one double-click does both. The page's own picks (rows, door types, wall boxes, riser groups) work the same in either mode. Walk: `scripts/detail-select-viewport-walk.mjs`.

## The main view works as AutoCAD's (2026-11-13)

Isaiah: zoom inside a Viewport stopped at a distance, he could not pan, and leaving zoomed back out to what it was. "It should maintain that, just like it does in AutoCAD." So on a floor plan (Section B) the main view follows AutoCAD's MSPACE rules:

- **No working zoom limit.** `VP_MIN_ZOOM` / `VP_MAX_ZOOM` are 1/500 and 500 times (they were 0.35 and 3.2).
- **The mouse wheel zooms** about the cursor inside the Viewport (`isMouseWheelClick` in `wheel.ts`); a trackpad or Magic Mouse scroll still pans, and Ctrl/Cmd + wheel or a pinch zooms as everywhere. The wheel button, Space and the Pan tool pan.
- **Leaving keeps the view, and it is what prints.** On leaving, the desk hands the working camera to `onPlanViewLeft`; main.ts applies `setPlanView`, which scales everything on the plan by the zoom about the frame's corner and slides it by the pan (`local = (xIn, yIn) + plan * zoom`, the camera's own mapping), Layers locked or not, with the plan's scale growing by the same amount so lengths stay true. One undo step. The plan holds still on every frame of the leave; symbols and tags, drawn bigger while zoomed in, settle in 200 ms to the paper size they print at (`is-paper-settle`).
- **The scale button reads the scale the view will print at** while he zooms.
- **Lock view** (`Sheet.viewLocked`, action `setViewLocked`, a button in the Viewport strip) is AutoCAD's Display Locked: a zoom or pan inside moves the Sheet and nothing printed changes.
- Riser, schedule and other pages Plot lays out keep the look-around view (kept after Done, never printed); added views go back to their framing.

Walk: `scripts/viewport-keeps-view-walk.mjs` (17 checks). Test: `test/viewport-keeps-view.test.ts`.

## Per-view overrides (2026-12-08, KAL-920)

**For Isaiah, in short:** an added view can fade a Layer for that view alone. Set cameras to 100% and everything else to 25% in the MDF view, and only that view looks that way, on the desk and in the issued PDF. The plan, the other views and the Layer itself stay as they are.

This is Rayon's Override mode for views (docs.rayon.design, Views: visibility, style, text and opacity per view), cut to the part Plot can draw the same everywhere today: visibility (the hidden Layers above) and opacity.

- **Stored** as `layerOpacity` on the stored view (`Sheet.enlargedPlans[]`): Layer ids to 0 to 1, whole percents. Absent by default, so a job saves byte for byte as before until a view sets one. A Layer in it **takes the place of** the Layer's own opacity in this view: 100% shows a Layer whole here though it is faded everywhere else.
- **One undo step each** through the `enlargedPlan` action: `opacity` (the whole set) and `clearOverrides` (every Layer shown, at its own opacity).
- **The card.** The Layers fold lists each Layer with its opacity in this view: Own, 100%, 75%, 50%, 25%, 10%. A Layer hidden in the view can't be faded until it shows. The button reads "Layers · 1 hidden, 3 faded", and "Clear this view's changes" takes them all off. The view's menu offers the same clear.
- **Desk.** The painters read the desk's fades as they draw (layer-fade.ts), so each view's still picture is drawn inside `withDeskFades(viewFades(desk, view))`. A view with no overrides shares the plan's one picture, as before. The floor plan's crop takes the same fade as CSS opacity.
- **Print.** `drawEnlargedPlans` swaps the page's `layerFades` for the view's while it draws that view's plan and Devices, then puts them back.
- **Agent.** `plot viewport set B01/2 --fade layer-cameras=100,layer-walls=25` (`=own` takes one off), `--clear-overrides`. `viewport list` shows `layerOpacity` in percent.
- **Not yet:** a style (color, line weight) per view, and a fade on one Device rather than its Layer. Both need the view's own paint path for each mark; nothing in this model blocks them.
