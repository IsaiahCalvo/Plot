# Job 149: Minalex Corp, Verkada cameras at a manufacturing building (ClickUp 86aek9182)

- Job: jobs/Minalex/ ("Minalex Corp Cameras.pdf"). Built Nov 15 on lead 795a5f3d. 11 Pages, job check passes.
- Sources: "layout -Walkthrough.pdf", 2 pages: the owner's floor sketch hand-marked at the walkthrough (page 1), plus a clean copy (page 2). Task text only asks to put it into System Surveyor. No calc or design.
- Plan: B01 from page 1 (marks kept as the record), turned counterclockwise so the words read upright. Scale guessed from the offices (about 2 pt per ft, building about 156 x 242 ft), 1" = 30' on 11x17. Points: 149-minalex/work/pts.txt.
- Built (from the hand marks): 5 CH63-E on exterior corners (R1 = library R14, corner + large arm: NW, NE, kitchen SW, storage SW and SE), 2 CD53-E (N2 = N25, "CD53E ARM" at the visitor entrance and the plant's SW corner), 1 CD43 inside the plant (N1). MDF in the Server Room (existing rack, network by others). The "Possible camera" note on the east wall is not built.

1. GAP `sheet plan --fit` (or a new --crop) after `sheet rotate-plan` silently drops the turn: the plan goes back upright-sideways with a crop clipped to the page's width (x1 770 -> 612) and no warning. The order has to be plan, then rotate, then scale.
2. GAP No indoor CD43 Typical in the library (only N16 CD43-E). Plot gave the CD43 a default N1 titled "Verkada Fixed Dome – Recessed or Surface Ceiling" (no model in the title) with ACC-MNT-REC-2, a recessed mount, in a plant with likely open structure.
3. NOTE C-1-05 (storage SE corner) is about 330 ft by Plot's estimate; the far end of a 242 ft building from an office-corner server room. The CH63-E corners need 5 PoE++ injectors on the owner's switch (Plot buys them).
4. NOTE The marks are hand-written; "CD53E ARM" may be CD63E. North is unknown (the road is at the top of the sketch).


## FIXED (lead engineer thread, branch claude/project-thread-bud67g, PR #398)
- 1 FIXED 868b0be7: sheet plan --fit (or --printed / --scale) with no --file places the plan already on the Sheet as it now is, so a turn stays; placing the original file again warns that the turn is gone.
- 2 FIXED 868b0be7 (part): the library has CD43 Typicals for ceiling (N1), pendant (N2, open structure) and wall (N3); their titles now name the CD43. Pick N2 for an open plant ceiling.
