# Board schedules (SEC-H01, SEC-H02)

One row per board inside the enclosures: access control boards (H01), power supply boards and power distribution boards (H02), with what powers each and which terminations detail wires it. SE-011 p41 and p42. Shared schedule rules: [schedule-enclosure.md](schedule-enclosure.md#rules-every-schneider-schedule-shares).

![Schneider SEC-H01 above Plot H01 at 11 x 17](img/schedule-board.png)

Measured on SE-011 p41 and p42 with `table.py`.

## SEC-H01 Access Control System Board Schedule [M p41]

- Title `Access Control System Board Schedule`, Arial Bold 8.24 pt, at (74.2, 25.6). The table runs to the bottom of the frame (y 733) and **continues in a second copy** to its right: title again at (570.7, 25.5), the same header.
- No sheet title above the tables; the drawing title lives only in the title block (`ACS Board Schedule`).

| Column | Width (pt) | Header (three lines) | Alignment | Example |
|---|---|---|---|---|
| Location | 56.2 | `Location` | centered, merged per room | IT Room C-10 |
| Enclosure Name | 46.5 | `Enclosure Name` | centered, merged per enclosure | ACP-C-01 |
| Access Control Board Name | 54.8 | `Access Control Board Name` | centered | GW-C-01, RM1-5-EL |
| Part Number | 57.0 | `Part Number` | centered | RS485 V2, WEC200 |
| Typical Wiring Detail | 56.2 | `Typical Wiring Detail` | centered | A1(SEC-J01) |
| Powered By | 66.0 | `Powered By` | centered, merged | Network Switch, PS1-5-EL-PDB1 |
| Power From Output | 45.8 | `Power From Output` | centered | POE, 1 |
| Board Address | 45.7 | `Board Address` | centered | N/A, 1 |
| Notes | (right copy only) | `Notes` | left | |

Header 33.75 pt (three lines), rows 11.25 pt, Arial 8.24 pt, rules 0.75 pt. 59 rows in the left copy.

## SEC-H02 Power Supply and Distribution Board Schedules [M p42]

Two tables side by side, each titled in Arial Bold 8.24 pt: `Power Sypply Board Schedule` (Schneider's typo, left, x 72.7) and `Power Distribution Board Schedule` (right).

| Power Supply Board column | Width (pt) | Example |
|---|---|---|
| Location | 56.2 | IT Room C-10 (merged) |
| Enclosure Name | 46.4 | ACP-C-01 (merged) |
| Power Supply Board Name | 54.7 | LPS1-C-01 |
| Part Number | 44.1 | FPO250 |
| Typical Wiring Detail | 56.2 | B1(SEC-J01) |
| Output Voltage | 36.7 | 24 |
| Fire Alarm Tie-In | 40.4 | Yes |
| Dip Switch & Jumper Settings | 56.2 | (blank or JP3-POS1) |
| Notes | 29.2 | |

The distribution table has `Term. Detail` and `Powered By` in place of Typical Wiring Detail and Output Voltage. Header 33.6 pt, rows 11.2 pt, Arial 8.24 pt, rules 0.75 pt, every column centered except Notes.

## Wording to keep [M]

`Access Control System Board Schedule`, `Power Distribution Board Schedule`, `Network Switch` and `POE` for a PoE-powered board, `N/A` for no address, detail references written `A1(SEC-J01)` with no space.

## Plot today vs Schneider

Sample School H01, 11 x 17 (Arch D in brackets).

1. **Type is under half Schneider's size:** body and headers 3.9 pt (8.5), table titles 3.9 pt bold; Schneider 8.24 pt throughout.
2. **Rows 5.3 pt** against 11.25, header 18.5 pt against 33.75, rules 0.34 pt against 0.75.
3. **Plot adds a centered sheet title** (`Access Control Board Schedule`, 8.25 pt bold at y 19) over the tables; Schneider puts only the table title at the table's left edge.
4. **All three tables on one sheet, stacked** (titles at y 40.5, 93.7, 149.9) and 335 pt wide; Schneider gives the access control boards H01 and both power tables H02, side by side.
5. **Detail references print `A1 (L01)`** (a space, no prefix, pointing at the door detail); Schneider prints `A1(SEC-J01)`, pointing at the board's terminations picture.
6. **Plot adds useful words Schneider lacks:** `1 (S1 ON)` for the address with its DIP switch, `J7 PASS (12 VDC in)` in Notes. Keep them.
