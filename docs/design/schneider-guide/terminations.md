# Typical terminations (SEC-J01 to J04)

Wiring pictures of each kind of board in the panels: the maker's board drawn with its terminals, every field and shop wire landed and labelled. SE-011 p72 to p75, title block drawing title `ACS Typical Terminations`. Each picture is a numbered detail the schedules point at (`A1(SEC-J01)`, `B1(SEC-J01)`, `E2(SEC-J03)`).

![Schneider SEC-J01 beside Plot's terminations list on H02](img/terminations.png)

Measured on SE-011 p72 (J01) and p73 (J02): PyMuPDF strokes and spans, `segs.py` for the cell borders.

## Layout [M p72, p73]

- Visio template, 1.2 pt frame, Drawing Scale `None`.
- **Cells:** J01 splits the drawing area with 0.72 pt rules into a tall left cell (x 72 to 342, y 36 to 756) and two right cells (x 342 to 1116, split at y 360). J02 has no cell rules; its details float in a two-by-two arrangement. One detail per cell, two to four per sheet.
- **Detail title** at the top of its cell, Arial Bold 8.04 pt, with the tag pattern and detail code: `Typical Gateway Terminations (GW-YY-ZZ) Detail A1`, `Typical Terminations (LPS1-YY-ZZ) Detail B1`, `Typical Terminations (LPS1-YY-ZZ-PDB#) Detail C1`. A second line names the product in Arial 8.04 pt regular: `Visionline RS485V2 Gateway`, `LifeSafety Power FPO250 Power Supply Board`.
- **Board art** is drawn in hairline-thin vector (0.14 pt, 3,078 strokes on p72) at a large scale: the FPO250 board fills about 300 x 200 pt.
- **Field wires** leave the board to the right or left, 0.25 to 0.5 pt, each ending in a destination: `To Power Distribution Board`, `To Network Switch`, `12V DC Battery`, `Contact Input from FACP (By others)`.
- **Callouts** with an arrow for settings: `Set to 24V`, `Set to 12V` (Arial 8.04 pt), pointing at the jumper.
- `Note:` and numbered notes at the bottom left of a cell, Arial 5.04 pt: `1. Refer to SEC-H series for wiring details.`

## Type [M p72]

| Role | Face | Size | Weight |
|---|---|---|---|
| Detail titles | Arial | 8.04 | bold |
| Product line, settings call-outs | Arial | 8.04 | regular |
| Board name on the art (`FPO250 Power Supply Style 1`) | Arial | 8.88 | bold |
| Voltage marks on the art (`12V`, `24V`, `Fuse - ATM-30A`) | Arial | 7.92 | bold |
| Destinations, wire notes | Arial | 6.0 | regular |
| Wire labels (`A1`, `LAN-GW-YY-ZZ`, `22AWG`) | Arial | 5.04 | regular |
| Terminal names on the art (`AC`, `FLT`, `NC`, `NO`, `C`, `IN1`) | Arial | 3.0 to 4.9 | bold, as the maker prints them |

## Line work [M p72]

| Role | Weight |
|---|---|
| Cell borders | 0.72 pt |
| Field wires, arrows | 0.5 pt |
| Shop wires, jumpers | 0.25 pt |
| Board art | 0.14 pt |
| Set-to call-out arrow and jumper box | 1.0 pt |

## Wording to keep [M]

`Typical Terminations (LPS1-YY-ZZ) Detail B1`, `Set to 24V`, `To Power Distribution Board`, `Normally Open Held Closed Dry Contact Input from FACP (By others)`, `Black Jumper`, `Red Jumper`, `Manufacturer Supplied Cable`, `Incoming 120VAC (By others)`.

## Plot today vs Schneider

Sample School H02, 11 x 17 (Arch D in brackets).

1. **No J sheets.** Plot lists each door's landings on the panel sheet (`Typical Terminations: Door Type A1 (Corridor door, LP1502 Reader 1)`) as two text columns joined by short lines: panel terminal on the left, door conductor on the right. Schneider draws the board itself with wires to each terminal.
2. **The list is tiny:** heading 5.04 pt (11) bold, rows 3.44 pt (7.5) at 6.6 pt pitch, lines 0.16 pt. Schneider's smallest wire label is 5.04 pt and its titles 8 pt.
3. **No detail codes.** Plot's lists are keyed by door Typical (A1, A5); Schneider numbers each board's picture (A1, B1, C1 on J01) so the board schedules can point at it.
4. **Words match Schneider's style** where they overlap: `L1 White`, `Reader 2 IN3`, `Spare, cut in box`, minus signs as `–` (fidelity round 2).
