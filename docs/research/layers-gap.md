# Layers: what Plot covers today and what is missing

Audit only, no building (2026-11-16). Isaiah: "I think plot should be a bunch of layers. Everything should sit on
its own layer, and then users are always able to toggle on and off whatever they want."

## What the Layers panel covers today

Code: `src/document/layers.ts` (model, 26 built-in Layers), `src/sheet/layers-panel.ts` (panel),
`src/document/layer-print.ts` (Don't print), `src/document/pdf-layers.ts` (one PDF layer per Plot Layer).

- Per Sheet: show/hide and lock. Per job: color, Don't print (AutoCAD No Plot), add, rename, reorder, delete,
  move things to another Layer, isolate, and hide in one view only (VP Freeze).
- Devices sit on a Layer by Category (`CATEGORY_LAYER`): Cameras, Doors, Motions, Buttons, ACP, Intercoms,
  Switches, WAPs, Paging, LENS, Clocks, Intrusion, Furniture. Desk and viewing stations share Intercoms and Cameras.
- Drawn things: Annotations (every Shape: lines, text, callouts, clouds, wipeouts, pictures, match lines),
  Dimensions, Walls, Openings, Locations (zones), Keynotes (the notes frame), Keynote symbols (markers),
  Underlay (the plan picture or PDF), Pathways (pathways and home runs together).
- Display-only Layers (nothing sits on them, off by default): View cones, Coverage, DORI bands, Plan legend.
- The issued PDF keeps each Layer as a PDF layer, so a GC can switch them in Bluebeam.

## What does not sit on a Layer the user can turn off

| Thing on a plan Sheet | Today | Gap |
| --- | --- | --- |
| Devices by status (Existing, Remove, Future, Relocate) | Same Layer as new ones of their Category | No way to hide existing or demolition work alone (AutoCAD and Revit phase layers do this) |
| Data outlets, solar units, radios (PTP), air/vape sensors | Categories `data`, `solar`, `radios`, `sensors` have no Layer, so they fall on Annotations | Hiding Annotations hides them; they need their own Layers |
| Device tags and bubbles | Drawn on the Device's Layer | Can't hide tags and keep symbols |
| Status marks (E, X, F) and relocate leaders | Device's Layer | Follows the status gap above |
| Home runs | Share the Pathways Layer | Can't show pathways without home runs, or the reverse |
| Revision clouds, wipeouts, photos, closet tags, callouts | All Annotations | One Layer for very different things |
| North arrow, bar scale, key plan | Plan furniture, no Layer (hide only per Sheet with `sheet north --off`) | Not on the panel |
| Title block, plan title, viewport edge | Always drawn | By design; leave off the panel |
| Schedule tables placed on a Sheet | No Layer | Small need |
| Enlarged views (closet zooms) | Frame has no Layer; the plan inside follows Layers | Small need |
| Generated pages (riser, schedules, wall layouts) | Layers do not apply | The riser now has its own checklist: systems and Device statuses (`riser systems`, `riser statuses`) |

## Size of the gap

| Piece | Size | Rough days | Files |
| --- | --- | --- | --- |
| Give data, solar, radios, sensors their own Layers (and move old jobs' Devices on open) | Small | 1 | `layers.ts`, `model.ts` (open-time move), tests |
| Status Layers: display-only "Existing", "Demolition", "Future" toggles that hide Devices of that status on desk, print, enlarged views, cones, plan legend counts, PDF layers | Medium | 3 to 4 | `layers.ts`, `print-devices.ts`, `print-enlarged.ts`, `print-view-cones.ts`, `print-ranges.ts`, `plan-legend.ts`, `sheet/device-layer.ts`, `sheet/layers-panel.ts`, `pdf-layers.ts` |
| Device tags as a display-only Layer | Small to medium | 1 to 2 | `print-devices.ts` (tag and bubble passes), `sheet/device-layer.ts`, `print-door-tags.ts` |
| Home runs on their own Layer | Small | 1 | `pathways.ts` (default layer by kind), `print-pathways.ts`, `sheet/pathway-layer.ts` |
| Split Annotations: Clouds, Wipeouts, Pictures get their own Layers by kind | Small to medium | 1 to 2 | `shapes.ts` (default layer by kind), `model.ts` (open-time move), draw tools |
| Plan furniture (north arrow, bar scale, key plan) as one display-only Layer | Small | 1 | `print.ts`, `plan-furniture.ts`, desk paint |
| Placed schedule tables and enlarged view frames on Layers | Small | 1 | `print.ts`, `print-enlarged.ts`, `sheet-table` paint |

Whole gap: medium to large, about 9 to 12 working days, best split into the rows above as separate tickets.
Status Layers is the one Isaiah asked for most directly ("existing devices ... toggle"), so it goes first.
The rule to keep: display-only Layers (like View cones) work for things Plot draws by itself; things a person
moves between Layers stay real Layers.
