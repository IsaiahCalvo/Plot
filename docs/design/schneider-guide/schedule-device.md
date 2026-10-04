# Device schedules: cameras (SEC-N01 to N05) and intercoms (SEC-K01)

Flat lists, one row per device, sorted by floor then device number: the camera schedule (SE-011 p90 to p94) and the intercom schedule (p76, K01; K01A adds termination boards and ports). Shared schedule rules: [schedule-enclosure.md](schedule-enclosure.md#rules-every-schneider-schedule-shares).

![Schneider SEC-N01 above Plot N01 at 11 x 17](img/schedule-device.png)

Measured on SE-011 p90 (N01) and p76 (K01) with `table.py`.

## SEC-N01 Camera Schedule [M p90]

- Title `Camera Schedule`, Calibri Bold 8.98 pt, at (83.2, 26.9). Table x 81.3 to 1083.3 (1002 pt, the full drawing width), y 36.3 down to the frame bottom; continues on N02 to N05.
- Header row 36 pt (up to three stacked lines), Arial Bold 8.24 pt, centered.
- **Body rows 12 pt**, Calibri 8.98 pt; a wrapped location (`Pedestrian Circulation (1-03)`) makes a 24 pt row. Rules 0.75 pt. Every column centered except Device Description (left).
- Merged-free: every row stands alone (no grouping by closet).

| Column | Width (pt) | Example |
|---|---|---|
| Device Name | 45.7 | C-SC-01 |
| Floor CF(MF) | 33.7 | SC |
| Location | 105.0 | Employee's Café (C1-01) |
| Camera Type | 53.2 | Fixed, Multisensor |
| Device Description | 114.6 | Mini-Dome Camera, Mini-Dome 180° Camera |
| In/Out | 40.5 | Indoor |
| Surface | 40.5 | Ceiling, Wall |
| Ceiling Type | 71.2 | Acoustical, Concrete Slab, Gypsum |
| Wall Type | 54.7 | N/A, Stone |
| Installation | 49.4 | Surface, Recessed, Pendant |
| Cables | 35.3 | A1 |
| Manufacturer | 59.2 | Axis |
| Camera Part Number | 49.4 | P3265-LV |
| Part Number 1 | 46.5 | TP3202 |
| Part Number 2 | 63.0 | TQ3101-E |
| Installation Detail | 50.9 | N1 |
| Termination Location | 89.2 | IT Room (C-10) |

## SEC-K01 Intercom Schedule [M p76]

- Title `Intercom System` as the table's merged first row, Calibri Bold 12 pt at (76, 28.4). Table x 72.4 to 836.6 (764 pt), y 45.4 to 340.
- Header row 24.7 pt, Calibri Bold 9.01 pt. **Body rows 15 pt**, Calibri 9.01 pt, rules 0.75 pt. Location left, everything else centered.
- Columns: `Location` (135.0), `Floor C(M)` (27.7), `Device Name` (88.5), `Description` (161.3), `Termination Location` (86.2), `Cable` (56.3), `Type` (56.2), `Intercom Manufacture` (76.5), `Model Number` (76.5). Example: `Stair A (H-05) | 7 | IC-7-01 | IP Intercom with camera | IT/FA 7-11 | A1 | K2A | Aiphone | IX-DV`.
- Grey header row on the RCH intercom sheets in other packages (study notes); none on SE-011 K01.

## Wording to keep [M]

`Camera Schedule`, `Camera Type`, `In/Out`, `Installation Detail`, `Termination Location` written `IT Room (C-10)` (room number in brackets), `Mini-Dome Camera`, `Multisensor`, `N/A` for a field that does not apply, `Intercom System`, `Intercom Manufacture` (Schneider's word), `IP Intercom with camera`.

## Plot today vs Schneider

Sample School N01 (camera) and K01 (`AV and Paging Schedule`), 11 x 17 (Arch D in brackets).

1. **Type is under half:** body 3.74 pt (8.15), headers 4.12 pt (9), title 4.58 pt (10); Schneider body 9 pt Calibri, headers 8.24 pt Arial Bold, title 9 pt.
2. **Rows 7.7 pt** against 12 pt (camera) and 15 pt (intercom); header 7.6 pt on one line against 36 pt stacked.
3. **Rules 0.26 pt** (0.53 pt on 45 heavier rules) against 0.75 pt.
4. **Plot prints 23 camera columns** across 1046 pt (Schneider 17 across 1002 pt), adding `Mount Height`, `Lens (H)`, `Set To`, `Heading`, `Purpose`, `Reach`. Six more columns at Schneider's 9 pt would not fit; they need narrower words or a second table.
5. **Installation Detail prints `N1(O01)`;** Schneider prints `N1` alone (the camera schedule is the one table where he leaves out the sheet).
6. **Intercoms share a sheet with paging and AV** (`AV and Paging Schedule`, 15 columns, 7.6 pt rows); Schneider gives intercoms their own `Intercom System` table with 15 pt rows.
7. **Termination Location prints `MDF (120)`,** the same pattern as Schneider's `IT Room (C-10)`.
