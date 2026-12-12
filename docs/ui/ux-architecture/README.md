# How the whole set fits together

**For Isaiah, in short:**

- The floor plan is the source. Everything else (schedules, riser, wall layouts, panel layouts, details, legend, drawing list) is drawn by Plot from it, in the same step, and that already works.
- What is missing is the way around and the way in. You can't click a camera and jump to its riser box, its wall layout or its panel port. You can't change one box on a generated page (a UPS, a reader port). And if Plot drops a page, it drops your notes on it without a word.
- The fix is one pattern for every page Plot draws: Plot draws it, you can change any piece and the change sticks, you can lock a page after it goes out, and you can turn it into a plain page you draw yourself.
- One table works the same everywhere: type in white cells, paste from Excel, send it to Excel and back, pick a row to find the device.
- An agent can do all of it from the command line, and can look at any page it changed.
- `BUILD-PLAN.md` lists the work in order. The first three pieces stop lost work, show on every page where it is edited, and link every page to every other. Four helpers can start at once.

---

## What I walked

Built site (`npm run site:build`, served from `dist-site`) at 1440 x 900 with Playwright: every Sheet of the Sample School (A01 to T01, 19 Sheets), a double-click on each, every left pane, a picked Device, the Camera, Cable and Patching grids, a riser label, a detail column, the Issue dialog, then New Project to a blank job and its panes. On the command line (throwaway jobs root): a blank job built up with closets, cameras, a door and panels, schedule Sheets, then hand Text boxes on C01, G06, H03 and N01 followed by deleting a closet and a panel. Findings are in each page file.

## Main findings

1. **Generation works and is fast.** One undo step adds a door, its supply on G02, its port on H02, its row in Access and Cable, its detail on L01 and its symbol on the Legend.
2. **Hand work on generated pages is pinned to a page number and can be deleted silently.** Deleting closet IDF 3 removed G06 with a note on it; deleting ACP-1-02 removed H03 with a note on it. Undo saves it; nothing warns.
3. **Every generated page behaves differently.** Double-click opens the Viewport (plans), the closet card (G), the Typical (L, after entering the Viewport), or nothing (H, schedules, cover, riser). The right panel shows Sheet settings and a "Duplicate sheet" button that refuses (G, H, L, schedules) or replies `ok` and does nothing (riser).
4. **Links go one way.** A riser group selects its Devices and a schedule row picks its Device. From a Device, nothing leads to its riser box, wall layout, panel port or schedule rows (except "Detail: N1 on O01").
5. **Four ways a schedule reaches paper** ("Put on sheet", "Show as a table on this Sheet", "Put on Sheets" into D, "Go to Sheets"), three edit levels, and Excel import on only three schedules. The Enclosure and Board schedules are not in the Schedules pane.
6. **Overrides are scattered** (riser label offsets, legend hidden rows, closet settings, typed Device values), each with its own panel and reset, or none. Wall and panel gear take no per-item change at all.
7. **Generated Sheet numbers follow creation order**, so G04 Cable Schedule landed between wall layouts G03 and G05.
8. **Revisions are copied into every Sheet** and can be edited per Sheet, so a title block can disagree with the Drawing List.
9. **Agents are strong on the model, blind on pages.** The CLI covers almost every edit, but no command shows a riser, wall, panel or schedule page except printing the whole set.

## Principles

