# Job 45: Livingston Board of Education, two Verkada TD53 intercom doors (ClickUp 17tn9e9tf1u)

- ClickUp: read only. Originals in 45-livingston-boe/originals/: sow.docx, calc.xlsm (Access Control Calculator V2.1.2), front-door.jpg and personnel-door.jpg (two of the six site photos). No floor plan exists ("no need for a site visit").
- Job: jobs/Livingston BOE/ ("Livingston Board of Education Intercoms.plt", "Livingston BOE Intercoms.pdf"). Built Nov 14 on 0f45956b.
- 9 pages on 11x17, no plan Sheet. `job check` passes 11/11. Lengths typed (90 ft, from the calculator's "Normal <100 ft").
- SOW: replace the front door's intercom with a TD53 and reuse its electrified lock. Add a TD53 and a new surface strike at the personnel entrance. One iPad desk station. Licenses 5 years.

## How it was built
1. No plan: the three Devices sit on the Schedule only. Door photos go on Device Photos (P01), each with a note on what it shows.
2. Typicals from library A9 (TD53 as the door's own controller): A1, the personnel door, has a new HES 9500-630 surface strike (the photo shows a cylindrical lever lock, so a 9500 rather than a rim 9600, my pick) and the TD53 on ACC-INT-COND-2. A2, the front door, keeps its lock, contact and REX as existing. Its device cable is A1 only, since the calculator says reuse wiring.
3. One closet: the IDF, room TBD, wall existing, owner network and rack. The lock power LPS-1 is typed AL175ULX (the calculator's).
4. BOM rows added from the calculator: AL175ULX and the iPad (ACCX-TBL-3).

## Plot vs the design (calculator)
- Same: 2 TD53, 2 ACC-INT-COND-2, 2 LIC-TD-5Y, LIC-TX-5Y, the iPad stand, an AL175ULX, CAT6 and composite cable.
- The calculator buys no strike, though the SOW says EDC supplies one, and it calls the lock "RIM Surface Strike" on a door with a lever lockset. Plot buys an HES 9500-630.
- Plot adds a door contact and a REX motion sensor at the personnel door (A9's), which the calculator leaves out. Without a contact the TD53 can't report the door held or forced.

## Plot gaps and faults
Broken
1. Plot draws the lock power supply LPS-1 (by EDC) on the wall layout and in the Enclosure Schedule ("No ACP on the plan yet"), but the BOM never buys it. Added as an Other Item.
2. The desk station buys its stand and license, but not the iPad.
3. The BOM's "Where" reads "Floor 1: 1, 1 not on a plan" for one Device on a job with no plans: the Device is counted twice.
4. The BOM still lists each TD53 twice (Devices and Parts).
5. A Typical's door contact has maker TBD, part TBD (A9 key 1).

Missing
6. Cable types are job-wide, so "existing" can't be set for one door. The front door reuses L2, L3, L4 and E1 while the personnel door needs them new. I cut the front door to A1 only, so its schedule no longer lists the reused wiring at all.
7. No way to copy a library Typical twice: `typical new --from-library A9` refuses a second time. The copy went through `spec from` and `typical new --wiring`, which drops the title and the part words.
8. No door elevation from a photo: on a plan-less job the photos and the Typicals are the whole design.

## Open (EDC's picks, logged, never asked)
- HES 9500-630 strike, lock power in the IDF, 90 ft runs, contact and REX added.
- Which photos show which door: the first two uploaded are the front door (task note).

## Fixed in Plot (lead thread, Nov 14, branch claude/project-thread-bud67g, PR #383)
- Gap 1: a lock supply drawn for a panel not on the plan yet (LPS-1, "No ACP on the plan yet") is bought under Head End with its two batteries. The Other Items row in this job now buys it twice: delete that row.
- Gap 2: a desk station Model typed as words ("iPad desk station") buys the iPad, ACCX-TBL-3.
- Gap 3: "Where" reads "Floor 1: 1 (not on a plan)", not "Floor 1: 1, 1 not on a plan".
- Gap 4: each TD53 is bought once (Devices row).
- Left: 5 (door contact TBD), 6 to 8.
