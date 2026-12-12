# Wall layouts and rack elevations (SEC-G02 to G05)

Elevations of each closet's plywood backboard with its enclosures, troughs and conduits (wall layouts), and of each rack with its gear by rack unit (rack elevations). SE-011 p37 (G02), p38 (G03), p40 (G05) wall layouts; p39 (G04) rack elevations.

![Schneider SEC-G02 beside Plot G02 at 11 x 17](img/wall-layout.png)

Measured on SE-011 p37 and p39: PyMuPDF strokes, fills and spans, `segs.py` for column dividers and outlines. Anatomy and how sets differ: `docs/reference/schneider/study/wall-fields-and-racks.md`.

## Layout [M p37, p39]

- Visio template, 1.2 pt frame, Drawing Scale `None` (the drawings are to a scale, but none is stated).
- **Columns:** the drawing area splits into columns with full-height 0.72 pt vertical rules (y 36 to 771): G02 at x 478.3 (one wall per column, 424 and 641 pt wide); G04 at x 416.6 and 925.7. A wall gets the whole height of its column.
- **Title** centered over its drawing at y 27 (G02) or y 55 (G04 `Front View`, `Side View`), Calibri Bold 8.04 pt, no underline: `Wall Layout IT Room C-10`, `MDF (4-03) Server Cabinet Elevation`, `AOR Rack (IT/FA 15-11) Elevation`.
- **Wall drawing** from y 67 to 561: an 8 x 4 ft plywood sheet is 493.7 x 246.9 pt, so **5.14 pt per inch (about 1:14)** [M]. Racks on G04: 42 U in 413.7 pt, 9.85 pt per U, **5.63 pt per inch** [M].
- **Under each drawing, in order:** the key-note list (circled numbers and part names), `Notes:` with numbered notes, then the Equipment / Current(A) table at the bottom left of the column (y 682 to 716).

## Line work and fills [M p37, p39]

