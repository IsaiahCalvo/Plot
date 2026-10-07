# Bughunt 20: bughunt 19's left list, then a colocation suite

Run 2026-10-07 on `claude/gallant-brahmagupta-12ilw6`. Part 1 acts on bughunt 19's "Left" list; each ruling is made by Claude, dated in `docs/spec/v2/typicals-decisions.md`, and Isaiah may overrule it. Part 2 walks a new kind of job: a data center colocation suite.

How: `plot` (headless) built each job on a throwaway jobs root inside the worktree (deleted after). The desk ran on the Vite dev server on 127.0.0.1 in Chromium at 1440 x 900 and 390 wide through Playwright (`scripts/bughunt-20-desk.mjs` and its steps file). The issued set (22 pages) was read with `pdftotext`; B01, B02 and C01 were drawn with `pdftoppm` and looked at.

- **Part 1 jobs:** "Four" (an AC42 with four A10 doors), "FourA6" (an AC42 with four A6 doors), "Split" and "Full" (an AC42 with three named A6 doors, then a man-trap pair).
- **Part 2 job:** "Colo Suite", job 26-200. B01 first floor: two meet-me rooms, MDF A (110) and MDF B (150), each with its tag on the plan; ACP-1-01 (AC42) in MDF A, ACP-1-02 and ACP-1-03 (AC42) in MDF B; the entry man trap 100A and 100B (A10); the NOC door 120; doors 110 and 150 into the two MDFs; six cage doors C1 to C6 (A6); twelve CD53 domes down the cold aisles and six down the hot aisles, one in the NOC, a CD43 in the vestibule; two WAPs. B02 "Level P1 Plan": two CD53 domes, a CB53-E bullet on the ramp, the garage elevator lobby door P100. Two redundant backbones from MDF B to MDF A, each "N1, (2) A1".

## Part 1: bughunt 19's left list

Tests: `test/bughunt-20.test.ts`, "left from bughunt 19" (6).

### L1. Four motion sensors overloaded an AC42's 12 V AUX (Low)
- Now: A10's DS160 takes 12 V from the lock power supply's AUX output on its own E2 run (REX-P-xx-yy), as A9 does; L2 Red and Black are spare. Four A10 doors on an AC42 have no AUX finding, and LPS1's budget row carries the four sensors (65 mA each) (`presets/door-verkada-mantrap.ts`, `typicals-builtin-verkada.ts`, `panel-layout/budget.ts`, `rex-power.ts lockSupplyAuxPartsOf`).
- In general: the panel check now also warns from the power budget, so a shared AUX over its rating is caught even where the wire trace finds nothing (a sensor with no published draw). One warning per output (`panel-layout/check.ts`).
- Circuit checker: A10 passes with no findings; drawing has no clash.
- Fixed in: e3db69c.

### L2. I01 left out the interlock contact (Low)
- Now: "CR(T1),DC(T1),DC2(T1),REX(T1),LU(T1)" for an A10 door (`set-schedules/access.ts`).
- Fixed in: e3db69c.

### L3. A full panel split a man-trap pair (Low)
- Now: Plot places man-trap doors two by two before the doors it places one at a time; each pair goes to the nearest panel with two free ports. With three named doors on ACP-1-01, 110A and 110B land together on ACP-1-02. When no panel has room, Issue says "Man trap split: doors 110A and 110B must share a panel, and no panel has two free ports. Free a port on ACP-1-01, or add a controller." with Show me on 110A (`panel-layout/doors.ts assignDoors`, `index.ts`, `check.ts PanelFinding.deviceId`, `sheet/print-ui.ts`).
- Fixed in: e3db69c.

## Part 2: the colocation suite

Tests: `test/bughunt-20.test.ts`, "a colocation suite" (5).

### 1. A full AC42 told you to use "an unused reader port" it did not have (Medium)
- Steps: four A6 cage doors on ACP-1-02 (AC42).
- Got: "Overload: ... 260 mA in all ... Power some of them from an unused reader port or a separate supply." All four ports are taken, and the AD34 uses its whole 250 mA reader port.
- Now: "Set the panel's Model to AC43: each motion sensor then takes 12 V from its own reader port. Or power some of them from a separate 12 V supply." Set to AC43, the finding goes away (the sensor moves to the reader port, 600 mA). A board with a free port keeps the reader-port advice (`panel-layout/check.ts auxFix`).
- Fixed in: 8828dd4.

### 2. A panel sent to MDF B stayed on SW-MDF A for good (Medium)
- Steps: Land all, then send ACP-1-02 to MDF B, then Land all again.
- Got: Issue: "Wrong closet: ACP-1-02 belongs to MDF B, but its cable lands on SW-MDF A in MDF A." Land all changed nothing, and the warning gives no fix.
- Now: an access panel sent to another closet takes its port with it, as other Devices have since bughunt 7: ACP-1-02 lands on SW-MDF B in the same step (or waits for Land all when that closet has no switch). Undo puts the old port back. Panels were left out because they had no network port before bughunt 18 (`land-all.ts rehomeLanded`).
- Fixed in: 8828dd4, 0285a60, and f5b3cec by the green-the-branch helper (the same fix, merged).

### 3. The blank-length warning blamed closet tags that were on the plan (Low)
- Got: "B01 shows no home run and no tag for MDF A (110) or MDF B (150)" with both tags placed on B01. B01 has no floor plan, so no scale.
- Now: "B01 has no Drawing Scale, so Plot can't measure them. Place a floor plan on B01 and set its scale." (`issue-checks.ts noLengths`).
- Fixed in: 8828dd4.

