# Job 152: Stepping Stone, cameras for a renovated 4-story building (ClickUp 86aebhyqu)

- Job: jobs/Stepping Stone/. Built Nov 15 on lead c4034192. 16 Pages, job check passes, Issue has no warnings.
- Source: one scanned PDF, 6 letter pages: the architect's structural plans (basement, floors 1 to 4, and a page marked COPY that repeats the basement), with camera arrows drawn by hand. Notes on page 1: "TOTAL 39 interior cameras, 7 exterior cameras", "13 cameras" on the basement, "needs conduit", "sheetrock / drop ceiling". No calc or design.
- Built: B01 basement to B05 fourth floor, each turned clockwise, scale 3/32" = 1'-0" from the drawings' 3/16" scale printed at 11/36 (about 4.1 pt per ft; building about 120 x 44 ft). 34 cameras at the hand arrows I could read: 29 CM42 (budget pick for interior), 5 CD43-E exterior (1 basement, 4 first floor). One new MDF in the basement Mech Room (guess), 6U wall rack, EDC switch. Script and points: 152-stepping-stone/work/build.py.

1. GAP Same as job 146: the 6U wall rack is overfilled with no warning. Its BOM puts 2 patch panels (1U each), a 2U cable manager, the 1U switch, a 1U PDU and a 2U SMX2000LVUS UPS, 8U in all, into a 6U "Closed Lockable Wall Rack" whose part number prints TBD. Plot should warn, or pick the next rack size up, when the head end outgrows the rack it was given.
2. GAP A 48-port PoE switch (CX 6100 48G) is bought for 34 cameras with 2 x 24 patch panels. That fits, but there is no way to see why the 48 was picked over a 24 + spare; the closet card could show "ports used 34 of 48".
3. NOTE Marks read: 34 of the 46 the note gives (basement 12 of 13; the upper floors show only corridor-end and stair arrows). The rest could not be told apart from the drawing's own arrows on the scans; a walk of the PDF by eye would finish them.
4. NOTE Floors 2 to 4 have the same arrows at the same spots, so the same four spots were used on each. The COPY page is a repeat of the basement and was not built.


## FIXED (lead engineer thread, branch claude/project-thread-bud67g, PR #398)
- 1 FIXED 868b0be7: Issue warns "MDF: The gear takes 8U and the 6U rack holds 6U. Pick a bigger rack ...". The 6U rack's part number is still TBD (EWR comes 8 to 16U).
- 2 FIXED 868b0be7: closet list gives switchPorts, "34 of 48 used on 1 switch".
