# Drawing list (SEC-A04), Revision Log, Pending RFI Log

The set's table of contents: one row per sheet, one X column per revision, then the revision history and open RFIs. SE-011 calls the sheet `Drawing List`; every other Schneider set calls it `Table of Contents`.

![Schneider SEC-A04 beside Plot A03 at 11 x 17](img/drawing-list.png)

Measured on SE-011 p4 with `table.py` (rules from the filled bars Excel draws, text from PyMuPDF spans).

## Layout [M p4]

- An Excel range pasted on the Visio template. The list runs in **two side-by-side tables**, left at x 87.4 and right at x 469.1, each 305 pt wide, both starting at y 29.6 (titles at y 19.5, 1.5 pt below the frame top). The left table holds SEC-A01 to SEC-H14 (55 rows), the right SEC-I01 to SEC-O05; the left table stops at y 715.2, 59 pt above the frame bottom, and the list carries on in the right table.
- The Revision Log and Pending RFI Log sit under the right table (which ends at y 559) at the same left edge (x 469.1): titles at y 572 and 656.9.
- Nothing else on the sheet. The frame's lower right quarter stays empty.

## Drawing List table [M p4]

| Column | x (pt) | Width | Header | Body alignment |
|---|---|---|---|---|
| Drawing Number | 87.4 to 143.6 | 56.2 | `Drawing Number` (two lines) | centered |
| Drawing Description | 143.6 to 321.4 | 177.8 | `Drawing Description` | left, 1.9 pt padding |
| 0 to 4 | 321.4 to 392.6 | five of 14.2 | `0` `1` `2` `3` `4` under a `Revision Number` banner | centered `X` |

- Header row 22.5 pt (two lines); body rows **11.25 pt** (Excel's 15 px); a two-line title ("Floor Plan - Typical Floors 11-14 / (Marketing 11-12,14-15)") makes a 22.5 pt row.
- All rules 0.75 pt (0.77 at the outer top and bottom edges), every cell boxed, no heavier header rule, no shading, no zebra.
- Type: Arial 8.23 pt body, Arial Bold 8.23 pt for the title (`Drawing List`), banner and headers.
- Five revision columns always print, even with three revisions used: they match the five rows of the title block's revision table.
- Rows sort by drawing number; no section headings, no page numbers.

## Revision Log [M p4]

| Column | Width | Header | Alignment |
|---|---|---|---|
| Revision Number | 44.3 | `Revision Number` | centered |
| Revision Date | 43.5 | `Revision Date` | centered, `04/05/24` |
| Project Number | 71.2 | `Project Number` | centered |
| Project Description | 82.5 | `Project Description` | left |
| Revision Description | 91.5 | `Revision Description` | left (`Submittal`, `Revision 1`) |

Header 22.2 pt, rows 11.1 to 11.2 pt, rules 0.73 to 0.75 pt, Arial 8.25 pt.

## Pending RFI Log [M p4]

Columns `GC RFI Number`, `SE RFI Number`, `RFI Description` (Arial 8.25 pt, the same rules). One row filled (`SE-RFI-042 | Security Drawings discrepancy vs SKC-338`) and two empty rows kept for writing in.

## Wording to keep [M]

`Drawing List`, `Revision Number`, `Drawing Number`, `Drawing Description`, `Revision Log`, `Pending RFI Log`, `GC RFI Number`, `SE RFI Number`, `RFI Description`. Sheet titles as on each sheet: `Cover Page`, `Legend Page`, `Floor Plan - Floor 3`, `Security Systems Riser`, `Enclosure Schedule`, `Wall Layouts`, `Rack Elevations`, `Panel Layouts`, `ACS Point Schedule`, `Door Details`, `Camera Schedule`, `Camera Details`.

## Plot today vs Schneider

Sample School A03, 11 x 17 (Arch D in brackets). Plot's list is the second closest page.

1. **Rows, rules and type match:** body rows 11.2 pt, header 22.4 pt, rules 0.73 pt, Helvetica 8.25 pt (18) against Arial 8.23 pt.
2. **One revision column, not five.** Plot prints only the revisions issued (`0`), with a cloud around the newest column; Schneider always prints `0` to `4`, empty ones blank.
3. **Numbers drop the prefix:** `A01` where Schneider prints `SEC-A01`. That follows Plot's sheet names; a set prefix field would close it.
4. **Table starts at x 40.4, y 47.2** (title y 33.1); Schneider at x 87.4, y 29.6 (title y 19.5). Plot's Number column is 56 pt and Description 178 pt, the same as Schneider's.
5. **Revision Log columns differ:** Plot prints `Rev`, `Date`, `Description`, `Reflects Changes Up To`; Schneider prints `Revision Number`, `Revision Date`, `Project Number`, `Project Description`, `Revision Description`.
6. **No Pending RFI Log.**
