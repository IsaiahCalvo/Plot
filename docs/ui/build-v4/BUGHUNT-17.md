# Bughunt 17: bughunt 16's left list, then a two-floor office with a garage and paging

Run 2026-10-07 on `claude/gallant-brahmagupta-12ilw6`. Part 1 acts on bughunt 16's "Left" list, each ruling made by Claude and dated in `docs/spec/v2/typicals-decisions.md` (Isaiah may overrule). Part 2 walks a new kind of job: a two-floor office with a server room, an elevator lobby, a parking garage with cameras, and paging.

How: `plot` (headless) built each job on a throwaway jobs root in the worktree (deleted after). The desk ran on the Vite dev server on 127.0.0.1 in Chromium at 1440 x 900 and 390 wide through Playwright (`scripts/bughunt-17-desk.mjs` and its steps file). The issued set was read page by page with `pdftotext`, and the riser, legend, H02, G01, K02, K03, L01 and V02 were drawn with `page render` and looked at.

- **Part 1 job**, bughunt 16's "Retail Store and Warehouse" rebuilt: MDF (120) tagged on B01, IDF 1 (111) on B02, a Verkada AC43 in the MDF, two dock doors, the A9 intercom at the back door, cameras.
- **Part 2 job**, "Two Floor Office", job 26-170. B01 the first floor: the MDF in Server Room 105 with ACP-1-01, the paging head end (PA, V17) and an amplifier (AMP, V18); doors 100 (Main Entry), 105 (Server Room, A7 mortise lock), 110 (Elevator Lobby); three CD53 domes in the elevator lobby; three ceiling speakers in zone "First Floor". B02 the second floor: IDF 1 in room 205, door 205 (A8, no REX) and door 210 (Elevator Lobby), two domes, two speakers in zone "Second Floor". B03 the parking garage: four CB53-E bullets on the walls and a CD63 at the ramp, with a home run to the MDF.
- **Out of scope:** the card reader in the elevator cab. Plot has no elevator Typical (a reader in a cab rides the elevator's traveling cable, by the elevator contractor). The lobby doors on each floor are ordinary A6 doors.

## Part 1: bughunt 16's left list

Tests: `test/bughunt-17.test.ts`, "left from bughunt 16" (4).

### L1. No Verkada roll-up door (Medium)
- Steps: a Verkada store (ACP-1-01 an AC43), two dock doors. Issue.
- Got (bughunt 16): on Galaxy's D2 the doors read "Two systems: ACP-1-01 is a Verkada panel, and 2 of its doors ... use Mercury Typicals", "No voltage: CR-1-02, CR-1-03", and tags CR-310-R0102.
- Now: EDC's library has D1, "Verkada Roll-Up Door, Card Reader, Overhead Contact, Door Operator", Galaxy D2's opening with the Verkada AD34 (L1 to the RS-485 block), the overhead contact on DPI (L3), the push button (by others) on REX1 (L2, Red and Black spare) and the operator's Open Input on the door relay's NO and COM (D1), the relay set to Dry. Source: Verkada's "Wire a Door to a Verkada Access Controller": "Dry: The access controller does not provide power to the locking hardware", and gates are wired dry. No new part number. `--typical D1` brings it in. No warnings; tags CR-D-01-02, DC-D-01-02, REX-D-01-02, OUT-D-01-02; `plot check` passes with no overlaps. H02's Lock Power reads "Door 2 relay (dry): door operator" (`presets/door-verkada-rollup.ts`, `typicals-builtin-verkada.ts BUILTIN_D1`, `panel-layout/draw-tables.ts`).
- Fixed in: d50d2de.

### L2. The riser's backbone count ran across the field trunk (Medium)
- Got: at IDF 1, "(1) A1, (2) L1, (2) L2 ... (1) E2" ran over the trunk into "A1,L2,L3,L4,E1,E2 (Typ.)".
- Now: the count breaks at its commas into lines that end before the closet's right trunk, stacked up from the stub, as the right feed's count does (`riser-draw-backbones.ts backboneCountLines`, the trunks handed in from `riser-draw-links.ts`).
- Fixed in: d50d2de.

### L3. The intercom's at-the-door cables still counted into IDF 1 (Low)
- Now: G03's Incoming Cables reads "(2) L2, (2) L3" (the dock doors'), and the riser's intercom branch reads "A1,L4,E1,E2 (Typ.)". A cable whose Typical homes it "To Video Intercom" leaves both (`door-ends.ts endsAtTheDoor`, `riser-model.ts`, `wall-fields/gear.ts`).
- Fixed in: d50d2de.

### L4. The MDF's Incoming Cables left out the backbone's door cables (Low)
- Now: G02 reads "Incoming Cables: (1) A1, (1) L; (2) L1, (2) L2, (2) L3, (2) D1, (1) L4, (1) E1, (1) E2 from IDF 1 (111)" (`riser-model.ts arrivingOver`, `gear.ts arriving`, `draw-wall.ts`).
- Fixed in: d50d2de.

