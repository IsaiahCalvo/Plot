# Final audit 2: door typicals and V10

Independent auditor, 2026-10-02. Commit `5bbcf2e` (circuit tracing and the `a194095` fixes merged), branch `claude/gallant-brahmagupta-12ilw6`. I did not build or fix these typicals. No code was edited. Method: `PROTOCOL.md`, plus the rulings in `docs/spec/v2/typicals-decisions.md` and the one cable table, `docs/spec/v2/cable-codes.md`.

**Result: 23 of 26 door regions PASS (b3-whole, g5-whole, t1-whole fail). V10: both regions PASS. 3 defects, all about cable codes and conductor counts. The three defects from `doors-v10-final.md` are fixed.**

## How I looked
- A scratch copy of `scripts/typical-gen/review.mjs`, changed only in root, output folder and DPI (400). Env as in the AV audits: `SCHNEIDER_DIR=<scratchpad>/schneider/references/schneider`, `BOGEN_DIR=<scratchpad>/stencil-downloads/stencils/bogen/connectivity-drawings`, `RCH_AV_PDF` = RCH AV System Shop Drawings Rev0. Four batches of 7 regions (`REVIEW_ONLY`). Nothing under `review/` or `src/` was written.
- Each region with a source: source | Plot | overlay (red = source only, blue = Plot only, 4 px tolerance). Residual blobs read on the page.
- I diffed the fresh Plot renders against the last audit's 400 dpi renders (`912169c`). Only four changed: a1w-card-reader (L1 → L5), b3-whole, b4-whole and v10-rack. The other 24 are pixel-identical, and their sources are the same pages, so their residuals are the ones already ruled on. I still read each wiring for electrical sense and for codes.
- I also rendered each whole typical (A1, A1W, A1-OSDP, A5, B4, G1, B3, D2, D5, G5, T1, V10) and dumped every cable tag and label-box word.
- Circuit checker: `npx vitest run test/circuit test/door-cabling-rules.test.ts` gives 154 of 154 passing. I also ran `checkCircuit` directly over every door and V10 spec and over the library copies (lib-door-a1, a2, a3, a5, lib-av-v10). Each has 0 problems and 0 `circuitExceptions`, so nothing is waived.

## The three earlier defects
- **B3 L4 column** (`b3-l4-spare-pass.png`): `LU-310-Ryyzz`, the L4 tags and the hinge caption overlay Galaxy p. 127 again. White/Green sit at Galaxy's Red/Black x. The spare Red/Black fan right over "Spare" (the approved difference). Fixed.
- **B4 L2 in the box** (`b4-l2-through-box-pass.png`): L2 breaks out Black, Red, Green and White. Red/Black run straight down unspliced and regroup into L2 to the DS160's 12-30 VDC. The button's NO pole is dotted onto Green/White only. Fixed.
- **V10 key 7** (`v10-key7-pass.png`): bubble 7 sits under the rack, and a short vertical leader runs to the ground bar's underside. It no longer passes the rack corner or rail. Key 3 is alone at that corner. Fixed.

## Legends and cable codes (each typical's tags and label boxes)
- Wiegand: A1W's reader cable is **L5** with 6 conductors. The HID colors are Red +VDC, Black GND, White D1, Green D0, Orange green LED and Brown red LED (`a1w-l5-pass.png`). Library A2 also tags L5.
- RS-485: every other reader cable is **L1** with 4 conductors (A1, A1-OSDP, A5, B4, G1, D5, G5, T1). Galaxy B3 and D2 are also L1 (Black, Red, White, Green), per the 2026-10-02 OSDP ruling.
- Lock: every **L4** that feeds a lock or strike has 2 conductors, Red/Black (A1, A1W, A1-OSDP, A5, B4, G1, B3, D5). Each goes "To Lock Power Supply". L3 contact cables have 2 conductors everywhere.
- REX: L2 has 4 conductors everywhere except B3's lower L2 (defect 1).
- V10: U1 (70 V) and U3 (alert contact, siren) appear. The in-rack UTI1-to-TPU pair is tagged "Audio Pair" with no code, which matches the earlier ruling that in-rack jumpers carry no field code (`av-fixes-2.md` item 8).

## Electrical check, wire by wire
- **A1 / A1-OSDP / A5**: reader 4 conductors to RS-485 A/B and power. L3 goes to the contact. L4 Red/Black go to the lock. L2 Green/White give REX, and Red/Black are spare and stop short. PASS.
- **A1W**: the reader cable is 6-conductor Wiegand. Beeper and Hold are unused, which is right for a 6-conductor run. PASS.
- **B4**: the sensor gets Red (+) and Black (−) through the box. Relay 1 C/NO sits in parallel with the button's NO on Green/White as REX. Maglock power: L4 Red is broken through relay 2 NC–C and the button's NC pole, in series, so motion and the button both drop the maglock. Nothing joins + to −. PASS.
- **G1**: L2 passes through the box unbroken. Black/Red go to the DS160 supply and Green/White to relay 1 C/NO. The approved L4 home run goes to the strike. PASS.
- **B3**: The upper L2 brings White/Green to the 6644-1 Blue leads, and Red/Black are spare. The assembly's Black leads go to the lower L2. L4 runs through the hinge Rd/Bk to the trim, and L2 runs through the hinge Wt/Gn to the REX switches. The circuit is right, but see defect 1.
- **D2**: L2 White goes to the button NO and Green to C. Red/Black are spare. D1 Red/Black go to the operator Open Input. L3 goes through the 6644-1. Circuit PASS. The D1 code is an advisory below.
- **D5**: L2 Green/White are dotted to D1 and the NO pole is the REX. L4 Red is broken between its two dots through the NC pole, so the button breaks strike power. L2 Red/Black are spare. PASS.
- **G5**: the reader is on L1. L3 goes to the contact. D1 goes to the operator Open Input and Common. A glass-break detector on L2 has V+ Red, V− Black, NC White and C Green. Circuit PASS. See defect 2.
- **T1**: Enter, Exit, FACP and General Alarm share one common, spliced in the box as 550 Madison draws it. The readers are on L1. Circuit PASS. See defect 3.
- **V10**: the UTI1 PAGE ONLY T/R go to TPU TEL T/R (Blue/Black). The alert contact is on U3, AUX N.O. goes to the siren on U3, and 70 V/COM go to U1. The COM–GND clip and GND go to the ground bar. PASS, as in the last audit.

