# Job 175: Dover Public Schools, Sixth Grade Annex, wireless clocks (ClickUp 86afyha2q, KAL-790)

- Job: "Dover Annex/Dover 6th Grade Annex Clocks.plt". Built Nov 17 on f76b36e4 + this thread's fixes with `175-dover-clocks/work/build.sh <scratch dir>`, issued with `175-dover-clocks/ic.sh`. 8 Pages, 33 Devices (MC-1-01 the controller, CW-1-01 to CW-1-32). Typical check and job check pass.
- New kind: a whole new clock system with its master. Job 105 hung 10 battery clocks on an existing master with no plan; job 8's task names clocks, but its files hold none. This one is EDC's own clock layout: a Sapling master and 32 wireless clocks placed room by room on the architect's plan.
- Source: one EDC System Surveyor page, "PRELIMINARY - WIRELESS CLOCKS - Annex - Dover PS" (Rachel Bonnema, 3/9/2026), over the architect's site plan A-004 (USA Architects, 1/16" = 1'-0", issued for permit 11.20.2025). Legend under "Audio Visual": GEN "Sapling 16" Cl…" 32, ENCL "CONTROLLER" 1. One red callout: "Bell/Clock controller equipment to be housed in IT Area in Mechanical Room." No calc, no BOM, no scope, no cable runs. The ClickUp task is on hold ("Moving to Onhold until confirmation no changes are necessary").
- Originals (/mnt/project-files/clickup-rebuilds/175-dover-clocks/originals/): the clock layout, and the phones layout of the same task (32 phones, one controller; not built). Copy the clock layout to `<scratch>/orig/layout.pdf`.

Reading the source:
- Icons: baked into the plan picture (a 4968 x 3572 JPEG). Found by legend colour with job 163's `ssblob.py`: 32 GEN, 1 ENCL, matching the legend. EDC's tags (GEN-001 to GEN-027, GEN-029 to GEN-032 and GEN-038; no GEN-028) read by eye off an 8x render, kept as Old Tag; Plot's tags CW-1-01 to CW-1-32 follow EDC's order.
- Rooms: the architect's room names under the icons, read by eye. Where none is legible the Location says "Room" or "Office".
- Scale: the picture shows the architect's whole sheet in a frame 1234 x 887.5 pt. Its shape (1.39) fits a 30 x 42 sheet, so 41% of print size: `sheet plan --printed 1/16" --shrunk 41%`. Classrooms come out 27 to 28 ft wide, which fits. Cropped to the annex: 1" = 30'-0" on 11x17.

Counts against EDC's layout (EDC / Plot):
| Item | EDC | Plot |
| --- | --- | --- |
| Sapling 16 in wireless clock (SAL-4BS-16R-0) | 32 | 32 (Z2) |
| Controller | 1, "Bell/Clock controller" | 1 Sapling SMA 3000 wall master, 900 MHz, 4 relays (SMA-3S0-1004-1, Z1) |
| Wire guards | 0 | 0 |
| Repeaters | 0 | 0 (every clock within 150 ft of the mesh) |
| CAT 6 | none drawn | A1, 1 run, 10 ft, master to the district's switch (order 100 ft) |
| 120 VAC outlet | not shown | 1 duplex on the UPS, by others |
| Pages | 1 | 8: A01 to A03, B01, C01 riser, C02 system diagram, G01 schedules (Cable, BOM, Clock Schedule with Old Tags, Patching, wall), Z01 Z1 and Z2 details |

Gaps (cost, then the HAND line left in build.sh, then evidence):
1. FIXED (cost: high) The clock checker made a wire guard a must for any clock in a room named multipurpose ("Clocks (must fix): Put a wire guard on CW-1-08 in Multipurpose Room ... every gym clock needs one"). EDC's layout hangs two plain 16 in clocks there (GEN-008 at the south end, GEN-009 at the north end) and buys no guard, so the job could not pass without buying parts EDC never bought. Now a multipurpose room gets a note ("if the room is used as a gym, put a wire guard on it"); a gym, locker room or field house is still a must. Sources: this EDC layout; Sapling's Wire Guard sheet sells the guard for gyms. `systems/clock-check.ts`, `docs/reference/clock-design.md`. Test: rebuild-gaps-175 gap 1.
2. FIXED (cost: high) Every clock job with a master failed `job check`: the checker always adds "Clocks (note): Bells run from the paging schedule ...", and job check failed on every Issue warning, notes too. A school-system note is advice, so job check now lists it under `noted` and passes; a must-fix still fails. `agent/issue-warnings.ts`. Test: rebuild-gaps-175 gap 2.
3. OPEN (cost: medium) Bells. EDC calls the box a "Bell/Clock controller", so the master runs the bell schedule, but the page draws no relay run to the paging system (the task's paging layout is a separate preliminary, not read here). Plot's Z1 note and the checker's note both say bells run from the paging schedule, which nothing on this job says. Left as Plot prints it; needs the paging design, or a way to say "the master runs the bells" (Z8 is only the PCM2000 tie-in).
4. OPEN shared (cost: medium) The icons and tags of a raster System Surveyor layout are pixels: `device import --system-surveyor` reads only vector markers, so the spots come from job 163's `ssblob.py` and the tags and rooms from reading by eye (`work/spots.py`). Same hand work as jobs 159, 160, 163 and 165. Not fixed here: the import lives in `commands-device.ts`, which an open branch (kal-612-fixes-23) is changing today.
5. NOTE The sheet size behind `--shrunk 41%` is a guess from the frame's shape (30 x 42). A 24 x 36 sheet would make the classrooms 24 ft wide, too small.
6. NOTE C01 is titled "Network Riser" and shows only the master on the switch; the 32 wireless clocks appear on C02 (System Diagram, "Clocks, Typ. of 32"). clock-design.md 4b planned a clock riser with the radio link and clock counts. Fine for a one-closet job.
7. NOTE Z1's detail heads its backboard "MDF Backboard" though the closet is "IT Area"; and the Legend lists MDF, UPS, VLAN among abbreviations. Generic words, no harm.
8. NOTE EDC's faded icons and GEN labels still show under Plot's symbols in the plan picture. Plot's symbols sit on top, so it reads, but a cleaned picture would be tidier.
9. NOTE (design) Room names under GEN-005, GEN-027 and GEN-038 are not legible; GEN-005 sits by the mechanical room, where clock-design.md says no clock goes. Built where EDC drew them.
10. NOTE The master's CAT 6 is a 10 ft run but buys a 100 ft cut length, as every short A1 run does.