### L5. No length for door cables from the warehouse to the MDF (Low)
- Now: a backbone takes a length in feet, on the closet pane's backbone row ("Feet", under To and the cables) or `plot riser backbone edit --from "IDF 1" --length 180`. The Cable Schedule adds it: CR-D-01-02 "Estimate: no route drawn, backbone to MDF", 290 ft. Without one, the blank-length Issue warning stays. A bad length is refused in plain words ("Type the length in feet, like 120."); blank clears it; sending the backbone to another closet clears it (`closets.ts Backbone.lengthFt`, `closet-backbone.ts`, `closet-parse.ts`, `route-estimate.ts backboneFeet`, `commands-riser.ts`, `closets-pane.ts`, `closets-bind.ts`).
- Desk: typed "abc" (refused, nothing saved), "180 ft" (saved 180), Ctrl+Z (cleared), Ctrl+Shift+Z (back), reload (the field reads 180), blank (cleared).
- Fixed in: d50d2de; the field got its own line in f670cae.

### L6. H02 had no row for the intercom's lock output (Low)
- Now: "Intercom IC-1-01 | 160 | Relay 1 | A9 (L01) | E1, E2, L4 | LPS1-1-01-PDB1 Output 1", on paper and in the Schedules pane's Termination grid (Position and Port locked) (`draw-tables.ts intercomRows`, `tables/termination.ts`).
- Fixed in: d50d2de.

### L7. Delayed egress lock and nurse call: not built
As told. Still waiting on Isaiah to name the products.

## Part 2: the two-floor office

Tests: `test/bughunt-17.test.ts`, "a two-floor office with a garage and paging" (4).

### 1. The paging head end read as a switch whose closet was deleted (Medium)
- Steps: PA (V17) and AMP (V18) in Server Room 105, MDF tagged on B01. `plot closet land-all`, Issue.
- Got: "Wrong closet: PA-1-01 is in no closet: its closet was deleted, but 1 cable still land on it." No closet was deleted: the AMP's CAT6 lands on the head end's own TL-SG1016PE, whose switch record sits in no closet by design.
- Now: that warning is for a Switch Device only (`links/check.ts switchesInNoCloset`). Ruling recorded.
- Fixed in: a7c96fc.

