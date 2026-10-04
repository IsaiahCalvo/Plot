# Title block and revision strip

The vertical strip down the right edge of every Schneider sheet. Same strip on all 99 pages of SE-011; only the drawing title, number and scale change.

![Schneider SEC-H01 title block beside Plot H01 at 11 x 17](img/title-block.png)

Measured on SE-011 p41 (SEC-H01, a Visio sheet) and p9 (SEC-B05, an AutoCAD plan), PyMuPDF spans and strokes. Coordinates are points on the landscape sheet; the strip's words run bottom to top, so "first line" below means the line nearest the strip's left edge.

## Geometry [M]

| Part | x (pt) | y (pt) | Size | Notes |
|---|---|---|---|---|
| Strip | 1128.4 to 1204.4 | 18 to 774 | 76 x 756 pt (1.06 x 10.5 in) | 8.8 pt right of the drawing area |
| Logo box | whole strip | 18 to 146.5 | 128.5 pt tall | rounded corners, radius about 9 pt |
| Revision and project box | whole strip | 148.9 to 774 | 625 pt tall | 2.4 pt gap above it |
| Revision table | whole strip | 148.8 to 333.4 | 184.6 pt long | header band, column heads, five rows |
| Blank panel | whole strip | 333.4 to 509.8 | 176.4 pt (2.45 in) | holds riser notes (C sheets) and Galaxy's package name |
| Project block | 1131.8 to 1201 | 509.8 to 648 | 138 pt | site lines, then the drawing title |
| Cells block | whole strip | 648 to 774 | 126 pt | Systems Description, Job Number, Drawing Size, Drawing Number, Drawing Scale |

Line weights:

- **Visio sheets:** both boxes and the rules between blocks 1.2 pt; the revision grid and the rule between site lines and drawing title 0.72 pt. [M p41]
- **AutoCAD plans:** everything 0.72 pt, revision grid drawn as quads. [M p9]
- The fidelity audit's "about 2 pt" frame is 1.2 pt when measured. [M]

### Revision table [M p41]

| Band | x (pt) | Size |
|---|---|---|
| `REVISION` word and status | 1128.4 to 1145.9 | 17.5 pt |
| Column heads | 1145.9 to 1159.4 | 13.5 pt |
| Rows 0 to 4 | 1159.4 to 1204.4 | five rows of 9 pt; the set fills three, two stay empty |

| Column (along y) | y (pt) | Length | Text alignment |
|---|---|---|---|
| `#` | 310.9 to 333.4 | 22.5 | centered |
| `DATE` | 279.3 to 310.9 | 31.6 | centered (fills the cell: "4/5/2024" has 2 pt each side) |
| `DESCRIPTION` | 198.4 to 279.3 | 80.9 | left, 2 pt from the rule ("Submittal", "Revision 1") |
| `BY` | 173.6 to 198.4 | 24.8 | centered ("TNG") |
| `APP` | 148.8 to 173.6 | 24.8 | centered ("TN") |

The status word ("For Record") sits in the `REVISION` band, y 214.7 to 267.8, over the Description column.

### Cells block [M p41]

| Cell | x (pt) | y (pt) | Label (6 pt) | Value (8 pt) |
|---|---|---|---|---|
| Systems Description | 1128.4 to 1153.4 | 648 to 774 | first line, centered | "Security System", second line |
| Job Number | 1153.4 to 1178.6 | 698.4 to 774 | centered | "NC22N5380" |
| Drawing Size | 1153.4 to 1178.6 | 648 to 698.4 | centered | "ANSI B" |
| Drawing Number | 1178.6 to 1204.4 | 698.4 to 774 | centered | "SEC-H01" |
| Drawing Scale | 1178.6 to 1204.4 | 648 to 698.4 | centered | "None" on every non-plan sheet, `1/16" = 1'-0"` on plans |

### Project block [M p41]

