# Bughunt 15: a three-building campus and a clinic

Run 2026-10-07 on `claude/gallant-brahmagupta-12ilw6`. Bughunt 14 walked a renovation and a parking lot. This one walks two new kinds of job: a campus of three buildings on one site, and a clinic with many access doors on a big Mercury panel.

How: `plot` (headless) built both jobs on a throwaway jobs root in the worktree (deleted after). The desk ran on the Vite dev server on 127.0.0.1 in Chromium at 1440 x 900 (and 390 wide once) through Playwright, one browser at a time. Each issued set was read page by page with `pdftotext`, and pages that looked wrong were drawn with `page render` and set beside `docs/design/schneider-guide/`.

- **Job A**, "Hillcrest Campus Security", job 26-150. B01 the site aerial (no building, scaled 400 ft across), B02 to B04 one floor plan each for Building A, B and C. MDF (120) in Building A, IDF 1 (120) in Building B and in Building C, fiber backbones between them, and ENC-1 on pole P1, a pole enclosure on the site. Five pole cameras (N12 x3, N13 on fiber, Q3 license plate) homed to ENC-1, a bullet on Building A's wall, cameras, doors and an ACP in each building. Building B is the renovation: two cameras, its panel and one door marked Existing, one camera to relocate, one to remove (later a door too), with its Demolition List.
- **Job B**, "Riverbend Health Clinic", job 26-151, two floors. Floor 1: twelve Mercury doors (A1 mortise fail safe, A2 Wiegand, A3 OSDP, A5 strike fail secure) on ACP-1-01 in the MDF; floor 2: seven Verkada doors (A6, A7, A8, B5 maglock fail safe) on ACP-2-01 and a lobby intercom door (A9), sixteen cameras. Plot has no delayed egress lock and no nurse call; the intercom is the Verkada TD53 (A9). Termination Schedule edits by command and by Excel, a Cable Schedule and a Patching Schedule round trip with a conflict, Lock all, then edits.

## Fixed

Tests: `test/bughunt-15.test.ts` (16), and one older test updated (`test/panel-overrides.test.ts`, below).

### 1. Door 100 in three buildings was one door, landed on Building A's panel (High)
- Steps: a reader with Door "100" in each building's lobby, an ACP in Buildings A and B. `plot panel show Campus ACP-1-01`.
- Expected: three doors, each on its own building's panel.
- Got: one door "100" with three readers (CR-1-01, CR-1-04, CR-1-06), all on ACP-1-01 Door 1 in Building A. Building B's own panel showed no doors; I01, H02 and the Cable Schedule ran Building B's and C's door cables to the MDF in Building A. Door names were matched across the whole job.
- Now: a door's name holds in its own building and floor (`door-groups.ts`, `door-schedule.ts`). A door with no panel on its plan takes a panel in its own building first (`panel-layout/doors.ts`). A door that still lands in another building gets "Other building: CR-1-06 is in Building C, but it lands on ACP-1-01 in Building A. Its door cables would run between buildings. Add an ACP in Building C, or set its Panel field to one there." Ruling recorded.
- Fixed in: 47d7b8f.

### 2. A twelve-door Mercury panel drew one board supply carrying 5 A on 4 A (High)
- Steps: twelve Mercury doors on ACP-1-01. Issue.
- Expected: Plot sizes the board power as it sizes lock power.
- Got: one AL400ULPD8 (4,000 mA) feeding an LP1502, five MR52s, twelve readers and their REX: 5,050 mA. Plot's own pick, flagged "Over budget" at Issue.
- Now: a second AL400ULPD8, DPS2-1-01, in its own box DPS-1-01B; the boards split between them (3,350 mA and 1,700 mA). H01's Powered By names each board's supply, the REX power terminations say DPS2 on its boards, G01, G02 and the Bill of Materials count two (`panel-layout/build.ts splitBoardPower`, `budget.ts`, `schedules.ts`, `terminals.ts`). Ruling recorded.
- Fixed in: 5186933.

