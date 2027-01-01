# Cable, patching and bill-of-materials schedules (no Schneider sheet)

Schneider prints **no cable schedule, no patching schedule and no bill of materials** in any reference set. Cable types appear only as codes in the Cables column of the device schedules and on the legend; the closest to a patching table is SE-011's Outlet ID Tag column (I09) and K01A's Termination Board and Port columns (`docs/reference/schneider/study/schedules.md`, sections 8 and 9, confirmed with `grep.py` over every reference PDF for "cable schedule" and "patch").

So the target for Plot's own schedules is **Schneider's schedule grammar applied to Plot's columns** [I]. The rules are measured on nine Schneider schedules: [schedule-enclosure.md](schedule-enclosure.md#rules-every-schneider-schedule-shares).

![Schneider's camera schedule, then Plot's cable and patching schedules, all at 11 x 17](img/schedule-cable.png)

## Target metrics [I, from measured Schneider schedules]

| Item | Target on 11 x 17 | Source of the number |
|---|---|---|
| Body type | 8.24 pt Arial, or 9 pt Calibri for a wide list | G, H (8.24) and N (8.98) schedules |
| Header type | same size, bold, stacked on two or three lines | every schedule |
| Title | bold, the body size, above the table's left edge, y 25 | G01, H01, N01 |
| Row height | 11.25 pt (12 pt for a 9 pt list) | G, H, I, N |
| Rules | 0.75 pt every cell, no heavier header rule | every schedule |
| Alignment | tags, codes, sheets, lengths centered; types, terminations, notes left with 1.9 pt padding | every schedule |
| Grouping | by termination closet, then switch or panel, rows in port order; merged closet cell | I02, H01 |
| Width | as wide as the columns need; split into a second copy beside it before going to a second sheet | H01, I09, I11 |

A patching schedule that installers write on (Plot's PS sheets) may keep taller rows; that is Isaiah's installer PDF, not a Schneider page.

## Cable codes as Schneider writes them [M p2, p90]

`A1` (CAT 6 data), `L` (a door's composite: L1, L2, L3, L4), `D1`, `E1`, `C1`. Several cables in one cell: `L,D1` with no space (riser) or `A1,L2,L3` (Plot's schedules). Descriptions as on the legend: `23AWG – 4P`, `Ethernet, Data (CAT 6)`.

## Plot today vs the target

Sample School G04 (Cable Schedule), G05 (Device Count and Bill of Materials) and PS01 (Patching Schedule, added with `plot schedule sheets patching`), 11 x 17 (Arch D in brackets).

1. **Cable schedule type is half the target:** body 4.15 pt (9.06), headers 4.58 pt (10), title 5.04 pt (11); target 8.24 to 9 pt.
2. **Rows 8.2 pt** against 11.25 to 12; rules 0.26 pt with 0.53 pt on the header, against 0.75 pt.
3. **Twelve columns over the full width** (x 42.1 to 1088.2): Cable Tag, Cable, Cable Type, From, Location, Termination Location, To, Terminations, Pathway, Length, Typical, Sheet. Terminations takes 246.8 pt. At 8.24 pt the table needs about twice its rows' height, so it would run to more sheets: accept that (Schneider does, I05 to I05C) rather than shrink the type.
4. **One flat list sorted by tag;** the target groups by termination closet with a merged closet cell, the way I02 groups doors.
5. **Bill of materials** (G05): 4.15 pt body, 8.2 pt rows, section rows (`Devices`) in bold 4.58 pt. Schneider has no such sheet; keep it, at the target size.
6. **Patching schedule** (PS01): 5.81 pt body, rows 24.7 pt (writing room), rules 0.33 pt, headers regular weight and left-aligned, a bold 6.42 pt closet line (`MDF (120), switch by others`) above each table. Headers should be bold and centered like every Schneider header; the tall rows can stay.
