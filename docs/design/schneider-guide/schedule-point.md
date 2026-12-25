# Point and wireless lock schedules (SEC-I02 to I14)

One row per access control point (door): where it terminates, the board, every device on the door, and the exact terminal each cable lands on (I02 to I08). SE-011 adds the wireless gateway schedule (I09, I10) and the wireless lock schedule (I11 to I14). Pages p56 to p71. Shared schedule rules: [schedule-enclosure.md](schedule-enclosure.md#rules-every-schneider-schedule-shares).

![Schneider SEC-I02 above Plot I01 at 11 x 17](img/schedule-point.png)

Measured on SE-011 p56 (I02), p66 (I09) and p68 (I11) with `table.py`. Column meanings and other sets' columns: `docs/reference/schneider/study/schedules.md`.

## SEC-I02 Access Control System Point Schedule [M p56]

- The title is the table's first row, merged across, from the frame top (y 18 to 31.9), Arial Bold 6.74 pt. The table spans nearly the whole drawing area: x 58.9 to 1102.1 (1043 pt).
- Header row 27 pt (up to four lines), bold Arial 6.74 pt, centered.
- **Body rows 36 pt:** the Access Control Board Terminations cell holds four lines (`CR(L1)-READER`, `DC(L3)-INPUT/IN2`, `REX(L2)-WHT/GRN)-INPUT/IN1`, `(ES)-OUTPUT1(Jumper to PDB)`) and sets the height of every row. A door with one device gets an 11.2 pt row.
- **Type sizes mix in one table:** Point Name, Floor and Point Description in Arial 8.24 pt; everything else in Arial 6.74 pt. [M]
- Rules 0.75 pt.

| Column | Width (pt) | Alignment | Example |
|---|---|---|---|
| Termination Location | 56.2 | centered, merged | IT Room C-10 |
| Termination Enclosure | 55.5 | centered, merged | ACP-C-01 |
| Point Name | 40.5 | centered | D-SC-01 |
| Floor C(M) | 40.5 | centered | SC |
| Point Description | 108.8 | left | Stair D (C1-27) |
| Access Control Board | 49.5 | left | GW-C-01 |
| Device List | 150.7 | left | CR(T1),DC(T1),REX(T1),LU(T1) |
| Access Control Board Terminations | 135.0 | left, one line per cable | CR(L1)-READER |
| Lock Power Terminations | 105.8 | left | LPS1-C-01-PDB1 / LU(L4-RED/BLK)-O1(A/B) |
| Device Power Terminations | 110.9 | left | |
| Typical Wiring Detail | 56.3 | centered | A1(SEC-L05) |
| Unlock on FA | 35.3 | centered | Yes |
| Notes | 98.2 | left | Pending RFI response (Push button type) |

## SEC-I09 Wireless Lock Gateway Schedule [M p66]

Three copies of a six-column table side by side across the sheet (x 58.9 to 398.6, then two more). Columns `Device Name` (40.5), `Floor CF(MF)` (35.2), `Outlet ID Tag` (49.5), `Description` (65.3), `Device Location` (80.2), `Termination Location` (69.0). Header 18 pt, rows 11.25 pt, Arial 6.74 pt, rules 0.75 pt. Example: `WG-SC-01 | SC | C-10.C1.S01 | Wireless Gateway | Corridor (C1-04) | IT Room (C-10)`.

## SEC-I11 Wireless Lock Schedule [M p68]

Four copies of a six-column table side by side. Columns `Point Name (SE)` (32.9), `CF (MF)` (22.4), `Door Tag (Arch)` (25.4), `Point Description` (119.0), `Typ. Detail (SE)` (21.6), `Detail Drawing Reference` (36.7). Header 29.9 pt, rows 11.25 pt, Arial 6.72 pt, rules 0.75 pt. Footnote under the first copy: `* Doors are pending RFI response.`

## Wording to keep [M]

`Access Control System Point Schedule`, `Termination Location`, `Termination Enclosure`, `Device List` codes with their cable in brackets (`CR(T1)`), terminations as `DEVICE(CABLE)-TERMINAL` (`DC(L3)-INPUT/IN2`), `Unlock on FA`, `Yes`.

## Plot today vs Schneider

Sample School I01, 11 x 17 (Arch D in brackets).

1. **Type is about half:** body 3.74 pt (8.15), headers 4.12 pt (9), title 4.58 pt (10); Schneider 6.74 pt body with 8.24 pt for the point name, floor and description.
2. **Rows 17.8 pt** for four termination lines against 36 pt; header 7.6 pt high against 27.
3. **Rules are lighter:** 178 rules at 0.26 pt and 17 at 0.53 pt (the heavier ones on the header and outer edge [I]), against 0.75 pt everywhere.
4. **Width matches:** x 42.1 to 1088.2 (1046 pt) against 1043 pt; columns follow Schneider's order with two added (`Cables`, `Lock Type (Fail Safe or Fail Secure)`), both useful.
5. **Title sits above the table** (y 24.2, bold 4.58 pt); Schneider makes it the merged first row.
6. **Termination words differ in style:** Plot `CR(L1)-Reader 1`, `DC(L3)-Reader 1 IN3`; Schneider `CR(L1)-READER`, `DC(L3)-INPUT/IN2` in capitals, the board's own terminal names. Plot's follow the panel maker's names, which is right for Mercury boards.
7. **No wireless gateway or lock schedule sheets** in the sample (the job has no wireless locks), so they were not compared.
