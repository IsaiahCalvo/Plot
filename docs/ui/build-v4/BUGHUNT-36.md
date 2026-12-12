# Bughunt 36: bughunt 35's left items 1 to 3, then a campus job's closets moved between floors

Run 2026-10-14 on `claude/gallant-brahmagupta-12ilw6`. Part 1 acts on bughunt 35's "Left" list, items 1 (the Sample Schools no longer issue clean), 2 (a backbone cable with no typed length goes unmeasured on the Bill of Materials) and 3 (Show me on the "no closet has that name" warning does not pick the home run). Floor-change renumbering, blank note numbering, a no-maker door on a panel, D01's "Camera", the panic-bar exit, elevator Typicals, the stacked IDF and A1's fail-secure words were left alone. Part 2 takes a part earlier hunts touched least: a two-building campus job's riser and closet pages after moving a closet between floors (bughunts 14, 15 and 28 built campuses; none moved a closet to another floor and read the pages back). Each ruling is made by Claude, dated in `docs/spec/v2/typicals-decisions.md` ("Bughunt 36"), and Isaiah may overrule it.

How: the Sample School came from `scripts/bughunt-32-seed.ts` into a throwaway jobs root inside the worktree (deleted after). "Oak Campus" was built with `plot` alone: buildings Main (B01 floor 1, B02 floor 2) and Gym (B03), the demo plan on each, an MDF and IDF 1 in Main, an IDF 1 in the Gym, cameras and readers on each plan, Land all. IDF 1 of Main went from floor 2 to 1 and back, with undo and redo; the MDF went up to floor 2; the Gym's IDF went up a floor with no plan there, and was refused a move into Main (Main already has an IDF 1). Each step was read off `plot riser show`, `plot schedule show` (Patching, Cable), `plot job issue`, and C01 to C03, G01 to G04 through `plot page render`, read with `pdftotext` and against `riser.md` and `wall-layout.md`. The desk ran on the Vite dev server on 127.0.0.1 in Chromium at 1440 x 900 and 390 x 844 through Playwright (`scripts/bughunt-36-desk.mjs`, one step per run; bughunt 35's and 34's steps run there too).

Tests: `test/bughunt-36.test.ts` (6). Each fails before its fix and passes after, except "says nothing while each tag is on its closet's own plan", which guards against a false warning.

## Part 1: bughunt 35's left list

1. **Both Sample Schools warned that CR-1-02's reader cable ran about 270 ft on a 250 ft cable (Low). Fixed in the samples.** A drawn route could not fix it: the west exit is the length of the building from the MDF, and a route along the corridor runs longer than the estimate. So the samples land it on a nearer panel, as a drafter would: a second ACP, ACP-1-02, hangs in IDF 1 (room 110), and the west exit's reader is homed to IDF 1 like the rest of the wing (its contact already was). Plot lands each door on the nearest panel, so the IDF 110 door and the kitchen service door land on ACP-1-02 too; the kitchen door is homed to IDF 1 with them, so its cables run to the closet its panel hangs in. CR-D-01-02 now runs about 155 ft. Both samples issue clean, and `test/bughunt-1-left.test.ts` no longer allows the warning (`scripts/demo/make-site-jobs.ts`).
   - The pages that change, on purpose: C01 draws ACP-1-02 in IDF 1, with "To Card Readers (Typ. of 3)" beside each panel; H02 lists "ACP-1-01 in MDF (120), ACP-1-02 in IDF 1 (110)" and ACP-1-01's Termination Schedule holds D-1-03, D-1-04, the Main Entry and the intercom; G02 and G03 count the L cables in each closet. `test:rebuild` rebuilds the new sample 25 of 25.
   - Tests that hold Plot's panel mechanics to the old six-door panel (panel ports, board hide and add, History names, page hits, where-shown, the backbone leg on CR-1-06) build the sample through `test/sample-one-panel.ts`, which deletes ACP-1-02 and puts the two doors back on the MDF. `test/first-use-print.test.ts` now expects both panels' rooms.
2. **G06 counted a backbone cable with no typed length as unmeasured (Low). Fixed.** It now takes the leg Plot measures between the two closets for the door cables on that backbone, with slack, rounded the job's way: the Sample School's A1 reads "36 runs, 3,681 ft (1 on backbones)", where it read "36 runs, 35 measured: 3,533 ft". A typed length still wins; a backbone nothing measures stays unmeasured (`route-estimate.ts backboneCableFeet`, `bom.ts`).
3. **Show me on "a home run on B01 goes to "IDF 2"" opened B01 but picked nothing (Low). Fixed.** It now picks the home run, so the Pathway section with its To field ("IDF 2") is in the panel, at 1440 and at 390 (`print-ui.ts pickAttr`, `main.ts`).

## Part 2: a campus job's closets moved between floors

### Found and fixed

