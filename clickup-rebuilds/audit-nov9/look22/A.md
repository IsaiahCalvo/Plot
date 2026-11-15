# Look pass 22, checker A: Hoboken Jackson St Pre-K (job 33) and Clifton Blue Academy (job 34)

Read-only pass. Nothing changed. Both PDFs have the same md5 after the pass as before.

| | Hoboken Jackson St Pre-K | Clifton Blue Academy |
|---|---|---|
| File judged | `Jackson Street Pre-K School.pdf`, 10 pages, md5 6569aec2... | `Clifton Blue Academy.pdf`, 17 pages, md5 a1e14de3... |
| Machine (`plot job check`, w33 at 24656241, run fresh) | PASS, 11 of 11 (links 32, cable rows 6, counts 6/6, tags 6) | PASS, 11 of 11 (links 278, cable rows 40, counts 40/40, tags 40) |
| Content against the originals | All 6 cameras right on spot, model and mount. One heading about 25 degrees off. BOM equals the estimate plus three rows the estimate does not have. | All 40 cameras right on spot, model, mount and new/reused cable. BOM equals the estimate line for line plus licences and cable. Two LPR cameras have no cone or heading. Closet tables count 18 of 40. |
| Looks beside SE-011 | B01 EQUAL, B02 WORSE. Set: WORSE, narrowly | B01 EQUAL, B02 WORSE, B03 WORSE. Set: WORSE |
| Final | **WORSE** (two job-side fixes from BETTER) | **WORSE** (one code-side and three job-side fixes from BETTER) |

Neither set is BETTER by eye yet. Hoboken B01 is the closest any plan Sheet in these passes has come on a new job: a true vector plan at full strength, right cones, clean tags. What stops it is listed Sheet by Sheet below.

---

## Job 33: Hoboken Jackson St Pre-K

### Content, camera by camera

Source: `camera-markup-layout.pdf` (two pages), `camera-elements.xlsx`, the estimate in `verkada-calc.xlsm`.

| Set tag | Old tag | Source spot | Set spot | Source heading | Set heading | Model | Mount | Result |
|---|---|---|---|---|---|---|---|---|
| C-1-01 | CAM-01 | Lobby 1 at Main Entry, on the Security Office wall | same | up and right | 55 | CD53 | circle junction box | right |
| C-1-02 | CAM-02 | north-west exit by the existing stair, Harrison St side | same (schedule calls it Conference 121) | up | 0 | CD53 | circle junction box | right |
| C-1-03 | CAM-03 | loading dock, east side by Stair A | same | up | 0 | CD53 | circle junction box | right |
| C-1-04 | CAM-04 | corridor outside MDF 132 | same | down | 180 | CD53 | circle junction box | right |
| C-1-05 | CAM-05 | loading dock, just below CAM-03 | same | left, a little up | 285 | CD53-E | L-bracket and square junction box | right |
| C-2-01 | CAM-06 | Level 2 Lobby #2, east side | south-east corner of the lobby | left, a little up (about 290) | 315 | CD53-E | L-bracket and square junction box | spot right; heading about 25 degrees too far north |

- Counts: 4 CD53 and 2 CD53-E on the legend, the Camera Schedule, the BOM and the system diagram. They agree with each other and with the markup legend.
- BOM against the estimate: cameras 4 and 2, circle box 4, L-bracket 2, square box 2, six CAT6 runs. All equal. Three rows are on the BOM and not on the estimate: LIC-CAM-3Y-CAP x6, the Panduit CPP24FMWBLY patch panel (printed "by others"), and the switch (printed "by District"). The switch and panel are fairly marked as not EDC's. The licence row has no such mark.
- Closet: MDF (MDF 132) is right, and its label sits where the District wrote "X MDF". G01 prints "Existing conditions, field verify" for a room that is new construction, and the page is three small tables at the top of an otherwise blank Arch D sheet.
- Cable Schedule: six rows, all to MDF 132. Level 1 rows say "Estimate: no route drawn". Lengths run from 25 ft (C-1-04, beside the MDF) to 210 ft, which is believable.
- Mount Height prints 9 ft and 8 ft. No source gives a height.
- The District's hand marks (door buzzer entry system at Main Entry and Lobby #2) are carried as Sheet notes 6 (B01) and 5 (B02). That is the right treatment.

