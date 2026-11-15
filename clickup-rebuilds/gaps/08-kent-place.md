# Kent Place School (ClickUp 86ahdnh7n): gaps found while rebuilding in Plot

Job: /mnt/project-files/clickup-rebuilds/jobs/Kent Place (PLT, job Excel, issued set "Kent Place Set.pdf", 44 pages, Arch D).
Inputs: ../08-kent-place/originals/ (EDC design PDF 4 pages, Bogen T-111.A first floor paging plan, JCJ VE progress set). Build scripts: ../08-kent-place/work/.
ClickUp calls used: 4 (get_task + 3 downloads). No Visio, Excel or SOW on the task; the EDC design PDF carries the BOM.
Status key: OPEN, WORKAROUND, NOTE, FINDING (a real design point the original missed).

## What was built
- B01 First Floor Security, B02 First Floor Paging, B03 Second Floor, B04 Third Floor: JCJ plan pages cropped, scaled off the gym's 12 ft center circle, set at 1/16" on Arch D and stacked so floors line up.
- 102 Verkada cameras from the EDC tags (63 CM42, 21 CD52-E, 13 CF81-E, 5 CH52-E), each aimed the way the EDC triangle points. Old tags (INT-5, EXT-3, AC-D-7...) kept in each Device's Old tag.
- 19 card reader doors (AD34, Typical A1 = Verkada mortise lock with REX switch) and 8 intercom doors (TD52 as the door's own controller, A2), matched by EDC's "Intercom-N tied to AC-Door-M" notes.
- MDF (1b30), IDF 1 (2nd floor IDF), IDF 2 (3rd floor IT), backbones, AC62 + AC42 in the MDF, AC42 in each IDF (matches the EDC BOM: 1 AC62, 3 AC42, ACC-BAT-18AH x1, ACC-BAT-4AH x3).
- First floor paging read off the Bogen plan (room names line it up with the JCJ page): 52 CSD2X2VRU, 6 SEC4T, 9 MB8TSLVR, 24 SPT15A, 4 BDT30A, 11 AT10A, Nyquist head end, 7 amplifiers by zone.
- Set: cover, legend, drawing list, riser, patching, wall layouts (G), panels (H), access point/camera/cable/paging schedules, BOM with licenses, typicals. Checked in the desk (browser) and the issued PDF.

## Findings the original set never caught (left for the designer)
- F1 FINDING: five field house cameras (C-1-21, 22, 38, 39, 60) are 320 to 405 ft from the MDF by Plot's estimate; CAT6 stops at 295 ft. Needs an IDF in the field house or extenders. Card readers CR-1-06/07 are 285-290 ft (OSDP on 22 AWG stops at 250 ft).
- F2 FINDING: Bogen put 19 SPT15A + 4 BDT30A exterior horns on one NQ-A2120. One 120 W channel would carry 142.5 W; Plot caught it. Fixed in the job by splitting Exterior West / Exterior East over the amp's two channels.
- F3 FINDING: EDC tags repeat: INT-30 is on floor 1 and floor 2, INT-FE-5 twice on floor 1, INT-61 twice on floor 3. The plan shows 13 fisheyes; the BOM orders 12 CF81-E and 96 camera licenses for 101 cameras.
- F4 NOTE: the Bogen plan's theater/dance block sits where the JCJ VE page has open site (newer layout), so the six SEC4T land outside the JCJ outline.
- F5 NOTE: no clock information anywhere in the task, though its title says Clocks. Paging covers floor 1 only (Bogen gave floor 1 only).

## Plot gaps (shared ones sent to the hub)
1. OPEN (shared) `sheet scale --snap` names scales as they read on 11x17, even when the job prints on Arch D. To get a true 1/16" on Arch D you must snap to 1/32"; there is no way to type "1/16 on Arch D" (snap refuses "1\" = 34'-11\""). WORKAROUND: `act calibrateDrawingScale` with snapTo 0.0052083 (canvas inches per real inch).
2. OPEN (shared, big) A multi-page architect PDF is stored whole inside the PLT once per Sheet that uses a page (3 sheets x 5.4 MB = 21.9 MB PLT), and .plot-history keeps a full copy per step: 398 MB of history after ~15 commands on the network share; each command took 4-10 s and a 129-Device add over 2 min. WORKAROUND: split the PDF into one page per file (PLT 7.5 MB), work on a local jobs root, copy back without history. Plot should store one copy of a plan file per job (by hash) and history as diffs.
3. FIXED (Nov 13: Land all hands on to SW-2, then new switches) `closet land-all` fills the first 48-port switch and stops: 13 cameras, 8 intercoms and the paging head end were left unlanded although the wall layout already showed SW-2. land-all then says "No data cables wait", while Issue says they are not landed. WORKAROUND: patching import with Switch SW-2.
4. OPEN (shared) PoE check says SW-2 is a "TL-SG1016PE, 110 W (Plot's default)" while the MDF wall layout and gear list say SW-2 is JL675A (370 W). `gear set MDF SW-2 --model SW48` says "already reads that way". Issue keeps "Paging (must fix): SW-2 feeds 204 W" (the 8 TD52 intercoms).
5. FIXED (Nov 13: device set PA-1-01 --switch takes the head end) PA-1-01 (Nyquist head end): Issue says "its cable PA-01-01 (A1) has no far end", but `device set PA-1-01 --switch` refuses: "PA-1-01 is not an IP Device". No way to clear the warning.
6. OPEN (shared) Library V9 (Volume Control) fails `plot check`: "Two wires on one terminal: the volume control's COM has U1 Black and U1 Black."
7. OPEN (shared) Typed amplifier models keep V18's words: NQ-GA40P3, NQ-GA20P2 and NQ-A2120 all print "Nyquist Amplifier, 2 x 120 W at 70 V" on the BOM, and the wall layout draws every AMP as NQ-A4060-G2 whatever its Model.
8. OPEN (shared) No Verkada outdoor dome on a wall arm (ACC-MNT-ARM-1). EDC orders 21 CD52-E on arm mounts; the nearest Typical is N16 (L-bracket), so the BOM buys 21 LBRAC instead of ARM. No CD52-E / CF81-E / CH52-E / TD52 Blocks either (older Verkada models; typed as Model on the CD53 / CF83-E / CH53-E / IC Blocks; that works).
9. OPEN (shared) Licenses are 3-year only. EDC quoted 5-year (LIC-CAM-5Y, LIC-CH52-5Y, LIC-AC-5Y, LIC-TD-5Y). Needs a job-wide license term.
10. OPEN Pendant caps: EDC orders 26 ACC-MNT-8 pendant caps (cameras on open ceilings: gym, theater, field house). Plot has no CM42 pendant Typical; the plan does not say which cameras, so none were added.
11. NOTE A full first floor at 1/16" with cameras, doors and 106 speakers on one Sheet was unreadable (bubbles over the whole plan). Splitting paging onto its own Sheet (B02) fixed it. Plot could suggest a per-system Sheet when a plan passes ~150 bubbles.
12. NOTE Adding a second plan Sheet for floor 1 after recording revision 0 left it off the revision row; needed `front revision --edit 0 --put-in B02`. Issue does not warn that a plan Sheet has no revision.
13. NOTE On the desk, the first Sheet opened showed devices but no floor plan or notes for ~3 s (10 MB job); later Sheets painted at once.
14. NOTE The AMP and PA head-end Devices must sit on a plan; their bubbles crowd the MDF on the paging Sheet. A head-end Device homed to a closet could live on the riser/wall layout only.

## Floor plan walk, desk vs issued PDF (Nov 3, thread "Walk rebuilt jobs' floor plans")
Method: copy of the PLT, desk in Chromium vs `plot page render` per plan Sheet; screens and all jobs in clickup-rebuilds/floor-walk/.
- BUG (desk): B01-B04 draw the plan AND the Devices turned about 12 degrees (clockwise from Issue); Issue, pdf.js and poppler all show the source plan (floor-N.pdf, page 1, no /Rotate) straight. Devices sit on the right rooms on both, so the desk turns the whole Viewport, not just the picture. No turn is stored in the PLT (Turn plan is 90 degree only). Sheets use template edc-arch-d-v1 (Arch D 36x24) while the job layout is 11x17; suspect the desk's Arch D Sheet on an 11x17 layout path. Screens: floor-walk/kent-B03-desk-vs-pdf.png, kent-B03-desk.png.
- Desk: the 20 MB plans take over 4 s to show; B01/B02 showed devices on blank paper at first.
- Desk saved on open: Notes x on B03/B04 26.71 -> 26.19.

## Nov 9 audit fixes (fixer B, wfix build 120dcede; hub decisions for amps and long runs)
Changed (backup in scratchpad/fixbak/Kent Place/):
- Gap 8: `plot device set "Kent Place" C-1-31..C-1-47 C-2-19..C-2-22 --typical N20` (all 21 CD52-E), then `typical delete N2` and `typical renumber` (N20 is now N2, "Verkada CD52-E Outdoor Dome – Wall Arm"). The BOM buys ACC-MNT-ARM-1 x21 + ACC-MNT-PEND-1 x21; the LBRAC is gone.
- Gap 9: `plot schedule licenses "Kent Place" 5` (LIC-CAM-5Y, LIC-CAM-MLT4-5Y, LIC-AC-5Y, LIC-TD-5Y).
- DESIGN CORRECTION (hub decision), overloaded amps. Ratings come from Bogen's sheets: NQ-GA20P2 20 W, NQ-GA40P3 40 W, NQ-A4060-G2 2 x 120 W at 70 V. `device set AMP-1-03 --model NQ-GA40P3` (22.5 W on 40 W, 56%). `device set AMP-1-02 AMP-1-07 --model NQ-A4060-G2` (45 W and 55 W on 120 W, 38% and 46%). The original typed NQ-GA20P2 / NQ-GA40P3 here.
- DESIGN CORRECTION (hub decision), long runs. The originals show only the MDF (1st floor) and a Level 2 IDF near it (arch-ve-progress p26); there is no closet near the Field House. Added a new IDF:
  - `closet add --floor 1 --name "IDF FH" --room "Storage"` (network by others, Aruba), spotted in the Storage strip east of the Gym (B01 27.15,12.15).
  - `device set C-1-21 C-1-22 C-1-38 C-1-39 C-1-60 CR-1-06 CR-1-07 --closet "IDF FH"`, then `closet land-all "Kent Place" "IDF FH"`. The nearest-closet rule also moved C-1-17/18/25/29/30/37/40/41/53/54/58/59 and IC-1-05..07 there, which shortens their runs.
  - New controller ACP-1-03 (AC42 + AL600ULACM, plus wall layout G05) for doors D-1-06/07. `panel assign --pairs` keeps every other door on its rev 0 port.
  - Backbone IDF FH to MDF: `riser backbone edit --cables N1` (6-strand OM3 armored fiber; it measures 304 ft, past CAT6's 295 ft). FE-1 was added in IDF FH.
- Gap 3 of the audit (35 old-label warnings) plus the changes above: recorded revision 1 "Reissued: amps upsized, IDF FH added, cable tags corrected" (11/09/26, basis JCJ VE Set 8/15/24, by EDC). It was recorded after the design changes, so no "rewire" warnings are left.
Re-issued `Kent Place Set.pdf`: 45 pages (G05 IDF FH wall layout is new), 1 warning: "Not landed: PA-1-01's cable PA-01-01" (gap 5, code: `device set --switch` refuses a non-IP Device).
The wfix BOM now buys the typed paging models (CSD2X2VRU 52, SEC4T 6, MB8TSLVR 9, SPT15A 24, BDT30A 4, AT10A 11, NQ-GA40P3 3, NQ-GA20P2 1, NQ-A4060-G2 2 + head end, NQ-A2120).
Left (code):
- K01/K02 paging schedule still prints each Typical's model (S86T725PG8WBR, WBS8T725BR, AT35A, NQ-A4060-G2 on every AMP), not the typed Model.
- BOM still buys RE84 + TB8 x58 (the V4 Typical's back can and tile bridge) for drop-in CSD2X2VRU tiles.
- AMP-1-07 is not drawn on the MDF wall layout (G02). This was already so before today's change.
- The new N2 (library N20) wiring says "To Ditek Surge Protector in IT Room" (same as Noor).
- The C01 riser and BOM still count U1 as 106 home runs.
Left (data / For Isaiah): U1 and N1 have no maker or part number (no source). 26 ACC-MNT-8 pendant caps (gap 10): no CM42 pendant Typical, and the plan does not say which cameras.

## Nov 9 design fixes
Backup: scratchpad/fixbak/design/Kent Place/. CLI: w33 (PR #33 head).
- PA-1-01 landed: `device set PA-1-01 --switch SW-MDF --switchPort 17` (port 17 was free on SW-MDF; this build takes it, gap 5 is closed).
- Zone Building (55 W on a 1,830 ft loop; Bogen's chart, 18/2: 415 ft at up to 100 W, 1,400 ft at up to 30 W) split by plan x = 15 into two home-run loops: Building West (24 speakers, 28 W, 820 ft) and Building East (23 speakers, 27 W, 905 ft), both 18/2, limit 1,400 ft. `device set <tags> --zone "Building West"|"Building East"`; `device set AMP-1-07 --zone "Building West, Building East" --cable "A1,(2)U1"` (NQ-A4060-G2, 2 x 120 W bridged: 23% each). AMP-1-06 (NQ-GA40P3) had also listed Building but fed nothing; its Zone is now blank and it stays as the spare.
- Zone Exterior East (82.5 W on 835 ft; 415 ft allowed) split into Exterior East North (SPK-1-01, 09, 14, 17, 20: 37.5 W, 335 ft) on AMP-1-05 channel 2 and Exterior East South (SPK-1-95, 96, 99, 100, 102, 103: 45 W, 480 ft) on AMP-1-02's spare channel 2 (120 W, 38%). Both 18/2, limit 830 ft at up to 50 W. `device set AMP-1-05 --zone "Exterior West, Exterior East North"`, `device set AMP-1-02 --zone "Field House, Exterior East South" --cable "A1,(2)U1"`.
- No amplifier added: only spare channels used. Speakers and taps are as before (95 speakers, 286 W). Source for the limits: Bogen's wire loss chart as Plot holds it (paging-products.ts BOGEN_LOSS_FEET).
- B02 note 4 added (the two split zones, group each pair as one page zone in Nyquist). The Notes frame moved up (`plot act moveNotes` B2 27.2,0.3) so it clears SPK-1-01.
- Revision 2 recorded: `front revision --description "Design corrections (Nov 9 audit)" --date 11/09/26 --by IC` (zone cable labels changed). Revision 1's description shortened to "Amps upsized, IDF FH added, tags fixed" (wording only): its two lines printed over revision 2's row in the title block.
Issued `Kent Place Set.pdf`: 45 pages, 0 warnings. Looked at B02, K03 and the title block.
Left (code): the Amplifier Schedule prints AMP-1-05 (NQ-A2120) as one bridged 240 W channel though the Zone Schedule feeds two zones from its channels 1 and 2 (was so before today).

## Nov 9 look fixes
Backup: scratchpad/fixbak/look/Kent Place/. CLI: w33. Report: audit-nov9/look/A.md.
- B02 bubbles burying the building (high). The job carried the 11x17 tag size (13.5 pt) but prints on Arch D, so every bubble printed twice the usual size. `plot act --action '{"type":"setSymbolStyle","tagSizePt":9}'` (9 pt = 1/8 in, the usual low-voltage tag, for the whole set). Bubble area is under half; on B02 most bubbles now sit beside their speaker with short leaders and the rooms show. It also shrinks the B01/B03/B04 bubbles and the closet tags, which clears the ELEC / SECURITY / LOBBY names on B01.
- Flat grey plan: `sheet display "Kent Place" all --tone color --opacity 60`: the architect's room-type colours print again on B01 to B04.
Issued `Kent Place Set.pdf`: 45 pages, 0 warnings (0 before).
Left:
- B02 is still dense in the locker/corridor core (about 40 speakers in 6 in of paper); a bubble per speaker and no zone fill are code. Hand-pinning 105 tags was not done: the smaller bubbles let Plot's own placement work.
- "MDF (1b30)" tag still on the MDF room: moving a closet spot changes cable lengths.
- Plan uses about 60% of the sheet: B01 to B04 share one placement so floors line up, and scaling a placed plan does not carry the Devices.
- Code: key plan, C01 Theater callout through the floor line, revision row wrap.


## Nov 9 look pass 2 fixes
Fixer 1. CLI: scratchpad/w33 (now at f5fbec59, PR #193 merged: wall layouts pack onto fewer pages and the {sheet:schedule:..} note warnings are gone). Backup of the .plt: scratchpad/fixbak/look2/<Job>/.
- No change, not re-issued. B02 core: all 248 tags are on Plot's own placement and no leader can be shortened without stacking another; the seven amps and the head end stand in the MDF itself. B01 "MAIN LOBBY" is hidden by C-1-52's symbol pad, not its bubble; clearing it means moving the camera about 4 ft, which is a design change. Legend "EQ" symbol, diagram size: code.

## Nov 9 v252 fixes
Backup: scratchpad/fixbak/v252b/<Job>/. CLI: scratchpad/w33 (289522a5 at the start; the hub moved it to a793159a, PR #212/#213, mid-run, and the final issue and page looks are on a793159a).
- One-spot warnings (8 groups on B01, 1 on B02): camera pairs that share a wall spot were spread to about 0.40 in center to center along their wall, each about 2 ft from where it was, sides as design.pdf shows them. `device move "Kent Place" <tag> --to x,y`: C-1-45 3.20,9.31; C-1-44 3.20,9.71; C-1-01 3.60,9.51; C-1-31 12.76,4.615; C-1-32 13.155,4.575; C-1-06 12.96,4.98; C-1-08 17.306,4.624; C-1-09 17.654,4.824; C-1-33 17.506,4.276; C-1-34 17.854,4.476; C-1-15 20.516,8.757; C-1-16 20.402,9.141; C-1-17 26.562,10.094; C-1-18 26.465,10.481; C-1-19 18.590,14.500; C-1-20 18.479,14.884; C-1-21 27.055,16.680; C-1-22 26.961,17.068; B02 SPK-1-32 8.50,7.39; SPK-1-34 8.853,7.58. Cable Schedule: seven runs moved by 5 ft (one rounding step) each way.
- Wrong closet: `device set C-1-56 --switch "SW-IDF FH" --switchPort 23` (its closet was already IDF FH; the port was left over from before IDF FH existed). Its run reads 150 ft (was 170).
- Paging PoE (must fix): "SW-2" was not a real box. It was the name the patching import gave the overflow of the first 48-port MDF switch before IDF FH took 22 drops away; the checker read the name as the paging rack's TL-SG1016PE (gap 4). The originals name no switch (network by others; design.pdf only counts CAT6 runs). The MDF now has 47 data drops, and G02 already draws one 48-port switch (JL675A, 370 W, by others), so the 12 drops left on SW-2 moved to SW-MDF's free ports: C-1-49 18, C-1-50 19, C-1-51 20, C-1-52 21, C-1-55 22, C-1-57 25, C-1-61 29, IC-1-01 30, IC-1-02 37, IC-1-03 38, IC-1-04 39, IC-1-08 40 (`device set <tag> --switch SW-MDF --switchPort n`). No part added or changed. SW-2 prints nowhere now. `plot check` passes with no notes.
- Horns (28 on B02) aimed from Bogen's layout (paging-1st-floor.pdf, turned 8 degrees to the architect's plan): `device aim` 352 SPK-1-04/09/14/17/24/33; 197 SPK-1-64/65/66/70/96/97/104; 172 SPK-1-20/79; 97 SPK-1-93/101; 17 SPK-1-103/105; 142 SPK-1-01; 282 SPK-1-21; 135 SPK-1-32; 247 SPK-1-95; 152 SPK-1-98; 267 SPK-1-99; 22 SPK-1-100; 202 SPK-1-102; 47 SPK-1-106.
Issued `Kent Place Set.pdf`: 44 pages, 0 warnings. Looked at B01 and B02.
Left: the four BDT30A (SPK-1-01, 20, 98, 106) are bi-directional; the symbol shows one mouth, so one of Bogen's two directions is drawn. SPK-1-66 and SPK-1-70 are exterior horns that sit just inside the south wall line on the plan (placed so in the first build); moving them is a length change, not done. SW-MDF is 47 of 48 ports, and one 370 W Class 4 switch for 47 cameras and intercoms is the owner's to size (by others); Plot only checks paging loads.

## Nov 10 look pass 5 fixes

- B02 tags on room names, pinned clear (`device tag`): `SPK-1-57 --at -0.16,0.98` (was on the "V" of VENDING, now below it), `SPK-1-58 --at 0.55,-0.12` (was on the top of VENDING, now between SECURITY and VENDING), `SPK-1-89 --at 0.62,0.0` (was on ARTS CORRIDOR, now above it beside its speaker).
- Left: speaker symbols that sit on SECURITY, LAUNDRY and GENDER are at their designed spots (moving a Device moves the design). A short pin puts the bubble against its symbol whatever the number typed (code). AMP strip, 5.8 pt tags, key plan hatch: code side.

- Nov 10 (hub), after tags PR #228: Tags size 9 -> 13.5 (`act setSymbolStyle tagSizePt 13.5`); words were 3.2 to 4 pt. Looked at B02: reads well.


## Nov 10 look pass 6 (job-side fixes, build 6f707add)

Backup of the .plt before the first change: scratchpad fixbak/look6b/<Job>/.

- Check 6, cones: `sheet layer "Kent Place" B01|B02|B03|B04 "View cones" --show`. The 102 cameras were already aimed (each cone looks along its corridor, room or wall face); I found none looking into a wall or off the site on B01, B03, B04, so no camera was turned. B01 reads busy with its cones over one another; kept, as the brief says. B02 (paging) has no camera.
- Re-issue: `Kent Place Set.pdf`, 44 pages, 0 warnings.

## Nov 10 content check (checker B, build a0a755f8 v310)
Backup: scratchpad/fixbak/content/Kent Place/. Report: audit-nov9/content-check/B.md. Source for every fix: originals/design.pdf page 4, the two BOM tables (camera table left, "Access Control Hardware" right).
- Pendant caps: the set bought ACC-MNT-PEND-1 x21 (N2) and ACC-MNT-HPEND-1 x5 (R1). EDC's BOM buys acc-mnt-8 "Verkada Pendant Cap Mount" x26 = the 21 arm mounts + the 5 large arm mounts (this also closes gap 10: the 26 caps are not for open ceilings). `typical edit N2 --patch` and `typical edit R1 --patch` (parts row 2 -> Verkada ACC-MNT-8). BOM now reads ACC-MNT-8 x26.
- R1 named the CH53-E (parts row 1 and the title); the BOM is CH52-1TBE-HW. Row 1 -> CH52-E, `typical edit R1 --subtitle "Verkada CH52-E Multisensor – Exterior Large Arm"`.
- Loose items the BOM lists and the set did not buy, added with `bom add` (Other Items): ACC-MNT-CORNER-1 x5 (corner mounts), ACC-INT-SURF x8, ACC-INT-ANGLE x8 (intercom mounts), ACC-AD-BP x27 (reader backplates), ACC-EV3-1 x200 (cards), AD34-HW x8 and LIC-AC-5Y x8.
- The last two: EDC counts 27 card readers and 27 door licenses for 27 doors, and 8 intercoms on top ("Intercom-N tied to AC-Door-M"; AD34-HW 27, LIC-AC-5Y 27, TD52-HW 8, LIC-TD-5Y 8). The set had 19 AD34 and 19 door licenses, because Typical A2 uses the TD52's own reader. The BOM count is now 27 and 27. OPEN: Typical A2 and the Point Schedule still draw no AD34 at the 8 intercom doors; that is a Typical change for the designer.
- Re-issued `Kent Place Set.pdf`: 44 pages, 3 warnings, all new and all the same kind: "Typical R1 key 1 / R1 key 2 / N2 key 2 lists Verkada CH52-E / ACC-MNT-8, but its wiring drawing still draws CH53-E / ACC-MNT-HPEND-1 / ACC-MNT-PEND-1". The rows now carry the original's parts; Plot's library has no CH52-E or ACC-MNT-8 art to swap in (code). `job check` passes.
- Left, OPEN:
  - A2 detail (L02) prints TD53 and "semi-flush in a double-gang back box" with TD53 guide pages; the BOM is TD52 on ACC-INT-SURF and ACC-INT-ANGLE.
  - Legend names the Blocks "360° camera, exterior (CH53-E)" and "interior (CF83-E)"; the job is CH52-E and CF81-E (Block names, code).
  - Multisensor license prints LIC-CAM-MLT4-5Y-CAP; the BOM says LIC-CH52-5Y (code: license table).
  - Fisheyes 13 and camera licenses 97 against the BOM's 12 and 96 (F3, logged).
  - Paging against Bogen's zone boxes (paging-1st-floor.pdf, lower left): Bogen lists for the whole facility CSD2X2VRU 82, MB8TSLVR 23, SEC4T 16, SPT15A 27, SPT5A 4, BDT30A 4, AT10A 13, NQ-S1810WBC 7, and amps NQ-GA40P3 x4, NQ-GA20P2 x2, NQ-GS20P2 x1 (Dance), NQ-A2120 x1, NQ-PA120 x1, with NQ-GAXMR1 x4, NQ-GAVMR1 x1, MT300M x3, PS60 x2. The set draws floor 1 only (52, 9, 6, 24, 0, 4, 11, 0) and buys GA40P3 x3, GA20P2 x1, A4060-G2 x2 (Nov 9 hub change), A2120 x1 and a Nyquist head end Bogen's boxes do not list. Not in the set at all: NQ-GAXMR1, NQ-GAVMR1, MT300M, PS60, NQ-PA120, NQ-GS20P2, NQ-S1810WBC, SPT5A. Which of these sit on floor 1 cannot be told from the one Bogen sheet on hand, and the amps were changed on purpose on Nov 9, so nothing was changed.
  - AC42 x4 and ACC-BAT-4AH x4 against the BOM's 3 and 3: the Nov 9 IDF FH decision (logged). AL600ULACM x2 and BT126 x4 are not in EDC's BOM.

## Nov 10 library parts (hub, build c917a6b4)
- `typical swap-part` R1 rows 1 and 2 from R15 (CH52-E, ACC-MNT-8) and N2 row 2 from N24 (ACC-MNT-8); the 8 intercom doors moved to library Typical A14 (TD52 with an AD34 on its RS-485). A14 now buys the 8 readers, so the typed AD34-HW x8 row is removed (27 readers in all, as the original). The typed LIC-AC-5Y x8 row stays (27 door licenses in the original). Typicals renumbered.

## Nov 10 look pass 11 layout
Backup: scratchpad fixbak/look11/Kent Place/. Build v315.
- B03 "IDF 1 (IDF)" tag off CR-2-02: `act moveShapes` on B3, dx -1.12 (now beside the IDF room, whose name shows again; it sits on a door swing and a cone, no symbol). Cables measure to the tag: 34 Cable Schedule rows changed by up to 20 ft, total 31,709 to 31,659 ft, longest CAT6 290 ft as before.
- B04 backdrop: Contrast 30, 60 and 90 tried and looked at: the plan's pale fills turn to a flat gray and the walls still do not read. B04 was the only plan left on Faded (B01 to B03 are Color at 60, set Nov 9). Set B04 the same: `sheet display "Kent Place" B04 --contrast 0 --tone color`. Walls and room names now read as on B03.
- Re-issued Kent Place Set.pdf: 44 pages, 0 warnings. `job check`: ok, every check passes. Looked at B03 and B04 from the issued PDF.
- Nov 10 hub (same ruling): IDF 1 tag on B03 put back in the IDF room (dx +1.12). Lengths as before. CR-2-02 sits under the tag again (Issue warns): code fault, the label cannot move apart from the closet point.

## Nov 10 spot read fixes
Backup: scratchpad fixbak/spotA/Kent Place/. Build 94016b4d. From audit-nov9/look11/spot-A.md.
- Revision rows: `front revision --edit 2 --description "Design corrections"`, `--edit 3 --description "Revised to the customer's layout"` (no "(Nov 9 audit)" on any title block or the Drawing List).
- Detail keys naming parts the job does not use. Key rows and the drawn wiring part both changed (`typical edit --patch` for the row, then `spec from` / edit / `typical wiring` for the drawn part, so Issue's "key lists X but the wiring draws Y" warnings are clear): P1 CF83-E to CF81-E; V1 WBS8T725BR to MB8TSLVR; V3 AT35A to AT10A ("35 W" taken off the description and note 1: Bogen's plan gives no rating, note 1 now points at Bogen's AT10A sheet; next device label "Ceiling Speaker (Type V1)" to "(Type V4)"); V4 S86T725PG8WBR to CSD2X2VRU, note 1 now says six are SEC4T per the Paging Speaker Schedule. Retrofit words taken out (new build): V4 caption "(Existing Zone)", "existing, toned and labeled", "Head-end swap on existing wire"; V6 note 2 "existing"; V5 operation "existing".
- Bill of Materials NQ-A4060-G2 Qty 3 against 2 Devices: the third came from V5 (the head end Typical keyed an amplifier of its own; Bogen's boxes list none for the head end). V5 wiring rewritten: the cabinet's amplifier is drawn thin and unkeyed as "Nyquist Amplifier (Type V6), see the Amplifier Schedule"; key is now 7 rows. BOM buys NQ-A4060-G2 x2. Also off V5: the "From LENS Relay (Type V15)" stub and note 4 (no LENS in this job) and note 6 (DDU250 desk mic, not in Bogen's list). The wiring write reset PA-1-01's cable to "A1,U3": put back with `typical edit V5 --default-cable A1`, `device set PA-1-01 --cable A1` (Cable Schedule rows as before).
- IC-1-07 terminated in IDF FH but landed on LPS1-1-01 in the MDF: `panel assign IC-1-05|IC-1-06|IC-1-07 --panel ACP-1-03` (assigning IC-1-07 alone pushed IC-1-06 to the MDF supply; all three named holds). IC-1-07's three rows now read LPS1-1-03; no length changed.
- B03 closet words on a leader: `closet spot "Kent Place" "IDF 1" --sheet B03 --label 17.1,2.9` (off CR-2-02; spot not moved). Cable Schedule identical before and after this step.
- Cable Schedule: 366 rows, 33,864 ft before and after; only IC-1-07's three To cells changed.
- Re-issued Kent Place Set.pdf, 44 pages, 0 warnings. job check ok (all checks true).
- SKIPPED, needs the designer: six SEC4T (SPK-1-82, 84, 85, 87, 88, 94, zone "Theater") stand outside the building on B02. They sit where Bogen's plan draws the Dance Studio. arch-ve-progress.pdf page 22 ("Plan - Office Area - Original") shows that room; the VE first floor (the backdrop) has open site there, so the room was cut and there is no room to move them onto. Bogen's box for it is DANCE (1 CSD2X2VRU, 6 SEC4T, 1 AT10A, NQ-GS20P2), not Theater. Not moved, not deleted. SPK-1-03, 05, 28 at the north wall: at Bogen's spots, left.
- SKIPPED, no source: second MDF switch. design.pdf and the architect's set name no switch (network by others). SW-MDF has 48 of 48 ports named on G02 and ACP-1-01/02 have no port in the Patching Schedule.
- Left as code: 10U cabinet Qty 4 for 8 Devices (Plot buys one cabinet per amplifier pair, bom-cabinets); V17/V15 words on G02 and V03 are gone in this build (G02 key reads "(Type V5)"); panel rows with no To end; repeated ZN tags; PA-01-17; ZN rows with both ends in the MDF; AMP-1-05 one bridged channel on the Amplifier Schedule against two zones; "Where: ACP-x"; Ditek words on O01/O02; key plan on B03/B04; skipped port 41; odd scale label.
- Open for the designer: V4 key (and the BOM) carries RE84 back can and TB8 tile bridge x58 for CSD2X2VRU drop-in speakers; Bogen's list has neither part.

## Nov 10 look pass 12 fixes
Backup: scratchpad fixbak/look12B/. Build 7a3a19fb.
- B04 "IDF 2 (IT)": `closet spot "Kent Place" "IDF 2" --sheet B04 --label 19.14,4.68`. The label now stands outside the north wall on a leader whose arrow lands on the closet's spot in the IT room; the room under the old white box is clear. The closet spot did not move (no `--at`).
- CR-3-02's bubble stood on the same room: `device tag CR-3-02 --at 0.62,-0.12` (it sits against its symbol, toward Track North). No Device moved (`device list` the same byte for byte).
- Cables: `schedule show cable` was the same byte for byte after both steps (366 rows, lengths sum 33,864 ft before and after). While this ran the build moved to 7a3a19fb; under it 9 intercom rows (IC-1-03, 1-04, 1-08) read "To LPS1-1-02" where the older build read "LPS1-1-01", for the backup .plt and the fixed one alike (same output for both), so that is the build, not this fix. The re-issue script saw that move and put H03 in revision 3 by itself (`front revision --edit 3 --put-in H03`).
- Re-issue: Kent Place Set.pdf, 44 pages, 0 warnings. `job check` passes (all eleven). B04 rendered and looked at.

## Nov 10 riser thread items (PR #331)
Backup: scratchpad/fixbak/riser331/Kent Place/. CLI: w33 at c3666168.
- AMP-1-05 was an NQ-A2120 feeding two zones (Exterior West on Ch 1, Exterior East North on Ch 2). Plot holds the NQ-A2120-G2 as one bridged 240 W 70 V line, so the second zone had no line. Source: Bogen's T-111.A box "EXTERIOR: 19 SPT15A, 4 BDT30A, 1 NQ-A2120" feeds every exterior horn as one zone from that one amplifier; it is silent on a split. The split into three exterior zones is EDC's (Nov 9, wire loss).
- EDC's PICK (not in Bogen's list): AMP-1-05 is now an NQ-A4060-G2 (2 x 120 W bridged, the two-line model of the same Nyquist line, already on this job as AMP-1-02 and AMP-1-07). `device set "Kent Place" AMP-1-05 --model NQ-A4060-G2`. Ch 1 Exterior West 60 W (50%), Ch 2 Exterior East North 37.5 W (31%). Zones, speakers, taps and cables are as before.
- Bill of Materials: NQ-A4060-G2 goes from 2 to 3, NQ-A2120 from 1 to 0. This differs from Bogen's box (1 NQ-A2120): for Isaiah to confirm with Bogen's designer.
- Re-issued Kent Place Set.pdf: 44 pages, 0 warnings, `job check` passes. C01 reads "To Zone Exterior East North, AMP-1-05 Ch 2" and "To Zone Exterior West, AMP-1-05 Ch 1"; no zone reads unfed; the Amplifier Schedule now gives AMP-1-05 two rows.
- PA-1-01 cable reset (the Nov 9 note above: "The wiring write reset PA-1-01's cable to A1,U3"): tried on a scratch copy (scratchpad/kent-repro/), did NOT reproduce on this build. `device set PA-1-01 --cable A1`, `spec from V5`, `typical wiring V5 --wiring v5.json`: cable stays A1. Same with a home cable changed to U3 in the file, with the cable cleared, and with the Device following its Typical (default cable stays A1; the wiring write no longer touches the default cable or the Device).

- Nov 10 16:00 UTC: spare AMP-1-06 no longer runs a U1 line to no zone (`device set AMP-1-06 --cable A1`; its network cable stays). Re-issued, 0 warnings expected.
