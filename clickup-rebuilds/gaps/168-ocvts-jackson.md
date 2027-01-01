# Job 168: Ocean County Vocational Technical School, Jackson campus access control add-on (ClickUp 86abfc0qq)

- Job: jobs/OCVTS Jackson/. Built Nov 15 on 8afaaded from EDC's 2-page design (AC_locations_ocvts_jackson_addons.pdf: page 1 with the notes, page 2 clean). Not pulled: the Visio source, labor calculator, E-13 electrical sheet. 15 Pages, `job check` passes.
- Built: one plan Sheet, NTS (the page holds two plan pictures at different sizes: the main building and the upper level wing). IDF by J14 and IDF Upper (owner's network, existing racks). 7 doors (CR, library A5): doors 1 and 2 are EDC's phase 1 (proposed earlier, not installed yet), 3 to 7 phase 2. Strikes as EDC lists: HES 9500 on 3, 4, 5, 7, HES 5000 on 6, door 1/2 strike not stated.
- Panels as EDC's notes: the phase 1 Trove (LP1502) with an MR52 runs doors 1 to 4; door 5 is on a second Trove with an MR52 wired back to it (`panel set ACP-1-02 --controller ACP-1-01`, the MR52 sub-panel works); doors 6 and 7 on an LP1502 Trove in IDF Upper.

1. GAP No MT11 reader and no GRI GA-4400A DPI: the Mercury door Typical prints reader, contact and REX motion as maker/part TBD.
2. GAP No Mercury door with a rim exit device and an electrified rim strike without a REX motion (EDC's door: HES 9500 + RX from the exit device). A5 buys 7 REX motions EDC doesn't list. Same family of gap as job 167 item 4.
3. GAP Handicap operator integration on doors 4 and 5 (EDC note) has no field or part; typed in Location.
4. GAP The device count row for ACP still says "LP1502 x 3" after ACP-1-02 became an MR52 sub-panel; the head end correctly lists 2 LP1502 + 2 MR52.
5. GAP No phase on a door: EDC's design splits phase 1 (doors 1, 2) and phase 2. Future (Phase 2) status would keep phase 2 off the BOM, which is the wrong way round here (phase 1 was proposed but not installed, both get built). A free "phase" tag that the schedules and BOM can split by would match.

## FIXED (lead engineer thread, branch claude/project-thread-bud67g, PR #398)

4. Fixed in 78f9919d: the ACP Devices row reads the board the panel layout builds, so a sub-panel counts as its MR52. Re-run on a copy of this job: "ACP LP1502 2" and "ACP MR52 1".
1, 2, 3, 5: OPEN.

## FIXED (KAL-606 thread, Nov 16)

1, 2. Fixed (KAL-606): library A33, dry-relay panel door with Schlage MT11, GRI 4400A, rim exit device RX through an EPT-2 and an HES 9500 on the lock supply, no REX motion. 3, 5 still open (design calls).

## FIXED (KAL-606 hand-fix thread, Nov 16)

3. Fixed: library A37, A33 (MT11, GRI 4400A, rim exit device with RX through an EPT-2, HES 9500) plus the existing handicap operator. The lock power supply's second output, set dry and triggered with the strike's, runs E1 (OP-D) to the operator's activate input and common, as A35 does on Daybright. Use it on doors 4 and 5. 5 still open (design call). Test: test/rebuild-gaps-168-operator.test.ts.

## FIXED (KAL-606 hand-fix thread, round 4)

5. Closed by Isaiah's ruling (Nov 15): "No Phase field on Devices." No code. Both phases are built in this contract, so all 7 doors stay New and all are bought. The gap asks only for a tag to split schedules and the BOM by, which the ruling rules out. If the drawing must say which doors are which phase, as EDC's design does, use what exists: a plan note (`plot sheet notes <job> B01 --add "Doors 1 and 2 are Phase 1. Doors 3 to 7 are Phase 2."`), or the phase in each door's Location (`device set <job> CR-1-01 --location "... (Phase 1)"`), which the schedules print. The agent guide says the same under "Phases".
