# Job 159: Randolph Township Schools: i-PRO camera replacement at Shongum and Fernbrook (ClickUp 86acyubdz)

- Job: jobs/Randolph Schools/ ("Randolph Schools Camera Replacement.plt"). Built Nov 15 on 582350c9. 22 Pages, job check passes.
- Originals (159-randolph/orig): EDC's System Surveyor layouts for both schools (Jan 9 2026; raster district plans with SS icons baked in, legend with counts, red boxes, notes) and the two SS BOM exports. Not pulled: the six i-PRO Calc 3.3 workbooks (Priority / Remaining / ALL per school), the district's referendum maps and its 2025 camera list.
- Built: icons found by legend colour (work/build.py; the blob finder is work/ssblob.py). Orange icons are shared by the S8574L multi-sensor and the S2536LNA dome; split by the multi-sensor's yellow cone. Counts match the SS BOMs exactly: Shongum 41 (9 S8574L, 1 X66700-Z3S PTZ, 3 S2536LNA, 1 X15302-Z1L LPR, 4 S4576LA, 10 S4556LA, 13 S2236LA), Fernbrook 52 (9, 1, 2, 2, 4, 20, 14). One Fernbrook X15302 is hidden under a corner multi-sensor and was placed by hand at the LPR note.
- Closets: Shongum at its two SS "ID" nodes (Node 1, Node 2), Fernbrook one MDF field verify; network by others, racks existing. Scale guessed (30 ft classroom pitch, same for both drawings), printed 1" = 40'-0". 12 runs over 295 ft got PoE extenders. Fernbrook's lower and main floors share one Sheet (one PDF page); lower floor Devices say so in Location.

1. GAP No Block or Typical for the i-PRO WV-S2236LA indoor dome or WV-S2536LNA outdoor dome (27 and 5 here): built on the S22500-V3L and S25500-V3LN Blocks with the model typed. Same for WV-S4556LA / S4576LA (typed over the S4556L / S4576L Blocks) and WV-X66700-Z3S (over the S66700-Z3 Block).
2. GAP The PTZ Typical title still says "WV-S66700-Z3 4K PTZ" with WV-X66700-Z3S in the Model column: a typed model doesn't flow into the Typical's title.
3. GAP No corner mount: the layout note says every corner camera (multi-sensor, PTZ and dome) goes on a corner mount and arm, and SS buys WV-QCN500-W per multi-sensor (8 + 9) and QCN500S-W for the PTZ. R1 buys a shroud and wall bracket only; no Typical or device field swaps in a corner mount.
4. GAP No WJ-PU201P power units: SS buys one per multi-sensor and PTZ plus a few fixed cameras (11 at Shongum, 12 at Fernbrook, 23 in all). Plot buys none and gives no warning.
5. GAP The by-others switches print Aruba part numbers (JL675A, JL677A), as on jobs 150, 151 and 157.
6. NOTE PTZ mounts: SS buys the S variants (WV-QWL506S-W, QSR506S-W) for the X66700-Z3S; Plot buys the plain QWL506-W.
7. NOTE (design) Scale is a guess from classroom pitch; both drawings reuse it. Fernbrook has no node on the layout, so its one MDF is a guess.

## FIXED (lead engineer thread, branch claude/project-thread-bud67g, PR #398)

2. Fixed in 0b6415f8 for the Bill of Materials: S1's row now reads "S1 i-PRO WV-X66700-Z3S 4K PTZ – Wall Bracket" with WV-X66700-Z3S. The Typical's own title stays the drawn camera's, since other Devices may share that Typical.
5. Already fixed on this branch (868b0be7): re-run on a copy of this job prints "Network Switch, the owner's existing PoE switch (by others)", 3, with no Aruba part.
1, 3, 4, 6: OPEN.
4. Partly fixed in cc03f749: an i-PRO camera that needs 802.3bt (the S66700-Z3 PTZ, Class 6) now takes i-PRO's WJ-PU201P (60 W) on the closet wall in place of a Verkada injector, and the S1 Typical's camera is found through its "i-PRO " prefix. Re-run on a copy of this job: WJ-PU201P 2 (the two PTZs, with the owner's-switch field-verify words). Still OPEN: the 18 for the S8574L multi-sensors (802.3at Class 4 on its datasheet, so a PoE+ switch port powers it; the SS BOM's extra units look like a design choice, maybe for the heater) and the 3 fixed cameras.
6. Fixed in 943908f1: a WV-X...-Z3S PTZ buys the S version of a WV-Qxx506-W mount (WV-QWL506S-W here, 2). The Typical draws no QSR506, so that one is not bought.
3. Fixed in 5d4101fe: type "corner" in a Device's Surface or Location and an i-PRO camera hung on a WV-QWL wall mount buys a WV-QCN500-W (the S PTZ a WV-QCN500S-W). This job's Devices don't say corner yet: `plot device set <job> <tags> --surface "Building corner"` on the corner cameras.

## FIXED (KAL-606 hand-fix thread, Nov 16)

3. Already fixed in 5d4101fe (see above): a Device whose Surface or Location says corner buys WV-QCN500-W (QCN500S-W for the S PTZ). Nothing new here.

## FIXED (KAL-606 hand-fix thread, round 2)

4. Decided: Plot buys no WJ-PU201P for the S8574L multi-sensors or the X15302-Z1L plate cameras. The "3 fixed cameras" are the three X15302-Z1L (1 + 2): with the PTZs that makes SS's 11 and 12 exactly, so SS bought a unit for every i-PRO camera that needs more than 802.3af. i-PRO's data sheets give the S8574L as PoE+ (802.3at) Class 4, 25.4 W at most, heater and all, and the X15302-Z1L 24.8 W, so a PoE+ switch port powers both; the WJ-PU201P is a 60 W 802.3bt unit they don't need. SS's units look like a hedge against the owner's existing switch (by others) not giving PoE+ on every port, so the owner's switch row now says so: "Network Switch, the owner's existing PoE switch (by others). Each WV-S8574L and WV-X15302-Z1L needs a PoE+ port (802.3at): field verify, else add an i-PRO WJ-PU201P". Test: test/rebuild-gaps-159-power.test.ts.
