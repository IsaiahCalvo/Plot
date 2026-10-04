# Plot on 11x17: before and after

Isaiah, 2026-10-04: 11x17 is the layout size; Arch D prints the same page scaled up. This file records what Plot printed on 11x17 before that ruling, what it prints now, and Schneider's numbers from [`tokens.json`](tokens.json). The `plot11x17` entries in `tokens.json` now hold the "after" numbers.

## How it works now

- **One token module.** `src/document/paper-tokens.ts` holds Schneider's sizes in points on the 11x17 sheet (type, line weights, spacing, margins, plan marks), checked against `tokens.json` by `test/paper-11x17.test.ts`. Sheet makers convert with `sheetIn(pt)` for lengths and `canvasPt(pt)` for type.
- **The canvas.** Plot still keeps every position in sheet inches on a 36 x 24 in canvas, so no saved job had to move. On 11x17 the canvas prints at 11/24, centered (one sheet inch is 33 pt). On Arch D it prints 1:1: the 11x17 page scaled up by 24/11, with the empty quarter-inch strips at its sides trimmed to fit 36 in.
- **Pages drawn at 11x17 size.** Panel layouts (H) and the Enclosure Schedule (G01) are laid out in real 11x17 inches and points and placed on the canvas at 24/11 (`PAGE_DRAWING_SCALE`), so the numbers in their code are Schneider's as written.
- **Paper.** A new Project prints on 11x17. An old job keeps the paper it was saved with (no pick means Arch D) and its Tags size. The Project panel offers "11x17" and "Arch D (11x17 scaled up)".
- **The desk** shows the whole 17 x 11 sheet: the paper runs a quarter inch (on 11x17) past the canvas at each side, and the frame, margins and title block sit where they print.

## What "Arch D" means for a scaled plan

