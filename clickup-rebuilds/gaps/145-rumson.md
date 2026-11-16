# Job 145: Rumson-Fair Haven Regional High School paging upgrade (ClickUp 86af1gzqf)

- Job: jobs/Rumson Paging/ ("Rumson-Fair Haven Regional High School Paging Upgrade.pdf"). Built Nov 15 on lead 795a5f3d. 14 Pages, job check passes.
- Sources: the task text only ("This is for a paging system upgrade") and four CRG emergency map GeoPDFs (Basement, First, Second, Third floor; aerial with room names and a 15-yard grid, north up). No design, calc, SOW or survey on the task.
- Plans: B01 Basement (floor LL), B02 First, B03 Second, B04 Third; same crop for all four (pt 380,540 to 7790,4820), scaled from 14 grid squares = 630 ft, snapped to 1" = 50' (11x17). Script: 145-rumson/pl145.sh.
- Built (my reading, as job 112 Linwood): a Nyquist head end swap on the school's existing 70 V wiring, all in IT 108B (closet MDF, existing wall and rack, network by others). PA-1-01 head end (V1) + six NQ-A4060-G2 amps (V2, retitled "Nyquist Amplifier in Existing PA Rack"), 13 existing-wiring zones by wing and use: 100, 200 + Main Office, 300, 400 classrooms, Lower 400 + locker rooms, Upper Gym, Auditorium + Stage, Cafeteria + Kitchen, 500, 600, Libraries, Basement + Fitness Center, Outdoor. No new speakers. Plot picked NQ-C4000-B3 (13 zones) itself and added the DDU250.

1. GAP BOM buys 4 MA-EWR-10-17SD cabinets (V1 + 3 for six V2 amps) although V2's title puts the amps in the existing rack. G01 already lists them "in the existing rack" with no cabinet (job 112 gap 6), so the BOM and the wall disagree. The cabinet part should drop from the count when the Typical says existing rack.
2. GAP Paging riser: the 13 existing-wiring zone lines join one trunk that lands on the closet patch panel (PP), not each on its amp channel; and the zones list A to Z, not by amp and channel, so "Upper Gym, AMP-1-02 Ch 2" sits at the bottom far from AMP-1-02.
3. GAP Zone cable tags mix two rules: a zone whose name starts with a number takes it (ZN-01-300, ZN-04-500), others count (ZN-02-01); the head end's own zones are numbered 07, after the six amps (ZN-07-100).
4. GAP PA-1-01 is "System Controller" on the AV schedule and "Paging Adapter" in the Patching Schedule.
5. GAP Amps in the existing rack print Power "120 VAC" while V2 note 4 says plug into a UPS; one LENSUPS1500 on the head end cannot carry six amps (6 x 4 A). Nothing warns, and no UPS is sized for the amps.
6. OPEN (job 139 gap 7) V1 still has no admin phone (NQ-T1100); the DDU250 is now added on its own.
7. NOTE (design guesses) Zone split, amp count (all A4060-G2; gym, auditorium and outdoor may need A4120-G2), head end room (IT 108B beside Elec. 109) and phone tie-in (HT813 kept) are all guesses; no survey of the existing speakers, so loads and lengths print "Existing".
8. NOTE Three plan Sheets (B01, B03, B04) carry no Devices; they show the building for zone reference only.

## FIXED (lead engineer thread, branch claude/project-thread-bud67g, PR #398)

- 1 FIXED f4cc0147: an amp whose Typical says existing rack buys no MA-EWR-10-17SD and shares no cabinet. This job now buys 1 (the head end's).
- 2 OPEN (lead engineer, later): riser trunk to the PP and A to Z zone order.
- 3 FIXED f4cc0147 (part): a zone's leading number counts only when it reads like a zone number (1 or 2 digits); "300", "500" names count by channel like worded zones. The head end still numbers after the AMPs (bughunt 18 rule kept: floor then tag order).
- 4 FIXED f4cc0147: the Patching Schedule names a PA head end by its lead part, "System Controller", as the AV schedule does.
- 5 FIXED f4cc0147: Issue warns when amps whose note sends them to the UPS draw past about 10 A (the 1500 VA UPS at 80 %): here 28 A.
- 6 FIXED f4cc0147: a V17 head end buys the NQ-T1100 with or without call-in stations.

## FIXED (KAL-606 hand-fix thread, Nov 16)

- 2 Fixed: each existing-wiring zone line now leaves the closet feed before the patch panel and lands on its amps (one box with every amp that feeds them, coded "(13) Existing 70 V", riding the speaker run when there is one). The zones list by amp and channel, so Upper Gym sits with AMP-1-02. Test: test/rebuild-gaps-145-riser.test.ts.
