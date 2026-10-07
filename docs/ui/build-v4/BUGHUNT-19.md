# Bughunt 19: bughunt 18's left list, then a small hotel

Run 2026-10-07 on `claude/gallant-brahmagupta-12ilw6`. Part 1 acts on bughunt 18's "Left" list, each ruling made by Claude and dated in `docs/spec/v2/typicals-decisions.md` (Isaiah may overrule). Part 2 walks a new kind of job: a small hotel with a lobby, guest floors 2 to 4 with elevator lobbies, back-of-house, a pool deck with outdoor cameras, and a parking level P1.

How: `plot` (headless) built each job on a throwaway jobs root inside the worktree (deleted after). The desk ran on the Vite dev server on 127.0.0.1 in Chromium at 1440 x 900 and 390 wide through Playwright (`scripts/bughunt-19-desk.mjs` and its steps file). The issued set (29 pages) was read with `pdftotext` and the schedules with `plot schedule show`; A10, C01 and G02 were drawn with `page render` and looked at.

- **Part 1 jobs:** "Vestibule Test" (an AC42 in the MDF, doors 100A and 100B on A10, an office door on A6), "Clocks", "Poles" (CD63 domes on N12) and "Paging" (a V17 head end and one to three AMPs in the MDF).
- **Part 2 job:** "Small Hotel", job 26-190. B01 first floor: the MDF (110) with ACP-1-01 and ACP-1-02 (both AC42), the entry vestibule 100A and 100B (A10, a man trap), the front desk office 102, kitchen 120, storage 121 (A8), pool gate 130; CD53 domes in the lobby, front desk, elevator lobby and back-of-house corridor; two CB53-E bullets on the pool deck; three WAPs; the paging head end PA-1-01 feeding zones "1 Back of House, 2 Pool", two V11 speakers in back-of-house and two V3 horns on the pool deck. B02 to B04, the guest floors: an elevator lobby dome, two corridor domes and three WAPs each, a stair door 200 on floor 2, homed to IDF 3 (310) by floor rules. B05 "Parking Level P1": three CD53 domes and the garage elevator lobby door P100, homed to the MDF.

## Part 1: bughunt 18's left list

Tests: `test/bughunt-19.test.ts`, "the man trap (Left 1)" (5) and "left from bughunt 18" (5).

### L1. The vestibule had no interlock (Medium)
- Source: Verkada, "Set Up Access Control for a Man Trap" (help center, read 2026-10-07; facts in `docs/reference/products/verkada-access.md`). One picture: both AC42 door ports at None (dry); the interior door relay's NO to a lock power controller's IN / PUSH, its COM out to a contact on the exterior door and back to the controller's GND; the controller's NO and COM to the interior lock; the interior contact on its own DPI. The warning: "Connecting the interior door's lock in series with the exterior door's contact switch does not allow the interior door to open until the exterior door is closed."
- Now: library Type A10, "Verkada Man-Trap Door, Electric Strike, Interlock Contact, REX Motion Sensor", both doors of the vestibule on one AC42 (`typical-gen/presets/door-verkada-mantrap.ts`, `typicals-builtin-verkada.ts`). Parts: the AD34 reader, the DPI door contact, an interlock door contact in the hinge jamb, the DS160 REX, a fail-secure strike, the junction box. Cables: the L composite as A6, and an extra L3 tagged IL from the interlock contact, landing "COM (paired door)" and "Lock supply trigger GND (paired door)". L4 runs to the lock power supply's NO and COM, so the panel buys one (AL600ULACM on the hotel). The notes say to set each door's voltage switch to None, jumper the relay's NO to the supply's trigger IN, and land the paired door's IL between this relay's COM and the trigger's GND. Verkada draws one direction; A10 wires both. No part number is invented: the supply has none on Verkada's page and A10 names none.
- Circuit checker: pass, no findings; drawing: no clash (the interlock contact first hit the DPI contact on the frame head; it now sits in the hinge jamb).
- Visual check: done by this hunt, not a fresh reviewer (no subagent tool in this session). Compared with Verkada's picture: relay NO to trigger, COM through the other door's contact to GND, lock on the supply's NO/COM, DPI on the door's own contact. Nothing left over.
- I01: Notes read "Man trap with door 100B: one opens only while the other is shut." after anything typed; the IL landing reads "IL(L3)-Door 2 COM, door 100B". A third A10 on the panel reads "Man trap with no paired door. Give one other door on this panel Type A10." The panel check no longer calls the IL landing a "Wrong landing" (`set-schedules/man-trap.ts`, `access.ts`, `panel-layout/terminals.ts`, `check.ts`).
- Fixed in: c854be0.

