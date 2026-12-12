# YMCA Camp Mason, Exterior Cameras (ClickUp 86acm4892, third job from the Camden thread): gaps

Job: /mnt/project-files/clickup-rebuilds/jobs/YMCA Camp Mason (13 pages, issued with no warnings).
Originals: ../22-ymca-camp-mason/originals/layout.pdf (System Surveyor aerial with 4 cameras and view cones, 10/17/2025) and elements.pdf (parts per camera). picture.jpg not downloaded.
Built: B01 site plan from the aerial, scale read off the play court (90 ft) and snapped to 1" = 60'-0"; 4 cameras where the survey has them, with headings and the View cones layer on: CH53-E (Main Office corner, R2), CB62-E (barn, Q1), CY53-E (Dining Hall front, R1), CD43-E (Dining Hall staff entrance, N1). MDF in the Main Office and IDF 1 in the Dining Hall (EDC's picks), single-mode fiber backbone (N2) between them; riser C01, wall layouts, schedules, BOM with every survey part.

1. OPEN (shared) No CB62-E Block (used the CB63-E Block with Model CB62-E; Q1 is the generic bullet). Lens data and Typical words come from the CB63-E / generic bullet.
2. OPEN (shared) The survey's CH53-E mount is large arm + corner mount + pendant cap + ACC-POE-60W injector. Library R9 has large arm + HPEND only: no corner-mount variant, no PoE++ injector part, so no 802.3bt warning on the Typical. WORKAROUND: added Corner Mount and PoE++ Injector rows to R2's parts list (BOM right; drawing key and drawing don't show them).
3. FIXED (Nov 13: device set --cable A7 checks clean, S17-3) A Device's cable can't change to outdoor CAT6 (A7) for a run between buildings: Issue says "C-1-02's A7 cable is not in Typical Q1's wiring". An outdoor run needs its own Typical copy. Wanted: an outdoor variant of a run without a new Typical.
4. FIXED (Nov 13: closet edit --building splits the riser by building; a new closet in another building gets N1) A campus on one site Sheet: two closets in two buildings (Main Office, Dining Hall) both draw on "1st Floor" of one building on the riser, and the new IDF got a CAT6 (A1) backbone by default (one building). `sheet building` is per Sheet, so one aerial can't hold two buildings. Fixed by hand with `riser backbone edit --cables N2`.
5. OPEN (small) Parts rows added past the drawing's own (SJBOX on Q1, corner mount and injector on R2) print on the BOM but not in the detail's key (same as Camden gap 4).
6. NOTE The survey's view cones are richer (each CH53-E sensor aimed); Plot draws the four sensors evenly around one heading.
7. NOTE An aerial with no scale: scale read off the basketball court (about 90 ft); note 4 says to field verify.

## Floor plan walk, desk vs issued PDF (Nov 3, thread "Walk rebuilt jobs' floor plans")
Method: copy of the PLT, desk in Chromium vs `plot page render` per plan Sheet; screens and all jobs in clickup-rebuilds/floor-walk/.
- B01: desk Notes top right (stored), Issue bottom left. The MDF fisheye cone prints with radial wedge lines in the PDF, plain disc on the desk (minor). Rest matches.

## Nov 9 audit fixes (fixer E)
Backed by elements.pdf. Backup: scratchpad fixbak/YMCA Camp Mason.
- Q1: `typical terminal Q1 --edit replacePart CAM` with library Q5's CB62-E camera part. It now draws the CB62-E, so the "lists CB62-E, draws CB53-E" warning is gone. `typical edit Q1 --subtitle "Verkada CB62-E Bullet – Exterior Wall"`.
- `device block C-1-02 --block "Verkada CB62-E"` (was CB63-E with Model typed). `device block C-1-04 --block "Verkada CD43-E"` (was the indoor CD43 Block; elements and N1 say CD43-E).
Issue: 13 pages. 1 warning: R2 lists ACC-MNT-PEND-1 but draws HPEND-1. For Isaiah: the survey (elements.pdf) says PEND-1, but Plot's library and Verkada's mount matrix hang a CH53-E on HPEND-1 (PEND-1 is the dome cap). Which part is ordered?
Left: For Isaiah: "Junction Box (See Note 2)" TBD row on R1/R2. In the library detail, the telecom outlet sits in that box, and the survey lists no box. Buy one, mark it by others, or drop it? N1 fiber part TBD (no source). Gaps 3 (outdoor cable), 4 (campus riser) and 5 are still OPEN. Notes over the aerial (code).

## Nov 9 design fixes
Backup: scratchpad/fixbak/design/YMCA Camp Mason/.
- R2 key 2: the row said ACC-MNT-PEND-1 (survey elements.pdf), the drawing ACC-MNT-HPEND-1. Verkada sells ACC-MNT-HPEND-1 as the "Four-Camera Multisensor Pendant Cap Mount" (the CH53-E is the four-camera multisensor; PEND-1 is the dome cameras' cap). Sources: https://docs.verkada.com/docs/Verkada-ACC-MNT-HPEND-1-Install-Guide.pdf (title; the fetch was refused) and https://www.bhphotovideo.com/c/product/1956523-REG/verkada_acc_mnt_hpend_1_four_camera_multisensor_pendant_cap.html. Row fixed to match the drawing: `typical edit R2 --patch` (key 2: "Four-Camera Multisensor Pendant Cap Mount", Verkada ACC-MNT-HPEND-1). The BOM now buys ACC-MNT-HPEND-1 x1.
Issued `YMCA Camp Mason.pdf`: 13 pages, 0 warnings.

## Nov 9 look fixes
Backup: scratchpad/fixbak/look/YMCA Camp Mason/.
- C-1-03 (CY53-E, two heads): the heads were left on the even spread (90 and 270), which drew a bow tie. Set to the survey's half circle facing east: `device view C-1-03 --heads 45,135`.
- Note box off the aerial and margins all round: `sheet plan B01 --crop 152,150,1233,1100` (woods off the left, a strip off top and bottom), `act movePlan B1 dx -4.64 dy 0.29`. The notes moved themselves to the clear paper on the right. Cameras stayed on their buildings; BOM unchanged.
- Left: MDF and IDF 1 tags stay on their buildings (cables measure to them, and off the building they would name nothing). Cone colors and the grey wash are code.
Issued `YMCA Camp Mason.pdf`: 13 pages, 0 warnings before and after.


## Nov 9 look pass 2 fixes

Build: PR #33 head f718e8d (scratchpad w33 CLI). Backup of the .plt before the first change: scratchpad fixbak/look2/<Job>/. Source list: audit-nov9/look2/C.md.

- Fixed (B01, page 4): tone. `sheet display "YMCA Camp Mason" B01 --tone color --opacity 100`: the aerial reads at once (lake, lawn, buildings) and the survey's colored views show under Plot's cones, so the multisensor's four views tell apart.
- Fixed: ghost "ECAM-01 CH53-E" style labels. No repaint: each camera's tag now sits directly under its symbol, over the old label (setDeviceTag 0,0.35 on C-1-01..04).
- Fixed: closet labels off the cones. `closet spot "YMCA Camp Mason" MDF --sheet B01 --at 18.25,17.0`, `closet spot "YMCA Camp Mason" "IDF 1" --sheet B01 --at 6.30,7.90`.
- Left: Plot's own cones are one blue (code side); system diagram (code side).
- Re-issued: YMCA Camp Mason.pdf, 13 pages, 11x17, no warnings. Looked at page 4.

## Nov 10 look pass 5 (no change kept)

- B01 bubbles on their symbols: LEFT as they were (`device tag C-1-01..04 --at 0,0.35`). The Nov 9 fixer put each bubble right under its camera on purpose: it covers the old "ECAM-01 CH53-E" style label that is baked into the aerial under every camera.
- Tried and taken back: (1) bubbles pinned clear of the symbols and cones (`device tag C-1-04 --at 0.8,-0.4`, `C-1-03 --at -0.83,-0.22`, `C-1-02 --at 0.8,-0.35`, `C-1-01 --at 0,-2.05`): the four old labels show again under the symbols. (2) `shape wipeout --box` over each old label (plan color): prints as a flat pale block on the aerial, worse than the label (undone). (3) a pin a little lower (0,0.62): Plot still draws the bubble against the symbol, same as 0,0.35 (code: a short pin snaps to the symbol).
- DECIDED (Claude): a bubble touching its symbol is the smaller fault next to old labels or patches. When the plain plan comes, `device tag "YMCA Camp Mason" C-1-01 C-1-02 C-1-03 C-1-04 --back` (or the four pins in (1)) clears it.
- The .plt holds the same drawing as before this pass. Re-issued all the same so the PDF and the .plt carry one stamp.


## Nov 10 look pass 6 (job-side fixes, build 6f707add)

- Street address on the cover and title block: SKIPPED. No street address in this gap log nor in 22-ymca-camp-mason/originals/ (elements.pdf, layout.pdf: no street or ZIP in their text), work/ or review/. Not guessed. Job not changed, not re-issued.

## Nov 10 content check (checker C)
MATCH with originals/layout.pdf (4 cameras, spots and view directions) and elements.pdf (models, Locations, mounts). Only difference is the logged one: the survey lists ACC-MNT-PEND-1 for the CH53-E and the set buys ACC-MNT-HPEND-1 (Nov 9 design fix). Nothing changed.

## Nov 10 spot read fixes
Backup: scratchpad fixbak/spotB/YMCA Camp Mason/. Faults: audit-nov9/look11/spot-B.md.
- R2's PoE++ injector (ACC-POE-60W) was on the Bill of Materials and in B01 note 5 but in no closet. `closet edit "YMCA Camp Mason" MDF --contents "PP (C6),SW (By Others),INJ (PoE++ 60 W for C-1-01)"`: the riser C01 now draws an INJ box under the MDF switch. ASSUMED spot: the survey (elements.pdf) lists the injector with the CH53-E and names no closet; it is an indoor midspan, so it sits at C-1-01's switch end, the MDF (itself EDC's pick, note 5).
- LEFT, code: the G01 wall layout, rack elevation and Rack Power table still do not draw it. `gear add MDF POE60` and `gear add MDF ACC-POE-60W` are refused ("Plot's catalog has no box ... you can add"); the build only draws an injector when the Typical asks for one (Saint James's R1 does, this job's R2 carries it as an added parts row, gap 2).
- Left: Ditek words on N1, R1, R2 (code); same box names in both closets, D01 table style, 4.5 pt rack numbers (code); Wall Type and street address (source silent); N2 fiber maker, junction box TBD.
- Issued `YMCA Camp Mason.pdf`: 11 pages, 0 warnings; job check ok (all checks pass). Looked at C01 and G01.
