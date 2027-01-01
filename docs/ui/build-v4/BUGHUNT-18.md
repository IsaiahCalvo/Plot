# Bughunt 18: bughunt 17's left list, then a three-story K-12 addition

Run 2026-10-07 on `claude/gallant-brahmagupta-12ilw6`. Part 1 acts on bughunt 17's "Left" list, each ruling made by Claude and dated in `docs/spec/v2/typicals-decisions.md` (Isaiah may overrule). Part 2 walks a new kind of job: a three-story K-12 addition with a gym, a two-door vestibule, a bus loop with pole cameras, clocks and intercom paging.

How: `plot` (headless) built each job on a throwaway jobs root inside the worktree (deleted after). The desk ran on the Vite dev server on 127.0.0.1 in Chromium at 1440 x 900 and 390 wide through Playwright (`scripts/bughunt-18-desk.mjs` and its steps file). The issued set was read with `pdftotext` and the schedules with `plot schedule show`; C01, B01 and O01 were drawn with `page render` and looked at.

- **Part 1 jobs:** "Garage Test" (B01 floor 1 with the MDF; B02 "Parking Level P1" with IDF P1, two domes and a reader door; B03 "Parking Level P2" with a dome) and "Office" (bughunt 17's two-floor office: PA V17 and AMP V18 in the MDF, speakers in "First Floor" and "Second Floor", a Verkada ACP, a reader door, a dome in "Parking Garage").
- **Part 2 job:** "K-12 Addition", job 26-180. B01 first floor: the MDF (120) with ACP-1-01 (AC43), the paging head end PA-1-01 (V17), AMP-1-01 on zones "1 First Floor, 2 Gym" and AMP-1-02 on "3 Second Floor, 4 Third Floor", the master clock MC-1-01; the vestibule's outer door 100A is the main-entrance intercom (A9), its inner door 100B a reader door (A6); gym doors 130 (two readers); CD53 domes in the vestibule, gym and corridor; three V11 ceiling speakers (zone 1), two V3 horns in the gym (zone 2), a gym clock, a two-sided corridor clock. B02 and B03: IDF 2 (220) and IDF 3 (320), V14 classroom stations (zones 3 and 4), classroom clocks, a repeater, a stair door. B04 "Site Plan, Bus Loop": three CD63 pole domes on N12 and a CB53-E bullet at the entrance, homed to the MDF.

## Part 1: bughunt 17's left list

Tests: `test/bughunt-18.test.ts`, "floors below grade" (4) and "left from bughunt 17" (4).

### L1. No floor below grade (Medium)
- Steps: `plot sheet add Garage --section B --name "Parking Level P1" --floor P1`.
- Got (bughunt 17): "Type a building floor of 1 or more" for 0, -1 and "P1". A garage under the building went on floor 1 or in its own building.
- Now: P1 is the first level down, P2 the next, as Schneider's and AIA sets name parking levels. Every floor field (Add Sheet, the Sheet menu, the Sheet panel, Duplicate, the closet pane, the title bar) and `--floor` take "P1", "Level P1", "B1" or "-1", and refuse 0, "P0" and words in plain English ("Type a building floor of 1 or more, or P1 for the first level below grade"). Tags read C-P1-01, CR-P1-01; cable tags C-P1-01 and CR-D-P1-01 (they printed C-00-01 and CR-D--1-01); doors D-P1-01; rack RACK-P1-01. Schedules print P1 in the Floor column and "Level P1" over a group; the Bill of Materials reads "Level P2: 1, Level P1: 2, Floor 1: 1". The riser draws Level P2 under Level P1 under the 1st floor, with no "0th Floor" band (it drew one), and continuation notes skip floor 0. A backbone from P1 to floor 1 is one floor (14 ft). A tag typed as C-P1-07 numbers the next drop C-P1-08. Duplicating "First Floor Plan" to P1 titles it "Level P1 Plan". Plot holds P1 as -1, so an old PLT keeps every floor and tag (`floor-label.ts`, `device.ts`, `tag-counters.ts`, `schedule.ts`, `links/tag-number.ts`, `links/resolve.ts`, `set-schedules/table.ts`, `riser-words.ts`, `riser-model.ts`, `riser-draw*.ts`, `duplicate.ts`, `agent/args.ts` and the floor fields).
- Desk: Add Sheet with floor "0" said the hint and saved nothing; "p1" added the Sheet, the title bar read P1; undo, redo and a reload kept it. The Sheet panel's Floor field took "Level P2" (saved -2, shows P2), refused "abc" and "0" in red under the field, took "1" back. Typing "P3" then reloading before Enter saved nothing; Enter retagged B02's Devices SPK-P3-01, CW-P3-01 ...; Ctrl+Z put back SPK-2-01 ..., Ctrl+Shift+Z P3 again.
- Fixed in: ec9be51.

### L2. The head end's speaker line to nothing (Low)
- Got: PA-1-01 (Zone blank) printed "ZN-01-01, Zone 1 Speakers (Type V11)" while AMP-1-01 fed both zones, and counted in the U1 total.
- Now: a head end with its own amplifier and a blank Zone field runs no U1 line while an AMP feeds zones; the line comes back when the AMPs go (`paging-zones.ts isIdleHeadEnd`, `withAmpZoneLines`).
- Fixed in: 43c76ac.

### L3. A head end and an AMP both numbered 1 shared ZN-01-01 (Low)
- Steps: PA-1-01 Zone "First Floor", AMP-1-01 Zone "Second Floor".
- Now: zone tags number amplifiers across the job, AMPs and a zone-feeding head end together, by floor then tag: AMP-1-01's line and its speakers read ZN-01-01, PA-1-01's ZN-02-01. Two AMPs on two floors no longer share 01 either (`links/resolve.ts ampNumber`).
- Fixed in: 43c76ac.

### L4. The access panel had no port on the Patching Schedule (Low)
- Now: Land all gives each access panel homed to a closet a port on that closet's switch, after the field cables: D01 reads ACP-1-01 | SW-MDF | 3, the same order G02's Terminations draw. A panel with a port he typed keeps it; Land all run again says nothing waits. The Sample School builds the same way (`land-all.ts unlandedPanels`, `links/actions.ts landRuns panels`, `scripts/demo/make-site-jobs.ts`).
- Found on the way: the first try made a second "SW-MDF" when the closet had no switch yet (bughunt 16's test caught a Network Switch count of 3); the panel now lands on the switch the cables just made.
- Fixed in: 43c76ac, a259a0a.

### L5. A recessed garage dome read Acoustical (Low)
- Now: a camera whose location, room or plan title says garage, parking, car park or ramp reads Ceiling Type "Concrete Slab" where a tile mount's guess would read Acoustical; what he types or the Typical names still wins (`set-schedules/camera.ts inGarage`).
- Fixed in: 43c76ac.

### L6. The elevator cab reader: out of scope, as told.

## Part 2: the K-12 addition

Tests: `test/bughunt-18.test.ts`, "a three-story K-12 addition" (5).

### 1. Classroom stations hung on an amplifier channel (Medium)
- Steps: V14 classroom stations on floors 2 and 3 in zones "3 Second Floor" and "4 Third Floor", and AMP-1-02's Zone field "3 Second Floor, 4 Third Floor" (the way he types every other zone).
- Expected: an NQ-E7030 station runs at 25 V off its bridge port, as K04's Station Schedule already says ("Bridge 1, Port 1"); no amplifier channel feeds it.
- Got: G05 read "STN-02-01 | U5 | SPK-2-01 | MDF (120) | AMP-1-02, Ch 1"; K02 read zone 3 "Fed By AMP-1-02, Ch 1, 25 V" on a channel K03 calls "Bridged, 70 V"; no warning.
- Now: a station lands on its bridge port: "NQ-E7030 Bridge 1, Port 1", in the head end's closet, over the backbone ("Estimate: no route drawn, backbone to MDF"). A zone of stations only has no Fed By and no "Feed Zone 3 from an amplifier" warning; the AMP that lists it gets "Take Zone 3 Second Floor and Zone 4 Third Floor off AMP-1-02's Zone field: their classroom stations run from their NQ-E7030 bridge, not an amplifier channel." (`paging-zones.ts isStationSpeaker`, `paging-check.ts`, `set-schedules/paging.ts stationPorts`, `set-schedules/cable.ts`).
- Fixed in: a259a0a.

### 2. The riser drew an amplifier in each IDF (Medium)
- Got: C01 showed "(3) U5 -> AMP" inside IDF 2 and IDF 3, a box for gear that is not there; the backbone carried no U5.
- Now: "(3) U5 -> To NQ-E7030 (MDF)", and IDF 2's backbone reads "(1) A1, port by owner IT; (3) U5, (1) L on to MDF (120)" (`riser-model.ts stationBridgeHome`, `directRuns`, `onward`).
- Fixed in: a259a0a.

### 3. The gym horns' lines went to "Amplifier, 70 V Zone Output" (Low)
- Got: HRN-01-04 and HRN-01-05 (V3, zone "2 Gym") read To "Amplifier, 70 V Zone Output" while K02 put zone 2 on AMP-1-01, Ch 2. V1 and V2 share that home.
- Now: "AMP-1-01, Ch 2", as a V11 speaker reads (`set-schedules/cable.ts enclosureText`).
- Fixed in: a259a0a.

### 4. Nothing bought the station bridge (Medium)
- Got: six V14 stations, K04 numbers them on Bridge 1, the paging riser draws "NQ-E7030 station bridges (1)", but G07's Bill of Materials had no NQ-E7030.
- Now: Head End "Station Bridge | Nyquist Analog Station Bridge, 24 Stations, 120 W, 25 V | Bogen | NQ-E7030 | 1 | Bridge 1 with PA-1-01", one per bridge the Station Schedule numbers, 24 stations each (`set-schedules/bom.ts`).
- Fixed in: 6726e75.

### 5. The head end ran a cable from a LENS relay the job does not have (Low)
- Got: "PA-01-01 | U3 | PA-1-01 | From LENS Relay (Type V15)" on a job with no LENS, counted in the U3 total.
- Now: the head end's LENS input runs only when the job has a LENS Device (`paging-zones.ts lensLine`).
- Fixed in: 6726e75.

## Left, with a recommendation

1. **The vestibule has no interlock (gap, Medium).** Doors 100A and 100B print as two ordinary doors; nothing says one must be shut before the other opens. Verkada's "Set Up Access Control for a Man Trap" uses an AC42 and wires "the interior door's lock in series with the exterior door's contact switch". Recommend: bring in a man-trap Typical with `plot-new-system` (two doors on one AC42, each lock through the other door's second contact), and an I01 note naming the paired door.
2. **CW-2-1-01 reads like a clock on floor 2 (Low).** The two-sided clock's Series is "CW-2", so its tag on floor 1 is CW-2-1-01 beside the classroom clock CW-2-01 on floor 2, against the Legend's "YY refers to the floor number". Recommend: give new jobs a one-word prefix for it (CWD), old jobs keep theirs.
3. **Three 10U cabinets for one head end and two amplifiers (Low).** G07 buys MA-EWR-10-17SD three times (V17 and each V18), while V17's cabinet draws "Space for a Second Amplifier". Recommend: an AMP in the head end's closet rides in its cabinet, up to the space it has.
4. **An unused N15 comes in with the CD63 (Low).** Dropping CD63s with `--typical N12` still brings the Block's default N15 into the job; Issue's "N Typicals skip numbers: N12, N14, N15" counts it. Recommend: a drop with its own Typical brings in only that one.
5. **Out of scope: the elevator cab reader**, as told.

## Overlaps

- UI audit 19 and control sweep 4 ran beside this hunt. Their items (the Legend's camera names, the riser's "Backbone:" words, sample site cameras, dead controls) were left alone. Shared files: `scripts/demo/make-site-jobs.ts` (the sample's panels take their switch port, two lines at the end of `landOnSwitches`), `src/sheet/sheet-menu.ts` (merged with control sweep 4's fixed-Sheet note; the floor field became text), `riser-model.ts` and `riser-draw-*.ts` (floor and station lines only).
- `test/bughunt-2-left.test.ts` now expects one U1 fewer in the MDF: the head end with a blank Zone field runs no line of its own once the AMP feeds the zones (L2). `test/duplicate.test.ts` refuses -12, not -2, which is now P2.

## Checked and fine

- **Bad input:** floor 0, "P0", "abc" and "1.5" refused on the command line, in Add Sheet and in the Sheet panel, nothing saved; a closet floor "abc" refused; a project renamed "K-12: Phase 2" refused (":"), "  " refused (empty), the copy renamed to the other PLT's name refused, also in other capitals.
- **Two PLTs in one folder:** every `plot` command asks which ("K12 holds 2 PLTs. Name one: ...").
- **Rename then reopen:** `plot job rename` renamed the PLT and its Patching Schedule workbook to "K-12 Addition Phase 2" and back.
- **Refresh mid-edit:** a floor typed and not entered is gone after a reload; the field reads the saved floor.
- **Undo and redo:** Add Sheet below grade, the Sheet panel's floor change (B02's eight Devices retag to P3 and back), the CLI's zone edits.
- **Phone width:** B01, B02, B04, C01, K02 and K04 at 390 px: no sideways scroll.
- **Pages:** A01 to A03, B01 to B04, C01, D01, G01 to G08, H01, H02, I01, K01 to K05, L01, N01, O01, V01 to V04 and Z01 to Z03 read right apart from the items above. The vestibule's outer door prints as the intercom door (A9) and its inner door as a reader door (A6); the bus loop's pole domes carry outdoor CAT6 (A7) to the MDF.

## Tests

- `npx tsc --noEmit`: clean.
- `npx vitest run --maxWorkers=1`: 355 files, 3,801 passed, 3 skipped; two failed and were fixed or cleared: `bughunt-2-left` (the expectation above) and `viewport-mode` (a 60 s browser timeout with other helpers' runs on the machine; it passes alone). `test/bughunt-18.test.ts`: 13.
- `npm run test:walk` (throwaway jobs root): 97 steps, 0 failures (the first try crashed Chromium while the machine ran other helpers' browsers; it passed on the rerun).
- `npm run site:build`: built (36 files, 13.60 MB).
- `npm run test:rebuild`: 23 of 23 pages match.
