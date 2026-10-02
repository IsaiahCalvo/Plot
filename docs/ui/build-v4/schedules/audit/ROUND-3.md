# Set schedules fidelity audit, round 3

I ran `scripts/schedules-job.ts` fresh (5 Arch D pages) and rendered it at 400 dpi. Sizes are cap heights. Crops are in `r3-*.png`.

## What round 2 asked for, now

**Fixed:**
- G02 Pathway and Length. Every B01 home-run row shows "Home run to MDF" and a length. C-1-02 shows 89 ft on both cables. B02 rows and IC-1-01 are blank, which is expected because they are not on the route.
- G02 minus sign. It prints as "-", not "?".
- G02 board. "ACP-1-01, board A" and "board B" now match I01's A (LP1502) and B (MR52).
- G02 lock To. It reads "LPS1-ACP-1-01".
- G03 head end. It lists Trove2M2, LP1502, MR52, AL600ULACM, AL400ULPD8, 4 batteries, and SW1.
- I01 Typical form. It reads "A1(L01)", matching Schneider's "A1(SEC-L01)".
- Text alignment, mostly. Termination Location, Manufacturer and Part Number are centered. The merged I01 cells are centered across.

**Partly fixed:**
- G03 cable feet (was must fix). See G03 item 1.

**Withdrawn because the model has no such facts:**
- I01 Lock Type blank.
- G02 switch ports blank.

**Not fixed:**
- K01 amplifier.
- WAP rows.
- Parts with no maker.

Cross-schedule check passes. For each door, the board, reader port, LPS output (D-1-01 Output 2, D-1-02 Output 1, D-1-03 Output 3) and cable codes agree between I01 and G02. For each camera, N01's cable count matches G02 ("(2)A1" goes with two C-1-02 rows). Conductor counts pass: L1 4, L5 6, REX 4, DC 2, lock 2, CAT6 A1.

## Every schedule

1. **Merged cells sit at the top, and Location alignment differs between sheets.** In SEC-I02 (SE-011 p56), "IT Room C-10" and "ACP-C-01" are centered top to bottom in the merged cell. In Plot's I01, "MDF (1-10)" and "ACP-1-01" sit on the first row (`r3-i01-merged-top.png`). Location is centered on N01, matching Schneider's SEC-N01 (p90), but left-aligned on G02 and K01. **Should fix.**
2. **Type and header style.**

   | | Title | Header | Body |
   |---|---|---|---|
   | Schneider SEC-I02 | 4.7 pt | 4.7 pt, white, letter-spaced bold | 5.8 pt |
   | Plot I01 | 6.8 pt | 6.1 pt, gray fill | 6.1 pt |

   Plot is legible and the hierarchy holds. **Isaiah decides** on the gray fill.

## Access Point Schedule (I01) vs SEC-I02 p56 and Columbia I01 p49

1. Columns, order, stacked terminations and the Device List form all match. The added columns are Cables ("L"/"LW") and Lock Type. Lock Type is blank, which is expected. No new findings.

## Camera Schedule (N01) vs SEC-N01 p90

1. Content matches. Location is blank on C-1-05 to C-1-11 because those are untyped B02 devices, which is expected.
2. Installation Detail reads "N1(O01)". Schneider prints "N1". It is consistent with I01, so this is not a finding.

## AV and Paging Schedule (K01) vs SEC-K01A p77

1. **The Termination Board is still generic.** K01A prints "Supervisor 1", port "1". Plot prints "Amplifier", "70 V Zone Output", with no tag and no zone. G02 repeats "Amplifier, 70 V Zone Output". The amplifier is not in G03's head end. **Should fix.**

## Cable Schedule (G02). No Schneider equivalent.

1. **The WAP rows are still empty.** All four rows have no tag. Typical reads "TBD" on WAP-1-01 and is blank on the other three. Cable "TBD / Not chosen yet" is honest. **Should fix:** give tags and treat the Typical cell the same way on all four.
2. Legibility is good (`r3-g02-lengths-boards.png`). Two-line terminations wrap cleanly, and the colors are in the order of the stencil.

## Device Count and BOM (G03). No Schneider equivalent.

1. **The Qty column mixes units.** L5 shows "156 ft" in Qty, while A1 to L4 show a run count with the feet pushed into Where ("13 runs, 6 measured: 692 ft"). The sums are correct (692 = 200+89+89+138+53+123; 376 = 220+156). One column should hold one unit. Put runs in Qty and feet in their own column, or the reverse (`r3-g03-cable-qty.png`). **Should fix.**
2. **Parts with no maker or part number.** Card Reader, Card Reader Wiegand, Door Contact, Battery, U1 and SW1. Print "TBD" or the stencil part. **Should fix.**
3. **The Network Switch row is malformed.** The Description reads "Network Switch, 48 ports SW1", with the tag stuck on the end. Where reads "MDF", while the other head-end rows name their enclosure. Put SW1 in Where. **Should fix.**
4. "Total Devices 22" is correct (1+11+2+1+1+1+1+4). The total cell is left-aligned while the Qty cells are centered. This is cosmetic and folds into item 1.

## Isaiah decides (carried and new)

- Sheet size: ANSI B vs Arch D.
- Row height: 16.7 pt vs 11.9 pt.
- Unlock on FA reads "Yes" on every door.
- Conductor colors in I01.
- N01's extra and missing columns.
- K01's extra columns.
- G02 tag scheme.
- MD counted with no schedule.
- **New:** the "ACP, no Typical yet" device row next to the head end.
- **New:** the gray header fill.

**Count: 0 must fix, 6 should fix, 10 Isaiah decides. FAIL.**