### 2. Zones named in words shared tags, and printed "First | Floor" (Medium)
- Steps: speakers in zones "First Floor" and "Second Floor", AMP-1-01's Zone "First Floor, Second Floor".
- Got: the Cable Schedule tagged SPK-2-01 ZN-01-01, the same as SPK-1-01 in the other zone, and SPK-1-02 ZN-01-02, the tag of the second floor's channel line; no "Two cables share tag" warning, since zone lines share tags on purpose. K02 printed Zone "First", Name "Floor"; the warning read "type its zone number" for a zone that has none. Zones keyed on the first word, so "First Floor" and "First Aid" were one zone.
- Now: a zone in words keys and prints by its whole words (Zone blank, Name "First Floor"), and takes its amplifier channel as its tag number: ZN-01-01 for every first-floor speaker and channel 1's line, ZN-01-02 upstairs. The feed warning says `type "First Floor" in an AMP's Zone field` (`systems/paging-zones.ts`, `paging-check.ts`, `paging-riser.ts`, `set-schedules/paging.ts`, `links/resolve.ts zoneAmp`).
- Fixed in: a7c96fc.

### 3. Upstairs speakers ended in the IDF, with no backbone (Medium)
- Got: SPK-2-01's line read Termination "AMP-1-01, Ch 2" but closet "IDF 1 (205)", 90 ft, no backbone leg, while G02 counted it into the MDF.
- Now: "MDF (105) | AMP-1-01, Ch 2 | Estimate: no route drawn, backbone to MDF | 105 ft" on G04 and K01 (`set-schedules/cable.ts landingClosetOf`).
- Fixed in: a7c96fc.

### 4. The head end's own amplifier could not feed a zone (Medium)
- Steps: delete the AMP; type "First Floor, Second Floor" in PA-1-01's Zone field. Issue.
- Got: "Feed Zone First Floor from an amplifier: type its zone number in an AMP's Zone field", though V17's detail (V02) draws its NQ-A4060-G2 with "To Zone 1" and "To Zone 2". He would have to add an AMP, and the Bill of Materials would buy a second amplifier.
- Now: a head end whose Typical carries an amplifier and whose Zone field lists zones feeds them channel by channel: speakers read "PA-1-01, Ch 2", the tags follow, K03 lists PA-1-01, no warning. A speaker whose Typical draws its amplifier as a far part is never an amplifier (`paging-zones.ts isAmplifier`).
- Fixed in: f670cae.

### 5. The backbone row was too narrow for the new length field (Low)
- Got (this hunt's own L5 field): "To M.." with the closet name cut off.
- Now: the length has its own line under To and the cables, "Feet", with the hint "From the plans" (`closets-pane.ts`).
- Fixed in: f670cae.

## Left, with a recommendation

1. **Asks for Isaiah: delayed egress lock and nurse call (gap).** Not built, as told. Recommend: when he names the products, bring each in with `plot-new-system`.
2. **A garage below grade has no floor (gap, Medium).** `plot sheet floor <job> B03 --floor 0` and `-1` say "Type a building floor of 1 or more", and "P1" is refused. Today the garage goes on floor 1 (its cameras tag C-1-xx beside the lobby's) or in its own building ("Parking Garage", floor 1, its cameras still homed to the MDF). Recommend: allow floors below grade, printed P1, P2 on tags (C-P1-01), the riser below the first floor, and 14 ft a floor on the backbone; a model change across tags, the riser and the schedules, so a slice of its own.
3. **The head end's channel line prints "Zone 1 Speakers" while an AMP feeds every zone (Low).** With PA-1-01's Zone blank and AMP-1-01 feeding both zones, the Cable Schedule still lists PA-1-01's U1 "ZN-01-01, Zone 1 Speakers (Type V11)", a run to nothing, and counts it in the U1 total. Recommend: a head end with a blank Zone field and an AMP on the job runs no U1 line.
4. **Two amplifiers numbered 1 share the first zone's tag (Low).** PA-1-01 and AMP-1-01 are both amplifier 1 by sequence, so their channel 1 lines both read ZN-01-01 when both feed zones. Recommend: number amplifiers across AMP and PA together, in tag order.
5. **The panel's network port is blank on the Patching Schedule (Low).** D01 lists ACP-1-01 with no switch or port, while G02's Terminations land it on SW-MDF and the riser draws its A1. Recommend: Land all gives each Verkada controller a port on its closet's switch, as it does a camera.
6. **The Legend names a dome by its model and a bullet by its kind (Low, look).** "Verkada CD53" beside "Bullet camera, exterior (CB53-E)", because the exterior symbol takes Plot's words. Recommend: "Verkada CB53-E, exterior". UI audit's to weigh.
7. **The riser's "Backbone:" words under a closet run across the backbone lane (Low, look).** IDF 1's "Backbone: (1) A1, port by owner IT; ... on to MDF (120)" crosses the lane's vertical line. UI audit's to weigh.
8. **A recessed dome in the garage reads Acoustical (Low).** The ramp's CD63 on N2 (ACC-MNT-REC-2) prints Ceiling Type Acoustical by UI audit 15's ruling; a garage deck is concrete. He types Concrete Slab. Recommend: leave the ruling; a garage plan is rare.
9. **Out of scope: the elevator cab reader.** Plot has no elevator Typical; a reader in the cab rides the elevator's traveling cable by the elevator contractor. Recommend: a Typical when EDC next quotes one, with the traveling cable "by others".

## Overlaps

- UI audit 18 and control sweep 4 ran beside this hunt. Shared files: none of theirs were edited. This hunt changed `links/check.ts` (the "is in no closet" check, bughunt 14's, not UI audit 18's wrong-closet home run warning) and left `issue-checks.ts` alone.

## Checked and fine

- **Bad input:** a project rename to "Two Floor Office: Phase 2" refused ("Project name can't use :. Windows refuses it in a name."); a drop at 999,999 refused; a floor of 0, -1 or "P1" refused in plain words; a backbone length "abc" refused on the desk and the command line, nothing saved.
- **Desk edits:** the backbone length typed, undone, redone, kept across a reload, then cleared by a blank. A zone typed "  second   FLOOR " joins "Second Floor".
- **Two PLTs in one folder:** every `plot` command asks which ("Office holds 2 PLTs. Name one: ..."); the desk header names the copy, as bughunt 13 made it.
- **Rename then reopen:** `plot job rename` renames the PLT and its Patching Schedule workbook; renamed back the same way.
- **Phone width:** B01, C01 and K02 at 390 px: no sideways scroll.
- **Pages:** A01, A02, A03, B01 to B03, C01, D01, G01 (two AC43s in order), G02, G03, G04, G05, H01, H02, I01, K01, K02, K03, L01 (A1, A2, A3), N01, O01 and V01 to V03 read right apart from the items above.

## Tests

- `npx tsc --noEmit`: clean.
- `npx vitest run --maxWorkers=1`: 353 files passed, 3 skipped; 3,784 tests passed, 3 skipped. The one failure, UI audit 15's plain camera check, came with UI audit 19's site cameras and was fixed on the branch by UI audit 19 (0192d09); it passes after the merge. `test/bughunt-17.test.ts`: 9. `test/ui-audit-11.test.ts` now expects the Sample School's intercom row after the panel's doors on the Termination grid.
- `npm run test:walk` (throwaway jobs root): 97 steps, 0 failures.
- `npm run site:build`: built (36 files, 13.60 MB).
- `npm run test:rebuild`: 23 of 23 pages match.