### L2. CW-2-1-01 read like a clock on floor 2 (Low)
- Now: new jobs tag the two-sided clock CWD-1-01 and the two-sided IP clock CPD-1-01 (Blocks "CWD" and "CPD"). Jobs saved before keep CW-2 and CP-2; `--block CW-2` still finds the Block (`device.ts`, `systems/clock-roles.ts`, `block-words.ts`, `agent/refs.ts`).
- Fixed in: c854be0.

### L3. Three 10U cabinets for one head end and two amplifiers (Low)
- Now: in the head end's closet, the first AMP rides in V17's "Space for a Second Amplifier"; more AMPs share V18 cabinets two to a cabinet. Head end plus one AMP buys 1 cabinet, plus two buys 2, plus three buys 2 (`set-schedules/bom-cabinets.ts`).
- Fixed in: c854be0.

### L4. An unused N15 came in with the CD63 (Low)
- Now: `device add --typical N12` brings in only N12; the Block keeps N15 as its default for the next plain drop. The same held for a door: `--block CR --typical A10` brought A6 in as well (`dropDevice` and `createUnplacedDevice` take `ownTypical`).
- Fixed in: c854be0.

### L5. The elevator cab reader: out of scope, as told.

## Part 2: the small hotel

Tests: `test/bughunt-19.test.ts`, "a small hotel" (6).

### 1. Doors piled onto one AC42 while the other had free ports (Medium)
- Steps: two AC42s in the MDF, nine doors (seven on floor 1, one on 2, one on P1).
- Expected: an AC42 holds four doors; the fifth floor-1 door goes to the other AC42.
- Got: ACP-1-02 took all seven floor-1 doors (121 and 130 "No free port") while ACP-1-01 held two. Plot picked the nearest panel and never looked at its ports.
- Now: a door Plot places goes to the nearest panel that still has a free port, on the plan by distance, else in the same closet room. Doors he landed or named keep theirs and count first. A Mercury panel grows boards, so only sealed Verkada controllers have a limit (AC12 1, AC41 and AC42 and AC43 4, AC62 16) (`panel-layout/doors.ts assignDoors`).
- Fixed in: 25bd397.

### 2. A garage dome printed Concrete Slab and a ceiling-tile mount (Medium)
- Got: C-P1-01 to 03 read "Ceiling | Concrete Slab | Recessed | ACC-MNT-REC-2", and G07 bought three tile mounts for them. Verkada's ACC-MNT-REC-2 clamps to a drop ceiling; a garage ceiling is the deck.
- Now: a garage camera on a "Recessed or Surface Ceiling" Typical (N14, N15, N1) reads Installation "Surface" with no tile mount, and the Bill of Materials buys none for it (`set-schedules/camera.ts surfaceInGarage`, `bom.ts`).
- Fixed in: 25bd397.

### 3. The paging head end printed as "V17 Wall Cabinet" (Low)
- Got: G07's Devices row read "V17 | V17 Wall Cabinet | Middle Atlantic | MA-EWR-10-17SD": the library subtitle and the Device row took key 1, the cabinet.
- Now: "V17 Nyquist Paging Head End | Bogen | NQ-SYSCTRL". A Typical's wiring may name its `leadPart` and `subtitle` (`typical-gen/types.ts`, `presets/av-nyquist-head.ts`, `typicals-builtin-av.ts`, `bom.ts`). A job that copied V17 before keeps its old subtitle until he brings V17 in again.
- Fixed in: 25bd397.

### 4. The man trap's IL run printed as the door contact twice (Medium)
- Got: G04 printed "DC-D-01-01 | L3" twice for CR-1-01, both landing "Door 1 DPI". A plain run's place among its code counted only plain runs, so the extra L3 took the L composite's door contact.
- Now: "IL-D-01-01 | L3 | ... | Red: COM (paired door), Black: Lock supply trigger GND (paired door)". A plain run comes after the composites that carry its code (`links/resolve.ts wiringCablesOf`, `set-schedules/cable.ts terminationsText`).
- Fixed in: 25bd397.

