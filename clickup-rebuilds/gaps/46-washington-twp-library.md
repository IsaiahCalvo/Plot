# Job 46: Township of Washington Public Library, Verkada cameras, access control and intrusion (ClickUp 17tn9e9hzp0)

- ClickUp: read only. Originals in 46-washington-twp-library/originals/: cameras.pdf (System Surveyor "UPDATE - Cameras 10-19-2026", John Melluso), ac-alarms.pdf ("Access Control & Alarms 10-19-2026"), sow-cameras.docx. Not downloaded: the alarm SOW and the AC calculator .xlsm.
- Job: jobs/Washington Twp Library/ ("Township of Washington Public Library.plt", "Washington Township Public Library.pdf"). Built Nov 14 on 0f45956b (hub fixes branch).
- 19 pages on 11x17. `job check` passes 11/11. 29 cable rows, all estimates (no routes drawn, NTS plan).
- 23 cameras (11 CM42 inside, 9 CD43-E and 3 CD53-E outside), 4 doors on one AC42, BP42 alarm panel, BK22 keypad, 2 BR33 panic buttons, plus a WH52 hub (EDC pick).

## How it was built
1. Plan: the library's emergency exit plan (a JPEG in both exports, upright, markers as vectors). Red hand marks (old camera spots) and "YOU ARE HERE" whitened by script, title cropped off, placed --fit. Working scale: building taken as 150 ft wide (my guess), printed NTS.
2. Spots, models and aims by script (work/spots.py): icon fill color per model, nearest tag, cone box for heading. Survey tags kept as oldTag.
3. MDF at the plan's MDF box, wall existing, owner network and rack; both 24-port patch panels bought by EDC (26 new runs).
4. Doors: entrance outer and inner vestibule doors on library B5 (maglock, REX motion, push button; maglock bought by EDC per survey, push button typed Securitron EEB2, my pick). Inside doors: library A8 retitled "existing electrified lock reused, new card reader, no REX" (survey says only "new door readers"; no REX listed for them).
5. All four doors on one AC42 (survey). With REX motion on all four doors Plot flagged the AC42 12 V aux overloaded (260 of 250 mA) and said use AC43; dropping REX on the inside doors (as the survey reads) clears it.
6. Alarm: BP block typed BP42, BK22 keypad, two BR33. Plot refused to issue the BR33s with no hub ("must fix"), so a WH52 was added at the circulation desk (EDC pick; the survey shows none).
7. Licenses left at Plot's 3 years (no term in the SOW).

## Survey vs SOW
- Same counts: 11 CM42, 9 CD43-E, 3 CD53-E, all new cable to the MDF patch panel, replacing existing cameras.
- SOW: existing coax may serve as a pull line. Not drawn (no item for it).

## Plot gaps and faults
Broken
1. Riser C02 labels the BR33 panic buttons "Lockdown Buttons".
2. Retyped model keeps the Typical's words again (job 41 gap 3): BOM "32-Zone Alarm Panel with Enclosure, BP42"; the Typical heading and Intrusion schedule say BP52.
3. Panel lock power not checked: ACP-1-01 shows 3,030 mA total on its supply with capacity null; two M62 maglocks on an AC42 raise no finding and buy no lock power supply.
4. A closet whose name equals its room prints "MDF (MDF)" on the plan.

Missing
5. No BP42 (only BP52 and BP32). Plot can't tell whether a panel has a wireless receiver, so it demands a WH52 the survey doesn't carry.
6. System Surveyor PDF import (as job 43 gap 4): a 60-line script read all 31 spots and 23 aims.
7. No "remove existing camera" or "reuse coax as pull line" item: the SOW's replaced cameras leave no trace on the plan or BOM.
8. Junction Box maker/part TBD x13 and push button TBD until typed (as job 43 gap 3).

## Open (EDC's picks, logged, never asked)
- Working scale (150 ft across), cable lengths ± estimates.
- Inside doors: existing lock reused, no REX. Entrance push button EEB2.
- WH52 hub added at the circulation desk.
- Not judged in a separate look pass yet.

## Fixed in Plot (lead thread, Nov 14, branch claude/project-thread-bud67g, PR #383)
- Gap 1: the System Diagram reads "Panic Buttons" and the Legend "Panic button, interior" for the BR33.
- Gap 4: a closet named for its room prints "MDF", not "MDF (MDF)".
- Gap 6: `device import --system-surveyor layout.pdf` (see job 43).
- Gap 8 (junction box TBD): a bare junction box buys as a generic 4" square box. Push button still TBD until typed.
- Also: the BR33 was bought twice (Devices and Parts); now once.
- Left: 2 (retyped BP42 words), 3 (lock power check on AC42 maglocks), 5, 7.
- Nov 14 later: gap 5 fixed (BP42 known: 10 zones, its own VLink, no WH52; library part verkada-bp42 for typical swap-part).
