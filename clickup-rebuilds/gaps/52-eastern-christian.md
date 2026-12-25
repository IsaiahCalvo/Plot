# Job 52: Eastern Christian School, church parking lot cameras (ClickUp 17tn9e9m06c)

- ClickUp: read only. Originals in 52-eastern-christian/originals/: layout.pdf (System Surveyor export on a Google aerial, John Melluso, Oct 12), calculator.xlsm (latest of three copies), sow.docx (the SOW has no text in it).
- Job: jobs/Eastern Christian Church Parking/ ("Eastern Christian School, Church Parking Lot Cameras.plt", "Eastern Christian Church Parking Cameras.pdf"). Built Nov 14 on 0f45956b.
- 10 pages on 11x17. `job check` passes 11/11. 4 Devices, 4 cable rows.
- The design (calculator): 2 CD63-E with L-bracket and square junction box, 5-year licenses, Viper 150-i11t + i11r, 1 Altronix NETWAY5BTWPX. The survey draws the radios as EnGenius EnStation6; the calculator buys Vipers, and I followed the calculator.

## How it was built
1. Plan: the aerial placed --fit, uncleaned. Working scale 7 px/ft off the parking stalls (18 ft stall length, my measure), printed NTS. Coverage shown.
2. Spots and aims from the export's vector icons and cones (work/spots.json): FCAM-001 320°, FCAM-002 59°, both beside the pole radio in the church lot; the school radio on the school's south wall at the drop-off.
3. Closets: school IDF (room field verify, wall existing, owner network and rack; no switch bought, the calculator has none) and a pole enclosure in the church lot, NetWay typed NETWAY5BTWPX.
4. Typicals: N1 CD63-E L-bracket with square junction box (library N18, JB row typed SJBOX), M1 point-to-point radio (PTP Block).
5. Cameras set to outdoor cable A7 by hand; licenses 5 years.

## Plot vs the design
- Same cameras, mounts, licenses, radios and NetWay.
- Plot adds 3 Ditek surge protectors in the pole enclosure; the design has none.
- Beyond the design: riser, system diagram, cable and patching schedules, enclosure page, details.

## Plot gaps and faults
Broken
1. `device aim --deg` turns the symbol only; the cone and the Camera Schedule's heading stay 0° until `device view --heading` (also on job 51, where every heading printed 0° until fixed).
2. An outdoor L-bracket camera (N18) defaults to indoor cable A1; the pole enclosure's camera runs and the radios get A7. Set by hand.
3. The Camera Schedule prints "Outdoor Wall", surface "Wall" for a camera on a light pole with an L-bracket.

Missing
4. No way to note that the survey's radio model (EnStation6) differs from the one bought; oldTag keeps the tag only.
5. Still open: no wireless link on the riser; M1 draws a roof mast and PoE injector, not a pole radio.

## Open (EDC's picks, logged, never asked)
- Working scale 7 px/ft; radio reach 230 ft (about 215 ft between them).
- Cameras on the light pole with L-brackets (the calculator buys no pole mount): field verify.
- Not judged in a separate look pass yet.
