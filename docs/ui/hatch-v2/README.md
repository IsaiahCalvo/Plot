# Hatch v2

Checked 2026-10-13 on the built site (Sample School, B01) at 1440 px and 390 px, and on the issued PDF. Approved by Isaiah; the model is AutoCAD's HATCH "pick internal point", the open-source stand-in is [CADCraft](https://github.com/storytold/cadcraft) (MIT OR Apache-2.0). Rulings: `docs/spec/v2/typicals-decisions.md`, "Hatch v2". Research: `docs/research/hatch-and-color.md`.

## What changed

- **The Hatch tool.** Type **H** (or **BH**) and press Enter, or pick Hatch from the Shapes menu. Hover inside any area that Lines, Polylines, Rectangles, Circles, Arcs, Clouds or Walls close on every side: Plot tints the area a click fills, islands left out. Click to fill it.
  - The fill is the Hatch tool's own: pattern, color, opacity, scale and angle, set in the rail's **Next shape** section and kept like every tool's paint. It starts as ANSI31 in hatch gray.
  - Islands stay empty: a column inside a desk, a desk inside a room. An island inside an island fills again (AutoCAD's Normal style).
  - Edges that miss by up to 1/32 in on paper still close.
  - A click outside any closed area adds nothing and says so: "Click inside an area that lines, walls or arcs close on every side."
  - One undo step, called Hatch. The new hatch goes on the Shapes Layer and is picked, as every Plot tool leaves its work.
- **A hatch is its Fill alone.** No outline on the desk or on paper. Click inside it to pick it; click one of its edge lines to pick the line. Picked, its edges and islands show dashed, and the rail shows Fill and Hatch only. It moves, turns, scales and mirrors whole.
- **Opening is OP now.** H was Opening's letter; it is AutoCAD's Hatch letter, and OP is Rayon's own name for Opening.
- **Strokes cut exactly at the edge.** Every hatch, on shapes and walls too, is now cut at its area's edges and holes before it reaches the desk or the PDF (CADCraft's sweep), so both draw the same list, a third to half fewer strokes in a round or slanted area.
- **Four more patterns** from CADCraft: Dashes, Triangle grid, Zigzag and Grass. 24 in all.
- **For agents:** `plot shape hatch <job> B01 --at 10,8 [--fill hatch:NET3] [--fill-color 1e6fd9]`.

## Pictures

| File | Shows |
|---|---|
| `desk-01-armed-1440.png` | H typed: the Hatch tool armed, its Fill in the rail, no outline rows, the prompt in the command bar |
| `desk-02-hover-1440.png` | Hovering inside the left half of a split rectangle: the area tinted, the circle inside left out |
| `desk-03-hatched-with-island-1440.png` | After the click: ANSI31 in the left half, the circle empty, the new hatch picked |
| `desk-04-three-areas-1440.png` | Brick picked for the tool, then the right half and the circle filled: three hatches, each its own Fill |
| `desk-05-outside-refused-1440.png` | A click outside any closed area: nothing added, the reason shown |
| `desk-06-hatch-picked-1440.png` | Select, click inside: the hatch is picked (dashed edges and island), rail shows Fill and Hatch only |
| `desk-07-edge-line-picked-1440.png` | Click the split line: the line is picked, not the hatch over it |
| `phone-01-hatched-390.png` | Phone width: a hatch shows and the page does not scroll sideways |
| `pdf-areas.png` | The issued PDF: concrete in a room of Walls with the desk as an island, the desk's diagonal lines around a round column (its own triangle grid), brick in a closet, dashes in a bay closed by an Arc, grass and zigzag in a site box split by a path |
| `pdf-patterns.png`, `pdf-page.png` | All 24 patterns, each laid by a click in a rectangle, and the whole page |

## How it was checked

- `node scripts/hatch-v2-look.mjs <site url> <shots dir> [1440 900 | 390 844]` on `npm run site:build` served from `dist-site`: 19 checks at 1440 or 1366 px (the split line drawn, arm, hover, fill, island, tool pattern, circle alone, outside refused, undo, redo, pick inside, pick the edge line, reload) and 2 at 390 px, no page errors.
- `node scripts/hatch-v2-proof.mjs docs/ui/hatch-v2` makes the PDF pictures.
- Tests: `test/hatch-region.test.ts` (CADCraft's 13 tracer tests, ported one for one), `test/hatch.test.ts` (patterns, exact cuts, holes, dots, page anchoring), `test/hatch-fill.test.ts` (the action, islands, Walls, Arcs, gaps, undo label, save and reopen, desk and PDF strokes match one for one, picking), `test/shape-style-cli.test.ts` (`plot shape hatch`).

## Compared with AutoCAD and CADCraft

- Same as AutoCAD: pick point, islands (Normal style), a gap tolerance, the pattern anchored at the drawing's origin so neighbours line up, HATCH typed as H and BH.
- Not done: associative hatches that follow their edges. Plot records this as a ruling: delete and click again after you move a line. No separate "select objects" mode and no gradient fills.
- From CADCraft: the tracer (with one fix: a long slanted line now registers in every grid cell along it, where CADCraft sampled a coarse band and could miss a crossing), the sweep, and four patterns. Plot builds the tracer's graph once per Sheet version and again only after an edit, so hovering stays quick on a full plan.