| Role | Weight | Fill |
|---|---|---|
| Plywood backboard | 0.25 pt | light grey #F2F2F2 |
| Enclosures (ACP, LPS) | 0.72 pt | white |
| Wiring trough (4" x 4") | 0.72 pt | white |
| Conduit (2" EMT) | 0.5 pt | none |
| Dimension lines and arrows | 0.24 to 0.25 pt | |
| Rack cabinet (G04) | 0.25 pt | grey #7F7F7F, rails #A5A5A5 |
| Rack side view | 1.5 pt | |
| Column dividers | 0.72 pt | |

## Type [M p37, p39]

| Role | Face | Size | Weight | Example |
|---|---|---|---|---|
| Drawing titles | Calibri | 8.04 | bold | Wall Layout IT/FA 7-11 |
| Dimensions | Calibri | 8.04 | regular | 6'-2", 4'-1 5/8", 2" (Typ.) |
| Key notes | Arial | 6.96 | regular | LifeSafety Power, Unified Enclosure, FPO150/250-2C82D8PE8M3 |
| `Notes:` and notes | Arial | 6.96 | regular (bold `Note:` on G04) | 1. See SEC-H series for enclosure details. |
| Enclosure labels, sizes | Arial | 6.0 | regular | ACP-C-01, 36"x30"x6.5"(HxWxD) |
| Trough and tie-in labels | Calibri | 6.0 | regular | Wiring Trough (4" x 4"), Fire Alarm Tie-In (by others) |
| Incoming feeds | Arial | 5.04 | regular | Incoming 120VAC (by others), Incoming Security Cables |
| Rack U numbers | Calibri | 5.04 | regular | 1 to 42 |
| Rack gear labels | Calibri | 6.0 to 6.96 | regular | Video Directory Server |
| Current table | Arial | 6.8 | bold head and total (bold italic `Total`) | Equipment, Current(A), ACP-C-01 5.7 |

The key-note number is a circle with the number inside, placed on the part in the drawing and again at the start of its key line (x 80, text at x 85.8). Key lines are 14 to 15 pt apart.

## Current table [M p37]

Columns `Equipment` | `Current(A)`, rules 0.74 to 0.76 pt (Excel thin), rows about 9.5 pt, a last row `Total` in bold italic with the sum. Width 127 pt (x 80 to 207).

## Wording to keep [M]

`Fire-rated Plywood, 8'x4'(HxW)(by others)`, `Incoming 120VAC (by others)`, `Incoming Security Cables`, `2" EMT (Typ.)`, `Wiring Trough (4" x 4")`, `Fire Alarm Tie-In (by others)`, `Notes: 1. See SEC-H series for enclosure details.`, `36"x30"x6.5"(HxWxD)`, `Typical for:` (a layout shared by several closets).

## Plot today vs Schneider

Sample School G02, 11 x 17 (Arch D in brackets).

1. **Drawings are 28 % smaller:** Plot's plywood (two sheets, 8 ft) is 353.6 pt tall, 3.68 pt per inch, against Schneider's 5.14; its 18 U rack is 128.9 pt between rails, 7.2 pt per U, against 9.85.
2. **Words are 4.1 pt (9)** for labels, key and current table, and rack U numbers 2.6 pt (5.7); Schneider prints 6 to 7 pt and 5 pt.
3. **One weight for everything:** Plot strokes plywood, enclosures and trough at 0.41 pt; Schneider separates plywood (0.25) from enclosures and trough (0.72) and conduit (0.5).
4. **Titles match in style:** Helvetica Bold 8.25 pt (18) centered at y 22.7, against Calibri Bold 8.04 pt at y 27.
5. **Plywood fill matches** (#EEEEEE against #F2F2F2).
6. **Wall and rack share one sheet** (left and right halves, no divider rule); Schneider gives racks their own sheet (G04) and separates columns with 0.72 pt rules.
7. **Plot adds a Terminations table** (which devices land on each box) under the current table. Schneider keeps that on the H sheets.
8. **Current table** is 380 pt wide (x 154 to 534), rows 7 pt; Schneider's is 127 pt wide, rows 9.5 pt.

## 2026-11-10: where the key and tables go (look pass 5)

- **Beside a narrow wall.** A column prints its key and tables under the drawing, or to its right when that prints the Sheet's smallest words larger (`laidColumns`, wall-fields/layout.ts). Under a one-plywood wall they made the column half again as tall as the wall, and the wall printed 5.2 pt beside a 6 pt rack (Avon, South Amboy). Schneider's labels are one size whatever the drawing's scale.
- **Under a wide wall.** Two or three columns of tables; a long Terminations table carries on at the head of the next column ("Terminations (continued)") when that shortens the columns by a tenth (Cape May PD, 24 rows).
- **Unsurveyed walls.** Three share a Sheet; one joins a Sheet of light one-column closets; alone, its tables run across the Sheet in up to three columns (River Edge).
- **A lone unsurveyed wall rides G01.** When the set has one Sheet of unsurveyed walls it prints at the foot of the Enclosure Schedule's Sheet, under every table there, and the Sheet is named "Schedules" (`wallRide`, wall-fields/sheets.ts; River Edge loses G02). With no room there, the schedules make room when the set then prints on fewer Sheets, counting the schedules and the Patching Schedule that move (`wallReserveIn`, set-schedules/sheets.ts; South Amboy, Calvary, Manchester). The Sheet carries the mark `walls` in `alsoSchedules`, so a locked Sheet keeps its wall. The Sheet's card has "Existing walls on this Sheet"; untick it for a Sheet of their own. Notes that point at the wall point at G01.
- **A floor under every word.** No word on a wall or rack Sheet prints under 4.5 pt on 11x17 (`WALL_MIN_TEXT_PT`, `printedWeights`, wall-fields/layout.ts). A rack's unit numbers are 5 pt where the labels are 6 pt, so a rack shrunk beside a wide wall went under first (Kent Place G02, 4.43 pt). `test/wall-text-floor.test.ts` holds it.
- **Tables.** The second column of a wall table is as wide as its widest words (Manchester G02, "120 VAC (not published)"); an "Equipment to fit" row leaves out a part number the part does not have yet.
- **Not done.** A wall too wide for tables beside it and too tall for 6 pt (Davion G02, 5.6 pt); a lone unsurveyed wall on a job with no Enclosure Schedule (Noor Add-on, Hazlet).
