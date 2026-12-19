# Job 94: Our Lady of Good Counsel Parish: two Verkada TD53 intercom doors and an iPad desk station (ClickUp 17tn9e9tnfa)

- Job: jobs/Good Counsel Parish/ ("Good Counsel Parish Intercom Doors.pdf"). Built Nov 14 on bf4c8522. 6 Pages, job check passes.
- Originals: 94-good-counsel/originals/calc.xlsm (Access Control Calculator V2.1.2, Oct 26: 2 new exterior intercom doors, recessed strike, new wiring, difficult path, near <25 ft; 2 TD53-HW, 2 ACC-INT-ANGLE-2, 1 ACC-INT-HOOD-1, 2 LIC-TD-5Y-CAP, iPad + stand + LIC-TX-5Y-CAP, 2 HES 5000, AL175ULX, 75 ft composite, 18/4; $18,712.50). The task has no text; 17 site photos and the SOW not pulled.
- Built: plan-less. Closet "Telecom" (field verify, network by others). IC-1-01/02 on A1 (library A9 TD53 strike door; rows set to TD53-HW on its angle mount and the HES 5000), 25 ft each. DS-1-01 iPad. LPS-1 retyped AL175ULX. 5-year licenses. Angle mounts and rain hood as BOM rows.

1. OPEN Same as job 91: no TD53 strike door Typical without the DS160 REX and a door contact the calc doesn't buy.
2. OPEN The AL175ULX retype keeps the AL600's two BT126 batteries (job 91 gap 3).
3. NOTE Plot's desk station license (LIC-TX-5Y-CAP) matches this calc, so job 91's calc likely missed it (job 91 gap 2 is a design finding, not a Plot bug).
4. NOTE (design finding) Door names are not in the task or calc; the photos would name them. Built as "Exterior entry door 1/2".

## Re-check Nov 15 on lead 0aaea6f1 (rebuild thread)
Re-issued: 6 Pages, check passes, no warnings.
- 1 still: no TD53 strike door without REX (A26 is the TD63).
- 2 still: the AL175ULX keeps 2 BT126.

## Lead thread, Nov 15 (d16ac9a2)
- 1 FIXED: library A29, the TD53 intercom strike door with no REX and no door contact (A26 is the TD63 one). `device set <job> <door> --typical A29`.
- 2 still open (AL175ULX retype keeps the BT126 pair).
- 2 FIXED (554349f4): an AL175ULX (gear set or panel supply) buys no batteries, as the calc does; the AL600 and other Altronix supplies keep their two BT126.


## Re-check Nov 15 on lead 554349f4 (rebuild thread)
- 1 FIXED and applied: IC-1-01/02 on library A29; HES 5000-12/24D-501-630 typed as lockModel (EDC buys 2, as the calc); old A1 deleted. BOM drops the contact and DS160; AL175ULX now buys no BT126. 7 Pages, check passes. NOTES: A29 buys 2 Verkada ACC-IOX-RELAY the calc does not list; device row prints TD53 (calc TD53-HW).
