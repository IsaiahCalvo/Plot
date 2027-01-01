# Job 64: Hopatcong PD, Senior Center camera system (ClickUp 86aam6fnk, second site)

- Same task and design as job 63 (design page 7, "Senior Center"), with senior-calculator.xlsm in 63-hopatcong-pd/originals/. Work files in 63-hopatcong-pd/work/senior/.
- Job: jobs/Hopatcong Senior Center/ ("Hopatcong Senior Center, Video Surveillance.plt", "Hopatcong Senior Center Cameras.pdf"). Built Nov 14 on df9aae89.
- 14 pages on 11x17. `job check` passes 11/11. 12 Devices: 4 CM42 inside, 2 CH52-E and 2 CY53-E on the building corners, CH52-E on the dining structure beam, CD53-E on the dining structure, Viper 150-i11T on the center, 150-i31R at the dining structure.

## How it was built
1. Plans: the design's two aerials with vector marks stripped, B01 Senior Center Site Plan (1" = 60') and B02 Outdoor Dining Area (1" = 30'), scales guessed from cars and the tennis courts. The design has no interior plan, so the four CM42 sit inside the roof outline by their notes (recreation room, kitchen, lower level, foyer).
2. Typicals: R2 CH52-E corner + arm + pendant and R3 CY53-E corner + large arm + Y pendant (both from library specs plus one mount part), R1 CH52-E arm (beam), N1 CM42, N2 CD53-E, M1 radio.
3. Closets: Senior Center (existing wall, EDC JL681A, two ACC-POE-90W-E-NA injectors for the corner CH52-E), Dining Structure (NetWaySP8WP). Conduit as a BOM row. Licenses 5 years.

## Plot vs the design and calculator
- Cameras, licenses (5 single, 2 two-sensor, 3 four-sensor), corner mounts (4), Y pendants (2), injectors (2), JL681A: same.
- Calculator vs design conflict: the calculator's custom rows were copied from the Animal Shelter (2 receivers, 2 NetWays, PMK1); the design shows 1 transmitter, 1 receiver, 1 NetWay. I followed the design.
- The design asks for about 100 ft of conduit; the calculator buys 50 ft. I kept the calculator's row and noted the design's number in it.
- Plot buys 5 large arms and 3 pendant caps (beam camera on R1 gets an arm and pendant); the calculator buys 4 and 2.
- Plot caught a real design fault: 9 PoE drops (8 cameras + radio) on the 8-port JL681A. Issue warns "No such port". The design itself says "4 PoE 15 W + 5 PoE+ 30 W ports". A 10-port or larger switch is needed.

## Plot gaps and faults
1. Same as job 63 gaps 1 to 3 (radio Typical extras, double surge, "Existing Rack (by others)" with no rack).
2. Typing a gear model (ACC-POE-90W-E-NA) dropped the maker to TBD until --maker was given again.
3. `closet spot --label` replies with the label point as the action label ("21.382,15.168") instead of a description.
4. No beam-clamp mount option for a multisensor on a structure beam.

- Radio extras (job 63 gap 1): fixed in PR #386 by library M15 (wall or pole radio fed by the switch's PoE port, no mast, plywood, ground bar, injector or surge).

## Re-check Nov 15 on lead 0aaea6f1 (rebuild thread)
Re-issued: 14 Pages, check passes.
- NEW: issue warns "No such port: SW-Senior Center has 8 ports, but cable PTP-01-01 (A7) lands on port 9" (the radio's run on the 8-port JL681A).
- 2, 3, 4 not re-tested.

## Re-check answer Nov 15 (lead thread)
- "SW-Senior Center has 8 ports, but PTP-01-01 lands on port 9" is not a regression: it is the design fault this file already logs (8 cameras plus the radio on the 8-port JL681A). Give the closet a 10-port or larger switch (`gear set` sw1) and it clears.

## Re-check Nov 15 on lead 71c0401a

- Fixed in the design: `gear set ... sw1 --model plot` now picks a JL677A ("Switches 9 drops"). 14 Pages, check passes, no port warning.
