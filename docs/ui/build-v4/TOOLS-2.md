# Tools 2: coverage circles, radio beams, cloud borders, callout bends

Built 2026-10-02 on `claude/gallant-brahmagupta-12ilw6`. Study it follows: `survey-walkthu-study.md` (planning scratchpad), items 5 to 9.

Isaiah: "I use it for wireless locks to see the range I have of the gateways in the ceiling to see if they connect. Same thing for point-to-point. Point-to-point usually has an arc or degree of what it can reach. That's how you figure out how to point them to one another."

## What you get

1. **Coverage, the groundwork** (the view cones' shape, without the lens).
   - `rangeShape(apex, heading, angle, reach)` now draws every fan: camera cones, gateway circles, radio beams.
   - A Device's reach comes from its Typical: the key row that names a gateway or a radio, then that product's figures. A typed number on the Device wins.
   - A new **Coverage** Layer, off on every Sheet, toggled like any Layer. It lives in the plan, so Viewport mode's plan camera moves and zooms it with the plan.
   - It prints only on Sheets where the Layer is on.
   - No scale: nothing draws and the panel says "Set the plan's scale to see coverage."
2. **Gateway circles and lock reach.**
   - A wireless lock gateway draws a pale green circle at its reach.
   - A wireless lock outside every gateway's circle on its Sheet gets a red dashed ring, a panel note, and a line in Issue: "On B01: Lock CR-1-02 is 78 ft from the nearest gateway, WAP-1-01. Its reach is 60 ft." `plot check` lists it in its notes.
   - A lock's own Coverage section names its nearest gateway: "In reach: WAP-1-01 reaches 30 ft." or "Out of reach."
3. **Point-to-point radios.**
   - New library Typicals: **M8** Point-to-Point Radio (no product, Plot's starting beam) and **M9** Ubiquiti airFiber 60 LR.
   - A radio draws a narrow wedge. Its panel has Shape (Circle or Beam), Reach, Beam width, Heading and **Aim at**.
   - Aim at lists the other radios on the Sheet, never this one. Picking one turns both radios to face each other, in one undo step, and pairs them.
   - The picked radio has the view cone's round turn handle; Shift snaps to 15°.
   - Warnings, in the panel and in Issue: "WAP-1-02 is outside WAP-1-03's beam. Use Aim at to point them at each other." and "Radios WAP-1-03 and WAP-1-02 are 88 ft apart. WAP-1-03 reaches 10 ft."
4. **Cloud as a border** (Survey's model: cloud is a border style, not a tool).
   - Rectangle, polygon and circle get **Border: Line or Cloud** in the Style section. More than one picked: one choice for all ("Mixed" when they differ).
   - The outline is Survey's revision-cloud engine, ported to TypeScript (`revision-cloud-*.ts`): even scallops, full crowns at outward corners, joined valleys at inward ones, short sides that share one arch, and an evenly spaced ellipse.
   - The Cloud tool now draws through the same engine. Desk and PDF read one function (`cloud-border.ts`).
5. **Callout bend point** (Survey's knee).
   - A picked callout shows a ghost grip on the middle of its leader. Drag it to bend the leader. Drag the bend to move it. It comes away like any other vertex grip (the model step is unit-tested; the walk does not click it away).
   - The leader leaves the box at the edge nearest the bend (Survey's rule). A bend dragged into the box or onto the tip draws straight.

## Figures and sources

Policy as for the camera lenses: the maker's own page or data sheet. Plot keeps the "through normal walls" figure, not line of sight.

| Product | Kind | Reach | Beam | Source |
|---|---|---|---|---|
| Schlage PIM400-485 | gateway | 200 ft | circle | Schlage data sheet 104447 (200 ft with obstructions, 1000 ft line of sight) |
| Schlage PIM400-TD2 | gateway | 200 ft | circle | Schlage data sheet 104441 |
| Schlage (Allegion) ENGAGE GWE | gateway | 30 ft | circle | ENGAGE GWE data sheet 110842 (30 ft with obstructions, 100 ft line of sight) |
| Assa Abloy Aperio AH30 | gateway | 82 ft | circle | Aperio hub data sheet, "max. 25 m" |
| Ubiquiti AF60-LR | radio | 12 km (39,370 ft) | 1.6° | techspecs.ui.com/uisp/60ghz-wireless/af-60-lr |
| Any gateway row with no known product | gateway | 30 ft | circle | Plot's starting figure: the low end of the makers' through-wall numbers, so a lock is flagged early |
| Any radio row with no known product | radio | 1,000 ft | 10° | Plot's starting figure |

The task brief's "PIM400 about 30 ft through walls" is the ENGAGE gateway's number; the PIM400 sheet says 200 ft through normal walls. Left out because no maker number was found: Ubiquiti NanoBeam 5AC Gen2 (its tech specs give 19 dBi and "15+ km" but no beam width) and Cambium ePMP Force 300-25 (6 to 10° beam, but no range). The built-in M4 "Wireless Lock Gateway" names an Assa Abloy Zigbee gateway with no part number, so it draws the 30 ft starting circle until you type the real reach.

How Plot reads a Typical: a key row whose words say "gateway", "panel interface module", "PIM" or "hub" is a gateway; "point-to-point", "PTP", "radio" or "wireless bridge" is a radio; "wireless lock" is a lock. Only C1, C2, M4, M8 and M9 in the built-in library match (a test holds that). C2 holds both a lock and its PIM, so it is a lock that its own PIM covers.

## Where it lives

- Geometry and data: `src/document/range-geometry.ts`, `range.ts` (the `device.range` record), `radio-range.ts` (figures), `range-resolve.ts`, `range-actions.ts` (`setDeviceRange`, `aimRadios`), `range-checks.ts`.
- Desk: `src/sheet/range-layer.ts` (its own `coverage` paint slot beside the cones), `range-panel.ts`, `view-cone-drag.ts` (now turns radios too). Print: `src/document/print-ranges.ts`. Issue: `issue-checks.ts` (`coverage`).
- Typicals: `src/document/typicals-builtin-radio.ts`.
- Cloud: `src/document/revision-cloud-core.ts`, `-run.ts`, `-join.ts`, `-corners.ts`, `revision-cloud.ts`, and Plot's adapter `cloud-border.ts`. The engine runs in page points (inches x 72) so Survey's constants keep their meaning. Survey's animation clock and open-path branches are left out.
- Callout: `shapes.ts` (`calloutKnee`, `calloutAnchor`), `vertex-edit.ts` (the bend is a vertex; the box end has no grip), `handles.ts`.

## .plt

Old jobs open unchanged; a test opens the demo and finds no coverage and the Layer off. New optional fields, written only when set and dropped when bad: `device.range` (`kind`, `reachFt`, `angleDeg`, `headingDeg`, `linkTo`), `shape.border` ("cloud"), and a callout's `geom.knee`.

## Looked at in the app

`node scripts/tools2-walk.mjs <dev server> docs/ui/build-v4/tools-2` on the demo office (throwaway jobs root), 1440 wide and a 390 phone. Screenshots are in `docs/ui/build-v4/tools-2/`. **42 of 42 checks pass.**

- **Gateway**: M4 copied from the library onto WAP-1-01; the panel offers Show coverage; the circle draws only after it. CR-1-01 and CR-1-02 take C1: the far one (48 ft) gets the red ring and "Out of reach", the near one (25 ft) "In reach". Typing "far" is refused, 60 covers both, 0 draws nothing and says so, blank goes back to 30. CR-1-02 dragged to the corner falls out of reach; Issue lists it. In Viewport mode with the plan zoomed, the circle stays centered on its gateway to under 0.01 px.
- **No scale**: with the plan's scale removed, no circle, no ring, and the panel asks for a scale.
- **Radios**: two M8 radios draw two beams and one turn handle. Aim at lists only the other radio; picking it sets both headings 180° apart; one undo puts both back, redo aims them again. A typed heading 90° off warns; dragging the handle back clears it. A 10 ft reach warns; a 0° width is refused; 30° saves.
- **Cloud**: Border Cloud on a rectangle, a five-sided polygon with an inward corner, and a circle (183, 198 and 156 curve pieces); a line has no Border row; kept after a reload; one undo brings a removed cloud back.
- **Callout**: drawn, its ghost grip dragged out bends the leader to the spot (within 0.1 in), two legs draw; the bend dragged into the box draws straight.
- **Phone (390)**: a typed circle draws with Coverage on; no side scroll.

`cloud-engine-shapes.png` shows the engine's output alone for a rectangle, a polygon with an inward corner, a circle, a tiny rectangle and a triangle.

Tried to break: no scale, zero reach, words in number fields, zero beam width, aiming at itself (not offered; the action refuses it too: "Pick another radio. A radio can't aim at itself."), two radios on one spot ("Move one first"), radios on two Sheets ("Put both radios on one Sheet to aim them.").

## Tests

- `npx tsc --noEmit`: clean.
- `npx vitest run --maxWorkers=1 --exclude "**/*walk*"`: after merging the branch's newer work (Verkada A&E, LENS, paging and clock systems, trace and shape fill), 210 files passed, 3 skipped (env-gated); 2533 tests passed, 3 skipped, 0 failed. New: `range`, `range-document`, `cloud-border`. `print-shapes` now expects the Cloud tool's cubic scallops.
- `npm run test:walk`: 97 steps, 0 failures (desktop and phone, throwaway jobs root). One run after the merge missed "6 Excel back" (the import's word came after the walk's 400 ms wait, under load from other test runs); the re-run passed.
- The Tools 1 walk (`scripts/tools-walk.mjs`) still passes 38 of 38 with the new cloud engine.
- `npm run site:build`: builds (34 files, 12.8 MB).
- The Tools 2 walk: 42 of 42 after each merge. A clouded traced polygon keeps its fill and map credit.

## Left for later

- Walls blocking a radio beam or a gateway (the cones' "Later" item, same geometry).
- Moving one aimed radio does not re-aim the pair; the warning tells you, and Aim at fixes it in one step.
- A Coverage section on Devices with no gateway or radio Typical (a typed `range` in the file already draws; the panel has no button to start one).
- Cloud size and roundness are fixed (0.3 in scallops, Survey's default roundness); Survey lets you change both.
- The phone's Device card does not show Coverage.