### 3. Moving one door to another port moved every door after it (High)
- Steps: `plot panel port Clinic CR-1-01 --board F --port "Reader 1"` (or the Termination Schedule's Port cell, or Excel).
- Expected: CR-1-01 takes F Reader 1; the door there takes CR-1-01's old port.
- Got: ten doors moved one port each ("CR-1-02 (102) moves to ACP-1-01, Reader 1 on board A", and nine more), so a one-door change rewired the whole panel on H02 and I01.
- Now: every other door keeps its port; the displaced door takes the moved door's old port, for a second pick too (`hand-build.ts assignPorts`). The older test that had the cascade written in now expects the swap.
- Fixed in: 5186933, 3a8d107.

### 4. A port picked after Lock showed on the locked H02 and never read Out of date (Medium)
- Steps: `plot page lock Clinic H02`, then a port move. `plot page compare Clinic H02`; print H02.
- Expected: H02 keeps its locked drawing and reads Out of date until Update (page-states ruling 3).
- Got: `outOfDate: false`, and the printed H02 already showed the new port. The job had no hand changes when it was locked, so the copy had no `overrides` at all, and today's leaked in.
- Now: job data the copy lacks stays out of a locked page (`recipes/page-state.ts drawSource`). Compare lists the changed terminations; Update takes them.
- Fixed in: 5186933.

### 5. A site plan with no building made a riser page for a "Main Building" (Medium)
- Steps: B01 the aerial, no building; every closet in a named building. Pole cameras on B01 homed to ENC-1.
- Expected: the pole cameras on ENC-1's page.
- Got: C03 "Security Systems Riser, Main Building", with only cables running off the page, a building that is not on the job.
- Now: a Device on a plan whose building has no closet hangs in its closet's building (`riser-model.ts`). Ruling recorded.
- Fixed in: 47d7b8f.

### 6. IDF 1 in two buildings read the same everywhere (Medium)
- Steps: IDF 1 (120) in Building B and in Building C (Plot names each building's first IDF "IDF 1").
- Got: Cable Schedule Termination Location "IDF 1 (120)" for both, G03 and G04 both "Wall Layout IDF 1 (120)", H01 and G01 Location "IDF 1 (120)", two Patching Schedule headings "IDF 1 (120), switch by others", and the selection bar's Send to closet list and the page card's closet pickers built from the same words (read in the code, not clicked).
- Now: "IDF 1 (120), Building B" wherever another building has an IDF 1 (`where.ts closetText`, `wall-fields/closets.ts`, `closets.ts closetLabelIn`, `patching-groups.ts`, the selection bar and page card pickers). Ruling recorded.
- Fixed in: 47d7b8f, 523ca98.

### 7. A panel typed "IDF 1" printed in the wrong building's closet on G01 (Medium)
- Steps: ACP on Building C's plan, Location "IDF 1". Read G01.
- Got: G01 listed it in Building B's IDF 1: the Location matched the first closet of that name on the campus.
- Now: a closet in the panel's own building wins (`wall-fields/closets.ts`). An ACP marked Existing says "Existing panel; new doors land on it" in G01's Notes (`enclosure-schedule.ts`).
- Fixed in: 3bcb042.

### 8. The clinic's intercom door was missing from I01 (Medium)
- Steps: IC at the second-floor lobby door 200, Typical A9 (TD53, strike, contact, REX). Read I01.
- Got: every other door, but not 200: I01 lists the Doors Category, and the intercom is its own controller, so no panel took it either.
- Now: an intercom door has its row: Termination Enclosure IC-2-01, Access Control Board "The intercom controls it", its cables, terminations, Typical, lock type and fire release (`set-schedules/access.ts`). Ruling recorded.
- Fixed in: b5c7153.

### 9. Deleting the Verkada panel turned the Mercury panel Verkada without a word (Medium)
- Steps: delete ACP-2-01. Issue.
- Got: its seven Verkada doors went to ACP-1-01, which then drew as a Verkada panel (AC62 and AC43) with twelve Mercury doors on it. Issue said only that one hand port pick had lost its board.
- Now: "Two systems: ACP-1-01 is a Verkada panel, and 12 of its doors (101, 102 and 10 more) use Mercury Typicals. Give them a panel of their own, or a Verkada Typical." (`panel-layout/index.ts`). Ruling recorded.
- Fixed in: 609c4b7.

### 10. Relocate took a new spot off the page (Low)
- Steps: `plot device status Campus C-1-14 relocate --to 999,999`.
- Got: done; the camera stood 999 in off the Sheet, where nobody sees it. Every drop and move keeps a Device in the Viewport.
- Now: "Put C-1-14's new spot inside the Viewport." (`model.ts setDeviceStatus`).
- Fixed in: 47d7b8f.

### 11. The NetWay pole switch printed TBD on the Bill of Materials (Low)
- Steps: a camera on N13. Read G07's Parts.
- Got: "Altronix, Outdoor PoE Switch, NetWaySP4BTWPX, with PMK2 Pole Mount Kit | TBD | TBD", while Head End listed the same switch as Altronix NetWaySP4BTWPX.
- Now: "Outdoor PoE Switch with PMK2 Pole Mount Kit | Altronix | NetWaySP4BTWPX" (the key text reads maker, what, part number; `camera-pole-ptz-lpr.ts`).
- Fixed in: 47d7b8f.

### 12. H02's supply boxes ran their words off the edge (Low)
- Steps: any Mercury panel. Look at H02's LPS and DPS boxes.
- Got: "LPS1-1-01-PDB1:" wider than its box on both sides, and key balloon 8 sat on "PD8UL".
- Now: the box reads "LPS1-1-01 / AL600ULXB / PDB1: ACM8" under its tag, with the balloon clear (`draw-verkada.ts supplyBox`).
- Fixed in: 5186933.

### 13. A long riser count ran into the first branch's label (Low)
- Steps: the clinic's second floor: ACP-2-01 feeding four groups of doors and the intercom. Read C01.
- Got: "(1) L1, (2) L3, (2) L4, (6) L, (2) D1, (3) E1, (1) A1, (1) L2, (1) E2" ran across the trunk into "L1,L3,L4 (Typ.)".
- Now: a count too long for the room before the trunk breaks into lines above the feed, as it already did when the trunk ran both ways (`riser-draw-links.ts rightFeedLabel`).
- Fixed in: ab093e0.

### 14. A7 warned on every job that its fail-safe step said fail safe (Low, words)
- Steps: any door on A7. Issue.
- Got: "A7's wording says fail safe; this Typical is Fail Secure ("For a fail-safe lock, land L4 Red on NC, ...")". That sentence tells the installer what to do with the other kind of lock.
- Now: a sentence that starts "For a", "If", "When" or "With a" and names the other kind is a step, not a claim (`lock-fail.ts fireWordsAgainst`). A1 to A3 still warn: their Schneider sentence "Fail-secure lock allows free egress and no ingress." is a claim, as ruled before.
- Fixed in: 5186933.

### 15. `plot schedule show <job> demolition` found nothing (Low)
- Got: "There is no schedule "demolition"." The Demolition List is `demo`.
- Now: a title's last word "List" drops as "Schedule" does, so `demolition` finds it; `plot-for-agents.md` lists `demo`.
- Fixed in: 536914d.

## Left, with a recommendation

1. **A relocated Device buys a new one (Medium).** C-1-12, marked Existing to relocate, counts on G07's Devices and Parts, so EDC orders a camera, a mount and a box for a camera already on the wall. The 2026-10-07 ruling counts relocation as EDC's work, and its labor and cable are; the device is not. Recommend: a relocated Device keeps its cable, patching and riser rows, but leaves the Devices and Parts groups, and G07 lists it under a "Relocate" line with its tag.
2. **A board supply at 84 percent passes (Low).** DPS1-1-01 carries 3,350 of 4,000 mA, LPS1-1-01 eight locks on eight outputs. Plot splits a supply only past 100 percent. Many designers keep a supply at or under 80 percent of its rating for battery charging and inrush. Recommend Isaiah pick the rule; the split in fix 2 takes a target as one number.
3. **Doors of a building with no panel (Low).** Building C has a reader and no ACP; its door lands in Building A, now with the "Other building" finding. Plot cannot guess where Building C's panel goes. Nothing to do unless Isaiah wants Plot to add one.
4. **Each building's first IDF is "IDF 1" (Low).** Per building by design (closet-actions.ts). With fix 6 every page now names the building; a campus convention like "IDF B1" is Isaiah's call.
5. **No delayed egress or nurse call (gap).** The library has no delayed egress lock and Plot has no nurse call system. The clinic used the A9 intercom door. Bring them in with `plot-new-system` when Isaiah names the products.
6. **A Switch port cell takes any words (Low).** "abc" and "-3" go in as typed; Issue checks IP addresses but not ports. Recommend Issue warn on a port that is not a number or a known word like "SFP 1".

## Cable lengths

Not fixed here: UI audit 16 owns cable lengths and the backbone leg. Noted for it: the campus's pole runs measure off the aerial (B01) while ENC-1's own closet sits on no plan, and Building A's wall bullet on the site plan runs to the MDF in Building A from the aerial's scale.

## Overlaps

- UI audit 16 (cable lengths) changed `set-schedules/cable.ts` before this ran (951a004, ba1cda1); fix 6 changes one call in its `whereOf` (the Termination Location words, not lengths). It merged clean.
- UI audit 17 (4e6deae, merged in between pushes) made a pole's NetWay a real switch in `pole-switch.ts` and `enclosure-gear.ts`; fix 11 changes the NetWay's key words in the N13 detail only. No conflict.
- Control sweep 3 (SWEEP-3) merged in between pushes; it touched none of these files.

## Checked and fine

- **Device Status:** the card's Status menu, three picks then three Ctrl+Z and three Ctrl+Shift+Z step back and forth one at a time; E, X and R marks on the plan and the Legend's Device Status rows; the Demolition List (G08) lists the removed camera and door; an existing door keeps its port; a removed door leaves its panel.
- **Excel:** Cable Schedule export, a Location changed in Plot and in Excel stops with "Plot and Excel disagree on 1 cell", `--keep excel` takes it; a gray cell (Cable) stays Plot's. The job's Patching Schedule workbook: an IP and a VLAN come in with `patching apply`. The Termination Schedule export and import moves a door, as the Port cell does.
- **Lock and compare:** Lock all, a Location edit: D01, G04 and N01 read Out of date at Issue, compare names the changed words, Update all puts them live.
- **Reload mid-edit:** a Location typed and Enter, then reload at once: it was saved.
- **Bad input:** job folder names "", "../escape", "CON", "a/b", "Trailing. ", "Pipe|Name" refused in plain words; two PLTs in one folder make every command ask which; rename onto a taken name refused; a closet on floor 0 or with a blank name refused; a Typical or Cable Type still in use refuses to delete.
- **Deletes:** the MDF deleted: its cameras read "Not landed", its panel moves to the IDF; the floor plan under B01 removed: "B01 has 21 Devices and no floor plan"; undo brings each back.
- **Phone width:** the desk at 390 px has no sideways scroll.

## Tests

- `npx tsc --noEmit`: clean.
- `npx vitest run --maxWorkers=1 --exclude "**/*walk*"`: 343 files, 3713 passed, 3 skipped, 2 failed; both fixed and rerun green: bughunt 9 reads the Send to words with the building (UI audit 17 made the same change), and a PIM door (C2) no longer counts as a Mercury door on a Verkada AC41 (UI audit 17's `namesSystem`, taken in the merge).
- `npm run test:walk` (throwaway jobs root): 97 steps, 0 failures.
- `npm run site:build`: built (36 files, 13.58 MB).
- `npm run test:rebuild`: 23 of 23 pages match.
