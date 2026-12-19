# Job 50: Daybright Financial, Matawan: Verkada intercoms, one door, cameras, alarm, sensor (ClickUp 17tn9e9v6ma)

- ClickUp: read only. Originals in 50-daybright/originals/: layout.pdf (System Surveyor, John Melluso, Oct 26), sow-access.docx, sow-cameras-alarms.docx, calc-access.xlsm. Not downloaded: the cameras/alarms calculator and 16 site photos.
- Job: jobs/Daybright Financial/ ("Daybright Financial, Matawan.plt", "Daybright Financial Matawan.pdf"). Built Nov 14 on 0f45956b.
- 17 pages on 11x17. `job check` passes 11/11.
- 4 Verkada TK74 intercom doors (existing locks reused), 6 iPad desk stations, MDF door with AD34 on an AC12, CM42 in the MDF, CD53 in Reception, BP42 panel + BK22 keypad (PoE) + WH52 hub, SV21 sensor in the MDF. Licenses 5 years (calculator).

## How it was built
1. Plan: a scanned 1/8" tenant egress plan with yellow highlighter. Flattened by script (max channel drops the highlighter, divide by blur evens the scan). Scale from two 6x8 cubes (16 ft, ~37.5 px/ft), printed NTS.
2. Spots from the survey's vector icons. The survey parks the six iPads in a row in the hall ("locations designated by the client", SOW); kept there, location says so.
3. Intercom doors on library A9 retyped: TK74 on its conduit surface mount, contact, REX and lock existing (the calculator buys none). MDF door on A8 retyped: new AD34, existing lock and contact, AC12 at the door.
4. Alarm per SOW (newer than the survey's BK11): BP42 typed on I1, BK22 on PoE (I13), WH52 (I7) in the hall (EDC pick for the hub spot).
5. SV21: Plot has no SV21 Block. New Block SV (air sensor figure) on library M5 (SV23 vape sensor) retyped to SV21.

## Survey vs SOW vs calculator
- Survey keypad BK11; SOW BK22. Built BK22.
- SOW alarm panel BP42 is not on the survey; put in the MDF.
- Calculator: one AL600ULACM and 100 ft composite cable for the intercom lock power. Plot draws the AL600 on the AC12's panel page (LPS-1-01, feeding the MDF door) rather than the intercom doors.

## Plot gaps and faults
Broken
1. Lock power for intercom doors: the calculator's AL600 serves the four TK74 door locks; Plot hangs it under the AC12 and shows no feed to the intercom doors.
2. Retyped parts keep old drawings: TK74 draws as a TD53, SV21 as SV23 (Issue warns).

Missing
3. No TK74 intercom, no SV21 sensor Block, no BP42 (as job 46).
4. Desk stations with no spot (client to designate): no "unplaced, location TBD" choice for a placed-plan job other than schedule-only Devices.
5. Highlighter on scans: same divide-by-blur trick as job 48; wants a clean-scan option.

## Open (EDC's picks, logged, never asked)
- Scale, WH52 spot, BP42 in the MDF, existing locks at all intercom doors and the MDF door.

## Fixed in Plot (Nov 14, PR #383, c5493024)
- Gap 1: the AL600 already fed the four intercom locks (H01 rows "Intercom IC-1-0x ... Output n", Cable Schedule far ends LPS1-1-01). The Door Schedule's Lock Power column said only "Lock Power Supply"; it now names "LPS1-1-01 / LU(L4)-Output n".
- Gaps 2 and 3: library parts verkada-tk74, verkada-sv21, verkada-bp42 (and sv23, bp52) for `typical swap-part`; library Typicals A19 (TK74 door) and M14 (SV21 sensor). Swapping A2, M1 and I1 on the job clears all three Issue warnings.
- BP42 (also job 46 gap 5): 10 zones, and it pairs wireless sensors itself, so no WH52 is demanded.
- Left: desk stations with no spot (gap 4), highlighter on scans (gap 5).
- Gap 4 (Nov 14 later): `device unplace <job> <devices> --location "Desk station, client to designate"` takes Devices off the plan; Issue does not call them missing when the Location says the owner or client picks the spot. The BOM still buys them ("not on a plan").
- Gap 5: `sheet clean-scan --photo on` (see job 48).