### 4. The backbones' cables were bought nowhere, and N1 was not on the Legend (Medium)
- Got: C01 printed "Backbone: (2) N1, (4) A1", but G06 bought 25 A1 (the field runs only) and no N1, and A02's Cable Types had no N1.
- Now: G06 reads "A1 ... 29 | 29 runs (4 on backbones)" and "N1 Fiber Optic Backbone, 6 Strand, OM3 ... 2 | 2 runs (2 on backbones)"; a backbone with a typed length adds its feet. A02 lists N1 (`set-schedules/bom.ts`, `front-data.ts cablesInSet`).
- Fixed in: 8828dd4.

### 5. A lone man-trap door and an unknown Model went out without a word (Low)
- Steps: 100A sent to ACP-1-02 by hand; ACP-1-03's Model typed "AC99".
- Got: Issue said nothing. I01's Notes said "no paired door"; the panel card's hint said AC99 is unknown.
- Now: "Man trap alone: door 100A is the only man-trap door (Type A10) on ACP-1-02, so no door interlocks it. Land the other vestibule door on ACP-1-02 too, or give 100A another Type." with Show me (it picks CR-1-01 on B01), and "Model unknown: Plot doesn't know AC99, so it draws a Verkada AC43 instead. Fix ACP-1-03's Model, or clear it to let Plot pick." (`panel-layout/index.ts`).
- Fixed in: 8828dd4.

## Left, with a recommendation

1. **Two closets on one plan: every Device homes to the first (Medium, a ruling).** With both MDF tags on B01, the cameras and doors beside MDF B home to MDF A, and the 8 doors on ACP-1-02 ride "(8) L on to MDF B" over the backbone. Bughunt 16 ruled that a Sheet showing two closets keeps the floor's first and he sends Devices by hand. Recommend: home each Device to the nearest closet tag on its Sheet, and a door to its panel's closet.
2. **Two backbones between the same closets draw as one line (Low).** Redundant backbones read "(2) N1, (4) A1" on one path; the riser show lists #1 and #2. Recommend: draw a second, separate path for #2 so the redundancy shows on C01.
3. **Mount Height takes "-3" (Low).** The cell prints "-3" while Reach uses the detail's height. Recommend: refuse a height Plot cannot read, as the floor field does.
4. **The notes box sits top right in a set issued from `plot`, bottom left once the desk opens it (Low).** The desk measures the paper and moves untouched notes; the command line does not. Recommend: measure at Issue too, so both print the same spot.

## Overlaps

- The right rail, handles v2, UI audit 21, control sweep 6 and green-the-branch helpers ran beside this hunt. Their files were left alone. Shared files: `docs/spec/v2/typicals-decisions.md` (appended), `src/sheet/print-ui.ts` (a Show me on panel findings).

## Checked and fine

- **Bad input:** a second closet "MDF A" or "mdf a" refused; a blank closet name refused; floor 0 and P0 refused; a backbone from MDF A to itself refused; backbone #3 and cable N9 refused with the choices; length -5 refused; "Colo Suite: Phase 2" refused (":").
- **Rename then reopen:** `plot job rename` to "Colo Suite Phase 2" (the PLT and the Patching xlsx renamed) and back; panels read the same.
- **Two PLTs in one folder:** commands ask which; renaming the copy to the other's name is refused; the desk opens "Colo Copy.plt" by its own name.
- **Undo and redo:** a Location typed on CR-1-06 on the desk, undone and redone; emptied to blank; command-line undo of a closet move puts the old port back.
- **Refresh mid-edit:** a Location typed and not entered is gone after a reload.
- **Phone width:** B01, B02, C01, G02, G06, H01 and I01 at 390 px: no sideways scroll.
- **Pages:** A01 to A03, B01, B02, C01, D01, G01 to G06, H01 to H03, I01, L01, N01, O01, O02 and T01 read right apart from the items above. An AC43 door whose AUX is full reads "Red: Door 4 +, Black: Door 4 −" on its REX run.

## Tests

- `npx tsc --noEmit`: clean.
- `npx vitest run --maxWorkers=1`: 375 files, 3,927 passed, 3 skipped, 8 failed. Mine: `bughunt-7-left` (a camera sent to another closet lost its same-step move; fixed in 0285a60 and f5b3cec). Load: `bughunt-2` and `page-card` (5 s timeouts; they pass alone). Not this hunt's: `shell` and `whole-set` (the zoom range reads 30 where the tests want 8, from a merged helper change; they fail alone too), and the `title-block-expand-walk` and `viewport-owns-walk` browser steps (helpers' areas, under load). `test/bughunt-20.test.ts`: 11.
- `npm run test:walk` (throwaway jobs root): 97 steps, 1 failure, twice: the phone leg's "Duplicate Sheet" menu item is not visible (`[data-duplicate-sheet]`), from the phone chrome the right rail work is changing. Not touched here.
- `npm run site:build`: built (36 files, 13.69 MB).
- `npm run test:rebuild`: 25 of 25 pages match. UI audit 21 made the set 25 pages, and Text boxes now print at 6.29 pt, so the rebuild script read no words in the site plan's boxes ("Type some text"). `scripts/agent-rebuild/rebuild-site.mjs` now reads words under 7 pt, gives each box its printed size, and finds a Callout's leader on any edge of its box.