1. **One source, many views.** The plan and the model are the truth; every other page is a view of them (Revit's rule). An edit made on any page writes the model, and every view follows in the same step.
2. **Plot draws, he adjusts, the adjustment sticks.** Any generated item can take a hand change; it survives regeneration, shows a mark, and resets in one click (Figma's overrides).
3. **Never lose his work silently.** A page Plot no longer needs keeps his hand work as a plain page and says so.
4. **Every page answers three questions** in its right panel: what is it made from, what did you change, where do you edit it.
5. **One selection, everywhere.** A Device picked on the plan, a schedule row, a riser group or a wall box is the same pick.
6. **One table.** Same keys, same paste, same Excel round trip, on every table.
7. **Everything the desk does, the CLI does,** and an agent can see what it changed.
8. **Borrow engines** (AGENTS.md): Jspreadsheet CE for grids, SheetJS and Papa Parse for Excel, pdf.js for plans; Plot's own code is the model and the Schneider-grade drawing.

## Where each page stands

Works / Rough / Missing for the four modes Isaiah asked for. Details and evidence in each file.

| Page | Automatic | From scratch | Modify (survives regen) | AI-pointed |
|---|---|---|---|---|
| [Cover](cover.md) | Works | Rough (no blank cover; rare) | Works (facts) | Works, blind |
| [Drawing List](sheet-index.md) | Rough (numbering) | n/a | Works ("In the set" switch, slice 19) | Works |
| [Legend and notes](legend-notes.md) | Works | Notes work; no notes library | Rough (hide only, no rewording) | Works |
| [Floor plans](floor-plans.md) | Works (fill-in) | Works | Works | Works, blind |
| [Risers](risers.md) | Works | Rough (starters only) | Rough (labels only; page-pinned notes) | Works, blind |
| [Wall layouts (G)](wall-layouts.md) | Works | Missing | Missing per box; page lost with notes | Rough |
| [Panel layouts (H)](panel-layouts.md) | Works | Missing | Missing per port; page lost with notes | Rough |
| [Schedules](schedules.md) | Rough (opt-in, four placements) | Missing (no custom table) | Rough (white cells only) | Works (`schedule set`, `schedule import` from .xlsx or .csv) |
| [Typical details](typical-details.md) | Works | Works | Works for the Typical; no page order | Works best |
| [Title block, revisions](title-block-revisions.md) | Works | n/a | Rough (revision copies) | Works |

Deeper design: [generated-pages.md](generated-pages.md) (pages, overrides, lock, detach, safe regeneration) and [tables.md](tables.md) (the one table model).

---

## Target architecture

```mermaid
flowchart LR
  subgraph Source["What he authors"]
    plan["Floor plans: Devices, Shapes, Pathways"]
    facts["Job facts: closets, backbones, panels, Typicals, cable codes, cover"]
  end
  model[("One model in the PLT\n+ overrides store")]
  plan --> model
  facts --> model
  model --> R["Recipes (one per page type)"]
  R --> pages["Generated pages\nLive / Locked / Detached"]
  R --> tables["Tables (one TableSpec each)"]
  hand["His hand layer\n(anchored Shapes, Notes)"] --> pages
  pages --> issue["Issue: one PDF + Excel"]
  tables --> issue
  pages -. "pick / double-click (hit map)" .-> sel(["One selection of Refs"])
  tables -. "pick a row" .-> sel
  plan -. pick .-> sel
  sel -. "Show on… (whereShown)" .-> pages
  sel --> panel["Right panel: the item's card,\nwherever it was picked"]
  cli["plot CLI / agents"] --> act["applyAction"] --> model
```

### 1. Generated pages with overrides

Every page Plot draws is a **recipe** output keyed by what it shows (`wall:<closet>`, `panelType:<build>`, `detail:door:1`), not by its number. Hand changes to generated items go in one **overrides** store keyed `<recipe>/<item>/<prop>`. Hand Shapes and Notes on a generated page carry an **anchor** to a model item, so they follow it when pages reflow. Pages are **Live**, **Locked** (draws what printed, shows "Out of date", Update or Compare) or **Detached** (plain Shapes). Full design: [generated-pages.md](generated-pages.md).

### 2. One table component

One `TableSpec` per table drives the grid (Jspreadsheet CE), the paper layout, Excel export and import (SheetJS, Survey's rules) and the CLI. White cells write the model, grey cells say why they are Plot's, grey cells with a dot are his overrides. Print columns and order are saved in the job. A Custom table covers lists Plot does not model. Full rules: [tables.md](tables.md).

### 3. One selection and command model

- **Ref:** a pointer to one model item: `device:<id>`, `run:<id>`, `closet:<id>`, `equipment:<id>`, `typical:<id>`, `backbone:<id>`, `issue:<id>`. The selection is a list of Refs (today it is items on one Sheet, `PlotSelection` in `model.ts`).
- **Hit map:** every drawn item on every page carries its Ref and its source field (`data-ref`, `data-source`). The riser already does this (`data-riser-group`, `riser-trace.ts`); G columns carry `data-open-closet`. Extend to every recipe.
- **Clicks mean the same thing on every page.** Click picks the item's Refs. Double-click opens the item's editor (a Device's card, a closet's card, a Typical, a table cell, a cover field). On a plan, double-click on empty paper still enters the Viewport (AGENTS.md two cameras).
- **The right panel shows the picked item's card wherever it was picked.** A Device picked on the riser shows the same Device card as on the plan.
- **Show on…:** the card lists every page and table that shows the item, from `whereShown(doc, ref)` answered by each recipe: plan, schedule rows, riser group, wall box, panel port, detail.
- **Commands are the existing `PlotAction`s.** The selection bar shows the same verbs for a pick made anywhere (Move to Sheet, Typical, Send to closet, Delete), so a pick of five schedule rows can Send to closet like a pick on the plan.

### 4. The CLI for agents

Everything is already one action door (`applyAction`), one undo step per command, the desk following live. Add a generic page family and the table commands:

```sh
plot page list <job>                     # every page: number, recipe, key, state, hand work, out of date
plot page show <job> C01                 # its items with Refs, sources and overrides, as JSON
plot page render <job> C01 --png c01.png [--crop x,y,w,h]   # the page as Issue prints it, to look at
plot page lock|update|detach <job> G02
plot override list <job> [--page G02]    # every hand change; plot override clear <job> <key>
plot schedule set|import|export|columns ...                  # tables.md
plot gear list|set|add|hide|reset ...    # wall-layouts.md
plot panel port|supply ...               # panel-layouts.md
```

**AI-pointed, from an existing set or a job folder.** The agent reads; Plot draws. Recipe in `docs/agents/plot-for-agents.md` ("Rebuild an existing set", slice 20), proven by `scripts/agent-rebuild-proof.mjs`: the Sample School rebuilt from its own issued PDF with `plot` alone, all 23 pages matching:
1. `job new`, then `sheet plan` for each floor plan page of the old set or the architect's PDF.
2. Place Devices from the old set's tags with `device add --from` (`plot plan text --job --sheet` gives each tag's spot on the Sheet, lined up by the room names; `--strokes` gives the symbols, home runs and pictures).
3. Read the old schedules (pdf text) and bring them in with `schedule import --file x.csv`: tags, models, IPs, ports.
4. Set closets, backbones, panel models and gear overrides from the old riser and wall pages; let the recipes draw.
5. `page render` each generated page and compare with the old page; fix with overrides, not by drawing over.
6. `job issue` and read its `warnings`.

### 5. Regeneration stays safe

- One reconcile for every recipe, run inside the same undo step (as the in-step syncs are today).
- Pages match by key, so a page keeps its hand work while the job changes around it.
- Nothing with hand work is deleted: it stays Detached and the reply says so.
- Locked pages never change by themselves; Issue lists the out-of-date ones.
- An override whose item is gone shows in Links as unused, with Clear.
- Every step's `changes` already names Sheets added and removed; it adds "kept as a plain Sheet" and "moved your note to G06".

## Open-source pieces to reuse

| Job | Piece | Status |
|---|---|---|
| Grid editing | Jspreadsheet CE 5 (MIT): filters, merged cells, nested headers still unused | In use; turn on filters and nested headers |
| Excel bytes, CSV, clipboard | SheetJS CE (Apache-2.0), Papa Parse (MIT) | In use; extend to every table |
| Excel disagreement rules | Survey's three-way match | In use for Patching, Camera, Door; extend |
| PDF read and text positions | pdf.js (Apache-2.0) | In use (`plan-text-read.ts`); expose to agents |
| PDF write | pdf-lib (MIT) | In use; `page render` reuses Issue's path |
| Comparing two drawings for Locked pages | pixelmatch (ISC) on two renders, clouds drawn by Plot | New, small |
| Equipment catalog | NetBox device-type library (Apache-2.0) | In use (wall decision 7) |
| Agent-side PDF table reading | pdfplumber (MIT), Camelot (MIT) | Agent tools, not shipped in Plot |

Do not adopt draw.io or maxGraph for risers: Plot's riser matches SE-011 to a point and is the product.

## Files in this folder

- Page types: [cover](cover.md), [sheet index](sheet-index.md), [legend and notes](legend-notes.md), [floor plans](floor-plans.md), [risers](risers.md), [wall layouts](wall-layouts.md), [panel layouts](panel-layouts.md), [schedules](schedules.md), [typical details](typical-details.md), [title block and revisions](title-block-revisions.md).
- Shared design: [generated-pages.md](generated-pages.md), [tables.md](tables.md).
- Work order: [BUILD-PLAN.md](BUILD-PLAN.md).
