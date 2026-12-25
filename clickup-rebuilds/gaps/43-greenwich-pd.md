# Job 43: Greenwich Township Police Department and Court, Verkada cameras (ClickUp 17tn9e9p8v2)

- ClickUp: read only. Originals in 43-greenwich-pd/originals/: four System Surveyor layouts by John Melluso (floor1.pdf 1st floor 10-27, floor2.pdf 2nd floor updated 11-11, exterior.pdf, courtroom.pdf) and sow.docx. Not downloaded: the cameras .xlsm and photos.
- Job: jobs/Greenwich Twp PD/ ("Greenwich Township Police Department and Court.plt", "Greenwich Township PD and Court.pdf"). Built Nov 14 on 0f45956b (the hub fixes branch claude/project-thread-bud67g, for `pathway --continues`; not yet in the integration branch).
- 14 pages on 11x17. `job check` passes 11/11. 16 cable rows: 10 measured on 1F, 2 on 2F carried down the stair to the MDF (--continues, 23.5 ft on B01), 4 courtroom typed 150 ft.
- Cameras: 9 CM42 (N2), 3 CD43 (N1), 1 CD43-E (N3, L-bracket), 2 CH63-E (R2, exterior corner large arm, 90 W injectors), 1 CY53-E (R1, wall arm).

## How it was built
1. Plans: these exports keep the plan as a clean upright JPEG and the markers as vectors, so no cleaning. 1F at its printed 3/32" (dpi 454 is my guess: 5000 px = 11 in). 2F prints no scale: sized to match 1F's building outline (dpi 513, my guess), also 3/32". Courtroom is a hand sketch: working scale from the room taken as 35 ft wide (my guess), printed NTS.
2. Spots and aims by script (work/cams.py): each camera's opaque icon fill (color per model), nearest FCAM/MCAM tag, and its cone sector's bounding box for the heading, mapped through the image's placement matrix. The exterior page uses the same 1F picture, so exterior cameras sit on B01.
3. Old tags kept as oldTag ("1F FCAM-002", "EXT MCAM-001", "CT FCAM-003"); the four pages reuse FCAM-001 etc., so Plot's C-1-xx/C-2-xx tags are the only unique ones.
4. One closet, MDF in the Mechanical Room (EDC's pick: the survey names none). Wall existing, owner network and rack; patch panel bought by EDC for the 16 new runs.
5. 2F: home run from the cameras to the stair, continued on B01 down the stair to the MDF.

## Survey vs SOW
- SOW: 15 cameras. Survey: 16. The 2F update of Nov 11 adds a CM42 in Evidence Room #1 (after the SOW). Built 16.
- SOW says CY52 for the court stair; the survey says CY53-E. Built CY53-E (survey).
- SOW: "All cameras will need new wire runs": all cable new.

## Plot gaps and faults
Broken
1. `device aim` turns only the symbol; the cone stays where it was. Aiming needs a second command, `device view --heading`. Someone aiming a camera expects the cone to turn with it (all 13 cones pointed the wrong way until set twice).
2. BOM still counts each camera twice (Devices, then Parts "Mini Dome Camera CM42 9"), as job 41 gap 2.
3. BOM buys a "Junction Box", maker TBD, part TBD, for N3, R1 and R2 (4 devices). Either name the box (Verkada's own back box or a 4" box) or drop the row.

Missing
4. System Surveyor PDF import: this export carries everything as vectors (icon fill color = model, the tag text, cone sectors for heading, the plan as one JPEG with its placement matrix). A 70-line script read all 16 spots and aims. `device import --system-surveyor layout.pdf` would do it in Plot (job 41's flattened export is the hard case).
5. Two plan pictures of one building at different drawing scales: no "match this plan to B01" (two pairs of points). 2F sized by hand from the outline.
6. Key plan: the courtroom sketch (its own room) and the 2F plan are both floor 2, so each key plan draws them as two halves of one floor.

Awkward
7. `pathway --continues` (job 38 gap 6) is only on the hub fixes branch; on the integration head the option is refused.

## Open (EDC's picks, logged, never asked)
- 1F dpi 454 and 2F dpi 513 (scales), courtroom 35 ft wide NTS, courtroom runs 150 ft each.
- MDF in the Mechanical Room; stair as the floor-to-floor path.
- Location names from the plan rooms; exterior names from the street side (N. Walnut St at the top of the plan).
- Not judged in a separate look pass yet.

## Fixed in Plot (lead thread, Nov 14, branch claude/project-thread-bud67g, PR #383)
- Gap 1: `device aim` turns a camera's cone with its symbol.
- Gap 2: the BOM buys each camera once, on its Devices row; Parts lists only what the Typical adds.
- Gap 3: a Typical's junction box with no maker or part buys as "Junction Box, 4" Square, Weatherproof", Generic, Field supplied (no weatherproof inside).
- Gap 4: `device import <job> --system-surveyor layout.pdf --sheet B01 --map "CM42=C:N2"` reads the export itself: each tag at its marker, the model under it as the category, the cone's aim. Place the same PDF page as the Sheet's plan first (crop to the plan). Checked on all four Greenwich exports: 16 cameras, aims match work/cams.py (turned 90° for the picture's rotation).
- Left: gaps 5 (match a plan to another by two points), 6 (key plan halves), 7 (pathway --continues is on this branch, reaches the integration branch with #383).
