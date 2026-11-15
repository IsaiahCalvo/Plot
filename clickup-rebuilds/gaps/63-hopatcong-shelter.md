# Job 63: Hopatcong PD, Animal Shelter camera system (ClickUp 86aam6fnk)

- ClickUp: read only. The task holds one 8-page design for six Hopatcong sites (Modick Park, Animal Shelter, Skate Park/Hockey Rink, Senior Center, PD HQ) and a calculator per site. I rebuilt the Animal Shelter site (design pages 4 and 5) with its calculator. Originals in 63-hopatcong-pd/originals/: design.pdf, shelter-calculator.xlsm. The other sites can be later jobs from the same files.
- Job: jobs/Hopatcong Animal Shelter/ ("Hopatcong Animal Shelter, Video Surveillance.plt", "Hopatcong Animal Shelter Cameras.pdf"). Built Nov 14 on df9aae89.
- 17 pages on 11x17. `job check` passes 11/11. 9 Devices: 2 CM42 (inside), 1 CD53-E (between buildings), 3 CH52-E (2 on the maintenance garage, 1 on the driveway pole), 3 Viper radios (150-i11T on the shelter, 150-i31R at the garage and the pole).

## How it was built
1. Plans: design vector marks stripped (full-page redaction, images kept), the aerials rendered at 200 dpi: B01 Site Plan (whole site), B02 Animal Shelter and B03 Maintenance Garage enlarged. Scales guessed from vehicles and the shelter length, snapped to 1" = 80' and 1/16" = 1'-0". Field verify.
2. Spots and aims from the design's red markers and FOV diamonds; CH52-E heads 315/45/135/225.
3. Typicals: N1 CM42 surface ceiling, N2 CD53-E, R1 CH52-E corner + arm + pendant, R2 CH52-E pole + arm + pendant (both built from R12's spec with one mount part added), M1 point-to-point radio (a PTP Block added with `block add`).
4. Closets: Shelter (wall existing, EDC network, switch JL681A; rack, patch panel, PDU, UPS hidden), Garage and Driveway Pole (NetWaySP8WP each). BOM rows: PMK1, 50 ft conduit. Licenses 5 years.

## Plot vs the calculator
- Cameras, mounts (2 corner, 3 arm, 3 pendant, 1 pole), licenses (3 single, 3 four-sensor), JL681A, 2 NetWaySP8WP, radios: same.
- Plot adds a CJBOX for the CD53-E (calculator has none), 3 radio PoE injectors (the NetWays power the radios), 3 weatherproof boxes, surge protectors (5 DTK-MRJPOE plus 3 ETH-SP-G2), and by-others pipe masts, plywood and ground bars for each radio.
- An "existing rack (by others)" row prints for the shelter though there is no rack.

## Plot gaps and faults
Broken
1. Radio Typical M8 assumes a rooftop mast, plywood backboard, ground bar and its own PoE injector; a radio on a wall or pole fed by a NetWay still buys an injector and lists the by-others rows.
2. Double surge protection: NetWay surge DTK-MRJPOE per drop and ETH-SP-G2 per radio.
3. A closet with no rack still prints an "Existing Rack (by others)" BOM row; no `--rack none`.
4. `sheet scale --snap` reads the printed (11x17) scale; I first picked the Arch D scale and the plan grew 2.5x. The reply could warn when a snap grows the plan past the Viewport.

Missing
5. No PTP radio Block on a camera-only job (`block add` needed); radio maker prints TBD.
6. No pole-mount part for NetWay (PMK1) in the gear catalog; typed as a BOM row.
7. A second variant of a library camera Typical with one extra mount takes spec from + JSON edit + typical new --wiring; a "copy with an extra part" command would help.

## Fixed in Plot (Nov 14, PR #386)
- Gap 1: library M15, "Point-to-Point Radio, Wall or Pole, PoE from the Switch". It has only the radio on its bracket and one outdoor CAT6 (A7) to the switch's PoE port. No mast, plywood, ground bar, injector or surge protector, so gap 2's second surge protector goes too. It still draws its beam like M8. On this job: `typical new <job> --from-library M15`, then set the three radios to it.
- Left: 3 (`--rack none`), 4 (snap warning), 5 to 7.

## Fixed in Plot (Nov 14, PR #390)
- Gap 3: `closet wall <job> Shelter --rack none` (also "No rack" on the closet card). The switch, panels and UPS hang on the wall; no rack frame, cable manager or PDU is drawn or bought. Checked on a copy: the "Existing Rack (by others)" row is gone and G02 lists SW-Shelter to fit on the existing wall.
- Left: 4 (snap warning), 5 to 7.

## Re-check Nov 15 on lead 0aaea6f1 (rebuild thread)
Re-issued: 17 Pages, check passes.
- 3 still on this job: the Shelter's hidden rack still prints "Existing Rack (by others)". `closet wall --rack none` now exists and should clear it.
- 5 FIXED: a PTP Block is in every job.
- 1, 2, 4, 6, 7 not re-tested.
