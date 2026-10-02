# EDC library typicals: fixes for the re-audit

Fixes for `edc-library-reaudit.md` (2026-10-02). Crops are in `edc-library-fixes-2/`. New source: Verkada's accessories catalog (`docs.verkada.com/docs/accessories-overview.pdf`, read 2026-10-02) and i-PRO's WV-QWL500-W operating instructions.

**Result: the 4 defects and the 5 out-of-scope typicals are fixed.** Every built-in typical passes the circuit checker. Fresh renders for all of them are committed, including the five new library regions.

## 1. The motion sensor's power on each controller (A6, A9, B5)

The terminal names are now Verkada's printed words, and the notes say when the AC12's output is live.

- **AC42:** `12V+` and `12V-` at the top of the AUX block (AC42 guide p.18). 250 mA (p.7). Mains-powered, so always live.
- **AC62:** `12V+` and `12V-` in the AUX1 block (AC62 guide p.20). 1 A (p.8). Mains-powered.
- **AC12:** its AUX block has no 12 V. The output is `Out + -` on the orange `12V` header at the top of the board (AC12 guide p.7), 100 mA (p.4). The power table (p.5) says "DC Power Out: No" on plain 802.3af PoE and 100 mA on PoE+, PoE++ and DC input. So the AC12 does not need a separate supply. A PoE+ switch port is enough.

What changed:
- L2 now lands Red on `12V+ (AUX; AC12: 12V Out +)` and Black on `12V- (AUX; AC12: 12V Out -)`. The terminations line and the trace bar read that way (`REX_HOME` in `door-verkada-parts.ts`).
- A new note on all three typicals, "Motion Sensor Power", says where Red and Black land on each controller, that the AC12's 12V Out is off on plain 802.3af PoE, and to power the AC12 from PoE+ (802.3at), PoE++ or 12 VDC. It also says what a dead sensor does. The DS160 in fail safe reads as motion with no power (Bosch Fig. 8), so on A6 and A9 REX1 stays on, and on B5 the maglock stays released. Crop: `b5-sensor-power-note.png`.
- The checker's port is renamed "12V output (AUX on the AC42 and AC62, 12V Out on the AC12)", still rated at the AC12's 100 mA.
- `verkada-doors.md` and `circuit-tracing.md` use the new names. The A9 phone walk (`scripts/intercom-door-walk.mjs`) expects the new trace words. It was not run here.

## 2. N13: F1's label box and color words

- **Color words:** each one now starts one text height (5 pt) in from its box edge, and the breakout is long enough to hold it (`camera-wiring-feed.ts`). Crop: `n13-f1-words.png`.
- **Label box:** F1 gets none, on purpose. It is a short local cable between two parts inside the pole box. Schneider labels only the runs that leave a box. Columbia O2's patch cables inside its box have a tag and no label box. N1, the home run, keeps its label box. This is recorded in the review region's notes.

## 3. Q3: the visor

The CB63-TE is now Verkada's own side view, lifted from the datasheet's vector drawing (p.3, scaled from its 11.85 in dimension). The visor is part of the body's closed outline: the top line runs the full length, and the front edge slants back. Script: `scripts/typical-gen/extract-verkada-cb63.py`. Art: `symbols/verkada-cb63-art.ts`. The pole mount's bubble moved to halfway down, between the two straps, so it no longer sits on a strap line (N12 and N13 too). Crop: `q3-visor.png`.

## 4. Floating caps and missing arms (N4, N5, N6, R2, R3)

Each is now drawn as one joined stack, as S1 and S2 are (`onO2Pole` and `onP3Wall` in `camera-library.ts`).

| Typical | Fix | Crop |
|---|---|---|
| N4 | ACC-MNT-ARM-1's plate on the stone wall's face, the cap on the arm's 1.5 in NPT end, the CD63-E on the cap, at S2's scale. The patch cord enters the plate's back through the wall. Bubbles on their parts | `n4-arm-joined.png` |
| N5 | Verkada's dome on an outside corner takes three mounts: CORNER-1, ARM-1 on its face plate, and PEND-1 (catalog p.6 lists CORNER-1 and PEND-1 as ARM-1's mounts). N5 had the arm as the pendant and no cap. Now bubble 2 is PEND-1, bubble 3 is ARM-1, and a fifth key line and bubble name CORNER-1. The notes move down one line | `n5-corner-arm-cap.png` |
| N6 | The pole mount ends at the pole's face; arm, cap and dome hang joined. O2's grey arm underside and pendant canopy lines are gone | `n6-cap-on-arm.png` |
| R2 | Joined as N4. The cap is now ACC-MNT-YPEND-1, the two-camera pendant cap. Verkada lists PEND-1 for domes and fisheyes only (p.16) and YPEND-1 for the CY53-E (p.23). The key reads "Verkada, Pendant Cap, ACC-MNT-YPEND-1", so it stays on one line | `r2-ypend-on-arm.png` |
| R3 | Joined as N6. i-PRO fixes the camera to the bracket by the camera's own attachment plate (WV-QWL500-W instructions, step 5), so the Axis pendant kit is gone. Key item 2 reads "i-PRO, Attachment Plate (included with Camera)" | `r3-plate-on-arm.png` |

Mount art now uses Verkada's published sizes (catalog): PEND-1 Ø 6.1 x 1.4 in (it was drawn 3.2 in tall), ARM-1 9.25 in reach with a 5.0 in plate, CORNER-1 7.5 in tall and 7.9 in deep. N12 and N13 use PEND-1 and ARM-1 too, so they were re-rendered.

As on S1, N6 and R3 drop O2's surge protector bubble "2", which named O2's pendant kit.

**The other camera typicals:** I rendered all 25 library cameras. Only these five had the fault. N1, N8 and P2 have recessed mounts, and the rest have no separate mount part.

New code: `TypicalSpec.sceneCopy` draws scene items again with new words (N5's fifth key line and bubble). A stack can now start with a part the scene never had.

## Renders

`REVIEW_ONLY=a6-verkada-whole,a9-verkada-intercom-whole,b5-verkada-whole,lib-n12-pole-cat6,lib-n13-pole-fiber,lib-q3-lpr-pole,lib-s1-ptz-pole,lib-s2-ptz-wall,lib-n4-dome-wall-arm,lib-n5-dome-corner,lib-n6-dome-pole,lib-r2-dual-wall-arm,lib-r3-multi-pole`. The five new regions sit beside the page they copy: Rock Center P3 for N4, N5 and R2, and Columbia O2 for N6 and R3. S1 and S2 came out byte-identical to `174f187`, so those committed renders match the code.

## Checks

- Circuit checker (`npx vitest run test/circuit/`): every built-in typical passes.
- `npx tsc -p tsconfig.json --noEmit`: clean.
- `npx vitest run --maxWorkers=1 --exclude "**/*walk*"`: everything passes except `title-block-pixels`, whose browser start timed out under the full run. It passes alone (14 of 14). The first run also caught R2's longer key text wrapping into key 3, and the shorter wording fixed it.

## Questions for Isaiah

1. I recommend leaving F1 without a label box, since it never leaves the pole box.
2. I recommend checking R3's wall bracket. i-PRO's WV-S8544L accessory list names WV-QWL501-W and WV-QWL506-W, not WV-QWL500-W. I left the product as it was.