Three site lines then the drawing title, each centered on y = 579 (the block's middle, 578.9): project name (Arial 9, x 1131.9), street (Arial 8, x 1149), city line (Arial 8, x 1165.6), a 0.72 pt rule at x 1178.6, then the drawing title (Arial 10, x 1185.3).

## Type [M p41, p9]

| Role | Face | Size | Weight | Case | Example |
|---|---|---|---|---|---|
| Field labels | Arial | 6.0 (6.1 on plans) | regular, printed twice | Title Case | Drawing Number |
| Field values | Arial | 8.04 (8.14) | regular | as typed | SEC-H01, ANSI B, None |
| Sheet number | Arial | 8.04 | regular, printed twice | capitals | SEC-H01 |
| Project name | Arial | 9.0 (9.15) | regular | Title Case | Rock Center Hotel |
| Street, city | Arial | 8.04 | regular | | 32 West 48th Street |
| Drawing title | Arial | 9.96 (10.17) | regular | Title Case | ACS Board Schedule |
| `REVISION` | Arial | 8.04 | regular, printed twice | capitals | REVISION |
| Column heads | Arial (Calibri on A sheets) | 6.0 | regular, printed twice | capitals | # DATE DESCRIPTION BY APP |
| Revision rows | Arial | 6.0 | regular | | 0, 4/5/2024, Submittal, TNG, TN |
| Status word | Calibri | 12.0 | regular, red #FF0000 | Title Case | For Record |
| Legal line | Calibri | 3.96 (4.73 on plans) | regular | sentence | These drawings and designs are the property of Schneider Electric. … |

## Wording to keep [M, `pdftotext`]

- Labels: `Systems Description`, `Job Number`, `Drawing Size`, `Drawing Number`, `Drawing Scale`.
- Revision heads: `#`, `DATE`, `DESCRIPTION`, `BY`, `APP`. Descriptions: `Submittal`, `Revision 1`, `Revision 2`. Dates `M/D/YYYY` with no leading zero.
- Status words seen across sets: `For Record`, `Submitted`, `SUBMITTED`, `As-Built`.
- Drawing Size `ANSI B`; Drawing Scale `None` on every non-plan sheet.

## Plot today vs Schneider

Sample School H01, `--paper 11x17` (Arch D values in brackets), measured the same way.

1. **Rules are a third of Schneider's weight.** Plot's boxes and rules are 0.3 to 0.4 pt filled bars (0.78 pt on Arch D); Schneider's boxes are 1.2 pt and its grid 0.72 pt. Plot's frame is 0.4 pt against 1.2 pt.
2. **No APP column.** Plot prints four revision columns (`#`, `DATE`, `DESCRIPTION`, `BY`); Schneider prints five, with `APP`. Plot's Description is 112.6 pt long against 80.9.
3. **Revision rows are 10 pt, Schneider's 9 pt;** column heads row 8.5 pt against 13.5 pt.
4. **Project block is not centered.** Plot's project lines end flush at y 660.6 (right-aligned in reading order), Schneider centers every line on the block's middle. Plot adds a fourth line ("Job Number: SAMPLE-01") and prints the Site line at 5.9 pt under an 8.9 pt name.
5. **Type sizes are close but not the same face:** Plot labels 5.9 pt Helvetica (12.9), values 7.9 pt (17.2), drawing title 9.1 pt, status 8.9 pt red #C41212. Schneider: labels 6, values 8, title 10, status 12 pt pure red.
6. **Strip position:** Plot's strip is x 1113.6 to 1190.2 (Schneider 1128.4 to 1204.4), and its frame margins are 27 pt left and 9 pt top and bottom (Schneider 54 and 18). Plot's left margin is half Schneider's binding margin.
7. **Plot adds a "Sheet in Set" cell** ("12 of 19") where Schneider has Job Number. Keep it (Isaiah's ruling), but it pushes Job Number into the project block.
8. **Cells block is 105.6 pt long, Schneider's 126 pt.**