### Looks, Sheet by Sheet

**B01 Level 1 Camera Plan: EQUAL.** Pictures: `img/A-hob-B01.jpg`, `A-hob-B01-dock.jpg`, `A-hob-B01-entry.jpg`, `A-hob-B01-mdf.jpg`.

What is as good as or better than SE-011: the architect's vector plan prints crisp at full strength, walls read at once, the cones are coloured by indoor and outdoor and point the right way, each tag is the standard three-part bubble, the notes are plain and true, scale bar and north arrow are Plot's own. The architect's title block, general notes and north arrow are cropped away cleanly.

What it lacks, exactly:

1. Home runs: none. Five cameras, one closet on the same floor, and no line joins them. SE-011 has none either, so this is not a loss against the benchmark, but it is the single thing that would put this Sheet ahead of it.
2. The plan is cut. The right edge slices through the building at about grid N and the bottom edge cuts Jackson Street and the entry ramp ("LIMIT OF WORK" is half cut). SE-011 shows the whole floor.
3. Key plan: none. With the plan cut on two sides, the reader cannot tell how much building lies outside.
4. Bubbles on names: C-1-01 sits on the architect's "MAIN ENTRY" label; C-1-04 sits on door tag 132A's area and the 90 MIN note; the "MDF (MDF 132)" label is a large box that covers plan tags S6a and A8.11 and lies across C-1-04's own cone.
5. Cones do not stop at walls. C-1-03's cone runs through the concrete wall into the Existing Transformer Vault and Stair A; C-1-02's cone runs out over Harrison Street through a concrete wall.
6. Line weight: the plan is not faded. All of the architect's dimension strings, wall-type diamonds, detail bubbles and keynotes print as dark as the walls, so the cameras (small symbols, about a tenth of an inch) have to be found by their bubbles. SE-011 fades the backdrop so the devices lead. Here the plan leads.

**B02 Level 2 Camera Plan: WORSE.** Pictures: `img/A-hob-B02.jpg`, `A-hob-B02-cam.jpg`, `A-hob-B02-run.jpg`, `A-hob-B02-notes.jpg`.

1. The Sheet notes sit in a white box that covers the top-right of the plan. The box edge cuts the grey slab and the Existing Residential Unit in a hard white rectangle, and the plan's right edge is cut at the same line all the way down.
2. The whole floor is the architect's grey "existing, not in contract" shading. One camera in the bottom corner of a full-sheet grey field reads as a parking plan with a mark on it. A crop to Lobby #2 with a key plan would serve the reader better than the whole deck.
3. The home run is a thin black line, the same weight and colour as the architect's own section line that crosses it. It leaves the camera, runs east, turns north and ends at a small "TO MDF" label in the middle of the Existing Corridor. It does not read as a cable. On Roosevelt B04 the same thing was navy and read well.
4. Bubble: C-2-01 covers "EXISTING CONCRETE COLS/OPEN WALKWAY" text and half hangs off the plan.
5. The cone is drawn 90 degrees wide and turned about 25 degrees too far north against the markup.
6. No key plan.

**Back pages.** C01 riser, C02 diagram, G02 schedules and O01 details are at the house standard. G01 is nearly an empty page (`img/A-hob-back.jpg`).

### Faults by owner

Job side:
- B02: notes box over the plan; plan cut at the right; whole grey deck shown for one camera.
- B01: plan crop cuts the building on the right and bottom.
- C-1-01, C-1-04 and C-2-01 bubbles and the MDF label sit on plan names.
- C-2-01 heading 315, markup about 290.
- No home runs drawn on B01 (the gap file says so; MDF and all five cameras are on this Sheet).
- Licence row x6 on the BOM, not on the estimate, with no "by others" mark.