1. **A closet's tag on a plan of another floor measured its cables with no floor change, and printed the closet where it is not (Medium).** In Oak Campus, IDF 1 of Main had its tag on B02 (floor 2). Moving IDF 1 to floor 1 in the closet's fields left the tag on B02: the floor-2 cameras kept IDF 1 as their closet and measured to the tag, "Estimate: no route drawn, 115 ft", with no floor between, while the door cables on the same plan read "down 1 floor to MDF". B02 still printed "IDF 1 (105)" on the second-floor plan. The Gym's IDF tag could also be put on Main's plans with no word. Issue now warns, with Show me (it opens the plan and picks the tag, so it can be dragged or deleted): "B02 shows the tag for IDF 1 (105), Main, which is on Floor 1, not Floor 2. Cables on B02 measure to that tag, so their lengths leave out the run between floors. Move the tag onto a Floor 1 plan, or set IDF 1's floor to 2." For another building: "B01 shows the tag for IDF 1 (G10), Gym, which is in Gym, not Main. ... Move the tag onto a plan of Gym." A site plan, a pole or outdoor enclosure's tag, and a building left blank get no warning (`closet-tag-floor.ts`, `issue-checks.ts`, `print-ui.ts`).

### Tried and held up

- **Moving a closet between floors:** IDF 1 of Main from floor 2 to 1 sends the second floor's cameras to the MDF, and their ports go from SW-IDF 1 Main to SW-MDF ports 5 and 6; moving it back lands them on SW-IDF 1 Main ports 1 and 2 again. Undo and redo bring each state back whole.
- **The MDF up a floor:** the first floor's Devices go up to it, and C02 draws the MDF on the second floor with ACP-1-01 in it.
- **The riser pages:** C01 keeps each building's closets in its own box, with "(1) A1" and "(1) N1" on the backbones; C02 and C03 each name the other building's closet off the page ("To IDF 1 (G10), 1st Floor, Gym (See C03)"). Two closets named IDF 1 read apart everywhere: "IDF 1 (201), Main", "SW-IDF 1 Gym".
- **A name clash:** moving the Gym's IDF 1 into Main is refused: "Main already has a closet named IDF 1".
- **The desk:** the Issue dialog's new warning and both Show me's at 1440 x 900 and 390 x 844, with no sideways scroll and no console errors.

## Left, with a recommendation

1. **Each closet's wall layout draws its own "NVR-1" (Low).** Any closet whose cameras include a non-Verkada one gets an NVR, and all of them are tagged NVR-1, so Oak Campus prints NVR-1 on G02, G03 and G04. Recommend: one NVR in the MDF for the job's non-Verkada cameras, or number them per closet (NVR-1, NVR-2).
2. **At phone width, Show me left the File drawer open over the plan (Low).** The pick was made, but the drawer that opened Issue still covered the lower half. UI audit 39, merged at the end of this hunt, closes the drawer when Issue opens; checked again after the merge.
3. **A Gym door lands on the MDF's panel in Main (Low, already warned).** Issue says "Gym has no panel"; it is the check working. No change.
4. **Bughunt 35's other left items** (floor-change renumbering, blank note numbering, a no-maker door on a panel, D01's "Camera", the panic-bar exit, elevator Typicals, the stacked IDF, A1's fail-secure words): stand as they were.

## Overlaps

UI audit 38 and then UI audit 39 ran beside this hunt; audit 38 on the Stencil sheet on phones, category counts, History step names and the Issue dialog's group heading ("3 things to check"), and audit 39 on Issue from the phone's File drawer and its Page range. This hunt stayed out of their changes. Shared: `src/sheet/print-ui.ts` and `src/main.ts` (the audits renamed the group heading, closed the drawer and named the range; this hunt added the Show me picks) and `docs/spec/v2/typicals-decisions.md` (both sections appended); the merge kept both.

## Gates

Run on the branch with every fix and audit 38's merge, in the shared heavy slots:

- `npx tsc --noEmit`: clean.
- `npx vitest run --maxWorkers=1`: 428 files passed, 3 skipped; 4,293 tests passed, 3 skipped. Again after merging UI audit 39: 429 files, 4,301 tests passed, 3 skipped. Bughunt 35's tests passed when this hunt started; the run before the sample's tests moved to `test/sample-one-panel.ts` failed 26 tests in 10 files, all on the old one-panel sample.
- `npm run test:walk` (throwaway jobs root): 97 steps, 0 failures.
- `npm run test:rail`: passed at 1366 x 768, 33 states, none scrolls.
- `npm run test:rebuild`: 25 of 25 pages match. The first run with ACP-1-02 matched 22 of 25: the kitchen door was still homed to the MDF while it landed on IDF 1's panel, which the rebuild read differently on C01, G02 and G03; homing it to IDF 1 fixed both the sample and the match.
- `npm run site:build`: built (37 files, 13.87 MB).
