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
