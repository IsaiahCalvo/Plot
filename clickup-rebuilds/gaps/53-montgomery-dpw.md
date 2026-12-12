# Job 53: Montgomery Township DPW cameras (ClickUp 17tn9e9g78p)

- ClickUp: read only. Originals in 53-montgomery-dpw/originals/: layout.pdf (System Surveyor export on a Google aerial, John Melluso, Oct 9), calculator.xlsm, sow.docx. Not downloaded: "DPW Layout.png" (the customer's aerial before the survey).
- Job: jobs/Montgomery DPW/ ("Montgomery Township DPW Cameras.plt", "Montgomery DPW Cameras.pdf"). Built Nov 14 on 0f45956b.
- 9 pages on 11x17. `job check` passes 11/11. 5 Devices, 5 cable rows (estimates, 65 to 200 ft).
- The design: 4 CH63-E on corner mounts with large arm and pendant cap, each with a 90 W PoE++ injector; 1 CB52-E on a square junction box with a 60 W high-surge injector, aimed at the driveway; 5-year licenses; 5 new CAT6 runs (SOW). The survey names the bullet CB62-E; the calculator buys CB52-E, and I followed the calculator.

## How it was built
1. Plan: the aerial placed --fit, uncleaned. Working scale 10 px/ft off the parked cars (15 ft, my measure), printed NTS.
2. Spots from the export's icons (work/spots.json). Survey cones on the multisensors are default fans; heads set outward by me (north corner 270/330/30/90, west 180/240/300/0, east 0/60/120/180, south 270/330/30/90). Bullet 223° from its cone.
3. One IDF, owner network, wall and rack existing. Neither the SOW nor the survey names it; I put it in Building 14, the middle of the yard (from the Public Works Office every CH63 run was 300 ft and up).
4. Typicals: R1 = library R14 (CH63-E corner, large arm), Q1 = library Q1 bullet retyped CB52-E with a square junction box row.
5. All cameras on outdoor cable A7 (set by hand). 60 W HS injector as a BOM row.

## Plot vs the design
- Same cameras, mounts and licenses. Plot adds the four 90 W injectors on its own (INJ-1 to INJ-4 in the IDF), matching the design; I first added them as a BOM row too and removed it.
- Plot buys a Ditek surge protector on the bullet (Q1); the design uses the high-surge injector instead. R14 lists a junction box (note 2) the design doesn't buy.
- Plot doesn't add the CB52-E's 60 W injector (BOM row).
- Beyond the design: riser, system diagram, cable and patching schedules, closet list, details.

## Plot gaps and faults
Broken
1. A camera retyped to CB52-E draws no cone ("No lens figures" in the Camera Schedule): Plot has no lens data for it.
2. Q1 still draws the CB62-E after the row says CB52-E; `swap-part --from Q5` only brings the CB62-E. Issue warns on every run.

Missing
3. No CB52-E part, Block or Typical (Verkada's 5MP bullet).
4. No high-surge injector (ACC-POE-60WHS-NA) on a bullet; Plot reaches for a Ditek.
5. Multisensor heads have no "outward from a corner" pick; each corner's four headings typed by hand.

## Open (EDC's picks, logged, never asked)
- IDF in Building 14 (field verify); lengths are estimates at 10 px/ft.
- Head aims as above; CB52-E as the calculator says (survey CB62-E).
- Not judged in a separate look pass yet.

## Fixed in Plot (Nov 14, PR #383)
- Gap 3: CB52-E is in the camera catalog with lens figures (99° to 41°), a Block (block-vk-cb52), library Typical Q6 (CB52-E bullet, exterior wall) and library part verkada-cb52-e. It draws a cone now.
- Gap 5: `device view <job> <camera> --outward 0` aims a corner multisensor away from the building, heads spread over the half circle (0 gives 270, 330, 30, 90, as typed by hand on this job).
- Gap 4 left as a job pick: the bullet Typicals keep EDC's usual Ditek at the box. For a job that buys the high-surge injector instead, `gear add <job> <closet> POE60HS` puts ACC-POE-60WHS-NA on the wall and in the BOM; drop the Ditek row from the Typical.