A Drawing Scale is stated for 11x17. Calibrate, Snap and Place Floor Plan offer the standard scales as they read on 11x17 (1/32" and 3/64" = 1'-0" joined the list). The plan is not redrawn for Arch D, so on Arch D it is 24/11 larger, and the title block, each added view's title, the status bar and the Sheet panel say the true scale of the paper the set prints on:

| Plan | On 11x17 | On Arch D |
|---|---|---|
| New plan at 1/16" = 1'-0" | 1/16" = 1'-0" | 1" = 7'-4" |
| Sample School B01 (3/64") | 3/64" = 1'-0" | 1" = 9'-9 3/8" |
| Old job's plan at 1/8" on Arch D | 1" = 17'-5 1/2" | 1/8" = 1'-0" |

On Arch D a standard name is used only when it matches within 0.2 %, so every label measures true with a scale rule. Recorded in `docs/spec/v2/typicals-decisions.md` (2026-10-04).

## Method

The Sample School (`scripts/demo/make-site-jobs.ts`) issued with `plot job issue --paper 11x17` and `--paper arch-d` on a throwaway jobs root, before and after; a Maple Street job built only with `plot` (two floors, MDF, IDF, doors, cameras, access points, an ACP, four schedules) issued the same way. Every page rendered with `pdftoppm` and measured with PyMuPDF 1.28 (span sizes, stroke widths, the frame rectangle, plan bubble circles). Sizes are points on the 11x17 sheet. Arial Narrow words (set schedule rows, plan bubbles) print at 82 % width, so PyMuPDF reports their size at 0.905 times the type set; the table gives the size set, which is the letter height on paper.

## Before and after, page by page

| Page type | Item | Plot before | Plot after | Schneider |
|---|---|---|---|---|
| Every sheet | Frame left, top | 27, 9 | 54, 18 | 54, 18 |
| | Frame weight | 0.40 | 0.72 | 0.72 (plans), 1.2 (Visio) |
| | Frame corner radius | 13.9 | 9 | 9 |
| | Title strip x | 1113.6 to 1190.2 | 1127.8 to 1204.4 | 1128.4 to 1204.4 |
| Title block | Box / rule weight | 0.3 to 0.4 | 1.2 / 0.72 | 1.2 / 0.72 |
| | Labels, values, title | 5.91, 7.88, 9.9 | same | 6, 8.04, 9.96 |
| Cover (A01) | Title, lines, address | 35.75, 23.83, 11.92 | same | 36, 24, 12 |
| Legend (A02) | Body, heading | 7.33, 9.62 | 8.04, 9.96 | 8.04, 9.96 |
| Drawing list (A03) | Body, row, rule | 8.25, 11.2, 0.73 | same | 8.23, 11.25, 0.75 |
| Floor plan (B) | Bubble, new job | 18.1 | 27.0 | 27.1 |
| | Bubble words, new job | 4.1 | 6.2 | 6.29 |
| | Notes | 5.5 | 6.29 | 6.29 |
| Riser (C01) | Words | 5.08 | 5.03 | 5.04 |
| | Shortest floor band | 110 | 118 | 126 |
| Wall layout (G02, G03) | Body words | 4.12 | 5.25 to 6.0 | 6 to 6.96 |
| | Plywood, conduit, enclosure | 0.41 (all) | 0.25, 0.5, 0.72 | 0.25, 0.5, 0.72 |
| Panel layout (H02) | Tables, parts key, notes | 3.9 | 8.24 | 8.04 to 10.78 |
| | Table rule | 0.34 | 0.75 | 0.6 to 0.75 |
| | Drawing title | 8.25 | 9.96 | 9.96 |
| Enclosure Schedule (G01) | Body, row, rule | 4.12, 6.6, 0.34 | 8.26, 11.25, 0.75 | 8.26, 11.25, 0.75 |
| Board Schedule (H01) | Body, rule | 3.9, 0.34 | 8.24, 0.75 | 8.24, 0.75 |
| Cable Schedule (G04) | Body, rule | 4.15, 0.26 to 0.53 | 8.24, 0.75 | 8.24, 0.75 |
| Point, camera (I, N) | Body | 4.1 | 6.74 | 6.74 to 9 |
| Any schedule | Title | 5.0 | 8.24 bold | 8.24 bold |
| Details (L, O, T) | Title | 8.25 | 9.96 | 9.96 |
| | Column rule | 0.33 | 0.5 | 0.5 (L), 0.72 (O) |
| | Body words | 3.95 to 5.3 | same | 5.04 |
| Added plan views | Line weight inside the view | grew with zoom (2x at 1/4") | token weight at any zoom | token weight |
| | Title, scale | 4.6, 3.7 | 9.96, 8.04 | 9.96, 8.04 |

The Sample School went from 20 pages to 21: the cable schedule now takes two Sheets (G04, G05). H01's board tables stack in one column when they would not fit half the page side by side.

![Title block, before (left) and after (right)](img/plot-11x17-title-block.png)

![Floor plan bubbles, before and after](img/plot-11x17-floor-plan.png)

![Cable Schedule, before and after](img/plot-11x17-schedule-cable.png)

![Board Schedule, before and after](img/plot-11x17-schedule-board.png)

![Panel layout, before and after](img/plot-11x17-panel-layout.png)

![Wall layout, before and after](img/plot-11x17-wall-layout.png)

Each pair is the same crop box in points on the 11x17 sheet, so the after side also shows the frame moved to Schneider's margins. Compare with the Schneider crops beside each page file ([title-block.md](title-block.md), [floor-plan.md](floor-plan.md), [schedule-cable.md](schedule-cable.md), [schedule-board.md](schedule-board.md), [panel-layout.md](panel-layout.md), [wall-layout.md](wall-layout.md)).

## Left as they were

- **The title block's look** (no APP column, project lines left aligned, labels, the "Sheet in Set" cell) waits on Isaiah. Its type sizes stay within 0.2 pt of Schneider's, and the status word stays 8.94 pt: the desk and the PDF share one layout measured in Chrome, so changing it needs a new Chrome measurement.
- **Old jobs keep their Tags size** (9 pt tags print 18 pt bubbles on 11x17). The Project panel's Tags field sets 13.5 for Schneider's 27 pt bubble.
- **Old plans keep their size on the page.** A plan drawn at 1/8" on Arch D now says its true 11x17 scale; Calibrate with Snap offers 1/16" = 1'-0" for it. The frame moved in by 0.8 in at the left and 0.27 in at the top and bottom (sheet inches), so a plan drawn to the old frame's edge loses a sliver at the right and bottom.
- **Detail body words** stay at the size each detail's height allows (3.95 to 5.3 pt against 5.04).
- **The Patching Schedule** is EDC's, not Schneider's, and keeps its own type controls (5.8 pt rows grown to the page).
- **The desk's title block lines** stay one screen pixel; the PDF prints 1.2 and 0.72 pt.
