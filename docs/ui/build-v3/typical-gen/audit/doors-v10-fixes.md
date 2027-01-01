# Fixes for the three defects in doors-v10-final.md

2026-10-02. This fixes the three defects in `doors-v10-final.md`. Renders were rebuilt with `scripts/typical-gen/review.mjs` (`SCHNEIDER_DIR`, `BOGEN_DIR` and `RCH_AV_PDF` set as in the earlier AV audits), and each fix was compared at 400 dpi with the auditor's overlay (red = source only, blue = Plot only, 4 px tolerance). The rebuild changed only the B3, B4 and V10-rack renders. Every other region is byte-identical.

## 1. B3: L4 column back at Galaxy page 127 (`doors-v10-fixes/b3-l4-column-ov.png`)
- **Cause.** The hinge strip lines up its pins with the last cable through it, which is L2. It counted all four L2 conductors, including the spare Red/Black that are cut at the top of the box. That moved the strip one pitch left, and L4, its tags and the hinge caption moved with it. The four-conductor fan was centred on the cable, so White/Green, and the resistor assembly with them, also moved one pitch left.
- **Fix.** The strip now skips a spliced cable's cut spares (`wiring-layout.ts`). A new cable field, `boxCenter`, sets which box conductors the column centres on (`wiring-splices.ts`). B3's L2 centres on White/Green, so they sit where Galaxy draws its REX pair, and the spare Red/Black fan to the right with "Spare" under them, as SE-011 A1 does.
- **Check.** `LU-310-Ryyzz`, `Electrified Power Transfer Hinge` (x 1.5174 in), `Resistor Assembly` (1.8208) and `GRI 6644-1` (2.1639) match `b671639` exactly. The overlay leaves only the approved difference in blue: the spare pair, "Spare", and the White/Green colour words.

## 2. B4: L2 Red/Black drawn through the junction box (`doors-v10-fixes/b4-l2-in-box.png`)
- L2 now breaks out all four conductors in the box: Black, Red, Green, White. Green/White stay where they were, and the push button's NO pole is spliced onto them on the same rows (dots and links unchanged). Red/Black run straight down on their left with their colour words at the breakout and at the regroup, Schneider's way for a conductor that passes through. They regroup into L2 and land on the DS160's 12-30 VDC − (Black) and + (Red).
- No splice touches Red or Black. No splice link crosses them, because they sit on the side away from D1. A test now checks both points (`test/door-cabling-rules.test.ts`).
- The overlay against SE-011 page 83 shows only the new Red/Black conductors in blue. Everything else in the box is unchanged.

## 3. V10 rack: key 7 (`doors-v10-fixes/v10-key7.png`)
- The ground bar is now keyed from below. Bubble 7 sits under the rack, under the bar's centre, and a short vertical leader runs up to the bar's underside. Like every rack key, it has to cross the rack outline once, here the bottom edge. It no longer passes the rack corner or the rail, and it crosses no other part, leader or dimension.
- Key 3 (the rack) still lands on the rack's left side near the bottom, so only one pointer now reaches that corner.

## Checks
- `npx tsc -p tsconfig.json --noEmit`: clean.
- `npx vitest run --maxWorkers=1 --exclude "**/*walk*"`: 119 files and 1,594 tests passed before the new B4 test was added. The cabling-rules file now passes 27 of 27.
- Files changed: `wiring-layout.ts` (strip anchor), `wiring-splices.ts` (`conductorX`), `types.ts` (`boxCenter`), presets `door-pair.ts` and `door-separate.ts`, and `av-rack.ts` (ground-bar key). The edits are small and local. No other wiring path changed.