Code side:
- Home run on B02 prints thin black, the same as plan linework. It needs the navy weight seen on Roosevelt.
- Cones do not clip at walls.
- A vector backdrop cannot be faded or thinned, so the plan outweighs the devices.
- G01 prints "Existing conditions" for a new room and leaves the page almost blank.
- Mount Height prints a figure when no source gives one.

### Fewest fixes to BETTER

1. Job: re-crop B02 to Lobby #2 and its route with the notes clear of the plan (or shrink the plan to leave a notes column), and re-crop B01 so the building is whole.
2. Job: draw the five Level 1 home runs to MDF 132 on B01, and move the three bubbles and the MDF label off the names.

With those two, B01 would beat SE-011 and B02 would reach EQUAL, and the set is BETTER. The navy home-run weight (code) would make it safe.

---

## Job 34: Clifton Blue Academy

### Content, camera by camera

Source: `camera-layout.pdf` (exterior page and interior page), `scope-of-work.pdf`, the estimate in `verkada-calc.xlsm`. Headings read from 500 dpi crops of the layouts, north up.

Exterior, 14:

| Old tag | Set tag | Scope model and mount | Set | Cable (scope) | Set cable | Source heading | Set heading | Result |
|---|---|---|---|---|---|---|---|---|
| ECAM-01 | C-1-01 | CD53-E, circle box | same, N2 | existing | A2 | south-west | 235 | right |
| ECAM-02 | C-1-02 | CD53-E, circle box | same, N2 | existing | A2 | south-west | 225 | right |
| ECAM-03 | C-1-03 | CD53-E, circle box | same, N2 | existing | A2 | south-west | 230 | right |
| ECAM-04 | C-1-04 | CB52-TE, square box | same, Q1 | new | A1 | south, a little east | blank | no cone, no heading |
| ECAM-05 | C-1-05 | CD53-E, L-bracket and square box | same, N1 | new | A1 | east-south-east | 120 | right |
| ECAM-06 | C-1-06 | CD53-E, circle box | same, N2 | existing | A2 | north | 0 | right |
| ECAM-07 | C-2-01 | CD53-E, L-bracket and square box | same, N1 | new | A1 | north | 0 | right |
| ECAM-08 | C-2-02 | CD43-E, circle box | same, N5 | new | A1 | east-north-east | 75 | right |
| ECAM-09 | C-1-07 | CD53-E, L-bracket and square box | same, N1 | existing | A2 | south-east | 135 | right |
| ECAM-10 | C-1-08 | CD53-E, L-bracket and square box | same, N1 | existing | A2 | north-west | 295 | right |
| ECAM-11 | C-1-09 | CD53-E, L-bracket and square box | same, N1 | existing | A2 | north-north-east | 60 | right (about 20 degrees east of the layout) |
| ECAM-12 | C-1-10 | CD53-E, circle box | same, N2 | existing | A2 | west-south-west | 230 | right |
| ECAM-13 | C-1-11 | CD53-E, L-bracket and square box | same, N1 | existing | A2 | south-west | 230 | right |
| ECAM-14 | C-1-12 | CB52-TE, square box | same, Q1 | new | A1 | south | blank | no cone, no heading |

Interior, 26: every one checked the same way.

- CD53 on circle box (N3): ICAM-01, 05, 06, 07, 08, 21, 22. All seven right.
- CD53-E in drop ceiling (N6): ICAM-20, set C-LL-01, Basement Hall. Right.
- CM42 on mini junction box (N4): ICAM-02, 03, 04, 09 to 19, 23 to 26. All eighteen right.
- New cable (A1): ICAM-02, 03, 05, 06, 07, 09, 11, 13, 15, 16, 17, 19, 20. Existing (A2): ICAM-01, 04, 08, 10, 12, 14, 18, 21 to 26. All 26 match the scope's two lists.
- Spots and headings: all 26 sit in the room the layout shows and point within about 25 degrees of the layout's cone. Location names are sensible ("Hall at Stair Down", "Apt. #1 Kitchen", "Elevator Lobby").

