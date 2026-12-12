# Job 51: Township of Wyckoff, Community Park cameras (ClickUp 17tn9e9exvh)

- ClickUp: read only. Originals in 51-wyckoff-park/originals/: layout.pdf (System Surveyor export on a Google aerial), calculator.xlsm.
- Job: jobs/Wyckoff Community Park/ ("Township of Wyckoff, Community Park Cameras.plt", "Wyckoff Community Park Cameras.pdf"). Built Nov 14 on 0f45956b.
- 13 pages on 11x17. `job check` passes 11/11. 8 Devices, 8 cable rows.
- The design (calculator): 3 CD63-E (1 L-bracket, 2 pole mounts, 3 CJBOX), 1 CD43-E, 1 CH63-E (pendant cap, large arm), 5-year licenses, a Viper 150 link (i11t at the building, i12rp repeater in the lot, i11r at the west lot), 2 Altronix NETWAY5BTWPX with PMK2, 8 BTL125, 2 BL3KSP, 5 WG1, an Aruba 1960 PoE switch.

## How it was built
1. Plan: the aerial JPEG placed --fit, uncleaned (no survey marks on the picture). Working scale 5 px/ft off the softball infields (my measure), printed NTS. Coverage layer shown.
2. Spots from the export's vector icons (work/spots.json). The survey labels FCAM-003 as a second "i12rp"; it is the camera on the repeater pole (my read).
3. Closets: IDF in the park building (room field verify, wall existing, owner rack; the switch retyped to the Aruba 1960-16G-P, by EDC). Two pole enclosures (`--kind pole --backbone none`, building "Park Building" so one riser), each NetWay typed NETWAY5BTWPX.
4. Typicals: N1 CD63-E pole (library N12), N3 CD63-E L-bracket with CJBOX, N2 CD43-E L-bracket with CJBOX, R1 CH63-E pendant cap on large arm, M1 point-to-point radio (PTP Block, equipment figure).
5. Mount picks: FCAM-001 on a light pole by the building (one of the two pole mounts), FCAM-002 L-bracket on the building, FCAM-004 (CD43-E) on the building wall.
6. Radios: i11t and i11r aimed at the repeater, reach 450 ft (building to repeater ~250 ft, west lot to repeater ~325 ft). Repeater's one beam set west.
7. BOM rows for PMK2 x2, BTL125 x8, BL3KSP x2, WG1 x5. Licenses 5 years.

## Plot vs the design
- Cameras, licenses, radios, NetWays, Aruba switch: same counts.
- Pole cameras: the design buys CJBOX + pole mount; Plot's pole Typical draws pendant cap + arm + pole mount, so it buys 2 pendant caps and 2 arms the design does not, and 2 CJBOX (on the L-bracket types) to the design's 3.
- CD43-E: the design buys no mount; Plot buys an L-bracket and a CJBOX for it (my pick).
- Plot adds 4 Ditek surge protectors in the pole enclosures and 1 on N1 at the building; the design has none.
- Beyond the design: riser, system diagram, cable and patching schedules, enclosure pages, details.

## Plot gaps and faults
(Also: every camera heading printed 0° until `device view --heading`; fixed on the job. Building cameras were A1, now A7.)
Broken
1. `typical edit --patch` with a `wiring` key replies ok and changes nothing; with a part row missing `maker` it crashes ("reading 'trim'"). So a library mount can't be redrawn (pendant + arm to CJBOX).
2. The riser draws the IDF switch "SW (by others)" after `gear set IDF sw1 --model 1960-16G-P --by edc`; the BOM buys it.
3. A pole closet with no building gets its own "Video Riser, Main Building" page; setting `--building` fixed it.

Missing
4. `typical swap-part --part` knows 8 library parts, no Verkada mounts (CJBOX, pole mount); `--from` takes library Typicals only, not the job's own (N3).
5. A dual-radio repeater (Viper i12rp) has one beam; it links two ends.
6. `gear add` takes catalog boxes only (no typed part) and refuses until the closet has drops ("no rack"); SW24M brings a Meraki MS130.
7. NetWay batteries, battery leads, glands and the PMK2 are BOM rows; a typed NETWAY5BTWPX loses the "with PMK2" of Plot's default.
8. Still open from job 44: no wireless link on the riser; M1 draws a roof mast and PoE injector, not a pole radio on the enclosure's PoE.

Fixed since job 44
- `gear set` on a pole enclosure now changes the NetWay model and the BOM follows.

## Open (EDC's picks, logged, never asked)
- Working scale 5 px/ft; lengths are estimates.
- Which camera is on the second pole (FCAM-001 by the building), CD43-E mount, CH63-E head aims (330/30/90/150).
- Not judged in a separate look pass yet.
