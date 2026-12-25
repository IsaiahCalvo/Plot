# Bughunt 26: bughunt 25's left list, then a three-storey office with a riser

Run 2026-10-14 on `claude/gallant-brahmagupta-12ilw6`. Part 1 acts on bughunt 25's "Left" list. Part 2 builds a kind of job the last hunts did not: three floors with closets stacked on a riser, an elevator with a cab camera and a cab card reader, two cameras on one light pole, and a suite door on a mag lock with request-to-exit. It issues the set and reads every page against the Schneider guide (`docs/design/schneider-guide/`). Each ruling is made by Claude, dated in `docs/spec/v2/typicals-decisions.md` ("Bughunt 26"), and Isaiah may overrule it.

How: `plot` (headless) built the job on a throwaway jobs root inside the worktree (deleted after). The desk ran on the Vite dev server on 127.0.0.1 in Chromium at 1440 x 900 and 390 x 844 through Playwright (`scripts/bughunt-26-desk.mjs`, one step per run). The issued set (21 pages) was read with `pdftotext` and every page drawn with `pdftoppm` and looked at; C01, D01, G02, H02, L01 and O01 up close.

Tests: `test/bughunt-26.test.ts` (7). Each fails before its fix and passes after.

## Part 1: bughunt 25's left list

1. **Two library Typicals were N1 (Medium). Fixed.** The stock camera's Axis mini-dome (`lib-camera-n1`) is now N2 in the library; the Verkada CD43 dome keeps N1. A job with both keeps each library number, so nothing lands on N13 and O01's "NetWay pole switch (N13)" names the right Typical (`typicals-builtin.ts`). N2, not a number past N15, keeps the Sample School's printed codes unchanged (its Renumber still makes the mini-dome N1). Eight test files that pinned the stock camera's N1 now read N2, and `docs/agents/plot-for-agents.md` and the `plot` skill say so. The 25 rebuild pages: see Gates.
2. **"c 1 05" runs Circle.** Left alone, as ruled.
3. **An empty plan Sheet issued with no word (Low). Fixed.** Issue now says "B04 is empty, so it prints a blank page. Place a floor plan on B04, or take it out of the set.", with Show me (`issue-checks.ts`). A plan Sheet with only words on it is left alone. Checked on the desk.
4. **An Existing Device kept its switch port (Low). Fixed.** Marking a Device Existing or Remove frees its switch and patch-panel ports in the same step, so the next camera takes the port and D01 has no gap (`land-all.ts freeRetired`, run in the model's links step). Ctrl Z gives the port back; Ctrl Shift Z frees it again (checked on the desk). A switch or panel marked Existing keeps its ports.
5. **C01's patch panel count left out intercoms (Low). Fixed.** The count takes in the network cable of a door-side Device that lands on the closet switch: North Wing's MDF reads "(4) A1" and its IDF "(2) A7, (8) A1" (`riser-model.ts patchedRight`, `riser-draw-links.ts`).
6. **Mezzanine below grade.** Left alone, as asked.

## Part 2: Harbor Point Offices

Job "Harbor Point Offices" (`scripts/bughunt-26-job.ts`, plan from `scripts/bughunt-26-plan.mjs`, a page per floor, "Not a real building" on it): three floors at 1/8" = 1'-0"; MDF 110, IDF 210 and IDF 310 stacked in the core; doors 100 (lobby), 104 (suite, Type B5: Verkada door, mag lock, REX motion sensor and push button), 206 and 305 on Type A6, and a cab reader E1 in Elevator 1, all on ACP-1-01 in the MDF (AC42 first, then AC62); two corridor domes a floor, a CD43 in the elevator cab, two CD53s on the lot's light pole on N12; two WAPs a floor.

### Found and fixed

1. **Search's "Add a Sheet" made the new plan floor 1 (Medium).** On a three-floor job, Search and the phone bar's Add a Sheet made B04 on floor 1 (the tab's + card said 4), so its Devices would take floor-1 tags and home to the MDF. Now both take the floor one above the Section's highest (`main.ts addSheet` uses `nextFloor`). Checked on the desk before and after.
2. **D01 named the pole cameras by their Block (Low).** Two Verkada CD53s on the pole Typical N12 printed "Verkada CD53" on D01 while N01, the Legend and the Bill of Materials say CD63-E. A blank Description now prints the Typical's camera model when the Block's name starts with its maker (`patching.ts paperName`). The stock camera still reads "Camera".
3. **H02 left a door type out with no word (Low).** With five doors on an AC62, the Termination Schedule and Power Budget leave room for one Typical Terminations block; B5's (the mag lock door) was dropped silently. It is now named where it would go: "Door Type B5 (104) has no room here. The Access Control Point Schedule lists its terminations." (`panel-layout/pages.ts`). I01 does list door 104's terminations.

### Tried and held up

- **Issue's list:** five doors on one AC42 say "No port" for 305 and "Overload" on the AUX output, with what to do; setting the AC62 lands 305 by itself.
- **The riser (C01):** three floors stacked from the top, each IDF's backbone "(1) A1, port by owner IT; (1) L on to MDF (110)", the door cables on the right trunk, the pole cameras "(Typ. of 2): C-1-04, C-1-05" on A7.
- **Wall layouts (G02 to G04):** the MDF's incoming list counts "(5) A1, (2) A7, (1) D1, (1) E1, (3) L; (1) L from IDF 1 (210); (1) L from IDF 2 (310)"; the racks, power and terminations add up.
- **L01:** A6 and B5 side by side; B5 draws the mag lock at the head, the push button at 42" on the exit side, and its fire alarm words (fail-safe, free both ways).
- **Move between floors:** Move to Sheet B02 on the elevator camera keeps its floor-1 tag and closet, and its toast offers Renumber now, as ruled; Renumber makes it C-2-03 on SW-IDF 1 port 5. Two Ctrl Z put it back on B01, port 3. `plot device move --sheet` and `plot device renumber` do the same.
- **Undo and redo, save, rename, reopen:** a camera marked Existing, undone and redone, holds its port each way on disk. Renaming from Search renames the PLT and the Patching Schedule xlsx; a reload reopens it. `plot job rename` refuses "/" and a blank name.
- **Phone width (390 x 844):** A01, B01, B03, C01, D01, G02, H02, L01 and O01 with no sideways scroll; the pole camera found by Search with its card; the Issue dialog whole.

## Left, with a recommendation

1. **An elevator cab reader and camera get door and ceiling Typicals (Medium).** E1 in the cab takes A6: the BOM buys an electric strike, a door contact and a REX sensor for a cab, and I01 calls it Fail Secure. The cab camera takes N1, "Recessed, Acoustical" and A1 to the MDF, with no travel cable. The cab reader was ruled out of scope on 2026-10-07. Recommend: ship EDC_O1 (Verkada split camera in the cab, already in the catalog) and an elevator reader Typical whose cables go "To Elevator Travel Cable" and whose lock is the elevator controller's (by others), when Isaiah wants elevators.
2. **Two cameras on one pole each get their own NEMA box (Low).** N12 is one camera per pole, so the BOM lists two weatherproof boxes (by others) and two surge protectors for the one pole. The surge protectors are right; one box would do. Recommend: leave it until a job puts several cameras on one pole often; then let N12 share its pole's box.
3. **H02 has room for one door type's terminations at five doors (Low).** Now named, not drawn. Recommend: give Typical Terminations a second column or a continuation page when a panel has more door types than fit.
4. **A stacked IDF's cables to the MDF draw straight to the MDF (Low).** IDF 2's door cable rides "on to MDF" past IDF 1 on C01 and G03 lists only IDF 1's own. Fine on paper; recommend no change unless Isaiah wants pass-through cables listed at each closet they cross.

## Overlaps

Other helpers ran beside this hunt. Shared: `docs/spec/v2/typicals-decisions.md` (appended). The N2 change moved eight older test files' pins from N1 to N2.

## Gates

Run on the branch with every fix, in the shared heavy slots:

- `npx tsc --noEmit`: clean.
- `npx vitest run --maxWorkers=1`: 404 files, 4,131 passed, 3 skipped, none failed. `test/bughunt-26.test.ts` (7) passes. The first full run caught three older tests pinned to what this hunt changed on purpose (an empty B01 now warns, the mini-dome is N2, the Sample School MDF's patch panel reads "(22) A1" with its intercom); each was updated in its own commit.
- `npm run test:walk` (throwaway jobs root): 97 steps, 0 failures.
- `npm run test:rail`: passed at 1366 x 768, 33 states, none scrolls.
- `npm run test:rebuild`: 25 of 25 pages match.
- `npm run site:build`: built (37 files, 13.83 MB).
