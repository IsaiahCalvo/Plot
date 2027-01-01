# Job 147: Union Catholic High School access control, 16 doors (ClickUp 86aevuq0b)

- Job: jobs/Union Catholic/ ("Union Catholic High School Access Control.pdf"). Built Nov 15 on lead 795a5f3d. 16 Pages, job check passes.
- Sources: EDC one-page Verkada design (REV A 3-13-2026) on the school's two-floor wayfinding map, and the EDC Access Control Labor Calculator v1.3 (Hardware+BOM tab). Work: 147-union-catholic/work/pts.py.
- Plan: B01 crops the first-floor part of the map (pt 738,790 to 1854,1557). The map is schematic with no scale, so I guessed 2 pt per ft (classrooms about 22 ft, building about 560 ft) and set 1" = 50' on 11x17. All lengths ride on that guess.
- Built: two closets, Trove 1 (Technology Center 115: ACP-1-01..03, AC42) and Trove 2 (Kitchen: ACP-1-04, AC42), network by others, no rack.
  - D-1-01/02: main lobby TD53 doors (A3, TD53 with strike, existing hardware). Lock power "at door" (existing PSU), plus 2 PoE++ injectors.
  - D-1-03..10, 12..16: CVR exit devices electrified by the locksmith (A2, QEL + EPT-10, lock power "at door").
  - D-1-11: rim strike door (A1, strike, no REX).
  - Homing as the design: Trove 1 has 1-7 and 12-16, Trove 2 has 8-11. 5-year licenses. BOM rows for ACC-AD-BP x14, ACC-EV3-1, ACC-INT-COND-2 x2, ACC-POE-60W x2.
- Calc compare: 4 AC42, 4 ACC-BAT-4AH, 14 AD34, 2 TD53, 14 LIC-AC-5Y, 2 LIC-TD-5Y all match. Plot also buys 2 ACC-IOX-RELAY and 13 EPT-10 (calc none), and door contacts print TBD (calc: 16 GRI 4460A). Composite cable: Plot 13 runs, 3,025 ft; calc buys 3 x 500 ft.

1. GAP Setting Lock Power "at door" on every door drops the AL600ULACM, as it should. But Issue still warns 14 times that "D-1-03's L2 runs 465 ft of 18 AWG to a 1000 mA exit device... Put a lock power supply at the door": the voltage-drop check ignores the field that answers it.
2. GAP The design says the locksmith electrifies the doors ("EDC will not be responsible for electrifying the doors"). The QEL already prints "(by others)", but A2 still buys 13 Von Duprin EPT-10 as EDC's. There is no per-door "lock hardware by others" that takes the transfer hinge along.
3. GAP D-1-11 (A1, strike) gets three discrete runs (L1, L3, L4) while the other 13 doors get one composite (L). The design runs composite to all 14; door Typicals pick different default cables for the same scope.
4. GAP The TD53 doors' short run to the existing lock supply is E1 (22 AWG 2C), while the design says 18/4.
5. OPEN (job 140) Door contacts print TBD; the calc names GRI 4460A (16, incl. the TD53 doors, which get no contact in A3).
6. NOTE (design finding) Trove 1 is far from doors 3-7 (west wing): Plot estimates 315-465 ft on my guessed scale, past 250 ft for a 22 AWG reader. The calc's "3 AC equipment closets" against the design's 2 Trove locations hints at a third closet that was dropped. 1,500 ft of composite for 14 runs (about 107 ft each) looks short too.
7. NOTE Plot buys an ACC-IOX-RELAY for each TD53 (A3); the calc does not. Left as Plot's.

## FIXED (lead engineer thread, branch claude/project-thread-bud67g, PR #398)

- 1 FIXED 67d5d151: Lock Power "at door" skips the lock drop check (and the RX pair on L2 no longer counts as a lock run).
- 2 FIXED 582350c9: a door whose Hardware field says "By others", "Locksmith" or "Owner" buys none of its lock-side rows (lock, strike, exit device, power transfer, EPT, transfer hinge, door loop). Reader, contact and box stay EDC's. On this job: device set ... --hardware "By others (locksmith)" on the 13 A2 doors.
- 3 LEFT: A1 draws discrete L1/L3/L4 by its Typical; give D-1-11 --cable L to match the design's composite.
- 4 LEFT: the TD53's E1 is its relay's dry trigger to the supply, 22 AWG is right for it; type --cable to follow a design that says 18/4.
- 5 FIXED 67d5d151: Verkada door contacts buy GRI 4460A, the part this calc names.
