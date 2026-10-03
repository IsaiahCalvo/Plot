# Bughunt 7: PIMs on Door 1, the paging head end's switch, and the words around today's changes

2026-10-03, on `claude/gallant-brahmagupta-12ilw6`. The built test site (`npm run site:build`, served with `python3 -m http.server`), Chromium at 1440 x 900 through Playwright, one browser at a time, then 390 px; plus `plot` on a throwaway jobs root under the worktree, with each set issued and its changed pages looked at with `pdftoppm -r 100`. I read BUGHUNT-5, BUGHUNT-6, CLI-E2E-2, SCHNEIDER-FIDELITY round 4 and the end of `typicals-decisions.md` first; nothing below repeats them, and nothing goes against a dated ruling.

Walked: an AC42 with two wired doors, five C2 doors and an M4 gateway (H02, the budget, the fifth and sixth PIM); two of them moved to a second AC42, one deleted, undo, redo; an AC12 with a C2 door and a wired door; the same panel with a blank Model (Plot's pick) and AC41; the Sample School's ACP with Models typed on the desk (AC41, ac-41, Verkada AC41, AC99, AC42, blank) and undo; a paging job (V17, V18 on zones "1, 2", a second amplifier on zone 3) with Land all run before and after the head end and the second amplifier, undo, redo, the head end deleted; paging, clock and system diagram risers added, C01 deleted and added again, a Sheet of his own, undo, redo; two closets on one floor with switch Devices, an AC42, a door, an ATS, a 32-letter tag, the cable schedule; two PLTs in one job folder, rename onto the other's name, rename, undo; the Sample School issued whole (24 pages); on the desk, the left panel dragged with the mouse past both ends, a blank job with three Blocks, a closet and Land all, an undo and a redo after each, a reload mid-edit, then 390 px.

Scripts: `scripts/bughunt-7-panel.mjs` (Model field, Lands on), `scripts/bughunt-7-flow.mjs` (panel drag, blank job, undo after each step, phone). Pictures in `bughunt-7/`. Tests: `test/bughunt-7.test.ts` (10).

**Count:** 14 findings: 9 fixed, 5 left with a recommendation.

## Fixed

### 1. The AC42's power budget counted battery locks and chained PIMs (Medium)
- Steps: an AC42, two A6 doors, five C2 doors and an M4 gateway; H02's Power Budget.
- Was: "2 readers, 2 REX, 7 locks, 6 others", 4,530 mA. Each C2 door's AD-400 counted 300 mA, though H02 itself says "None (battery lock)", and every chained PIM counted, though Verkada says "Each hub must be powered individually" and H02 prints "Separate 12 VDC supply" for them.
- Now: a PIM door's lock draws nothing from the controller, and a PIM chained second or later draws nothing either (`doorLoads` in `panel-layout/budget.ts`). The same job reads 1,780 mA.

### 2. An AC42 page told him about the AC12 (Low, words)
- Was: note 4 on every Verkada H Sheet ended "The AC12 has no FAI: put the relay's NC contact in series with the lock." on an AC42 alone.
- Now: that line prints only where an AC12 is drawn, and an AC12 alone gets "The AC12 has no FAI. Where a door ties into the fire alarm, put the fire alarm relay's NC contact (by others) in series with the lock." (`panel-layout/notes.ts`).

### 3. "Move 205, GW-1-01 to another controller" (Low, words)
- Now: "Move 205 and GW-1-01 to another controller." The rest of the ruled message is unchanged (`panel-layout/check.ts`).

### 4. A door's "Lands on" hid its port, and a fifth PIM looked fine there (Low)
- Steps: select a door on the desk; the Panel section's Lands on.
- Was: "ACP-1-01, lock on LPS1-1-01 Output 2": the short form kept the first and last pieces and dropped the port. A fifth PIM read "ACP-1-01, ..., Door 1" with no hint it was over Verkada's four.
- Now: "ACP-1-01, Door 2, lock on LPS1-1-01 Output 2" (the board's position stays in the tooltip), and a PIM says its place: "Door 1 (PIM 2 on its chain)", "Door 1 (PIM 5 on its chain; Verkada allows 4)" (`landingWords` in `panel-layout/index.ts`, `src/sheet/panel-fields.ts`). The panel's Builds row, cut off at 1440 px ("Mercury with Altronix ..."), shows its full words on hover. `b7-door-1440.png`.

### 5. The Patching Schedule left out the paging head end and its amplifiers (Medium)
- Steps: PA (V17), AMP (V18), Land all, `schedule sheets patching`, Issue.
- Was: only C-1-01 printed. PA-1-01 lands on SW-MDF port 2 and AMP-1-01 on PA-1-01 port 7 (the CLI-E2E-2 ruling says the Patching Schedule names them), but the Paging category is not an IP category, so they had no row. Typing an IP for them in the grid said "AMP-1-01 is not an IP Device", and an Excel row for them was skipped as "has no network row".
- Now: a Device whose cable lands on a switch port has a Patching row, takes grid edits and round-trips through Excel (`hasPatchingRow` in `src/document/patching.ts`). Speakers still have none.

### 6. "Zone 1: 1 speakers" on the paging riser (Low, words)
- Now: "1 speaker" (`systems/paging-riser.ts`).

### 7. The cable schedule's Terminations named no door port, and every Verkada board at once (Medium)
- Steps: an AC42 with an A6 door; the cable schedule's REX row.
- Was: "White: REX1, Green: GND (REX1), Red: 12V+ (AUX; AC12: 12V Out +), Black: 12V- (AUX; AC12: 12V Out -)". The Typical's bare words won over Section H's, so the installer could not tell which door's REX1, and an AC42 job read AC12 words. A chained PIM read "A, B, +, −" as if it had Door 1's power.
- Now: a door on a panel prints what H02 prints: "White: Door 2 REX1, Green: Door 2 GND (REX1), Red: 12V+ (AUX), Black: 12V− (AUX)"; a chained PIM "Door 1 A, chained ... Separate 12 VDC supply +". On the Sample School's Mercury panel the rows read "Reader 1 IN1" where they read "IN1, GND" before, as H02 does. A door with no port left keeps the Typical's words (`terminationsText` in `set-schedules/cable.ts`).

### 8. A zone 3 amplifier's 70 V line went "To Zone 1 Speakers" (Medium)
- Steps: AMP with Zone "3" (or a second amplifier on zone 2); the cable schedule.
- Was: V18's channel cable is drawn "To Zone 1 Speakers (Type V11)", and the schedule printed that for every amplifier, so its ZN-02 line pointed at zone 1.
- Now: the channel reads the zone the amplifier's Zone field gives it: "Zone 3 Speakers (Type V11)" (`enclosureText` in `set-schedules/cable.ts`).

### 9. An amplifier landed before the head end stayed on SW-MDF (Medium)
- Steps: AMP, Land all (no head end yet: it lands on SW-MDF port 1), then place PA and Land all again; then a second AMP and Land all.
- Was: AMP-1-01 stayed on SW-MDF while AMP-1-02 went to PA-1-01 port 7: two amplifiers on two switches, against the ruling that every amplifier lands on the head end's TL-SG1016PE.
- Now: Land all moves an amplifier on another switch to the head end's switch, Port 7 up, in the same step, and frees its old port (`ampsOffHead` in `land-all.ts`). Undo puts it back.

## Left, with a recommendation

1. **A two-zone amplifier gets one 70 V row.** AMP-1-01 on zones "1, 2" prints the zone 1 line only; its Device carries one U1 run. Recommend: an amplifier gets one U1 run per zone its Zone field lists (channel order), so the cable schedule, labels and parts list count both lines. It changes the runs the Device makes, so it needs care with saved jobs.
2. **A Device moved to another closet keeps its port on the old closet's switch.** Place a camera (it lands on SW-1-02 in the MDF), then set its closet to IDF 1: it stays on SW-1-02 and Issue says "Wrong closet: C-1-01 belongs to IDF 1, but its cable lands on SW-1-02 in MDF." The warning is clear. Recommend: setting a home closet takes a data cable off another closet's switch and lands it on the new closet's switch when it has one, in the same undo step.
3. **Plot's own Verkada pick refuses a C2 door.** With a blank Model, one C2 door and one wired door, Plot picks an AC43 and then warns "No wireless locks on the AC43 ... Land the PIM on a Verkada AC12 (Reader 1) or AC42 (Door 1)". Recommend: when a Verkada panel's doors include a PIM, Plot picks an AC42 (up to four PIMs and three wired doors) instead of an AC43. Needs a ruling, since the AC43 is the stock pick.
4. **"Door 1 A, chained" reads badly in a comma list.** In the cable schedule's Terminations it reads "White: Door 1 A, chained, Green: Door 1 B, chained, ...". The words are the 2026-10-03 ruling's, so I left them. Recommend: "Door 1 A (chained)".
5. **Undo names.** `plot device delete` and `sheet delete` save the step as "Delete Device" and "Delete Sheet" without the tag or number, so History reads alike for each. Recommend "Delete Device C-1-03", "Delete Sheet C01".

## Checked and fine
- PIM chain: wired doors take Doors 2 and 3, five C2 doors and a gateway all print Door 1, the chained ones "chained" with their own supply; the fifth and sixth warn once; moving two to ACP-1-02 clears the warning and lands them on its Door 1; delete, undo, redo keep the chain in order.
- AC12 with a PIM and a wired door: the wired door gets "No port", as ruled (Door 1 holds no wired door). AC41: the PIM lands on AUX A, B, +, −, no warning.
- Model on the desk: AC41, ac-41 and Verkada AC41 all build an AC41; AC99 says "Plot doesn't know AC99, so it draws a Mercury LP1502 and MR52 instead." (Mercury doors); blank goes back to Plot's pick; one Ctrl Z undoes one edit.
- Sheet numbers: delete C01, add the paging riser again, it is C01; a Sheet he adds takes C04; undo and redo walk it.
- Same-floor backbone: IDF 1's "(1) A1" runs down its lane and across the floor band to the MDF on C01, in the test job and the Sample School. Each closet shows its switch once ("SW-1-02 (by others)").
- Rack bar: "SW-1-02, PoE Switch, 48P (by others)" sits inside its bar on G02.
- Cable schedule: "IDF 210" prints "IDF 1 (210)"; the columns fit; the 32-letter tag fits its From cell.
- ATS takes X8 by itself. The long tag warns on Issue once, with the ruled words.
- Two PLTs in one folder: a command naming the folder alone asks which; rename onto the other's name is refused; rename, add, undo, redo work.
- Ctrl Z right after typing in the Blocks search undoes the typing, not the drop, since the focus is in the search box. That is the browser's text undo and is right.
- Desk: the left panel drags from 264 to 528 px and back with the mouse and stops at both ends; New Project, three Blocks, a closet and Land all each undo and redo as one step; reload mid-edit keeps the work; 390 px has no sideways scroll; no console errors.

## Tests
- `npx tsc --noEmit`: clean.
- `npx vitest run --maxWorkers=1 --exclude "**/*walk*"`: 247 files passed, 3 skipped; 2990 tests passed, 3 skipped. New: `test/bughunt-7.test.ts` (10).
- `npm run test:walk` (throwaway jobs root under the worktree): 97 steps, 0 failures.
- `npm run site:build`: builds (34 files, 13.03 MB).
