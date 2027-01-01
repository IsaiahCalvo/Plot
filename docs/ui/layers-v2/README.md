# Layers 2 (2026-10-13)

Four layer ideas from cadcraft's layer model, which is AutoCAD's. Before, a Layer could only hide or lock on one Sheet. Rulings: `docs/spec/v2/typicals-decisions.md`, "Layers 2".

| Idea | AutoCAD | Where you find it in Plot |
|---|---|---|
| **Don't print** | Plot / No Plot | The printer on each Layers row. It shows on the desk and stays off every printed page. |
| **Hide in one view** | VP Freeze | The framed eye on each Layers row while an added view is picked or you work in it. Also the view's right-click menu ("Hide Layers in this view…", "Show hidden Layers"), the canvas menu inside a live view ("Hide its Layer in this view"), and the view card ("Layers · 1 hidden"). |
| **Isolate / Unisolate** | LAYISO / LAYUNISO | Type `LAYISO` or `LAYUNISO`. Or right-click a pick and choose "Isolate its Layer". Or use the row menu's Isolate. A bar over the list says what is kept and has Unisolate. |
| **Match Layer** | LAYMCH | Type `LAYMCH`, or right-click a pick and choose "Match Layer…". Then click something on the Layer you want. |

Each change is one undo step. Isolate and Don't print are saved in the PLT. The issued PDF leaves out Don't print Layers on the main plan and in every added view. Issue warns when Layers are still isolated on a Sheet in the set.

Schedules still count Devices on a Don't print Layer. Don't print hides a drawing, not a Device you install.

## Layer sets and Layer Walk (2026-11-17)

Both sit in the More menu (`…`) in the Layers panel head.

- **Layer sets** are AutoCAD's Layer States. **Save these as a set…** keeps every Layer's show, lock and print from this Page under a name, such as "Cameras only". Click a set to apply it to this Page. Its own `…` has **Apply to every plan Page**, **Update from this Page**, **Rename** and **Delete**. Saving under a name you already have updates that set.
  - Show and lock belong to each Page; print belongs to the job, so applying a set sets print for every Page.
  - A Layer you add after saving the set stays as it is. Applying a set ends an Isolate on that Page.
  - Each change is one undo step. Sets save in the PLT (`layerSets`); an older job without them opens as before. The model is ported from CADCraft's `run_state_*` commands (`src/document/layer-sets.ts`).
- **Layer Walk** shows one Layer at a time and writes nothing to the job. Click a row to see that Layer alone; Ctrl or Cmd adds or takes one off; Shift takes a run. Up and Down step to the next row while the Layers panel has the keys. The floor plan, tags, view cones and the status Layers stay as they are, so a camera still shows its tag.
  - **Close** or Esc puts every Layer back. **Keep** writes what shows to the Page as one undo step.
  - Any edit to the Page's Layers, another Page, or Issue ends the walk, so the issued PDF always shows the Page as saved.
  - The rules follow Open CAD Studio's `layer-walk.md` (behaviour only; no code taken). Code: `src/document/layer-walk.ts`, `src/sheet/layer-walk-ui.ts`.

## Pictures

From `node scripts/layers-v2-look.mjs <dev server> docs/ui/layers-v2` (1440 x 900 unless named):

- `01-dont-print-cameras-1440.png`: Cameras marked Don't print. The printer stays in view, and the cameras stay on the plan.
- `02-menu-isolate-match-1440.png`: the right-click menu on a camera, with Isolate its Layer and Match Layer….
- `03-isolated-cameras-1440.png`: only Cameras show. The floor plan stays. The bar says "Isolated: Cameras" and has Unisolate.
- `04-layiso-prompt-1440.png`: `LAYISO` with nothing picked. The dock asks you to pick something on each Layer to keep.
- `05-match-layer-prompt-1440.png`: Match Layer waits for the click on the Layer to match.
- `06-view-hide-doors-1440.png`: Doors hidden in the Front doors view only. The main plan still shows them, and the card says "Layers · 1 hidden".
- `07-view-menu-1440.png`: the view's right-click menu with its two Layer rows.
- `08-phone-390.png`: 390 px wide. Nothing scrolls sideways.
- `09-working-in-view-1440.png`: working inside the view (Viewport mode there). The rows keep the framed eye for that view.
