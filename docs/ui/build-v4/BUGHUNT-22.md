# Bughunt 22: bughunt 20's left list, then a mid-rise apartment building

Run 2026-10-07 on `claude/gallant-brahmagupta-12ilw6`. Part 1 acts on bughunt 20's "Left" list; each ruling is made by Claude, dated in `docs/spec/v2/typicals-decisions.md`, and Isaiah may overrule it. Part 2 walks a new kind of job: a mid-rise apartment building.

How: `plot` (headless) built each job on a throwaway jobs root inside the worktree (deleted after). The desk ran on the Vite dev server on 127.0.0.1 in Chromium at 1440 x 900, 1366 x 768 and 390 wide through Playwright (`scripts/bughunt-22-desk.mjs` and its steps file). The issued set (38 pages) was read with `pdftotext`; the plans, C01 to C03, G01, G02 and N01 were drawn with `pdftoppm` and looked at.

- **Part 1 jobs:** "Two Closets" (MDF A and MDF B tagged on one plan, two domes, an ACP by MDF B, a door whose Panel field names it), "Twin" (two backbones MDF B to MDF A), "Notes Job" (the demo plan PDF) and "Notes B" (a Schneider plan PDF that clips its lines).
- **Part 2 job:** "Midrise Apartments", eleven plan Sheets from `scripts/bughunt-22-plans.mjs` (made-up PDFs at 1/4" = 1'-0", "Not a real building" printed on each), built by `scripts/bughunt-22-job.ts`. Level P2 and P1 garage: four CD53 domes each, a CB53-E bullet on the P1 ramp, the elevator lobby door and a door at each stair. First floor: the entry intercom (IC on A9) at Vestibule 100, doors 101 (Lobby), 102 (Package Room), 103 (Leasing) and 110 (MDF), four CD43 domes, a WAP, ACP-1-01 (AC62) in the MDF. Floors 2 to 7: a door at each stair, two corridor domes and two WAPs; ACP-3-01, ACP-5-01 and ACP-7-01 (AC42) in IDF 3, IDF 5 and IDF 7. Amenity floor 8: Fitness 801, Lounge 802, Roof Deck Access 803, two domes, a WAP. Roof (floor 9): a CB63-E bullet at each corner. Each IDF's backbone to the MDF "N1, (2) A1".

## Part 1: bughunt 20's left list

Tests: `test/bughunt-22.test.ts`, "left from bughunt 20" (6).

### L1. Two closets on one plan: every Device homed to the first (Medium)
- Now: on a Sheet that shows two or more of a floor's closets, and at least one by its tag, a Device runs to the closet named by the "TO" words of a home run it is on, else (a door) to the closet of the panel its Panel field names, else to the nearest closet tag on its Sheet. C-1-02 beside the MDF B tag homes to MDF B; CR-1-01 beside MDF A, with Panel ACP-1-01 (by MDF B), homes to MDF B (`closet-homes.ts nearestShown`, `links/closets.ts`).
- Unchanged on purpose: a Sheet that shows its closets only by home runs' ends keeps the floor's first closet. The Sample School shows MDF and IDF 1 that way, so every one of its 54 Devices keeps its home and the rebuild proof is unchanged. A first try that also counted home runs' ends moved 11 Sample School Devices to IDF 1; it was narrowed to tags.
- One test changed: bughunt 20's colocation suite sends ACP-1-02 to MDF B and runs Land all a second time. ACP-1-02 now sits by the MDF B tag, homes and lands there from the start, so the second Land all finds nothing left and says so; the test no longer treats that reply as a failure.
- Fixed in: c608fe3, 19cd522.

### L2. Two backbones between the same closets drew as one line (Low)
- Now: the second backbone between the same two closets gets its own stub (8 u higher), its own lane (5 u out), its own run along the band's foot (2.5 u lower) and its own tick and count, "(1) N1, (2) A1" twice instead of "(2) N1, (4) A1" once. Under each closet: "Backbone: ..." then "Backbone #2: (1) N1, (2) A1". Where its stub crosses an inner lane it breaks 2.5 u each side, crossed, not joined. Counts start past the outermost lane (`riser/riser-draw-backbones.ts`).
- Fixed in: 19cd522.

### L3. Mount Height took "-3" (Low)
- Now: "Type a Mount Height above the floor, like 10 ft or 10'-0". Plot can't read "-3"." Over 60 ft: "Type a Mount Height of 60 ft or less. "200 ft" is taller than Plot takes." Blank clears it. Same check on the desk's schedule grid (the toast, the cell stays blank) and `plot device set --mountHeight` (`systems/clock-heights.ts mountHeightProblem`, `schedule.ts editScheduleFieldOn`).
- Fixed in: c608fe3.

### L4. The notes box sat in a different corner from `plot` than from the desk (Low)
- Now: `plot job issue` moves notes he never moved to the corner the desk picks before it prints (in memory; the PLT is not changed). It reads the plan PDF's own lines, fills and words through pdf.js, faded as the desk paints them, inside each line's clip box and the page's edge, plus Shapes and the model's boxes. Checked against the desk on four layouts: no plan (both 1.34, 21.45), the demo plan (both stay), a Schneider plan that clips (both stay; before the clip box it moved), and the mid-rise's eleven plans (all 1.34, 0.80 on both). A picture Underlay can't be read without a browser, so its notes stay put (`agent/notes-settle-cli.ts`, `agent/plan-text.ts` clip boxes, `commands-job.ts`).
- Fixed in: e023e1d.

