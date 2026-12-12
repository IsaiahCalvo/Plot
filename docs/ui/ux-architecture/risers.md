# Risers (Section C)

**In short:** the riser is drawn by Plot from the Closets, backbones and Devices, and it already matches Schneider's SE-011 within about a point. You can drag its labels and draw on top, and both survive. What is missing: from the riser you can select Devices, but from a Device you cannot find its riser box; the right panel on C01 shows Sheet settings and a "Duplicate sheet" button that silently does nothing; and the riser's own settings live in the Closets pane, not on the page.

## 1. What drives it today

| Part | Comes from | Edited where |
|---|---|---|
| Closets, floors, buildings | `PlotDocument.closets`, `closetFloorRules` (`links/`, `closets.ts`) | Closets pane (`src/sheet/closets-pane.ts`); `plot closet add|edit|floor-rule` |
| Device groups per closet, tag ranges ("C-4-01 thru C-4-04") | Devices and their home closet (`riser/riser-model.ts`, `riser-items.ts`) | Indirect: move Devices between closets (selection bar "Send to closet") |
| Backbones and their cables | `riser.backbones` (`closet-backbone.ts`) | Closets pane "Add backbone"; `plot riser backbone add|edit|remove` |
| Main closet, closet contents ("PP (C6)", "SW (by others)") | `riser.mainClosetId`, closet `contents`, the closet card's network choice | Closets pane; `plot riser main`, `closet edit --contents`, `closet wall --network` |
| Systems shown | `riser.hiddenSystems` | Closets pane "Riser shows"; `plot riser systems` |
| Label positions | `riser.labelOffsets` keyed by group | Drag on C01; reset in the Closets pane; `act moveRiserLabel|resetRiserLabels` |
| Closet positions | Overrides `riser/closet/<id>/at` (a free move, inches off Plot's place) and `/order` (its place among the closets on its floor). Closets on one floor draw side by side, floors stacked (Isaiah, Nov 10). | Drag a closet on C01: it stays where you drop it, with its runs, and its backbone follows; dragged past another closet on its floor, the two trade places. Right-click, "Put the closet back". `act placeRiserCloset|moveRiserCloset` |
| Sheet count and titles | `riser-pages.ts`, `riser-sheets.ts` (`withRiserSheets`) | Automatic; a typed title stays |
| Hand Shapes and Notes | `sheet.shapes`, `sheet.notes` on C01 | Bottom dock tools |
| LENS, paging, clock risers and the system diagram | Starter Sheets (`system-diagram.ts`, `addSystemDiagram`) | Hand arranged after Add Sheet → "Start with"; `plot sheet diagram` |

Generated (the security riser) and starter-then-hand (system diagrams). Riser decision 1 adds or removes C01 by itself: two or more closets, or one closet with Devices placed (widened Nov 3: a Schneider set draws the riser even for one AC42 and one intercom).

## 2. The four modes

| Mode | Today | Should be |
|---|---|---|
| **Automatic** | Works. Adding a second closet adds C01 and the IDF's backbone in the same step. Devices land in groups by closet and system. | Same. |
| **From scratch** | Partly. System diagrams and LENS, paging and clock risers start as editable Shapes he arranges. A plain C Sheet from Add Sheet is a `plan` kind (`kindForSection` gives `plan` to every letter but A), with no riser on it. | Keep. Name it plainly in Add Sheet: "A riser you draw yourself". A hand riser uses Plot's riser Shapes (closet box, trunk, callout) from a Stencil category, so it looks like the generated one. |
| **Modify** | Labels drag (the branch follows live, snaps to other labels' edges or back home with a guide, Shift keeps it level, Alt drags free, Esc puts it back); the arrows nudge a picked label; double-click, F2 or Enter types over a label's words (Visio). A closet box drags sideways among the closets on its floor (Visio's list reorder); the others slide aside. With several groups picked (Shift+click, a box, Ctrl+A), a drag on one picked label moves every picked label the same distance, the arrows nudge them all, and the right panel's Align and Distribute line the labels up to the group picked first, as Visio aligns to the primary shape (one undo step each; `scripts/riser-multi-walk.mjs`). Shapes on top survive; systems hide. Floors stay in building order. Cannot: add a note pinned to a closet, keep a closet off the riser, or reorder floors. | Overrides keyed by stable riser keys (`riser/closet/<id>`, `riser/group/<key>`, `riser/backbone/<id>`): offset, words, hidden. Hand Shapes anchored to a closet key follow it when the riser reflows to two Sheets. **Lock** keeps the drawing as issued while the job changes, with an "out of date" badge. |
| **AI-pointed** | Good: `riser show` (the model as JSON), `riser main|backbone|systems`, `closet *`. The agent cannot see the drawing without `job issue`. | `page render C01 --png`; `riser label <job> <group> --by dx,dy|--reset` instead of raw `act moveRiserLabel`; `page show C01` lists each drawn group with its key and the Devices behind it. |

## 3. Navigation and flow

- **Works:** hovering a group says "C-1-05 thru C-1-20: (16) A1 to MDF (120), on B01, B02. Double-click to select them. Drag the label to move it." (`w2-07-riser-click.png`). The riser trace (`riser-trace.ts`) maps every line and label to its Devices or backbone.
- **Works, reverse link:** a Device's right panel, under More, Shows on, lists "Riser C01 MDF (120), Card Readers"; the link opens C01 with the group outlined.
- **Missing, page settings:** the right panel on C01 shows Project and Sheet groups plus "Duplicate sheet". It should show the riser's settings (main closet, systems shown, reset labels) and a "Made by Plot from: closets, backbones, Devices" card with links to the Closets pane.
- **Double-click a closet box** should open that closet's card (as G Sheets already do with `data-open-closet`), not the Viewport.

## 4. Tables

None printed on the riser. The backbones are a list in the Closets pane. A backbone table (From, To, cables, pathway) in the shared table component would let him paste a backbone schedule from an engineer's Excel.

## 5. Gaps found while walking it

1. **Fixed (Nov 2): Duplicate on C01** copies the page as grouped Shapes onto a new Sheet right after it and opens it, while C01 stays live (Visio's page tab Duplicate). The tab menu, the Made by Plot card and `plot sheet duplicate` all do it; `scripts/riser-duplicate-walk.mjs`. It used to do nothing: `plot sheet duplicate <job> C01` replies `ok`, `changed: false`; the copy is a `riser` kind that `withRiserSheets` drops at once. The desk shows the button. Either hide it on generated Sheets or make it "Detach a copy" (a plain Sheet with the riser as Shapes).
2. **Hand work is pinned to a page number.** A note drawn on C01 stays on C01 even when its closet moves to C02 after the riser grows.
3. **Riser settings live only in the Closets pane.** Nothing on C01 says so except the hover hint.
4. **Reverse link:** a picked Device lists its riser place under Shows on. A closet card has none yet.
5. Open Schneider-fidelity lows: fiber lane square corners, drawing up to 40 pt left of Schneider's.

## Target for this page

- Recipe `riser` (exists). Page key: `riser:<n>` today; becomes `riser:<first closet id>` so a page keeps its identity as floors are added.
- Overrides: `riser.labelOffsets` migrates into the override store under `riser/group/<key>`; add `words`, `hidden`.
- Hit map: every drawn item carries its Ref (closet, backbone, Device group), already present as `data-riser-*`; double-click routes to the item's inspector.
- CLI: `riser show|main|backbone|systems` stay; add `riser label`, generic `page show|render|lock|detach`.

## Nov 10 2026: words clear of lines, and double-clicks

- **No line runs through its own code.** With closets side by side the columns are narrow; a closet's box now keeps room for a direct run's code between the fork line and its gear (`riser-bands.ts stackLeft`), and the head-end lane keeps its drawn distance from the gear. `test/riser-code-clear.test.ts` holds the check; the 28 rebuilt jobs had 35 such words and now have none.
- **Every word opens what sets it.** A double-click on a closet's name opens the Closets panel on that closet's name; on "Backbone: ..." it opens that backbone's cable; on a floor's name it opens the plan of that floor on its Floor or Sheet name. The words are found by the pointer, so it works in Sheet mode too.
