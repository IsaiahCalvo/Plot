# Job 157: Center Square Investment NY office: 1 intercom door and 3 reader doors (ClickUp 86ag3mvmu)

- Job: jobs/Center Square/ ("Center Square Office Access Control.plt"). Built Nov 15 on 582350c9. 12 Pages, job check passes.
- Originals: 157-center-square/orig/plan.pdf, the owner's furniture plan of a New York office suite (raster, one letter page) with a colour legend: Door Camera (cyan), Card Readers (red), TVs, 18U wall-mount server rack, desks and cabinets; scale given only as "3 pixels = 1 in". Task: new commercial account, 1 intercom and 3 doors. Title says the design was done by Riken; that design is not in ClickUp.
- Marks read by colour blob (work notes in this file): Door Camera at the reception entry, Card Readers at the reception inner door, the IT room and the mechanical corridor door, the rack in IT.
- Built: plan scaled from the 51'-3" overall dimension, printed 1/8" = 1'-0". Closet IT (owner's 18U rack, existing; network by others). IC-1-01 Verkada TD53 main-entrance door (library A9, now A2); CR-1-01 to 03 AD34 strike doors (A6, now A1) on an AC42 with an AL600 in IT.

1. GAP A9 buys the TD53 rain hood (ACC-INT-HOOD-1) at an indoor suite entry off a building corridor. No door or device field drops it for an indoor intercom.
2. GAP The switch by others prints an Aruba part number (JL681A), as on jobs 150 and 151.
3. GAP No way to blank part of an underlay: the owner's legend sits under the plan's bottom left, inside any crop that keeps the whole plan. Made a copy of the PDF with that area painted white (work/plan-clean.pdf).
4. TRAP `sheet plan --fit` on a Sheet that already has a scale keeps the scaled box, so running `sheet scale` again with the from/to points worked out from the first fit shrinks the plan. Work out the points from the box the last command printed.
5. NOTE (design) The plan's "Door Camera" at the entry is read as the intercom (the task's one intercom); its strike, REX and contact are guesses, as are the strikes at the three reader doors.


## FIXED (lead engineer thread, branch claude/project-thread-bud67g, PR #398)
- 1 FIXED 868b0be7: ACC-INT-HOOD is not bought when the Location, Surface or Wall Type says interior, corridor, suite, hallway or lobby.
- 2 FIXED 868b0be7 (job 150 gap 1).
- 3, 4 OPEN.

## FIXED (KAL-606 hand-fix thread, round 2)

3. Already works, now pinned by a test: a Wipeout blanks part of a PDF floor plan. Draw a box over the owner's legend with `plot shape wipeout <job> B01 --box x,y,w,h` (Viewport inches), or WIPEOUT on the desk. On a PDF plan it fills paper white with no outline, sits on the Wipeouts Layer right over the plan on the desk, and prints right after the plan, under everything Plot draws. No cleaned copy of the PDF is needed. Test: test/rebuild-gaps-157-blank.test.ts.

## FIXED (KAL-606 hand-fix thread, round 3)

4. Fixed. `sheet plan --fit` on a Sheet that already has a Drawing Scale keeps the scaled box when the page is the same size (as placing a revised page does), and its reply now warns, with or without `--file`. The warning gives the box it kept to measure from and says how to really refit: `plot sheet resize-plan <job> B01 --fit`, which sizes the plan to the Viewport with every Device riding along. The command's usage and the agent guide say the same. Test: test/rebuild-gaps-157-fit.test.ts.
