# Job 71: Mountain Lakes BOE, Wildwood Elementary School: i-PRO cameras and Mercury access control (ClickUp 17tn9e9uy8x)

- Job: jobs/Wildwood Elementary School/ ("Wildwood Elementary School, Video Surveillance and Access Control.plt", "Wildwood Video and Access Control.pdf"). Built Nov 14 on 853a7a12. 21 Pages, job check passes.
- Originals: 71-mountain-lakes/originals/ (design.pdf page 2 is Wildwood; bom.xlsx sheet "Wildwood" is the i-PRO access control + camera calculator). Work: 71-mountain-lakes/work/ (wildwood-clean.pdf plan with marks removed, devs.json tag positions, rows71.json Device rows).
- Built: 33 cameras (20 WV-S22500-F3L N2, 8 WV-S8544L corner arm R1, 3 WV-S4576L fisheye P1, 1 WV-S25500-F3L wall arm N1), 7 card reader doors (A1, HID MT15), 19 door contacts (E1), 1 Aiphone IX-DV (A2), MDF (floor 2, field verify) with LP1502 + 3 MR52, IDF 1 (floor 1, Janitors, field verify), no NVR of its own (see 72), 100 Schlage 7410 credentials on the BOM.
- Status key: OPEN, NOTE, WORKAROUND, DECISION.

1. OPEN The i-PRO Typicals take no part swap: `typical swap-part R11 1 --part "i-PRO WV-S8544L"` says the library has no such part (the swap library holds Verkada and door parts only). WORKAROUND: keyed `typical edit --patch` rows (maker, description, partNumber) on R11, N9 and P3. The drawn camera stays the stock shape.
2. OPEN No i-PRO Typical for the WV-S8544L on a corner arm with pendant (the calc buys PACA4W corner mount + PWM40W arm + WV-QSR503-W pendant). The S8544L Block takes R3 (pole). WORKAROUND: R11 (S8543 corner) with rows patched. No Typical for WV-S25500-F3L on its PWM485W arm (N9 is the V3LN): patched N9, the arm row is new and has no drawing.
3. OPEN No i-PRO WV-S4576L (12MP fisheye) Block; used the WV-S4176A Block with --model, P3 rows patched.
4. NOTE The calc counts DPI doors on 3 MR52 + "2 Troves T2MK7F8QMC". Plot lands the 7 readers on LP1502 + 3 MR52 (matches) but puts the 19 contacts on 2 MR16IN boards in one Trove2M2. EDC's calc names no MR16IN. DECISION: kept Plot's (an MR52 has too few spare inputs for 19 contacts once its own doors use theirs). Worth a rule check with Isaiah's calc: does EDC wire DPI to MR52 inputs?
5. NOTE The plan names no closet; the calc says one panel location. DECISION: MDF by the Main Office (floor 2), and an IDF 1 in the lower-level Janitors room for the floor 1 cameras, since the walk from the lower level's east end to the MDF passes 295 ft. Both field verify.
6. OPEN Fisheye cameras get no cone from `device view --heading`: job check flagged C-1-10, C-2-20, C-2-21. WORKAROUND: `--heading 0 --angle 360`. A fisheye should get its round view on its own.
7. OPEN A hidden NVR box (gear hide "IDF 1" nvr) still takes a patch panel and switch port: G page lists "C-1-01 thru C-1-11, NVR-2" on PP-1 and SW-IDF 1. Plot also adds an NVR in each closet; one per school (or district) is EDC's norm.
8. NOTE The IX-DV sits beside the AC-EXT-5 card reader door. Built as its own intercom Typical A2 (IX-DV + angle box, PoE only) so the door's lock is not doubled; the IX-DV's relay to that door is not drawn.
9. NOTE The 4-sensor corner cameras use `--heads even` (0/90/180/270), so each draws four full cones, some across the building. The original aims them out from the corner; `--outward` may fit but it was not tried.
10. NOTE The calc's 2 AX-BTL125 12 V batteries vs Plot's 6 BT126 (two per supply). Kept Plot's.
11. DECISION (with job 72) The district BOM buys one NVR-RL-2-72TB-V3 ("60TB RAID/AI NVR") for all three schools. Only the Lake Drive calc buys it; the Wildwood and HS calcs give storage (57.6 TB, 100 TB) but buy no NVR. Put it in the Lake Drive MDF and hid the NVR Plot adds at Wildwood and HS. The three calcs ask 198 TB for 30 days, so one 60 TB NVR is short: a finding for the original design, not a Plot gap.

## Fixed in Plot (Nov 14, PR #391)
- Gap 1: `typical swap-part <job> R11 CAM --part WV-S8544L` (or "i-PRO WV-S8544L", or a mount such as PWM40W) draws any catalog camera or mount over the drawn one. The BOM buys the new model.
- Gap 2: library R16, the S8544L on a corner (WV-QSR503-W, PWM40W, PACA4W), and N26, the S25500-F3L on the PWM485W kit (its PWM40W arm keys "included with PWM485W" and is not bought twice). The catalog now has WV-S25500-F3L, PWM485W, PWM40W and PACA4W.
- Gap 3: the WV-S4576L is in the catalog with its own Block (block-ip-s4576) and Typical P4.
- Gap 6: with the S4576L's lens known, a fisheye draws its round view with no `device view` flags (checked on a copy: cones ok with the views cleared).
- Gap 7: a hidden recorder takes no patch panel or switch port. Plot now keeps one recorder per building, in the MDF (else the closet with the most such cameras), not one per closet.
- Left: 4, 5, 8, 9, 10 (notes).

## Re-check Nov 15 on lead 0aaea6f1 (rebuild thread)
Re-issued: 22 Pages, check passes.
- 1 FIXED: the i-PRO parts swap now (R1 WV-S8544L, PWM40W, PACA4W; P1 WV-S4576L; N1 WV-S25500-F3L), so all five warnings are gone.
- 3 FIXED by the same swap: P1 draws the S4576L.
- 2, 6, 7 not re-tested.
- Still warns that CR-1-03 is about 285 ft on 22 AWG (design length).
