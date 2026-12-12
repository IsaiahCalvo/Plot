# Panel layouts (SEC-H03 to H14)

One sheet per enclosure type: the enclosure door and the enclosure inside, drawn large with every board in place, a termination schedule, the terminal-block layout and wiring, and a numbered parts key. SE-011 p43 to p54. Title block drawing title `Panel Layouts`.

![Schneider SEC-H03 above Plot H02 at 11 x 17](img/panel-layout.png)

Measured on SE-011 p43 (SEC-H03, Panel Type A): PyMuPDF strokes and spans, `table.py` for the termination schedule.

## Layout [M p43]

- Visio template, 1.2 pt frame, Drawing Scale `None`.
- **Title** centered over the two views at y 24 to 35: `Panel Type A – Layout Details (ACP-C-01)`, Arial Bold 9.96 pt (en dash, enclosure tag in brackets).
- **Two views side by side**, each in a 0.25 pt box 360 x 432 pt (5 x 6 in): door at x 72 to 432, enclosure at x 432 to 792, both y 36 to 468. View labels in Arial Italic 8.04 pt centered at the top of each box (`Door`, `Enclosure`).
- **Right column** (x 808 to 1045): `Termination Schedule` (title y 36, table y 54 to 299), then `Typical Terminal Blocks Layout` (title y 355.5) with a T1 to T5 key.
- **Below the views:** the parts key (x 82 to 400, y 476 to 600), `Note:` at y 642 with numbered notes, and `Typical Terminal Block Wiring` (title y 481.5, x 530) to the right.
- Inside the enclosure: boards drawn as their maker's art (grey pictures and vector), each with its circled key number; large zone words in Arial 12 pt (`Low Voltage`, `Space Reserve for Batteries`); a hatched battery space.

## Termination Schedule [M p43]

| Column | Width (pt) | Header (Calibri Bold 10.78) | Body (Calibri 10.78) |
|---|---|---|---|
| Position | 43.1 | `Position` | A to P, centered |
| Device Name* | 72.4 | `Device Name*` | GW-C-01, centered |
| LPS termination* | 86.2 | `LPS termination*` | LPS1-C-01-PDB1, centered |
| Port # | 32.3 | `Port #` | 1 to 8, centered |

Rows **14.4 pt**, rules 0.6 pt, 17 rows (header + 16). Footnote under the table in Arial Bold 8.04 pt: `* Terminate Gateway Output 1 to the dedicated Lock Power Distribution Board (LPS1a-C-01-PDB1 or LPS1a-C-01-PDB2) ports. Refer to SEC-Jxx Series for detail.`

## Line work [M p43]

| Role | Weight |
|---|---|
| View boxes, board outlines, wires inside the enclosure | 0.25 pt |
| Trough and enclosure detail | 0.5 pt |
| Battery shelf | 1.0 pt |
| Termination schedule | 0.6 pt |
| Key-number circles | 0.72 pt |

## Type [M p43]

| Role | Face | Size | Weight |
|---|---|---|---|
| Sheet and section titles | Arial | 9.96 | bold |
| Board position letters | Arial | 12.0 | regular |
| Zone words, call-outs (`See Note 1`, `Cable Saddle (Typ.)`) | Arial | 12.0 | regular |
| Termination schedule | Calibri | 10.78 | bold head, regular body |
| Parts key, notes, terminal key | Arial | 8.04 | regular |
| View labels | Arial | 8.04 | italic |
| Board terminal words (`INPUT`, `OUTPUT`, `CAT6`) | Arial | 6.0 | regular, some red |
| Wire gauges on the wiring diagram | Arial | 5.04 | regular |

## Wording to keep [M]

`Panel Type A – Layout Details (ACP-C-01)`, `Termination Schedule`, `Typical Terminal Blocks Layout`, `Typical Terminal Block Wiring`, `T1: Terminal Block (Card Reader - RS485)`, `T4: Terminal Block (Door Contact)`, `Low Voltage`, `Space Reserve for Batteries`, `Cable Saddle (Typ.)`, `Note: 1. Provide Cable Sleeve to protect cables crossing the panel door hinge. 2. See SEC-I series for termination details`, `Pre-Wired in Panel Shop`, `From Field Devices`, `Upper Terminal`, `Lower Terminal`.

## Plot today vs Schneider

Sample School H02 (`Panel Type A – Layout Details (ACP-1-01)`), 11 x 17 (Arch D in brackets).

1. **Termination schedule is a third of Schneider's size:** words 3.9 pt (8.5) against 10.8 pt, rows 5.3 pt against 14.4, rules 0.34 pt against 0.6. It is the hardest table in the set to read at 11 x 17.
2. **No door view.** Plot draws the enclosure (0.55 pt box, 355 x 449 pt) and the supply boxes; Schneider draws door and enclosure side by side in two 360 x 432 pt boxes.
3. **Parts key is 3.9 pt** (`Components`, heading 5.04 pt bold) at the bottom left; Schneider's key is 8.04 pt with 15 pt pitch.
4. **Title matches:** Liberation Sans Bold 8.25 pt (18) centered at y 19 against Arial Bold 9.96 pt at y 24, same words and en dash.
5. **Terminations sit on the panel sheet** as lists (`Typical Terminations: Door Type A1 …`, 5.04 pt heads, 3.44 pt rows); Schneider draws them on their own J sheets ([terminations.md](terminations.md)).
6. **Boards are plain boxes** with tag and model (`SC1-1-01 / LP1502`); Schneider draws each board's art with its terminals.
