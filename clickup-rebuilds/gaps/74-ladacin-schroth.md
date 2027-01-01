# Job 74: Ladacin Networks, Schroth School: Verkada exterior cameras and a parking lot pole on a wireless link (ClickUp 86aacxhb7)

- Job: jobs/Schroth School/ ("Schroth School, Exterior Video Surveillance.plt", "Schroth School Exterior Cameras.pdf"). Built Nov 14 on 853a7a12. 14 Pages, job check passes.
- Originals: 74-ladacin-schroth/originals/ (layout.pdf: System Surveyor export flattened onto one aerial picture; calc.xlsm: Verkada calculator 3.7; sow.pdf: scope). Not downloaded: the SOW .docx (same words as the PDF). Work: aerial.jpg / aerial.pdf (the aerial cut to the site, half size).
- Built: 4 CH63-E corner large arm (R14), CP63-E PTZ corner large arm (S2) with its 90 W injector, CD53-E on a circle junction box (N19), CY63-E on the lot pole (R6 patched to pole mount + large arm + 60 W injector), Viper 150-i11T/R radios (M8 patched), MDF "NODE-01" (JL809A typed, 6U wall rack, field verify) and pole enclosure "Pole 1" (Viper PC10-30-720P typed). 5-year licenses. Scale 1.39 pt/ft off the parking stalls (9 ft), printed at 1" = 50'.

1. OPEN (shared, as job 70) Flattened System Surveyor export: the old markers, cones, tags and a typed note box are burned into the aerial. Plot's symbols sit on top of the old ones. WORKAROUND: wipeouts over the note box and its two arrows (on the white roof); the old cones still show under Plot's.
2. OPEN The catalog has no HPE Instant On JL809A (48-port PoE++, 600 W). Typed it; Plot still saw a PoE+ switch and added a 90 W injector for every CH63-E and the PTZ (5). The calc buys one (the PTZ only, as Verkada asks for the CP63). WORKAROUND: hid INJ-1 to INJ-4. A switch's PoE class should decide the injectors.
3. OPEN No CY63-E pole Typical (calc: pole mount + large arm + YPEND cap + 60 W injector). WORKAROUND: R6 rows patched. Its drawing still shows a wall arm.
4. FIXED (db07e6a2) A "(included with Camera)" part row (S2's pendant cap) prints on the BOM as maker TBD, part TBD, qty 1. Included parts should stay off the BOM.
5. OPEN The rack is a Middle Atlantic VPM-4 (4-space vertical wall mount). `gear set rack --model` is refused; `closet wall --rack` offers 6, 12, 18U or existing. WORKAROUND: 6U. Re-issue: the 6U rack now prints maker Middle Atlantic, part TBD on the BOM (no model to type).
6. FIXED (db07e6a2: radios moved to library M15, wall or pole, PoE from the switch, Viper row patched; M8 deleted) M8 was a roof-mast radio: on a pole it still lists a pipe mast, plywood backboard and ground bar (by others) and a radio-maker PoE injector, where the Viper PC10-30 feeds the receiver.
7. NOTE The pole enclosure page says 120 VAC by the electrician; here the owner's electrician brings 277 VAC from the pole's light circuit to the PC10-30 (SOW section 2). Plot has no field for the feed voltage.
8. NOTE EDC-01 is the owner's trial CD53-E already on the wall, yet the calc buys a CD53-E and junction box. Built it as new; the PTZ trial camera moves to the front-right corner, as the note says.
9. NOTE Radios take no aim or reach from `device view` ("no camera in its Typical"); Paramus set reach another way. The riser's wireless link draws from the pair anyway.

- Re-issued Nov 14 on db07e6a2: 13 Pages, job check passes, no Issue warnings. `typical swap-part` now takes catalog mounts: the PTZ's pendant cap (ACC-MNT-PEND-1) and the CH63-E's XLARM are drawn as keyed.

## Re-check Nov 15 on lead 0aaea6f1 (rebuild thread)
Re-issued: 13 Pages, check passes, no warnings.
- 2 PARTLY: there is still no JL809A in the gear catalog (Ubiquiti and Meraki switches are there now). A typed 802.3bt switch hangs no injectors since 14d579aa.
- 3 still: no CY63-E pole Typical.
- 5 still: no 4-space vertical rack choice.

## Lead thread, Nov 15 (5c69e581)
- 2 FIXED: JL809A (Instant On 1960 48G 40p Class4 8p Class6 600W) is catalog gear SW48BT; `gear add <job> <closet> SW48BT` or `gear set ... --model JL809A`. Its Class 6 words make the closet hang no PoE++ injectors.
- 3 FIXED (797251b0): library R21, CY63-E on a pole (ACC-MNT-YPEND-1 on ACC-MNT-XLARM-1 on ACC-MNT-POLE-1), drawn as R17. `device set <job> <camera> --typical R21`. The CY63-E is 802.3at in the catalog, so Plot buys no injector for it; the calc's 60 W injector is not in Verkada's power spec as Plot has it.


## Re-check Nov 15 on lead 554349f4 (rebuild thread)
- 2 FIXED and applied: SW-MDF set to catalog JL809A; INJ-1..4 un-hidden and Plot no longer hangs them (only INJ-5 for the CP63-E PTZ, as the calc). 
- 3 FIXED and applied: C-1-07 on library R21 (pole); patched R1 deleted, renumbered. 13 Pages, check passes, no warnings. R21 buys no 60 W injector where the calc buys one (noted by the lead).
- 5 FIXED (dbb90bef): `closet wall <job> <closet> --rack 4` is the Middle Atlantic VPM-4 (4 RU, 19.3 x 7 x 6 in), bought by part number; Plot warns when the gear needs more than 4U.
