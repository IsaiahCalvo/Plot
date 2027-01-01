# Job 117: Mantua Township Schools, Sewell School WilsonPro (budgetary, 2 zones) (ClickUp 86ajz7ztr)

- Job: jobs/Mantua Sewell School/ ("Cellular Signal Booster (Budgetary).pdf"). Built Nov 14 on 3f22cebe from the task text and the owner's school map (SewellSchoolFloorPlan.png, two problem areas circled in red). The task is a paid pre-sales survey still unscheduled; the budgetary "1300_2_zone" calculator lives only on the PC and the Google Maps picture was not pulled. 8 Pages; job check fails on text height only (M01, same as job 103 gap 1).
- Built: plan = the map with the red circles whitened, 3x upscaled (work/clean.py); scale guessed from a 30 ft classroom (map is not to scale). Closet "Mechanical Room 123" (verify on, existing, network by others) as a guessed head-end spot near the middle of the building. M1 head end from library M7 cut to one donor, surge, WilsonPro 1300 and a 2-way splitter 859105 on the backboard (work/make-specs.py); M2 dome from job 106's M4 without its tap. ANT-1-01 in the kindergarten wing (Rooms 201-204), ANT-1-02 in the Main Office / Principal / Conference area; WP-1-01 donor run 40 ft typed. J2 2 dome runs 370 ft.
- No calculator to compare against.

1. OPEN (job 103 gap 1) Library M7's M01 page prints at 3.9 pt (74 words under 4.5 pt) even cut to 6 parts and a 160 in section; the section view and the wiring row share one page and both shrink.
2. FIXED (Nov 14: a WAP-figure Block on a misc Typical whose heading names an antenna, booster or cellular no longer reads Wrong Typical. The job's Blocks now use the repeater figure, which was already right) GAP A Block made with `--figure wap` reads as a wireless access point ("Wrong Typical: ... is a wireless access point, but M2 is a miscellaneous detail"), and "No voltage" stays after `block edit --figure repeater`. A dome antenna figure (or a cellular category check) would stop both.
3. OPEN (job 106 gaps 1-2) Dome runs have no far end: each J2 warns "Not landed" because the splitter at the head end is a part inside the head-end Typical, not a port a cable can land on.
4. NOT REPRODUCED (Nov 14: on a copy, `device set WP-1-01 --cable ""` then `job check` passes everything but text height; no TBD or tags fault. Reopen with the exact command if it comes back) GAP A head end whose only cable is the donor run reads "Cable is TBD" until a cable is typed; clearing its cable then fails the tags check ("WP-1-01 on no other page"). Gave it J2 with a typed 40 ft donor run; the donor run belongs on the cable schedule as its own row anyway.
5. GAP No "budgetary / pre-survey" marking for a whole set: the title block and cover cannot say "Budgetary, not for construction, pending survey" except by typing it into the project name.
6. NOTE (design finding) Head-end room, donor spot and carrier targets are unknown until the survey (task open items). Mechanical Room 123 is a guess.

## Re-check Nov 15 on lead 0aaea6f1 (rebuild thread)
Re-issued: 8 Pages, check passes.
- 1 FIXED: textHeight passes (detail continues onto a second page, PR #396).
- 3 still: 3 J2 "Not landed" warnings; ANT-1-01/02 warn no back box and no voltage.
- 5 still: no budgetary marking.

## Fixes on be677b86 (lead thread)
- 3 FIXED: the dome runs ride the booster's coax trunk (106-1/2): 0 "Not landed"; BOM "2 runs looped through 3 Devices, 480 ft". ANT back box and voltage warnings still open (next).
- ANT back box and voltage FIXED (77313618): donor and dome antennas need no box (own nut or bracket) and no power (coax only); a copy of the job lists no missing spec facts.
- 5 FIXED (7eafffd9): `front set <job> --status Budgetary` (or the cover card's Status) stamps Budgetary in red on every title block; Custom still takes any word up to 18 letters.
