# Floor plans (Section B)

**In short:** the floor plan is the one page he draws by hand, and it is the source for every other page. It works well: drop a PDF, take its scale, drop Devices, and tags, rooms, Typicals, cables and closet landings fill themselves. What is missing is the way out: from a Device to the other pages that show it, and a table docked beside the plan instead of a card over it.

## 1. What drives it today

| Part | Comes from | Edited where |
|---|---|---|
| Underlay (architect PDF or image) and Drawing Scale | `sheet.viewport` (`underlay.ts`, `scale.ts`, `printed-scale.ts`) | Viewport mode, Place floor plan, Set Scale; `plot sheet plan`, `sheet scale` |
| Devices | `PlotDocument.devices` placed on the Sheet | Stencil, drag, right panel, selection bar; `plot device add|move|set|delete` |
| Tag, Location, Typical, cable | Series counters (`tag-counters.ts`), room text in the PDF and Zones (`auto-location.ts`, `plan-text-read.ts`), Block defaults (`device-links.ts`) | Typed over in the right panel or a schedule; follows the default until typed |
| Closet landing | Home closet rule (`closet-homes.ts`), Land all (`land-all.ts`) | Closets pane, selection bar "Send to closet"; `device set --closet`, `closet land-all` |
| Bubbles, closet spots, north arrow, key plan, general notes | `tag-bubble.ts`, `closet-spot.ts`, `plan-furniture.ts`, `general-notes.ts` | Mostly automatic; drag a bubble (`device tag`), `sheet north` |
| Shapes, Walls, Zones, Pathways, Notes, Markers, Dimensions, Clouds | Hand drawn (`shapes.ts`, `walls.ts`, `zones.ts`, `pathways.ts`, `notes.ts`) | Bottom dock tools; `plot act`, `pathway add`, `sheet notes` |
| Enlarged closet plans | A zoomed second frame on the same plan (`enlarged-plans.ts`) | Enlarged plan tool; `act enlargedPlan` |

Hand-drawn by design, with automatic fill-in on every Device.

## 2. The four modes

| Mode | Today | Should be |
|---|---|---|
| **Automatic** | Every field a Device can guess is guessed: tag, room, Typical, cable, closet, landing, bubble size. Detail, riser, G, H and schedule pages follow in the same undo step. | Same. Add symbol recognition later (README, "AI-pointed"): an agent reads device symbols off an old EDC PDF and places them; Plot does not guess positions itself. |
| **From scratch** | Works: New Project gives B01; Add Sheet in B; Duplicate Sheet for the next floor; a site plan over an aerial. | Same. |
| **Modify** | Works: everything on the plan is his. Typed values win over defaults and say so ("Same as the Block (N1)" vs a typed Typical). | Same, plus "Use Plot's value" on every typed field that has a default (Location, Typical, cable, closet), so a hand value can go back to following the rule. Closet already has it ("Use floor rule"). |
| **AI-pointed** | Strong. `sheet plan` returns `plan.box` and `plan.pointIn`, so an agent turns PDF points into Sheet inches; `device add --from devices.json` places many in one step; the desk shows each write live. | Add `plot page render <job> B01 --png [--crop x,y,w,h]` so the agent can look at what it placed, and `plot plan text <job> B01` to read the room names Plot found (already read by `plan-text-read.ts`, not exposed). |

## 3. Navigation and flow

What works today:
- Pick a Device: the right panel shows its Typical and the detail Sheet ("N1 on O01"), its panel and "Lands on ACP-1-01, Reader 2".
- The selection bar offers Move to Sheet, Duplicate, Send to closet, Typical, Delete.
- With a schedule open, picking a row picks the Device on the plan and the right panel follows (checked on the Sample School).

What is missing:
- **"Show on" links in the Device's right panel** for every page that draws it: its rows in Camera, Patching, Cable and Access schedules; its box or group on the riser; its closet's wall layout; its panel port on the H Sheet; its typical. Each opens that page with the item highlighted (README, "One selection").
- **Docked table.** The schedule opens as a floating card over most of the canvas (`w2-03-camera-row-picked.png`). Revit and Bluebeam dock the list under or beside the drawing so both stay visible. A bottom dock (resizable, like the Markups list in Bluebeam) keeps the plan in view while he edits rows.
- **Picking needs Viewport mode.** A first click on a Device on the Sheet does not always pick it; the walk had to double-click into the Viewport first. That is the two-camera rule (AGENTS.md), but the selection bar and the "Show on" links should also work from a schedule or the riser without entering the Viewport.

## 4. Tables

The plan has no table of its own. The Markups pane lists drawn things (Bluebeam's Markups list); the Device list is the schedules. Under the target, the docked table shows "Devices on this Sheet" as a schedule view filtered to the open Sheet.

## 5. Gaps found while walking it

1. Schedule card covers the plan (above).
2. No "Show on riser / wall layout / panel" from a Device.
3. Tag grammar and Categories cannot be edited in the app (waits on KAL-496).
4. Room names read off the PDF are not visible to an agent.
5. A Device deleted renumbers the rest of its Series to close the gap (C-1-05 became C-1-04 on the CLI walk) unless `--gap` is passed. Fine for a draft, risky after an issue: Issue should warn when a tag that went out changes.

## Target for this page

- Not generated. It is the source. Its items are the **Refs** every other page points back to (README).
- New: a docked table host under the canvas; "Show on" links fed by one function, `whereShown(doc, ref)`, that every recipe answers.
- CLI: `page render`, `plan text`; `device set --use-default <field>`.
