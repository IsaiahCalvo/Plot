# Generated pages with his edits on top

The shared model behind every page Plot draws for him: cover, legend, drawing list, riser, wall layouts, panel layouts, schedules and detail Sheets. Read with `README.md`.

## How it works today

Every edit runs through `applyAction` (`src/document/model.ts`), then a chain of in-step syncs: `linksInStep`, `runsInStep`, `wallsInStep`, `risersInStep`, `setSchedulesInStep`, `detailsInStep`, `patchingInStep`, `countersInStep`. Each sync calls its section's reconcile (`withWallFieldSheets`, `withRiserSheets`, `withSetScheduleSheets`, `withDetailSheets`, `withPatchingSheets`, `withFrontSheets`), which:

- works out how many pages the recipe needs, from the model;
- gives them ids by the Section's lowest free numbers, each recipe with its own rule;
- keeps an existing Sheet object when the id matches, so his Shapes, Notes and typed title survive;
- drops Sheets the recipe no longer needs, with whatever is on them.

His edits to generated content live in scattered places: `riser.labelOffsets`, `front.legendHidden|legendAdded|abbreviationsHidden`, `closetSettings`, `typical.pinned`, typed Device values that beat defaults, `scheduleCopies` (the Excel base). Each has its own panel, its own reset (or none) and its own CLI shape.

**What goes wrong** (found in the walk, details in each page file):

1. A page is known by its number, not by what it shows. A note on G05 stays on G05 when its closet moves to G06.
2. A page the recipe drops is deleted with his notes on it, silently (closet and panel deletes on the CLI walk).
3. Each generated section numbers itself, so Sections interleave (G04 Cable Schedule between wall layouts).
4. "Duplicate sheet" shows on every generated page; on a riser it replies `ok` and does nothing.
5. Double-click means five different things (Viewport on plans, closet card on G, Typical on L in Viewport mode, nothing on H, schedules, cover).
6. There is no way to keep a page as issued while the job changes, and no way to turn a generated page into a hand page.

## Target model

```ts
// On Sheet (optional, old PLTs read unchanged):
generated?: {
  recipe: RecipeId;            // "riser" | "wallLayout" | "panelType" | "schedule" | "detail" | "legend" | ...
  key: string;                 // what it shows: "wall:closet:813c…", "schedule:cable:2", "detail:door:1"
  state?: "locked" | "detached";   // absent = live
  frozen?: { items: DrawItem[]; inputs: string };   // only when locked: what printed, and a hash of the inputs
};
// On every Shape, Note frame and Marker on a generated Sheet (optional):
anchor?: { key: string; dxIn: number; dyIn: number };  // "closet:<id>", "typical:<id>", "riser/group/<k>"
// On PlotDocument (optional), one store for every hand change to generated content:
overrides?: Record<string, { value: unknown; by: "desk" | "cli"; at: string }>;
//   key = "<recipe>/<item key>/<prop>", e.g. "riser/group/MDF:video/offset",
//   "legend/symbol/<blockId>/hidden", "wall/<closetId>/lockSupply#1/model", "table/cable/<runId>/location"
```

Each recipe implements one interface (`src/document/recipes/`, new):

```ts
interface Recipe {
  id: RecipeId; section: SectionLetter;
  pages(doc): { key: string; title: string; contentKeys: string[] }[];
  items(doc, pageKey): DrawItem[];             // each item: { ref?, key, source?, ...geometry }
  overridable: OverrideSpec[];                 // which props of which items take a hand value, in plain words
  whereShown(doc, ref): { pageKey: string; itemKey: string }[];
}
```

The existing layout code stays; each recipe wraps what is there (`riserLayout` and `riserItemsForSheet`, `wallSheetItems`, `panelLayoutPages`, `setScheduleLayout`, `detailLayout`, `front-layout-*`).

## One reconcile, run in the same step

`reconcileGenerated(before, after)` replaces the per-section reconciles:

1. For every recipe, list the page keys it needs now.
2. Match Sheets by `(recipe, key)`, never by number.
3. New keys get new Sheets, numbered by one rule per Section (`sheet-index.md`): his Sheets first in his order, then recipes in a fixed order, then keys in model order. An issued number does not move without Issue saying so.
4. A key that is gone: a Sheet with no hand work goes. A Sheet with hand work, or locked, **stays as Detached**, and the step's reply says so: "IDF 3 is gone. G06 had your notes, so Plot kept it as a plain Sheet."
5. Anchored hand items move with their anchor: a new position on the same page, or onto the page that now shows that key.
6. Overrides whose item is gone stay in the store and show in the Links pane as "Unused hand change" with Clear.
7. A locked page draws its `frozen.items`; when the live inputs hash differs it shows "Out of date" on the page tab, in the right panel and in Issue, with **Update** (take Plot's drawing, keep overrides) and **Compare** (both drawings, changes clouded).

## Three states a generated page can be in

| State | What draws it | When to use | How to leave |
|---|---|---|---|
| **Live** (default) | The recipe, with overrides applied | Always, while designing | Lock or Detach |
| **Locked** | What printed when locked | After an issue, so a late change does not slip into a page that already went out | Update (back to Live) |
| **Detached** | Plain Shapes on a plain Sheet | A one-off page Plot cannot draw; or what is left when its source is deleted | One way. "Make a live copy" adds a new Live page beside it |

Detach turns recipe items into Shapes: riser items (lines, paths, boxes, ticks, text) map one to one; wall and panel drawings, drawn as SVG, become one picture plus their text as Text boxes.

## The right panel on any generated page

One "Made by Plot" card, from the recipe:
- **From:** the model parts this page reads, each a link ("Closets: MDF, IDF 1", "27 Devices", "Panel ACP-1-01").
- **Your changes on this page:** each override in plain words, with Reset; "Reset all".
- **Settings:** the recipe's own choices (riser: main closet, systems shown; wall: the closet's four choices).
- **Lock** and **Detach**. No "Duplicate sheet" on a generated page.

Fields that carry an override show a small dot and "Use Plot's value", the same mark the Device panel uses today for a typed Typical ("Same as the Block").

## Why this shape

| Tool | What it does | What Plot takes |
|---|---|---|
| Revit | Sheets hold views of one model; a schedule is a view, edits go to the element; annotation is hosted on elements and follows them; revisions belong to the project and each sheet shows the ones on it | Pages are views; hand notes anchor to model items; revisions read from the set |
| Figma (and Rayon, which feels like it) | A component instance takes overrides that survive updates to the main; "Reset overrides"; "Detach instance" | Override store with reset, Detach as a one-way exit |
| AutoCAD data-linked tables and fields | A table linked to data shows "out of date" and updates on request; a field shows a live value inside text | Locked state with Update; live tokens in notes ("See {riser}") |
| Visio, Link Data to Shapes | Refresh Data, with a conflict list when a shape and the source disagree | Excel round trip with a clash dialog (already in Patching, Camera, Door) |
| Bluebeam | Markups list as a table over drawn things; Sets and Compare Documents | Compare for locked pages; the Markups pane stays the list of hand work |
