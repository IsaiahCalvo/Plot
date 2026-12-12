# Job 57: Borough of West Milford, Bubbling Springs Park cameras (ClickUp 86abama5y)

- ClickUp: read only. Originals in 57-west-milford-park/originals/: layout.pdf and layout-notes.pdf (System Surveyor exports, Item 01 and 02: one 14833 x 12104 aerial JPEG with markers, cones and notes flattened in, no vector icons), calculator.xlsm (Item 04, Verkada calculator 3.7). SOW not downloaded.
- Job: jobs/West Milford Park/ ("Borough of West Milford, Bubbling Springs Park Cameras.plt", "West Milford Park Cameras.pdf"). Built Nov 14 on 0f45956b.
- 13 pages on 11x17. `job check` passes 11/11. 11 Devices, 8 cable rows (CAT6 A7, 670 ft).
- The design: 2 CD63-E on the lifeguard building's front wall (arm, pendant cap, square junction box), 3 CH52-E on poles (large arm, pendant cap, pole mount, 60 W injector), 2 CB52-E on a new entrance pole (pole mount, junction box, PoE+ injector; CAM-01 is the plate camera), 2 GC31-E cellular gateways with 90 W outdoor injectors and 5-year licenses (entrance pole, new storage shed pole; customer SIM), 2 Viper 150 links (i11T on the building, i11R on two existing poles), 2 NetWaySP4BTWPX with PMK2 and 4 IM-1250F1, owner PoE+ switch at NODE-01.

## How it was built
1. Plan: the no-notes export's JPEG, downsized to 5000 px, cropped to the park, placed --fit. The old survey cones and pole marks stay in the picture (flattened; no clean way to take them off an aerial). Working scale 0.72 ft per render px off the parking stalls and the note "275 ft to the end of the lot", printed NTS.
2. Spots by eye from the render (no vectors to read). Headings: CD63-E 200° and 150° over the lot, CB52-E 225° (plate, entrance drive) and 305°, CH52-E heads even.
3. Closets: IDF in the Lifeguard Building (room field verify, wall existing, owner network and rack), two pole enclosures on the existing poles (`--kind pole --backbone none`, building Lifeguard Building), NetWay typed NetWaySP4BTWPX.
4. Cellular poles (CAM-01, 02, 07): `--closet none --reach cell --cable none`; GC31-E, its licenses and injectors as BOM rows.
5. Typicals: N1 = library N20 (arm + pendant cap) retyped CD63-E with an SJBOX row, drawn camera swapped from N18; R1 = R12 with a pole mount row; Q1 bullet retyped CB52-E with pole mount and SJBOX rows; M1 point-to-point radio (PTP Block, library M8).
6. BOM rows: GC31-E x2, LIC-GC-5Y-CAP x2, ACC-POE-90W-E-NA x2, INJ-POE-PLUS x2, ACC-POE-60W x3, PMK2 x2, IM-1250F1 x4, Ply Gem blocks x2, EDC back plates x2. Licenses 5 years.

## Plot vs the design
- Cameras, mounts, camera and multisensor licenses, radios, NetWays: same counts.
- Plot adds 2 Ditek MRJPOES on the bullets and 4 DTK-MRJPOE in the enclosures; the design has none.
- M1 buys 4 "PoE injector per the radio's maker" (TBD) and lists a roof mast, plywood and ground bar (by others) per radio; the radios sit on a wall and on poles fed by the NetWay.
- Calculator: 13 CAT6 runs and 6 radios; the layout shows 4 radios and Plot draws 8 runs (cell poles have none).

## Plot gaps and faults
Broken
1. Video Riser (C01): the third enclosure runs into the title block, its label cut ("Parking Lot Pole (Existing Pole near the Parkin"). Shortened the room names to fit.
2. Q1 retyped CB52-E still draws CB53-E (warning every issue) and the CB52-E draws no cone: same as job 53, gaps 1 to 3.
3. `typical edit --subtitle` replaces the whole title after "Detail:", so "Wall Arm" alone read "Camera Type N20 Detail: Wall Arm"; the full title had to be typed.

Missing
4. No way to take survey marks off a flattened aerial (job 41 gap 5, worse on a photo: whitening colors wipes grass and roofs).
5. Cellular cameras are on no riser or system diagram: three cameras and two gateways show only on the plan and the BOM (job 55 gap 1). No GC31 part or Typical.
6. No wireless link on the riser: the two Viper links draw as nothing between IDF and poles (job 51 gap 8).
7. Point-to-point Typical is a roof-mast radio only (M8): no pole or wall radio fed from a NetWay port.
8. NetWay batteries, PMK2 and injectors are still BOM rows.

## Open (EDC's picks, logged, never asked)
- Spots by eye; scale ± (NTS); CAM-03 on the parking-lot pole (notes say "multisensor camera (CAM-03)").
- Followed the calculator's 4 radios as drawn (2 links), not its 6-radio labor line.
- Not judged in a separate look pass yet.