## Part 2: the mid-rise apartment building

Tests: `test/bughunt-22.test.ts`, "a mid-rise apartment building" (2).

### 1. Seven of eleven plans printed no cable lengths (Medium)
- Steps: the garage, floors 2, 4, 6 and 8 and the roof have no closet of their own.
- Got: "Cables C-02-01 ... on B04 print no length on the Cable Schedule. B04 shows no home run and no tag for MDF (110) ... Draw a home run to it, or place its tag on B04." Placing the MDF's tag on the second floor would be wrong; it is not there.
- Now: where another floor's plan of the same building sits the same way at the same scale, the floors stack, so the landing closet's tag there marks the riser on this plan too. The estimate goes square across to that spot, then 14 ft a floor: C-P2-01 "Estimate: no route drawn, up 2 floors to MDF", 50 ft; C-9-02 on the roof "down 2 floors to IDF 7", 145 ft. The seven warnings are gone (`set-schedules/route-estimate.ts viaStack`).
- Fixed in: f7af952.

### 2. A door with no free port read as landed on the Cable Schedule (Low)
- Steps: door 803 on the amenity floor, after S7A, S7B, 801 and 802 fill ACP-7-01's four ports.
- Got: Issue said "No port: 1 door (803) can't land on ACP-7-01", and I01 said "No free port", but G06 printed To "ACP-7-01" and Terminations "Red: DPI, Black: GND (DPI)", naming no door port.
- Now: To "ACP-7-01, no free port", Terminations blank (`set-schedules/cable.ts`).
- Fixed in: f7af952, f429602.

## Left, with a recommendation

1. **The roof prints as "9th Floor" (Low).** The Roof Plan Sheet is floor 9, so C03's floor line says "9th Floor", N01 and G09 say "9" and "Floor 9". Recommend: let the floor field take "R" (one above the top floor) and print "Roof", as P1 prints "Level P1".
2. **Plan Sheets below grade come after the first floor (Low).** Added in any order, B01 is the first floor, B02 Level P2, B03 Level P1, then B04 the second floor. Recommend: offer "Number plan Sheets by floor" (P2, P1, 1, 2 ...) on the Sheets panel, one undo step.
3. **"No port" could name the panel that has room (Low).** ACP-1-01 (AC62) has 3 free ports while 803 has none on ACP-7-01. Recommend: "ACP-1-01 has 3 free ports" in the finding, with a Land on ACP-1-01 button.
4. **Excel import skips the Mount Height check (Low).** An imported "-3" still lands in the field (it prints, and Reach uses the drawing's height). Recommend: report it as a skipped cell in the import report, as a bad Type is.

## Overlaps

- UI audit 21 and 22, bughunt 21 (industrial plant), control sweep 6 and green-the-branch ran beside this hunt; their files were left alone. Bughunt 21 builds on L1's nearest-tag rule (a moved closet tag re-lands the Devices whose closet it changes). Shared files: `docs/spec/v2/typicals-decisions.md` (appended), `test/bughunt-20.test.ts` (one line, L1).

## Checked and fine

- **Bad input:** a Project name with ":" or blank refused; a copy renamed to the other PLT's name refused; floor 0 and P10 refused; a second closet "idf 3" refused; a blank Tag refused, a duplicate refused (any case). A Tag like "-3" or "A/B" is taken: Tags are free text by design.
- **Rename then reopen:** `plot job rename` of the copy to "Midrise Tower B" (its PLT and Patching xlsx renamed); `panel show` on it reads the same.
- **Two PLTs in one folder:** commands ask which; the desk opens "Midrise Copy.plt" by its own name.
- **Undo and redo:** a Location typed on C-P2-01 on the desk, undone, redone, then emptied.
- **Refresh mid-edit:** a Location typed and not entered is gone after a reload.
- **Phone width and 1366 x 768:** no sideways scroll on B01, B02, B11, C01, G06 or N01; at 1366 the 38 tabs end in the overflow chevron.
- **Pages:** A01 to A03, B01 to B11, C01 to C03, D01, D02, G01 to G09, H01 to H03, I01, K01, L01, N01, O01, O02 and T01 read right apart from the items above. The garage domes read Concrete Slab and buy no tile mount; floor 8's N14 domes do. Three AC42 panels each warn that four A6 motion sensors overload the 12 V AUX, with the AC43 advice from bughunt 20.

## Tests

- `npx tsc --noEmit`: clean.
- `npx vitest run --maxWorkers=1`: 380 files, 3,960 passed, 3 skipped, 1 failed: `bughunt-17`'s store and warehouse (two plans of floor 1). The first stacked-plans estimate took the store's plan for a floor stacked on the warehouse's. Fixed in 288faf1 (plans of one floor sit side by side, not stacked); that file and `test/bughunt-22.test.ts` (8) then pass.
- `npm run test:walk` (throwaway jobs root): 97 steps, 0 failures.
- `npm run test:rail`: passed at 1366 x 768, 31 states, none scrolls.
- `npm run site:build`: built (37 files, 13.73 MB).
- `npm run test:rebuild`: 25 of 25 pages match.
