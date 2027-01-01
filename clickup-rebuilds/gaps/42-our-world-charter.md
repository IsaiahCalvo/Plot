# Job 42: Our World Neighborhood Charter School, 78-15 Linden Blvd, PA design (ClickUp 17tn9e9vz5c)

- ClickUp: read only. The ask: "pre sales engineer to 1st mark up proposed PA speaker locations indoor and outdoor for budget proposal"; school under construction, no site visit yet. No EDC design exists, so this is a first design, not a rebuild. Originals in 42-our-world-charter/originals/ (plans.pdf: architect's vector 1st, 3rd, 4th floor plans, 1/8" = 1'-0"; pa-rfp.pdf: OWNCS PA RFP, Oct 16 2026). Not downloaded: the camera/access RFP.
- Job: jobs/Our World Charter/ ("Our World Neighborhood Charter School, 78-15 Linden Blvd.plt" and .pdf). Built Nov 14 on integration head 70c56c53.
- 19 pages on 11x17. `job check` passes 11/11. 61 Bogen Nyquist IP speakers + head end, 63 cable rows, all lengths measured.

## How it was built
1. Plans: the three vector pages with --printed 1/8", cropped to the building (B01 school part only: the west half of floor 1 is not school). Plot set B01 at 3/32", B02/B03 at 1/16".
2. Speakers: one IP ceiling speaker (Plot's V2, Nyquist NQ-S1810CT) per occupied room at its label (room labels and areas read from the plan text), two in the library, three in the cafeteria, corridor speakers about every 25 ft, four IP horns in the gym (V1, Algo 8186). Skipped WCs, storage, IT closets, stairs.
3. Zones: 1st Floor Rooms, Cafeteria, 3rd Floor Rooms, Gym, 4th Floor Rooms, Corridors (RFP section 7).
4. Head end: Nyquist (V3) in the 3rd floor IT closet (MDF); IDF 4 in the 4th floor IT closet. Floor 1 runs to the MDF through a drawn home run to the riser at Stair A. MDF switch swapped to a 48-port 600 W PoE switch (Plot's 370 W pick was over budget). Desk mic (local failover, RFP 5) as a BOM row.

## Plot gaps and faults
1. Mixed makers: Plot's IP horn Typical (Algo 8186) goes with a Nyquist head end and Nyquist ceiling speakers; nothing warns that the horn is a third-party SIP endpoint that Nyquist must license/support.
2. PoE: 61 IP speakers put 520 W on the MDF switch; Plot warns at 80% but has no "split to a second switch" or move-to-IDF help. Its first pick (370 W) was over budget outright.
3. No room-to-speaker helper: every room got its speaker by script from plan text (room label + "NNN SF"). A "one per room, more by area" command from plan text would do this job in one step.
4. Plan text room labels: many rooms carry their number and name on separate lines, some labels sit outside their room (1st floor offices 104-108 print below the outline), so text alone can't find the room center.
5. `sheet plan` on a PDF that prints 1/8" did not find the scale by itself (drawingScale null) until --printed was given.
6. No roof or cellar plans in the files, though the RFP covers both: no outdoor (roof recreation) or cellar speakers. Plot can't flag "area in scope, no Sheet".
7. RFP's two prices (Option A with cabling, Option B without): Plot can't show a cabling-by-others alternate on one set (it is one setting for the whole job).

## Open (EDC's picks, logged, never asked)
- Bogen Nyquist IP (Plot's default IP paging) for SIP paging from the Spectrum phones; speaker counts by rule of thumb, not by an acoustic tool (the RFP asks for calcs).
- Corridor spacing 25 ft; gym four IP horns; homing 1st and 3rd floors to the MDF.
- Not judged in a separate look pass.
