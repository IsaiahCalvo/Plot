# Job 110: Midland Park School District, 32-zone alarm, Option 2 Verkada Basic Alarms (ClickUp 17tn9e9f0gg)

- Job: jobs/Midland Park Alarm/ ("Midland Park 32-Zone Alarm (Verkada Basic Alarms).pdf"). Built Nov 14 on 7dd66038 from the task text and the Verkada alarm calculator (MP_32_ZONE_Alarms_Calculator_v5.xlsm, BOM tab, $28,067.25). No floor plan on the task (it says it was emailed), so plan-less: 40 Devices "(owner to locate at field survey)", one MDF marked verify. 10 Pages, job check passes. Option 1 (Honeywell ProSeries wireless) and Option 3 (CC500 + camera licenses) not built; the task says they are different systems, and Option 2 is the one Plot's library covers.
- Built: BP (I1, swapped to the library verkada-bp42 part), 6 BE32 (I2), 1 BK22 (I3), 32 motions (I4 retyped QM11-R-HW). Motion wiring set existing (`cable edit D4 --existing yes`) because the calculator's labor tab prices the 32 sensors as existing / keep / reuse wiring. Basic license by `schedule licenses --part LIC-BX-MA-3Y-CAP=LIC-BX-MB-3Y-CAP`, cellular license count 0. Bus runs typed 50 ft.
- Calculator compare: BP42 1, BE32 6, BK22 1, QM11-R 32, LIC-BX-MB-3Y-CAP 1 all match. Plot adds an ACC-CEL-LTE-2 communicator and an ACC-VBX-200WH battery that the calculator does not carry (the task says no option includes cellular backup). Plot runs 7 shielded 18/4 home runs (350 ft) where the calculator carries 3 lines.

1. FIXED (lead thread, Nov 14: a parts row patched to qty 0 is off this job: the detail's list and typical show say "(not used)", the BOM buys nothing for it and its license (the cellular one here) goes too) `typical edit --patch` with qty 0 does not drop a part row: the I1 cellular communicator (key 3) still prints and is bought. A row needs a way to come off (qty 0 or remove) without rewiring the Typical.
2. FIXED (lead thread, Nov 14: a license part swapped in by `schedule licenses --part` takes its own words when Plot knows it; LIC-BX-MB is "Verkada 3-Year Basic Video Alarms License") License tier swap keeps the old words: `--part LIC-BX-MA-3Y-CAP=LIC-BX-MB-3Y-CAP` prints "Verkada 3-Year Advanced Video Alarms License" beside the Basic part number. The swap should take the Basic description.
3. FIXED (lead thread, Nov 14: swap-part renames a heading that names the old model without its order suffix, "Verkada BP52" to "Verkada BP42" for BP52-HW-NA to BP42-HW-NA; the notes stay his words) `typical swap-part I1 1 --part verkada-bp42` leaves the heading "Verkada BP52, Battery, Cellular, ... Fire Alarm Tie-In"; fixed by --subtitle. Same family as job 46 gap 2.
4. FIXED (lead thread, Nov 14: library part verkada-qm11-r from Verkada's QM11-R install guide V1.0, BSP 2-wire, 12-36 VDC 0.3 W, 4.72 x 2.25 x 2.03 in, terminals BSP in/out (+, −) as drawn on p. 13, names not printed. I4 is still a BR11 relay-zone wiring: the BSP daisy chain from a QX61 belongs with gap 5) No QM11-R part in the library (only QM11-W wireless and BR11 wired): the I4 row was retyped, and Issue warns the drawing still draws a BR11.
5. GAP RS-485 bus is home runs: 6 expanders and a keypad make 7 D3 runs; the calculator's 3 lines (bus daisy-chained) can't be drawn. Same family as the coax and paging home-run vs loop gaps (106, 107).
6. GAP Existing vs new contradiction is not caught: the calculator buys 32 new QM11-R motions while its labor prices 32 existing wireless motions kept (the task's own open item 2). Plot has no way to flag a new device on existing wiring as a question; it just bought the sensors and dropped the cable.
7. NOTE No Honeywell ProSeries (PROA7PLUS, PROSIX) or Command Connector (CC500) Typicals, so Options 1 and 3 can't be compared in Plot. The license-only parts of Option 3 (23 LIC-CAM, 2 LIC-BX-MA) would need a camera-less license line.
8. NOTE Plan-less job: B01 deleted by hand (prints blank otherwise).

## Re-check Nov 15 on lead 0aaea6f1 (rebuild thread)
Re-issued: 10 Pages, check passes.
- I4 QM11-R still draws the BR11 (warning; no QM11 part).
- 5 still: the RS-485 bus is home runs.
- 6 not re-tested.

## Fixes on be677b86 (lead thread)
- 5 FIXED: the D3 bus is one line from the panel through the expanders and keypad: BOM "1 run looped through 7 Devices, 350 ft" (was 7 runs). Each run's To still names the board before it. The calculator's 3 lines (branches) are not modelled: Plot draws one line.

## Fix on bcdadb55 (lead thread, Nov 15)
- Re-check "I4 QM11-R still draws the BR11" FIXED: new library Typical I17 "Wired Motion Sensor on the BSP Run (Verkada QM11-R)": the QM11-R alone on a wall/corner elevation at 9'-0", one E2 18/2 run landing BSP IN+/IN−, "BSP OUT to the Next Sensor". Rebuild: `device set <job> MS-... --typical I17` (brings I17 in from the library; `library:I17` if the job has its own I17) in place of the retyped I4. Guesses: the 18/2 gauge (Verkada says 2-wire, gauge not printed) and the home words "To Alarm Panel BSP Port (or QX61 Adapter)".

## Re-check Nov 15 on lead c871b668 (rebuild thread)
- 32 motions (and Block MS) moved to library I17; old I4 deleted, renumbered (I17 now I4). The BR11 warning is gone.
- Found: I17 runs its own E2 (18/2) instead of the job's existing D4, so on this plan-less job job check failed (32 cables with no length). Fixed by `cable edit E2 --existing yes`, which keeps the calc's existing/reuse wiring as before. 10 Pages, check passes.
- FIXED (lead thread, Nov 15, see commit after c871b668): `device set --typical` (and the desk's Typical pick) keeps a Device's cable when that cable only followed the old Typical and is all existing cable types: the motions moved I4 to I17 keep existing D4 (set on each Device) instead of quietly taking I17's new E2. A cable that is not existing still follows the new Typical. The `cable edit E2 --existing yes` workaround is no longer needed on a fresh swap.
