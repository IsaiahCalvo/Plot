# Set schedules fidelity audit, round 2

Fresh run of `scripts/schedules-job.ts` (5 Arch D pages), rendered at 400 dpi. Sizes are cap heights. Crops: `r2-*.png`.

**Fixed since round 1:** title size (6.8 pt cap vs 6.5 pt headers), centered headers and code cells, Reader 1 double-booking (D-1-02 and D-1-03 now sit on boards A and B), D-1-0x point names, Point Description, type-coded Device List, stacked terminations, Access Control Board column, camera Location, Fixed / Mini-Dome Camera split, Indoor, Recessed, K01 Location and Termination Board and Port columns, G02 Location, To = SW1, access terminations, all four WAP rows, double-counted door contacts, BOM Item codes. Conductor counts still pass (L1 4, L5 6, REX 4, DC 2, lock 2, CAT6 A1).

## Every schedule

1. **Text-cell alignment.** Schneider centers Location, Termination Location, Manufacturer and Part Number (SE-011 N01 p90, K01A p77) and centers the merged Termination Location and Enclosure cells (SEC-I02 p56). Plot left-aligns those cells and puts the merged cells at the top left. Should fix.
2. **Sheet size.** Schneider fills an ANSI B sheet. Plot's tables fill the top 5 to 30 percent of Arch D. Isaiah decides.
3. **Row height.** Camera rows are 16.7 pt in Plot and 11.9 pt in N01, with similar body caps (6.3 pt vs 5.8 pt). Isaiah decides.

## Access Point Schedule (I01) vs SEC-I02 p56, Columbia I01 p49

1. **Typical form.** Schneider prints "A1(SEC-L01)". Plot prints "A1". Should fix.
2. **Lock Type is blank.** Columbia fills it ("FSaf"). Should fix.
3. **Unlock on FA** reads "Yes" on every door. Isaiah decides.
4. **Conductor colors.** Schneider writes "REX(L2-WHT/GRN)-INPUT/IN1" and "LU(L4-RED/BLK)-O1". Plot's I01 has no colors; G02 has them. Isaiah decides.

## Camera Schedule (N01) vs SE-011 SEC-N01 p90

1. Content now matches Schneider's form, including "(2)A1" on C-1-02, which matches the two G02 rows.
2. **Columns.** Plot lacks Surface, Ceiling Type and Wall Type. It adds Mount Height, Lens, Set To, Heading, Purpose, Reach and IP Address. Heading is 0° on all 11 rows and IP Address is empty. Isaiah decides.

## AV and Paging Schedule (K01) vs SEC-K01A p77

1. **Termination Board and Port are generic.** K01A prints "Supervisor 1", port "1". Plot prints "Amplifier", "70 V Zone Output" (no tag, no zone number) and "SW1" with a blank port. The amplifier is not a device in the job or the BOM. Should fix.
2. **Extra columns:** Tap, Cable Tag, IP Address (empty). Isaiah decides.

## Cable Schedule (G02). No Schneider equivalent.

1. **Pathway and Length are blank on every row**, including every B01 row on the drawn 3/16" home run. Must fix. (Crop `r2-g02-...`.)
2. **The minus sign prints as "?".** "Black: LPS1-ACP-1-01 Output 2 ?" on all three lock rows. The PDF uses WinAnsi Helvetica, which has no U+2212. Must fix.
3. **The board is missing.** D-1-02 (board A, LP1502) and D-1-03 (board B, MR52) both read "ACP-1-01" and "Reader 1 IN DC / IN REX" in G02. An installer can't tell which board gets which cable. Must fix.
4. **Lock "To" wording.** G02 says "Lock Power Supply, ACP-1-01". I01 and G02's own Terminations say "LPS1-ACP-1-01". Should fix.
5. **Switch ports are blank** on all camera and IP speaker rows. Should fix, or print "By IT" on purpose.
6. **WAP rows.** No tags. Typical reads "TBD" on WAP-1-01 and is blank on the other three. Should fix.
7. **Tag scheme.** Tag "C-01-01" for device C-1-01, tag "CR-D-01-01" for door D-1-01, and Cable "L1 (L)". Isaiah decides.

## Device Count and BOM (G03). No Schneider equivalent.

1. **The head end is missing.** I01 names boards LP1502 and MR52 and supply LPS1. G02 names SW1 and an amplifier. The BOM has only "ACP, no Typical yet" with no maker or part. Must fix.
2. **Cable is counted in runs, not feet.** The counts are right (A1 13 = 12 camera + 1 speaker), but you can't order from them. Must fix once G02 has lengths.
3. **Parts with no maker or part number:** Card Reader, Wiegand Reader, Door Contact, and U1 speaker cable. Should fix.
4. **MD (motion) counted with no schedule.** Isaiah decides.

**Count: 5 must fix, 8 should fix, 8 Isaiah decides. FAIL.**
