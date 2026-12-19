# Risers (SEC-C01 to C05)

A floor-by-floor diagram of every closet and the cable groups running to devices, drawn in Visio. Five sheets in SE-011 (p30 to p34), floors stacked top to bottom.

![Schneider SEC-C01 above Plot C01 at 11 x 17](img/riser.png)

Measured on SE-011 p30 (SEC-C01): PyMuPDF spans and strokes, `segs.py` for the floor lines, 600 dpi pixel scan for the cable runs. What a riser shows and how sets differ: `docs/reference/schneider/study/risers.md`.

## Layout [M p30]

- Visio template, 1.2 pt frame. Drawing Scale `None`.
- **Floor bands:** full-width horizontal floor lines, 0.24 pt, from x 70 to 1098, at y 162, 288, 414, 540, 666 and 763: **126 pt (1.75 in) per floor**, highest floor at the top. C01 holds six floors (4th Floor down to Sub Cellar, the top band 144 pt and the bottom one 97 pt); the top band carries the risers on up to the next sheet: `To 5th Floor (See SEC-C02 for Continuation)`.
- **Floor names** at the right end of each band, just above its line, Arial Italic 5.04 pt with a superscript ordinal (`1st Floor`, `2nd Floor`, `Cellar`, `Sub Cellar`), right edge x 1099.
- **Two vertical risers** run the height of the sheet, 0.25 pt: one per closet stack (x 265.5 on the left half, x 522 and 555 on the right half). Device groups branch left off the left riser and right off the right riser.
- **Closets** are dashed boxes, 0.72 pt, dash 10.8 / 6.48 pt, about 198 x 72 pt, with the closet name in Arial Bold 5.04 pt under the box's lower left corner (`MDF (4-03)`, `Tele. Room (O&O 2-11)`, `IT Room (C-10)`).
- **Gear in a closet** is a plain box, 0.24 pt, about 26 x 18 pt, with the abbreviation centered in Arial 5.04 pt (`PP`, `ACP`, `NVR`, `ACS (by others)`, `SW (by others)`). A patch panel's port count prints at its lower right corner (`C6`).
- **Notes** go in the title block's blank panel (x 1132, y 337 to 410), not in the drawing area: `Note:` then numbered items, Arial 5.04 pt, 12 pt pitch.

## Cable groups [M p30]

- Each device group is one run, 0.25 pt, with a small loop (a cable "bundle" mark, 0.25 pt) where the callout sits.
- **Callout** above the run, just before the loop: `A1 (Typ.)`, `(8) A1`, `L,D1 (Typ.)`, `C1 (Typ.)`, `E1 (Typ.)`. Arial 5.04 pt, regular, printed twice (reads semi-bold). A count in brackets comes first when it is not one cable per device.
- **Destination** at the run's end, right-aligned against a short 45° tick, Arial 5.04 pt, two lines: `To Cameras (Typ. of 4):` then the tag range `C-4-01 thru C-4-04`. Variants: `To Doors (Typ. of 8):`, `To Wireless Gateway (Typ. of 3):`, `To AOR Intercom (Typ. of 1):`, `For Future Use Wireless Lock Gateway in Mechanical Room 2 and 4, (Typ. of 4)`.
- Patch cords between patch panel and switch: a loop and `A1 Patch Cords` (two lines), Arial 5.04 pt.

## Revisions [M p30]

Revision triangles are 18 x 18 pt, 0.72 pt, black, with the revision number in Calibri 8.04 pt inside; on p30 they sit in the left margin (x 18 to 36), outside the frame, level with the change. Changed runs get a cloud.

## Type [M p30]

| Role | Face | Size | Weight |
|---|---|---|---|
| Closet names | Arial | 5.04 | bold |
| Callouts, box words, destinations, notes | Arial | 5.04 | regular (callouts and box words printed twice) |
| Floor names | Arial | 5.04 | italic, ordinal superscript 3.24 pt |
| Revision numbers | Calibri | 8.04 | regular |

## Wording to keep [M]

`(Typ.)`, `(Typ. of 4)`, `thru` between tags, `(by others)` under gear Schneider does not provide, `See Note 3`, `A1 Patch Cords`, `To 5th Floor (See SEC-C02 for Continuation)`.

## Plot today vs Schneider

Sample School C01, 11 x 17 (Arch D in brackets). Plot's riser already copies most of Schneider's marks.

1. **Same weights and type:** closet box 0.73 pt dashed 10.9 / 6.x (Schneider 0.72, 10.8 / 6.48), runs 0.25 pt, gear boxes 0.24 pt, words 5.08 pt (11.1) against 5.04 pt.
2. **Floor line is broken in two** (x 45 to 547 and 583 to 1085) where the job has two closets on one floor; Schneider's floor lines run the full width (70 to 1098).
3. **The band floats mid-sheet** (closets at y 396 to 493, floor line at 542.8) with the top 380 pt empty; Schneider stacks floors from the top at 126 pt each. A one-floor job would still start at the top band.
4. **Callouts are bold** (`(21) A1`, Helvetica Bold). Schneider's are regular Arial printed twice, which reads lighter than bold. A medium weight is closer.
5. **No notes panel use:** Plot prints no riser notes; Schneider puts them in the title block's blank panel.
6. **Floor name `1st Floor`** prints at x 1070, inside the band's right end, Helvetica Oblique 5.08 pt: matches.