## Defects

1. **B3: the lower REX cable (L2, junction box to hinge to exit device) has two conductors** (`d1-b3-lower-l2.png`, Galaxy p. 127 | Plot).
   - Where: b3-whole, wiring view, the second L2 tag under the resistor assembly, through the hinge Wt/Gn pins. The data is cable `L2b`, code L2, conductors White and Green only.
   - Rule: the REX cable has four conductors (cabling rules). L2 is "22AWG, 4 conductors" in the cable table. The approved B3 difference reads "Galaxy B3 and D2 draw a two-conductor REX on Red/Black; Plot draws four." The upper L2 got four, and this one did not.
   - Fix: give `L2b` four conductors. Cut Red/Black in the box at the regroup, over Galaxy's "Spare" (as the upper L2), and keep White/Green on the hinge pins. Keep the hinge pin count and the column x unchanged.
2. **G5: D1 to the sliding-door operator is drawn with two conductors on a four-conductor code** (`d2-g5-d1.png`).
   - Where: g5-whole (an EDC library typical with no source), the OUT-D-xx-yy column. D1 breaks out Red to Open Input and Black to Common, and there are no spares.
   - Rule: D1 is "18AWG, 4 conductors" in the cable table. On SE-011 and EDC typicals, unused conductors break out under the tag and stop short with their color words (A1 L2). B4 and D5 draw D1 with all four.
   - Fix: either draw D1's White/Green as spares that stop short, or use a two-conductor code (E1 22/2 is the table's "door relays" row). I recommend E1, because a dry Open Input needs one pair.
3. **T1: cable tags outside the one cable table** (`d3-t1-codes.png`, 550 Madison p. 76 | Plot; `d3-t1-box.png`).
   - Where: t1-whole, junction box and device tags. The FACP pair is tagged `2C#18AWG`, which is not a code. The two valid-pass outputs (TS-PEDX-IN-VALID, TS-PEDX-OUT-VALID) are tagged **L4**, which is now "Door lock, 18/2", though they are dry signal outputs, not a lock. D1 (18/4) is drawn with two conductors and no spares.
   - Rule: `cable-codes.md`: "the codes printed on their [typicals'] wiring use it." T1 is an EDC preset, so it is not a 550 reproduction bound to 550's words. Its own note says "550 Madison's words and cables". 550 used L4 for "lock or spare" at 18/4.
   - Fix: tag the FACP pair **E2** (18/2). Tag the valid and alarm outputs with a two-conductor signal code (**E1** 22/2) in place of L4 and D1, or draw D1's spares. Keep the label boxes and splices as they are.

## Advisories (not counted)
- D2 (Galaxy reproduction) draws D1 on two conductors, as Galaxy p. 124 does. Galaxy's own D1 is 18/4. This is faithful to the source, so it is not a defect, but it reads the same as defect 2. Isaiah may want the same answer for both.
- G5 puts a glass-break detector on **L2**, the REX code. Its V+/V− and NC/C fit a 4-conductor cable, but the code says "Request to exit". A separate code (or D1) may read better.
- U4 (page audio pair) is in the table, but no typical uses it now (V10's in-rack pair carries no code by ruling).
- Open from before: A1-OSDP door size, the A1 code for CAT6, the TPU's full output strip, the UTI1 "TEL BAL" and TGB bond.

## Count

| Region | Result | Region | Result |
|---|---|---|---|
| a1-elevations | PASS | b4-push-maglock | PASS |
| a1-elevations-42x96 | PASS | g1-whole | PASS |
| a1-key-list | PASS | g1-elevations | PASS |
| a1-home-runs-label-boxes | PASS | g1-wiring | PASS |
| a1-card-reader | PASS | b3-whole | **1 (defect 1)** |
| a1w-card-reader | PASS (L5, HID swap) | b3-elevations | PASS |
| a1-door-contact | PASS | d2-whole | PASS |
| a1-lock-rex | PASS | d2-wiring | PASS |
| a1-hinge | PASS | t1-turnstile-io | PASS (550's words) |
| a1-whole | PASS | t1-whole | **1 (defect 3)** |
| a1-osdp-whole | PASS | d5-whole | PASS |
| b4-whole | PASS (fixed) | g5-whole | **1 (defect 2)** |
| b4-elevations | PASS | v10-wiring | PASS |
| b4-motion | PASS | v10-rack | PASS (fixed) |

Doors: 23 of 26 PASS. V10: 2 of 2 PASS. Circuit checker: 0 problems and 0 exceptions on every door and V10 typical, library copies included.
