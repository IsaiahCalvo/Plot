# Job 127: New Hanover County Schools, Bradley Creek ES + Murrayville ES LENS (ClickUp 86ajb1wqf)

- Job: jobs/New Hanover LENS/. Built Nov 14 on 3f22cebe from EDC's design PDF (two school plans with LENS marks) and the Bradley calculator (calc-bradley.xlsm). 16 Pages, job check passes.
- Built: B01 Bradley Creek and B02 Murrayville, each `sheet own-site`; scale 2.7 pt/ft (guess). Per school: IDF + LENS Expansion closets; LENS IP, IPS (Algo 8180, zone All Call), EXP, ATS, 9 ST-E, 4 ST-I, 3 LDB, PA tie on V15 (V1 keys byOthers). Bom adds: LENSUPS1500 + shelf x2, LENSRM2X2 x12, LENSINTTEL2 x2, LENSACI x2, LENSINTPAG1 x2.
- Calculator compare: LENS IP, EXP, ATS, IPS, UPS, relays, integrations match by count. Strobes and buttons differ (see 4).

1. FIXED (Nov 14: LENS Devices on a Sheet with its own site form their own system: no TDR between the schools, and a strobe lands only on its own school's supplies) GAP False TDR warning: Plot asks for a TDR between LENS-1-01 and LENS-1-02, which sit at two different schools on own-site Sheets. Own-site Sheets should not join headends.
2. FIXED (Nov 14: a site that already has an EXP on the plan gets no extra one; past 80% is a warning to move strobes, past 100% Plot still adds one) GAP Plot adds an extra EXP beside the headend for 2 strobes and says so in check; EDC's one EXP per school covers them. Let a near EXP serve.
3. FIXED (Nov 14: on a LENS IP head end the missing reset box is a note, InformaCast resets through the Reset and Strobes relay; a LENS-2 still warns) GAP Check asks for a reset button box nobody on EDC's design draws.
4. NOTE Calculator vs design: the calculator buys LENSALERTB Micro Alert strobes and LENSLD1 keyed buttons; the design PDF says RECT37 strobes and PoE CyberData buttons. Plot follows the design. A "layout and calculator disagree" flag would catch it.
5. FIXED (Nov 14: library X8 names the EverAlert integrator as its lead part and draws the cabinet unkeyed; this job's X4 is the old copy, so re-add it from the library or retype key 1) GAP The ATS BOM row prints its part as "Eastern DataComm LENS IP" (lead part wrong on the ATS Typical).
6. FIXED (already: the current build buys no patch panel on this job) GAP A patch panel is bought though the network is by others.
7. GAP No library parts for the LENS UPS, relay modules or telephone / paging / ACI integrations; all by bom add.
8. FIXED IN PART (Nov 14: a by-others lead row is listed, not bought, even when it is a box such as V15's cabinet; Plot still does not guess that a PA tie goes to the owner's paging) GAP V15 PA tie buys a cabinet and NQ-E7010 on a job that ties into the owner's paging; set byOthers by hand.

## Re-check Nov 15 on lead ece55dc1
Job re-issued and `job check` passes (16 Pages). Open items tested again:
- 7 still (no LENS UPS, relay module or integration parts in the library). The new 83% load warning on each AL400ULXB2 is the 80% rule from the item 2 fix, not a new fault.

## Lead thread, Nov 15
- 7 FIXED IN PART (3b9f57e6): each new LENS head end buys LENSUPS1500a + LENSUPSshelf and LENSINTTEL2, plus LENSINTPAG1 when the job pages and LENSACI when it has doors. This job has no doors, so LENSACI stays a bom add (the tie is to the district's own access control). LENSRM2X2 relay modules stay a bom add (no count rule known yet). The typed lines win while they are there.