Counts and BOM:

- Legend, Camera Schedule, BOM and diagram all give CD53-E 12, CB52-TE 2, CD43-E 1, CD53 7, CM42 18. Total 40. Equal to the layouts and to the estimate.
- Mounts: circle 14, square 8, L-bracket 6, mini 18. Equal to the estimate, line for line. Switch JL809A#ABA x1 and one EDC-supplied 48-port patch panel: equal to the estimate (the scope text says two panels in one place and one in another; the estimate has one).
- On the BOM and not on the estimate: LIC-CAM-3Y-CAP x40, and cable A1 (18 runs, 1,066 ft).
- New runs: the set has 18. The scope's own lists give 18 (5 exterior, 13 interior) while its text says 23 (6 and 17). The set follows the lists, and note 5 on the plans says how A1 and A2 differ. A fair call; it should be raised with EDC.

Closet:

- MDF (IT Closet), First Floor, at the layout's NODE-001. Right place.
- G01 "Terminations" lists 18 devices on PP-1 and 18 on SW-MDF. The Cable Schedule and Patching Schedule land all 40 on SW-MDF ports 1 to 40. The 22 reused runs are missing from the closet tables, so the page understates the switch by more than half. The riser does say "(18) A1, (22) A2", which is right.
- G01 again prints "Existing conditions, field verify".
- Camera Schedule: the two CB52-TE rows print "No lens figures" across lens, angle, heading, purpose and reach.
- Floor is "Lower Level" on schedules and "Basement" on the Sheet title and the riser.

### Looks, Sheet by Sheet

**B01 Basement Camera Plan: EQUAL.** Pictures: `img/A-clf-B01.jpg`, `A-clf-B01-run.jpg`.

Seven cameras, clear bubbles, cones the right way, one home run from the one new cable, whole floor shown. It lacks:
1. Line weight: the plan prints as hairline light grey. Walls, door swings and dimension strings are all the same faint weight, fainter than the cone outlines. SE-011's backdrop is faded but its walls still read as walls. Here the cones and bubbles float on a ghost.
2. The plan fills about a third of the Sheet. More than half of an Arch D page is blank to the right and below. At 1/4 in. it would fill the page.
3. Home run: thin dark grey, same weight as a plan line, ending at "TO MDF" inside Bathroom 114. It reads only when zoomed.
4. Cones through walls: C-LL-05, 06 and 07 fan through the stair and elevator walls and pile up into a dark purple lens.
5. Bubble C-LL-07 covers "ELEVATOR".
6. No key plan (not needed here; whole floor shown).

**B02 First Floor Camera Plan: WORSE.** Pictures: `img/A-clf-B02.jpg`, `A-clf-B02-hall.jpg`, `A-clf-B02-nw.jpg`.

