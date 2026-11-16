# Job 167: Hillsdale Public Schools, Meadowbrook ES access control add-on (ClickUp 86abv0p3a)

- Job: jobs/Meadowbrook ES/. Built Nov 15 on 8afaaded from EDC's one-page design (REV A, Feb 20 2025: 6-door add-on, vector labels on a scanned sketch plan). Not pulled: the labor calculator. 15 Pages, `job check` passes (issue lists panel findings, below).
- Built: MDF (owner's network, existing rack) and IDF by Supply; AC42-1 in the MDF, AC12-1 at the IDF, AC12-2 above the ceiling by rooms 100/101, as EDC drew. Six pair doors AC-1 to AC-6 (CR, library A15 double door, AD34), wired as EDC's comp runs: AC-2 on AC12-1, AC-6 on AC12-2, the rest on the AC42. Monitor-only DPIs: DPI-1 and DPI-2 on AC12-2, DPI-3 (two leaves) on the AC42 (DC, library E2). The existing AC door and the existing intercom door are marked Existing.
- Scale: none (sketch plan). Guessed 30 ft classrooms, snapped to 1" = 30'-0".

1. GAP Library E2 ("Door Contact on the Verkada Controller's AUX Input") contradicts Plot's own Verkada boards: issue says "the Verkada AC42 door port has no AUX IN" (and the same on AC12) for every E2 point. One of the two is wrong; a monitor point on a Verkada controller needs a landing Plot accepts.
2. GAP AC12-2 carries EDC's two DPIs plus AC-6, but Plot's AC12 has 1 AUX input and 1 door port, so it reports "No free input" and "No port". EDC wires them that way on purpose; Plot's own hint ("land it on a door's spare REX2 input in Command, or wire in series") could be an option instead of a fault.
3. GAP The monitor point Typical prints maker and part TBD in the BOM (4 x "TBD"), though every door Typical buys GRI 4460A for the same contact.
4. GAP No pair-door Typical with RIM exit devices, a quick-disconnect mullion and an HES 9500 surface strike, and no REX motion (EDC's door on all six). A15 adds 6 Bosch DS160 REX motions, which then overload the AC42's 12 V AUX (260 of 250 mA), and lists the strike "by others" though EDC supplies the HES 9500. The hardware text is kept on the Device but nothing from it reaches the BOM (exit devices, mullions).
5. NOTE AC-3 reuses its existing strike: typed in the hardware text as "(owner)".

## FIXED (lead engineer thread, branch claude/project-thread-bud67g, PR #398)

1. Fixed in ab6d8d92: E2's "AUX IN" and "GND (AUX IN)" are taken as "a free AUX input" on any Verkada board (AUX IN1/IN2, or AC12's AUX). No more wrong landing.
2. Fixed in ab6d8d92: once the AUX inputs are full, a monitor point lands on the spare REX2 of a door port whose Typical uses no REX2 (or an empty port), printed "Door 1 REX2". Re-run on a copy of this job: no "No free input", no "No port" and no "Not landed" left; only the AC42 AUX overload (item 4).
3. Fixed in ab6d8d92: library E2 buys GRI 4460A.
4. OPEN (pair door with rim exits, QD mullion, HES 9500, no REX).

## FIXED (KAL-606 thread, Nov 16)

4. Fixed (KAL-606): library A32, Verkada pair of doors with rim exit devices, removable mullion, HES 9500, both RX switches on REX1 through two EPT-2s, no REX motion. Test: rebuild-gaps-167-168-rim.
