# Job 139: Berkeley Heights, Governor Livingston HS PA system (ClickUp 86agde0xf)

- Job: jobs/Berkeley Heights HS PA/ ("Governor Livingston High School PA System.pdf"). Built Nov 15 on b9c29836. The ClickUp task holds only the district maps (maps.pdf, 10 pages; pp. 1-3 are the HS Ground, Main and Second floors as low-res pictures) and one line: a new Bogen E7000 PA system with all new 25 V speaker cables. No EDC design, survey or calculator, so the design is from scratch.
- Scales guessed from classroom width (about 25 ft): 0.80 pt/ft on Ground/Main, 1.81 pt/ft on Second (from stairs D and F, which line up across floors). MDF location guessed (Main floor, by stair D, centre of the building); risers on B01/B03 below/above it. Point list: 139-berkeley-paging/pts.py.
- Built: E7000 type 2 (paging-design.md 1a): 80 classroom/office stations (V3 = library V14, 25 V speaker + CA15C call switch on U5 West Penn 25357B home runs) on 4 NQ-E7030 bridges (Bridge 1 Ground 24; Bridge 2 Ground 6 + Second 14; Bridge 3 and 4 Main 24 + 12). Head end V4 (library V17) in the MDF plus 3 NQ-A4060-G2 (V5): 8 bridged 70 V zones: Ground Halls, Main Halls (both U1H 16/2), Second Halls, Cafeteria and Kitchen, Auditorium and Media Center (ceiling speakers), B-Gym and G-Gym (4 SPT15A horns each). 166 Devices, 23 Pages, job check passes.
- Design choice: halls, gyms, cafeteria and auditorium run at 70 V, not 25 V. At 25 V Bogen's chart allows 1/8 the length: Main Floor Halls (29 W, about 1,900 ft) would get 175 ft on 18/2. Only the classroom stations are 25 V (the E7030 runs them at 25 V). The task's "25 V cables" is read as the E7030 station wiring.
- No calculator to compare. BOM: 1 NQ-SYSCTRL, NQ-C4000-B3 (Plot counts 10 zones with the 3 classroom zones), 4 NQ-A4060-G2, 4 NQ-E7030, 80 CA15C, 155 S86T725PG8WBR, 8 SPT15A, 2 10U cabinets; U5 80 runs 17,820 ft.

1. GAP A zone on another floor than its amplifier loops in tag order, not nearest-next (paging-zones.ts zoneLineNow: Devices not on the amp's Sheet "follow by floor and tag"). Ground Floor Halls (21 speakers on B01, amp on B02) jumped 275 ft and 480 ft between speakers placed out of order. Fixed here with `device renumber` in walk order from the riser. It should walk from the closet's riser spot on that Sheet, as it does from the amp on its own Sheet.
2. GAP Setting a zone's speakers to U1H, as the must-fix warning says, makes Issue warn "22 cables share tag ZN-04-01. Give each its own label" (and 30 on ZN-04-02). The same zones on U1 share a zone tag (ZN-01-01 x 9) with no warning. A loop's shared tag is right; the warning is false for U1H loops.
3. GAP The wall layout (G01) has no NQ-E7030 bridges: four are bought and 80 U5 runs come in, but the rack elevations, Terminations and Current list none of them, and the 10U cabinet count does not make room for them.
4. GAP G01 Current reads 12.00 A for the head end plus three amps: AMP-2-01 8 A and PA-2-01 4 A. AMP-2-03 (in AMP-2-01's cabinet) and AMP-2-02 (in the head end's spare space) add nothing.
5. GAP G01 Incoming Cables says "(50) U1H": it counts each loop segment of the two U1H zones. Two U1H home runs come in (U1 counts 5, correctly).
6. GAP Paging Zone Schedule: the three classroom station zones print Cable U1 and Max Allowed 175 / 103 / 350 ft. Stations ride their own U5 home runs to the bridge, not a speaker line: Cable should be U5 and Max Allowed blank.
7. GAP Head end V17 has no NQ-T1100 admin phone or DDU250 desk mic (its note even names the DDU250). With 80 call-in switches, nothing in the BOM answers a call. EDC's Nyquist calcs buy both (job 112 had to patch them in).
8. GAP The LENSUPS1500 parts row prints Manufacturer TBD and Part Number TBD on the BOM.
9. NOTE Classroom stations are tagged SPK-x-yy like hall speakers while their cables are STN-yy-zz; a station tag prefix (STN) would read better on the plans.
10. NOTE `sheet scale --snap` and `sheet plan --scale` take scales as printed on 11x17 (1" = 60' snaps the plan to 27.5 ft per inch on the full sheet). Worked as documented; first try overshot because I read it as full size.

## FIXED (lead engineer thread, branch claude/project-thread-bud67g, PR #398)

- 1 FIXED 795a5f3d: a zone's speakers on another floor loop nearest-next from where the riser comes up on that floor (the amp's closet spot, else that floor's closet spot), not in tag order.
- 2 FIXED 337079c1: U1 and U1H count as one speaker line in the tag-share check; no false warning.
- 3 FIXED 795a5f3d: NQ-E7030 bridges hang on G01 (by the station's Panel field "Bridge N", else 24 a bridge), with U5 lands in Terminations and a Current row. Real job: four bridges, 24/20/24/12 runs.
- 4 FIXED 795a5f3d: the head end cabinet counts its own NQ-A4060-G2 (4.0 A) plus the amp in its spare space. Real job now reads 8 A + 8 A = 16 A.
- 5 FIXED 337079c1: Incoming Cables counts U1H home runs, not loop segments: (2) U1H.
- 6 FIXED 337079c1: station zones print their own cable (U5), Max Allowed blank, Longest = longest station home run.
- 7 FIXED 337079c1: a V17 head adds DDU250, and NQ-T1100 when the job has stations, unless typed already.
- 8 FIXED 337079c1: "EDC" is a known maker, so LENSUPS1500 prints EDC and its part number.
- 9, 10 notes: left as they are (STN prefix is a Block choice per job).