1. Twenty-two cones, each a 12 ft quarter circle, on a faint plan. The colour fills are the heaviest thing on the Sheet and the building is the lightest. In the centre hall five cones overlap into one dark patch (C-1-14, 15, 16, 20, 22 and C-1-06).
2. The architect's north arrow (a grey "N" in a circle below the porch) is left on the plan beside Plot's own north arrow.
3. Home runs: none, though nine new cables (A1) start on this floor and the MDF is on this floor. The Cable Schedule says "Estimate: no route drawn" for all 22 rows.
4. The two LPR cameras, C-1-04 and C-1-12, have no cone. The layout draws a clear cone for each toward the parking lot entrances, and that aim is the whole point of an LPR camera.
5. The MDF is a floating label in the lobby with no outline of the closet.
6. Cones run through walls (interior cones cross into the next room; exterior cones on the north wall run off toward the frame, and C-1-09's reaches the Sheet border).
7. Bubbles on names: C-1-01 on "BATHROOM 36 S.F.", C-1-13 on "FIRST FLOOR 3,479 S.F.", C-1-06 on "DN".
8. Same hairline plan as B01, and the same half-empty Sheet.

**B03 Second Floor Camera Plan: WORSE.** Pictures: `img/A-clf-B03.jpg`, `A-clf-B03-mid.jpg`.

1. Seven home runs, all thin dark grey, joining one vertical trunk that ends in a dot and "TO MDF" in a bedroom. They cross five cones and read as stray plan lines. One runs the full width of the plan from C-2-11.
2. Cones cover the room names: "EXST'G. APT. #2 678 S.F.", "SECOND FLOOR 3,307 S.F.", "EXST'G. WALKWAY TO REMAIN", "ATTIC ACCESS".
3. Bubbles on names: C-2-07 on "BATHROOM", C-2-05 on "BATHROOM", C-2-01 on "DECK TO REMAIN".
4. The architect's north arrow is left on, as on B02.
5. Hairline plan, half-empty Sheet.

**Back pages** (`img/A-clf-back.jpg`): riser, diagram, schedules and four pages of details are at the house standard and are the strongest part of this set. The Q1 detail's printed key still shows a surge suppressor where the junction box should be (gap file).

### Faults by owner

Job side:
- Architect's north arrow left on B02 and B03.
- No home runs on B02 for the nine new cables.
- Plans placed at 3/16 in. leave more than half of each Sheet blank.
- Bubbles on room names (list above); MDF label with no closet outline.
- No heading set for the two LPR cameras, so no cone.
- "Lower Level" and "Basement" both used.
- Licence row x40 not on the estimate.
- Scope text says 23 new runs and two patch panels; the set has 18 and one. Right by the lists and the estimate, but unraised.

Code side:
- Vector backdrop prints as hairline light grey; there is no control to give walls weight. This is the opposite of Hoboken, where the backdrop is too strong. Both come from the same missing control.
- Home runs print thin and dark; they need the navy weight.
- Cones do not clip at walls and stack to a dark patch where they overlap.
- Closet tables (G01 Terminations) leave out reused cables: 18 printed, 40 real.
- CB52-TE has no lens figures, so its schedule row is blank and no cone can be drawn.
- G01 says "Existing conditions"; Q1 key shows the wrong part.

### Fewest fixes to BETTER

1. Code: let a vector backdrop print with a set wall weight and grey level, so Clifton's walls read and Hoboken's notes recede. Without this no Clifton plan Sheet can pass SE-011.
2. Job: enlarge the three plans to fill the Sheet, crop off the architect's north arrow, and shorten or narrow the cones in the centre hall so they do not stack.
3. Job: draw the nine First Floor home runs, and give the two LPR cameras a heading.
4. Job: move the listed bubbles off the names.

The closet count (18 of 40) is a content fault that should be fixed before issue whatever the looks verdict.

---

## Both jobs beside the brief's list

| Thing | Hoboken B01 | Hoboken B02 | Clifton B01 | Clifton B02 | Clifton B03 |
|---|---|---|---|---|---|
| Plan line weight | too strong, not faded | grey slab | hairline, too faint | hairline | hairline |
| Cones | right way; through walls | 25 degrees off; 90 wide | right; stack | stack badly; 2 missing | cover names |
| Home runs | none | thin black, lost | one, thin | none | seven, thin, tangled |
| Key plan | none, and plan is cut | none, and plan is cut | not needed | not needed | not needed |
| Bubbles on names | 2 and the MDF label | 1 | 1 | 3 | 3 |
| Architect's leftover title or north | none | none | none | north arrow | north arrow |
| Verdict by eye | EQUAL | WORSE | EQUAL | WORSE | WORSE |
