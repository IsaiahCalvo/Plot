# Door typicals: Isaiah's cabling rules (2026-10-01)

Isaiah's field rules for door cables, applied to every door typical. They override copying Schneider. Logged as approved differences in `docs/spec/v2/typicals-decisions.md` ("Rulings for the audits").

## 1. REX cable: four conductors

| Typical | Before | Now |
|---|---|---|
| A1, A1W, A1-OSDP | White/Green to the lock's REX, Red/Black spare | Unchanged (already the rule) |
| A5, G1, B4 (DS160) | Red/Black power, Green/White relay 1 | Unchanged (already the rule) |
| B3 (Galaxy) | Two conductors, Red/Black to both REX switches | White/Green to both, through the resistor assembly; Red/Black spare |
| D2 (Galaxy) | Two conductors, Red NO, Black C | White NO, Green C; Red/Black spare |
| D5 | Four in the data, only Green/White drawn in the box | Red/Black now break out and stop short |

**Spare convention.** SE-011 A1 (page 81) draws its spare Red/Black as leads that break out under the L2 tag and stop short, with colour words and nothing else. Plot already copied that, and keeps it on SE-011 and EDC typicals. Galaxy draws spares the same way and adds the word "Spare" under the open ends (Core and Shell page 124, E1; page 132, D1), so Galaxy's B3 and D2 get that word (`CableSpec.spareLabel`). No Schneider sheet draws a cap or wire-nut symbol, so none is drawn; "cut and capped in the box" is what an open end means on these sheets.

Code: `drawSpliced` (`wiring-splices.ts`) now draws a spare that no splice names as a cut lead (it used to need every shown conductor to run on), and the resistor assembly takes the first two conductors that are not spare. `drawStripRun` skips spares a spliced cable already cut. D2 has no wiring junction box, so its spare pair forks off the run where the box would be, as on Galaxy page 124.

## 2. Lock, contact and reader counts

- Lock cables (L4): two conductors on every door. Pass.
- Door contact cables (L3): two on every door. Pass.
- Readers: OSDP four (A1, A1-OSDP, A5, B4, G1, D5, G5, T1); Wiegand six (A1W). Pass.
- **Flag:** Galaxy's 8-pin Wiegand reader (B3, D2) is wired on four conductors (Black, Red, White, Green; no LED leads). That is neither six nor OSDP. Left as Galaxy draws it for Isaiah to rule on.

## 3. Lock home run

Each lock cable (a home run landing on a lock, strike or maglock's power terminals: `isLockCable`, `typical-gen/lock-home.ts`) can go "To Access Control Panel" or "To Lock Power Supply". The words over the label box follow. Every door keeps what it showed (To Lock Power Supply).

- Where: the terminal editor, Conductors section of the lock's part. One labelled dropdown per lock cable, "L4 home run", over the conductor table. It is a wiring edit (`setHome`), so it is one undo step, named "Run L4 to Access Control Panel", and saved with the typical.
- Which to pick: Verkada = panel (board and lock power in one unit). AMAG, Lenel, Genetec on Mercury or AMAG boards = separate lock power supply (EDC uses Altronix).
- Used in the app with a throwaway `PLOT_JOBS_ROOT`: A5 copy, strike's editor, changed L4 both ways, the whole diagram showed the new words, undo and redo worked, reloaded the job and the choice stayed. At 390 wide the row fits with no page overflow.

## 4. B4 colours (SE-011 SEC-L03, page 83, read at 400 dpi)

Crop: `doors-cabling-rules/b4-colors.png`.

- **Motion sensor:** L2 alone. At the sensor L2 breaks out four ways: Black on 12-30 VAC/VDC (-), Red on (+), Green on relay 1 COMMON, White on relay 1 NO. E1 (Red, Black) is relay 2 NC and COMMON.
- **Push button:** D1, four conductors: White and Green to the NO pole, Red and Black to the NC pole.
- **Maglock:** L4 Red/Black. In the box L4 Red goes through E1 (relay 2), then through D1's NC pole, then on to the lock: either one drops the lock.
- **The splice:** in the box Schneider shows L2 as Red/Black only and dots D1 White and Green onto those two.

Isaiah is right that Schneider lands Black on negative and Red on positive. That is the sensor's power. Since L2 is one cable, the Red/Black the button is spliced to are those same power conductors, so pressing the button joins + to -. Under the four-conductor rule Red/Black are power and Green/White are the REX pair, so the button belongs on Green/White. **The earlier claim stands; Plot keeps Green/White.**

## 5. DS160 DIP notes

Checked again against Bosch's DS160/DS161 Installation Guide F01U252567-01 (2011), §4.1-4.5: 1 = LED on; 2 ON = timer restarts on new motion; 3 ON = fail safe; 4/5/6 = time, OFF ON ON = 4 s; 7 ON = high sensitivity (REX mode); 8, 9, 10 OFF = door secure off, R as keycard input.

| Typical | Switches ON | Line printed under the picture |
|---|---|---|
| B4 (relay 2 breaks maglock power) | 1, 2, 3, 5, 6, 7 (was 1, 3, 7) | DIP 1, 2, 3, 5, 6, 7 ON: LED on, timer restarts, fail safe, 4 sec, high sensitivity |
| G1 (REX signal only) | 1, 3, 7 | DIP 1, 3, 7 ON: LED on, fail safe, 0.5 sec, high sensitivity |

A5's sensor is a four-terminal "DS160 class" part with no DIP picture, so it has no note.

## 6. Push button name

Every form Z pneumatic button (B4, D5) is named on two lines, "Pneumatic Push Button" / "(Form Z Contact)". Checked on the renders: both lines sit under the box and clear the neighbouring names.

## Checks

- `scripts/typical-gen/review.mjs` with `SCHNEIDER_DIR`. Changed door renders looked at: B3 whole, B4 whole/motion/push-maglock, D2 whole/wiring, D5 whole, G1 whole. The three `cam-550` renders and `manifest.json` that the run rewrote were left as committed (no camera change here).
- `test/door-cabling-rules.test.ts`: every rule above.
- `npx tsc -p tsconfig.json --noEmit`: clean. `npx vitest run --maxWorkers=1 --exclude "**/*walk*"`: every typical test passes; three browser tests that start their own dev server fail in this worktree with "Cannot find module .../node_modules/vite/bin/vite.js" (the worktree has no `node_modules/vite` of its own), and `device.test.ts` timed out once under one worker and passed on rerun.