### 5. The riser drew a box called AMP for the head end's speakers (Low)
- Got: C01's MDF showed "(4) U1 -> AMP", a box for gear that is not there, beside "PA-1-01" with its own "(2) U1".
- Now: "(4) U1 -> PA-1-01": a head end that feeds zones is its speakers' amplifier box, as an AMP is (`riser/riser-model.ts`).
- Fixed in: 25bd397.

### 6. G02 hung a second cabinet for the head end's amplifier and counted its lines twice (Medium)
- Got: G02 drew "PA-1-01 NQ-A4060-G2" (an amplifier in its own 10U cabinet) beside "PA-1-01 MA-EWR-10-17SD", two cabinets for one head end; Incoming Cables read "(6) U1" for four speakers (the head end's two zone lines counted again).
- Now: one PA-1-01 cabinet, its Terminations row "PA-1-01 (MA-EWR-10-17SD): SPK-1-01 thru SPK-1-04", and "(4) U1" (`wall-fields/gear.ts`).
- Fixed in: 57b881e.

## Left, with a recommendation

1. **Four motion sensors overload an AC42's 12 V AUX (gap, Low).** ACP-1-02 feeds four DS160s, 260 mA of its 250 mA, and Issue says so. The AD34 uses its whole reader port, so Plot has nowhere to move one. Recommend: power an A10 door's motion sensor from its lock power supply's AUX output (as A9 does on E2), since the man trap already buys that supply.
2. **I01's Device List leaves out the interlock contact (Low).** A10 doors read "CR(T1),DC(T1),REX(T1),LU(T1)". Recommend: list "DC2(T1)" when the door's Typical has an interlock contact.
3. **A man-trap pair split by a full panel (Low).** A third A10 door, or a full AC42, can put the two halves on different panels; the Notes then say "no paired door" for each. Recommend: Land the pair together, moving the pair as one when the nearest panel has only one free port.
4. **A Sheet added with a blank name is "Sheet B06" (Low, not changed).** `sheet add --name ""` adds it with Plot's default name, the way the desk does; noted, not a bug.

## Overlaps

- UI audit 20, control sweep 5, the notes-box, title block Expand and handles helpers ran beside this hunt. Their files were left alone. Shared files: `src/document/model.ts` (one optional field on two actions), `src/document/set-schedules/bom.ts`, `docs/spec/v2/typicals-decisions.md` (appended), `test/device.test.ts`, `test/new-project-defaults.test.ts` and `test/systems-clock.test.ts` (the CWD names).

## Checked and fine

- **Bad input:** project renamed "Hotel: Phase 2" refused (":"), "   " refused; floor 0 refused; a Device's door emptied and typed back.
- **Two PLTs in one folder:** every `plot` command asks which ("Hotel holds 2 PLTs. Name one: ..."); renaming the copy to the other's name is refused; the desk opens the copy by its own name.
- **Rename then reopen:** `plot job rename` to "Small Hotel Phase 2" and back.
- **Refresh mid-edit:** a Description typed on CR-1-01 and not entered is gone after a reload.
- **Undo and redo:** the Description on the desk (Undo reads "Undo Edit CR-1-01: Description"), an A10 door swapped to A6 and back, a third A10 door added and taken off, CWD drops.
- **Phone width:** B01, B05, C01, G04, I01 and L01 at 390 px: no sideways scroll.
- **Pages:** A01 to A03, B01 to B05, C01, D01, D02, G01 to G06, H01 to H03, I01, K01 to K03, L01, N01, O01, T01, V01 and V02 read right apart from the items above. The pool bullets print Outdoor with their surge protectors; guest-floor domes home to IDF 3 (310) and their L run rides the backbone to the MDF.

## Tests

- `npx tsc --noEmit`: clean.
- `npx vitest run --maxWorkers=1`: 368 files, 3,889 passed, 3 skipped; four failed and were fixed or cleared: `bughunt-2-left` (one U1 fewer in the MDF: the head end's own lines count once, item 6), `bughunt-2` (a 5 s timeout with other helpers' runs on the machine; it passes alone) and two `oss-swap-walk` browser steps (timeouts under load; they pass alone). `test/bughunt-19.test.ts`: 16.
- `npm run test:walk` (throwaway jobs root): 97 steps, 0 failures (the first try timed out on the desktop leg while the machine ran other helpers' browsers; it passed on the rerun).
- `npm run site:build`: built (36 files, 13.65 MB).
- `npm run test:rebuild`: 23 of 23 pages match.
