# Curve fillet and tangent geometry

Fillet and the tangent tools now work on curves, the way AutoCAD's do. The geometry is ported, with its tests, from CADCraft (MIT; `vendor/cadcraft/README.md`). The rulings are in `docs/spec/v2/typicals-decisions.md` under "Curve fillet and tangent geometry".

## What you can do

- **Fillet a Line into an Arc or Circle, or two Arcs or Circles.** Type F, click the two Shapes. A Line or Arc keeps the part you click and ends where the round touches it. A Circle is never cut. Radius 0 stretches both to meet. The round takes the first Shape's Layer, and it is one undo step.
- **Round or cut every corner of a Polyline.** Type F or CHA, press P (or pick "Whole Polyline" on the bar), click a Polyline or Rectangle. A corner with sides too short for the cut stays sharp.
- **Quadrant and Tangent snaps.** Quadrant is a Circle's or Arc's east, south, west and north points (a diamond). Tangent touches a Circle or Arc from the last point you placed (a circle under a line).
- **Start a Line on a Circle (deferred tangent).** The first click on a Circle shows the Tangent mark with three dots. The start then slides on the Circle until you place the other end, so the Line always just touches it. End on a second Circle and the Line touches both.
- **Circle tangent to 2 (TTR) and to 3 (TTT).** Type TTR or TTT, or pick them in the Shapes menu. TTR takes a Radius. They touch Lines, Polyline and Rectangle sides, Arcs and Circles.
- **A round shows three grips.** A rounded corner on a Polyline has a grip at each end and one in its middle, not one on every short side.
- **Each snap mark is a switch.** The Snap menu lists every mark; click one to turn it off. Your choice is kept with your tool settings.

## How it was checked

`node scripts/curve-fillet-look.mjs docs/ui/curve-fillet` (after `npm run site:build`) adds a blank Sheet to the Sample School, draws each case by hand in Viewport mode, and logs what the saved job kept (all 12 steps pass; `LOOK_ONLY=step,step` runs a few). The pictures here were taken with `LOOK_SIZE=1366x768` at twice the pixels; the `-full` and `-bar` pictures are the whole window, the Snap menu again at 390 × 844.

| Picture | What it shows |
|---|---|
| `fillet-line-circle.png` | A Line rounded into a Circle; the Circle stays whole |
| `fillet-two-arcs.png` | Two Arcs rounded into each other |
| `fillet-whole-polyline-bar.png`, `fillet-whole-polyline.png` | The P toggle on the bar, then every corner of a zigzag rounded; each round shows three grips, its ends and its middle, as AutoCAD's arc does |
| `chamfer-whole-rectangle-bar.png`, `chamfer-whole-rectangle.png` | Every corner of a Rectangle cut |
| `circle-ttr.png`, `circle-ttt.png` | A Circle tangent to a Line and a Circle; a Circle tangent to three sides of a Rectangle |
| `snap-quadrant.png`, `snap-tangent.png` | The Quadrant diamond, and the Tangent mark from the last point |
| `snap-deferred-tangent.png`, `snap-tangent-two-circles.png` | A Line started on a Circle, and a Line tangent to two Circles |
| `snap-menu-on.png`, `snap-menu.png`, `snap-menu-390.png` | The Snap menu with every mark on, then with Quadrant off (the whole menu fits a 768-high window); at 390 wide the phone bar has no Snap menu and nothing scrolls sideways |

Tests: `test/curve-geom.test.ts`, `test/fillet-curves.test.ts`, `test/curve-actions.test.ts`, `test/snap-curves.test.ts`, `test/curve-tools.test.ts`, `test/round-grips.test.ts`.
