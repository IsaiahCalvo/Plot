# Cape May Police Dept (ClickUp 86aj9pvew): gaps found while rebuilding in Plot

Jobs (PLOT_JOBS_ROOT=/mnt/project-files/clickup-rebuilds/jobs):
- `Cape May PD` (Police HQ, 3 floors, 24 pages, issued `Cape May PD-check.pdf`)
- `Cape May Welcome Center` (5 cameras, 9 pages), `Cape May Community Center` (10 cameras, 9 pages),
  `Cape May Public Works` (1 solar CR63-E, 6 pages). These three had no plans in ClickUp, so their cameras are on the
  schedules only and B01 is out of the set.
Build scripts and pictures: ../04-cape-may/work/ (coords.py, devices.py, mkplans.py; r/ = issued pages; desk-*.png = browser).
Status key: OPEN, WORKAROUND, NOTE, FINDING (a design point in the original, not a Plot gap).

## What ClickUp had (6 read-only calls)
- "Cape May New PD (1).pdf": 9-slide site survey deck. Slide 2 counts; slides 3-9 are the architect's three floor plans
  (raster pictures, 1/8" = 1'-0", 137'-4" long) with the survey's marks: orange = AD34 reader, blue = AD64 keypad reader,
  red = duress button, camera view wedges (CM42, CF83, CY53, CD53, CB62, CH53). The plans in the deck are upside down.
- Five EDC calculators (.xlsm): Access Control V2.0, Police Cameras, Welcome Center Cameras, Community Center Cameras,
  Public Works Facility Cameras (the "Solar": one CR63-E on a 12 ft pole, 100 W solar panel, 430 Wh battery).
- No Visio, no SOW, no street address; task description "RFP Details Unknown".

## What Plot added beyond the original
Every mark placed at its exact spot (read from the slide's picture positions, not by eye), door names and room locations,
23 Verkada AC12s in the MDF with each door landed on its own, Typicals for strike doors, maglock doors, every camera mount,
the alarm head end (2 BP52, BK22 keypad, 6 WH52 hubs), MDF wall layout and rack (2 x 48-port switches, 8 UPS),
camera views from the survey wedges, cable schedule with lengths (B02/B03 home runs to the MDF riser point),
patching, access point schedule, camera schedule, intrusion zone schedule, BOM with licenses, PoE++ injectors and cards,
plan notes (future pedestal conduit, AC12 power, wireless duress mounting, hardware).

## Gaps (shared ones sent to the hub thread)
1. WORKAROUND The plans are raster pictures inside slides. Pulled each picture out (PyMuPDF), turned it 180 degrees so room
   names read right side up, cropped off the slide title, wrote a 1-page PDF at 9 pt per foot. Plot can't place a picture
   from inside a slide page or turn a plan 180 degrees in one step (rotate-plan is 90 degrees, PDF only).
2. OPEN No Verkada CB62-E Block or Typical (calc: CB62-512E-HW x2). Used the CB53-E Block with Model CB62-E on Q1; Q1's
   detail key still reads "Verkada, Bullet Camera, CB53-E" (same as Davion gap 4/27, for the detail key).
3. OPEN No Verkada CM41-E Block or Typical (calc: CM41-30E-HW x2; the survey never shows where they go, so they're not in).
4. OPEN No Verkada CR63-E remote camera, solar panel, solar pole mount, 12 ft pole, 430 Wh battery or FP power tap. Made a
   bare "Verkada CR63-E" Block and typed the kit as BOM Other Items.
5. OPEN No CH53-E corner mount Typical (calc: ACC-MNT-CORNER-1 + ACC-MNT-HPEND-1 x3). Used R9 (CH53-E large arm with pendant
   cap): the BOM buys XLARM x3 the calc doesn't, and no CORNER.
6. OPEN No CD63-E on an L-bracket Typical (Welcome/Community calcs: CD63-E + LBRAC x4 each). Used N16 (CD43-E on the
   L-bracket); the detail draws a CD43-E.
7. OPEN No CM42 junction box mount: the calc buys ACC-MNT-CJBOX-1 x13, SJBOX x7, CLIP x1 for the CM42s; N7 (Mini Dome,
   Surface Ceiling) lists no mount, so the BOM has none.
8. FIXED in PR #144 (9650e268: library I7 WH52 hub, I8 BR33 button, new DB Block; on an old job run `device set <job> PB-1-01.. --typical I8` and WH --typical I7; WH-1-03..06 then wait on switch ports, gap F4) No wireless panic / duress button (Verkada BR33 x6) and WH52 has no Typical. Used PB with Model BR33 and WH with
   Model WH52. Their bubbles print "-- | --" and Issue lists 6 warnings x 12 Devices (no height, back box, voltage, cable,
   label, panel termination) that don't apply to a wireless button.
9. OPEN No reader-only Typical (card reader with no lock): the elevator cab reader and the future vehicle pedestal reader. Both
   took A1 (strike, no REX), so the BOM buys 18 strikes; the calc buys 16. D2 (vehicle gate) brings a TD53 intercom and gate
   operator nobody bought and drops the door off its AC12.
10. OPEN No "Future" device status (only New, Existing, Relocate, Remove) for "run cable/conduit for future pedestal".
11. OPEN Verkada license lines are always 3-year (LIC-AC-3Y-CAP, LIC-CAM-3Y-CAP ...); this calc sells 5-year (LIC-*-5Y-CAP).
    Needs a job-wide license term.
12. OPEN No PoE injector anywhere (gear catalog, wall layout, BOM): 23 ACC-POE-90W-NA power the AC12s and 6 more the
    multisensors. Typed them as BOM Other Items; the wall layout doesn't show them.
13. OPEN BOM doesn't follow the wall layout: switches changed to by EDC still print "Network Switch (by others)", only SW-MDF is
    listed (SW-2 missing), and UPS (8), patch panels and cable managers aren't on the BOM at all. The riser also still says
    "SW (by others)".
14. OPEN Arch D printing gives a non-standard scale: a plan placed on the default 11x17 at 3/32" prints on Arch D (36x24) at
    1" = 4'-10 5/8". EDC's own Visio sets are 34x22 (exactly 2 x 11x17), which would keep 3/16". Issued on 11x17 for now.
15. FIXED (Nov 13: a one-closet job gets its riser) One closet on a 3-floor building gets no riser at all (wantsRiser needs 2+ closets), and the plan note "See
    {sheet:riser} for closets, backbones ..." then points at the wall layout. A Schneider set still shows the floors.
16. FIXED (Nov 13: riser sites separate draws each site on its own riser; titles fit the title block) Campus riser with separate sites: adding the Welcome/Community Center closets as buildings drew their schedule-only
    cameras on the Police HQ riser (an unplaced Device has no building), called the HQ "Main Building" though B01-B03 say
    "Police Department", made an empty "Campus Backbone Riser" once the fiber backbones were removed, and printed riser titles
    over the title block ("Drawing Title prints over the next box"). Went back and made each site its own job.
17. FIXED (Nov 13: no TBD BOM row; its cable row stays, to the PoE switch, until --cable none) An unplaced Device with closet none (the solar camera) still gets a "Cable not chosen yet / TBD" BOM row until
    `--cable none`; Patching and Cable schedules print for it.
18. NOTE `panel assign` takes several doors but one panel: 23 doors on 23 AC12s took 23 commands at ~12 s each.
    `bom add` / `bom remove` reply with empty `changes`.
19. NOTE The PLT is 12 MB (three embedded plan pictures at full size); Davion's is 1.6 MB.

## Findings in the original design (for the designer, not Plot)
- F1 CD53 (indoor dome, CD53-1TB-HW) is drawn on the outside of the south wall twice; the survey calls it "CD53 Outdoor Dome".
  Should be CD53-E (CD53-1TBE-HW) with a wall mount. Plot's Camera Schedule shows them Indoor / Recessed Ceiling.
- F2 The survey says 7 duress buttons; the deck marks 6; the calc buys 6 BR33 wireless plus 5 LENS LD1 and 5 LENS LD2 wired
  buttons. Built 6 BR33. Which duress line is real needs an answer.
- F3 The AC calc's door labor counts 16 interior + 5 exterior doors; the deck marks 23 readers (11 AD34 + 12 AD64) and the calc
  buys 23 AC12. The two without locks are the elevator and the future pedestal. Five readers stand in pairs (in and out at one
  door); each pair has its own AC12 and its own door name here.
- F4 The camera calc buys 2 x 24-port switches (48 ports) but the HQ needs 53 data runs (22 cameras, 23 AC12, 2 BP52, 6 WH52);
  Plot sized two 48-port switches. The AC calc buys no switch at all.
- F5 Camera calc lists 18 camera licenses for 16 single-sensor cameras placed: the 2 CM41-E have no spot on any plan.

## Floor plan walk, desk vs issued PDF (Nov 3, thread "Walk rebuilt jobs' floor plans")
Method: copy of the PLT, desk in Chromium vs `plot page render` per plan Sheet; screens and all jobs in clickup-rebuilds/floor-walk/.
- B01-B03 match the PDF in place and content. Only: tag rings print darker/heavier than the desk draws them at the same pixel size (cosmetic).

## Nov 9 audit fixes (fixer A)
Backups: scratchpad/fixbak/Cape May */. Sources: access-control.xlsm, police/community/welcome/public-works camera calcs (Bill of Materials), and survey deck slide 2.

### Cape May PD
- AD64: the hub's build now carries a door's typed reader Model to the BOM (AD34 x11, AD64 x12, as the calc). No job change was needed.
- `schedule licenses "Cape May PD" 5`. All Verkada lines are now 5Y (gap 11).
- Wireless duress: `device set PB-1-01..06 --typical I8`, `device set WH-1-01..06 --typical I7`. The BOM buys BR33-HW x6 and WH52-HW x6 (gap 8 moved). `closet land-all "Cape May PD" MDF` landed WH-1-03..06 and the new cameras on the 48-port switches.
- Wired duress: by hub decision **both lines are built, because the calc buys both** (6 BR33 wireless + 5 LENSLD1 + 5 LENSLD2). The library has no LENS duress-button Typical (X1-X12 are lockdown, strobe, button-box and head-end details). So PB-1-07..11 (Model LENSLD1) and PB-1-12..16 (Model LENSLD2) are on the PB Block, no Typical, closet MDF, schedule-only: the deck's 6 red marks are the wireless buttons, and nothing says where the wired ones go. The BOM buys 5 + 5. The calc buys no LENS head end, so these have no panel, and Plot draws no wiring for them.
- Door hardware, per the calc. The A1 wiring was swapped with `spec from` and `typical wiring`; on B1 the parts rows were also patched with `typical edit --patch`, because B1's rows didn't follow the wiring:
  - A1: door contact GRI 4460A; strike HES 1500-603 by EDC (was "by others").
  - B1: GRI 4460A; maglock Schlage M20P by EDC (was Securitron M62 by others); REX Schlage SCAN2B (was Bosch DS160, DIP note dropped); push button Schlage 623-RD-EX-SF626 (was TBD form Z).
  - `bom add` Schlage 1490/1590 touch-bar exit device x5.
  - `gear add "Cape May PD" MDF AL600` x2, retyped `--model AL600ULAC --maker Altronix`.
  - B01 note 7 ("hardware by EDC per the calculator"), L01 and the BOM now agree. `plot check` passes on A1/B1.
- `device set CR-1-04 CR-1-18 --typical A13` (elevator, future pedestal: reader only). Strikes now 16, the same as the calc (gap 9).
- `bom set --id bi2 --qty 3`. Camera injectors are now 3 gear + 3 = 6 (calc 6), plus 23 for the AC12s.
- Cameras:
  - `device set C-1-01 C-1-04 C-1-18 --typical R13` (CH53-E corner + large arm + HPEND; gap 5).
  - `device block C-1-05,C-1-17 --block "Verkada CB62-E"` + `--typical Q5` (gap 2).
  - 2 x CM41-E added schedule-only on library N23 (C-1-35, C-1-36, Location "TBD, not placed on the survey"). Survey slide 2 says "CM41 Outdoor Dome Qty 2" and the calc buys CM41-30E-HW x2. Camera licenses are now 18, the same as the calc (gap 3, F5).
- Cleanup: deleted the now-unused Q1/R2 and ran `typical renumber`. Now A1 strike, A2 reader-only, B1 maglock, I3 WH52, I4 BR33, R2 CH53-E corner, Q1 CB62-E, N4 CM41-E.
- Re-issued `Cape May New Police Department.pdf`: 30 pages, 11x17 (was 27; the earlier issue was Cape May PD-check.pdf). One warning is left: "37 Devices are Unplaced". That is 23 AC12 + 2 BP52 in the MDF (expected), plus 2 CM41-E and 10 LENS buttons, which have no survey spot.
- Left, code:
  - LIC-BX-MA bought per BP52 (2), where the calc buys 1 per site.
  - The AL600 box adds BT126 x4, which the calc doesn't buy.
  - The C01 riser still says "SW (by others)".
  - No LENS duress Typical.
  - Q5 buys 2 Ditek surge protectors the calc doesn't.
  - R13 also buys XLARM x3, which the police calc leaves out (the WC/CC calcs buy it with CORNER).
  - Door contacts are 21 (no contact on the 2 reader-only doors) vs the calc's 25.
- Left, For Isaiah:
  - UPS/patch panel part numbers (calc LENSUPS1500a + shelf, SEMUP6F1).
  - 24- vs 48-port switches (F4).
  - Where the wired LENS buttons and CM41-Es go.

### Satellites
- Welcome Center:
  - `schedule licenses 5`.
  - `device block C-1-01..04 --block "Verkada CD63-E"` + `--typical N18`.
  - `C-1-05 --typical R13`.
  - `bom remove --id bi1` (the injector was double counted).
  - Deleted the unused old N1/R1 and renumbered.
  - The BOM now matches the calc: CD63-E 4, LBRAC 4, CH53-E 1, CORNER/XLARM/HPEND 1, injector 1, LIC-CAM-5Y 4, MLT4-5Y 1.
  - Re-issued `Cape May Welcome Center Cameras.pdf`: 9 pages. Warning "5 Devices Unplaced": honest, since there is no plan.
- Community Center:
  - The same changes, on C-1-06..09 (N18) and C-1-10 (R13).
  - `bom remove --id bi1`; deleted N2/R1; renumbered.
  - LIC-CAM-5Y is now 9, the same as the calc.
  - Re-issued `Cape May Community Center Cameras.pdf`: 9 pages. Warning "10 Unplaced": honest.
- Public Works:
  - `device set C-1-01 --typical Q9` (adds O01 and buys the CR63-512E-HW, the pole, the solar panel, the mount, the 430 Wh battery and the power tap).
  - `bom remove` bi1-bi6 (the typed kit). Kept the typed LIC-CAM-5Y-CAP (bi7), because Q9 still buys no camera license (code bug).
  - `schedule licenses 5`; renumbered (Q9 -> Q1).
  - Re-issued `Cape May Public Works Solar Camera.pdf`: 6 pages (was 5). Warning "1 Unplaced": honest.
- Left on the satellites: CJBOX/SJBOX print as "Junction Box (See Note 2) TBD". CM42 mounts are a design call (N22).

## Nov 9 design fixes (Cape May PD)
Backup: scratchpad/fixbak/design/Cape May PD/.
- Placed the MDF gear on B01 inside I.T./Phone 106: ACP-1-01..23 in a 4 x 6 grid (7.2-8.1, 12.8-13.8) and BP-1-01, BP-1-02 under it (`device move <tag> --sheet B01 --to x,y`). The MDF tag moved left to clear them (`closet spot MDF --sheet B01 --at 5.47,13.3`); door runs changed by about 5 ft, no order quantity changed. The 25 patch runs now measure (20-30 ft each).
- B01 note 5 names the gear in room 106; note 8 lists what is on no plan.
- Not placed: C-1-35, C-1-36 (CM41-E) and PB-1-07..16 (wired LENS LD1/LD2). Read the survey deck again (all 9 pages) and both calculators: the deck's exterior page shows only CH53, CD53 and CB62, its access page marks 6 duress spots (the wireless BR33s), and the calcs give quantities only. No source names a spot, so none was made up.
Issued `Cape May New Police Department.pdf`: 31 pages (the BOM now runs to G07). 1 warning left: "12 Devices are Unplaced" (the 2 CM41-E and 10 wired buttons). Needs the Police Department's spots.

## Nov 9 look fixes
Backup: scratchpad/fixbak/look/Cape May PD/.
- I.T./Phone 106 on B01 checked after the design fix: the 23 ACP symbols sit in a 4 x 6 grid inside the room with no bubbles, the two BP52 bubbles sit just under it, nothing overlaps. It reads cleanly.
- MDF tag: it sat on Keep Room 104's name. Moved to clear floor just right of room 106 (`closet spot "Cape May PD" MDF --sheet B01 --at 9.95,13.3`). Room 104's name reads again; the tag now covers one dimension figure. Cable runs measure to the tag, so lengths moved (A1 2,886 to 2,676 ft and the door cables by about the same share); no order quantity changed.
- Cover: City of Cape May logo added, cut from the survey deck's first slide (`front cover-picture --file .../lookE/cape-may-logo.png`).
- Left: plan scale (the plan already fills the sheet's width at 3/32"; 1/8" is 17 in wide and does not fit). C01 "Cable not set" on the 10 wired LENS buttons (no Typical and no cable in the design; setting one is a design change). Splitting access and cameras onto two plans (a redesign). H02 paragraph and the "L1+2" cell overflow are code.
Issued `Cape May New Police Department.pdf`: 31 pages, 1 warning before and after (12 Devices Unplaced).

## Nov 9 look fixes (Welcome Center, Community Center, Public Works)
Backup: scratchpad fixbak/look/<Job>/.
- Legend Symbols column filled: `front legend <job> <block> show` for the Blocks each job uses (Welcome: CD63-E, CH53-E; Community: CM42, CD63-E, CH53-E; Public Works: CR63-E).
- Revision table filled: `front revision <job> --number 0 --description "For Bid" --date 07/08/26 --by EDC` (date from the calculator basis line; "EDC" because the calculators name no author). The cover now reads "Revision 0 (Calculator 07/08/26)" with the date.
- Issued: Cape May Welcome Center Cameras.pdf 9 pages, Cape May Community Center Cameras.pdf 9 pages, Cape May Public Works Solar Camera.pdf 6 pages. Warnings 1 -> 1 each (Devices Unplaced).
- Left: no plan sheet. There is no plan in the originals, so no spots were made up.

## Nov 9 design fixes (hub)
- PD: the last 12 Devices the calculators buy but no survey page marks are now on B01 at assumed spots. Ten wired LENS duress buttons PB-1-07 to PB-1-16: Sergeants 118, Briefing/Training, Operations Room, Report Room, Code Enforcement, Victim Interview/Records Review, Interview Room #2, Interview Room, Records Room, D.V./J.V. Lounge. Two CM41-E: C-1-35 Lobby, C-1-36 Hall of Heroes corridor. Rule used: a duress button goes where staff sit alone with the public or a detainee; a spare camera covers the public entry path. B01 note 8 says the spots are assumed and to confirm each with the Police Department.
- New Typical I5 "Wired Duress Button on an Alarm Zone (LENS LD1 / LD2)", made from library I6 with the station part swapped from X2 (`typical new --from-library`, `typical swap-part`, `spec from` + `typical wiring`). Zone loop is normally closed, C/NC, 1 kOhm end-of-line in series at the button, 22/2 (L3) to a BP52 zone, cable label PB-xx-yy, wall station at 48 in. All ten PBs use I5.
- Re-issued "Cape May New Police Department.pdf": 31 pages, 0 warnings.
- Code gap: the library has no wired duress Typical; a job has to build one.


## Nov 9 look pass 2 fixes
Fixer 1. CLI: scratchpad/w33 (now at f5fbec59, PR #193 merged: wall layouts pack onto fewer pages and the {sheet:schedule:..} note warnings are gone). Backup of the .plt: scratchpad/fixbak/look2/<Job>/.
Cape May PD only (the three satellites were skipped as told).
- Empty revision block: `front revision "Cape May PD" --number 0 --description "Issued for Bid" --date 07/08/26 --by EDC` (the cover's own date, the 07/08/26 site survey). The cover now prints 07/08/2026 and "Revision 0 (Site survey 07/08/26)"; every title block has the row.
- Issued `Cape May New Police Department.pdf`: 32 pages, 0 warnings. Looked at pages 1 and 4.
- Left, code: risers C01-C03, G02 table sizes, "L1+2" cells, "--" on the push buttons.

## Nov 10 look pass 5 fixes (Cape May Public Works)

- A02 Symbols: the solar pole camera read "Fixed camera, interior". `front legend "Cape May Public Works" "Verkada CR63-E" show --words "Fixed camera, exterior (CR63-E)"`, worded as Community Center's and Welcome Center's rows are. Looked at A02.
- Left: Abbreviations list CR, DC, GB on a one-camera job (code side).

- Nov 10 (hub), look pass 6 check 6: View cones Layer shown on PD B01 to B03 (cameras already aimed; looked at B01 and B02, reads well).

## Nov 10 content check (checker A, Cape May PD only)
Backup: scratchpad/fixbak/content/Cape May PD/. Read against access-control.xlsm and police-cameras.xlsm (Bill of Materials, Parts Calculator) and survey deck slide 2. Reader, controller and camera counts by floor, models, licenses (5-year), strikes, maglock hardware, injectors (23 + 6), cards: match.
- Wired duress buttons printed "TBD | TBD" x10 on the BOM and the detail key read "STI, Wired Duress Station, LENSLD1 (wall) or LENSLD2 (discreet, under desk)". access-control.xlsm Bill of Materials buys LENSLD1 "Alarm Button Wall Mount Duress" x5 and LENSLD2 "Discreet Alarm Wired Push Buttons" x5, and names no STI. Fix: I5 is now the LD1 wall button alone (`spec from` + `typical wiring "Cape May PD" I5`, key "EDC, Alarm Button Wall Mount Duress, LENSLD1"); new I6 for the LD2 discreet button (`typical new --kind alarm --family I --wiring`, key "EDC, Discreet Alarm Wired Push Button, LENSLD2"); `device set PB-1-12..16 --typical I6`. BOM: LENSLD1 x5, LENSLD2 x5. New Sheet S04; revision 0 put in S04 (the sweep script did it).
- I6's drawn part is named in plain words ("Discreet duress push button, under desk") so Issue does not say it draws an STI stopper station: Plot knows LENSLD1 as the STI SS2400LD-EN but has no LENSLD2 product. Its elevation still shows a 48 in wall box; note 1 says under the desk.
- Re-issued Cape May New Police Department.pdf: 29 pages, 0 warnings, `job check` passes.
- OPEN (already logged, the calc is plain but the choice was the hub's or waits on Isaiah): switches JL686B 48-port x2 where police-cameras.xlsm buys Aruba JL683B#ABA 24-port x2 (F4); patch panel Panduit x3 where the calc buys SEMUP6F1-24L-RS x2; UPS APC SMT1500C x7 + SMT1500RM2U where the calcs buy LENSUPS1500a x8 with 8 shelves; door contacts 21 where the calc buys 25.
- OPEN: CM42/CD53/CM41-E mounts. The calc buys ACC-MNT-CJBOX-1 x13, SJBOX-1 x7, CLIP-1 x1 and LBRAC-1 x2 and does not say which camera takes which; the set buys ACC-MNT-REC-2 x2 for the CD53s and no mount for the CM42s and CM41-Es.
- More than the calc (left): ACC-CEL-LTE-2 x2, LIC-BX-CEL-5Y x2, ACC-VBX-200WH x2 (the BP52 head-end Typical brings them), BT126 x4, Ditek surge x2, XLARM x3.

## Nov 10 content check (checker E: Community Center, Welcome Center, Public Works)
Report: audit-nov9/content-check/E.md. Backups: scratchpad/fixbak/content/<Job>/. No Device placed or moved, no scale or cable length set.
Community Center (source: originals/community-center-cameras.xlsm, Bill of Materials rows 5 to 20):
- Camera SKUs: `device set C-1-01..05 --model CM42-256-HW`, `C-1-06..09 --model CD63-512E-HW`, `C-1-10 --model CH53-1TBE-HW`; `typical edit N1|N2|R1 --patch` (camera row part numbers). Rows 5, 6, 11.
- Junction boxes: N2 and R1's "Junction Box (See Note 2), TBD" row is now Verkada ACC-MNT-SJBOX-1 "Square Junction Box Mount" (row 10, x5 = the 5 outdoor cameras; the Welcome Center calculator has the same 5 for its 5 outdoor cameras). `bom add --part ACC-MNT-CJBOX-1 --qty 5` for the 5 CM42 (row 9). N1's detail does not draw the circle box.
- Patch panel: `gear set MDF PP-1 --model SEMUP6F1-24L-RS --description "24 Port Patch Panel" --units 1` (row 20). Maker prints TBD: the calculator names none.
- Network by EDC: `closet wall MDF --network edc` (rows 17 to 20 buy UPS, shelf, switch, patch panel), then `gear set MDF RACK-1-01 --by others` and `PDU-1 --by others` (not bought).
- Re-issued: 8 pages, 1 warning (10 Unplaced). `job check` fails on cables with no length, as it did before (no plan).
Welcome Center (source: originals/welcome-center-cameras.xlsm, Bill of Materials rows 5 to 18): the same four fixes (C-1-01..04 CD63-512E-HW, C-1-05 CH53-1TBE-HW; SJBOX x5 row 7; patch panel row 18; network by EDC). Re-issued: 7 pages, 1 warning (5 Unplaced); `job check` cables as before.
Public Works (source: originals/public-works-cameras.xlsm row 5): `device set C-1-01 --model CR63-512E-HW`. BOM already matched line for line. Re-issued: 6 pages, 1 warning; `job check` passes.
Left open: UPS (set APC SMT1500RM2U; calculators LENSUPS1500a + LENSUPSshelf, a wall-shelf unit; same call as the PD, for Isaiah). Code: C01 still prints "Network Switch (By Others)".

### Nov 10 content check, UPS (checker E, hub decision)
Backup: scratchpad/fixbak/content-ups/<Job>/. Sources: originals/community-center-cameras.xlsm, Bill of Materials rows 17 (LENSUPS1500a x1) and 18 (LENSUPSshelf x1); originals/welcome-center-cameras.xlsm, Bill of Materials rows 15 and 16 (the same two parts).
- Both jobs: `gear reset MDF UPS-1`, `gear hide MDF UPS-1` (the rack UPS), `gear add MDF UPSW` (Plot's wall-shelf UPS box), `gear set MDF "add#1" --model LENSUPS1500a --maker EDC --description "Uninterruptible Power Supply (1500a), on a Wall Shelf"`, `bom add --item UPS-1 --part LENSUPSshelf --maker EDC --qty 1 --description "Wall Mount Shelf for 1500a UPS"`. A typed UPS on the rack slot stays in the rack, and `gear set UPS-1 --model UPSW` is refused, hence hide and add. The new box is slot "add#1" (two boxes share the tag UPS-1 in `gear list`; the hidden one does not print).
- Prints: UPS-1 LENSUPS1500a on a wall shelf on G01, none in the rack; BOM LENSUPS1500a x1 + LENSUPSshelf x1.
- Code: "Total on the UPS 4.60 A" counts the switch only (the injector moved to the wall table); the box takes the SMT1500C's size.
- Re-issued: Community Center 8 pages, Welcome Center 7 pages, 1 warning each (Unplaced). `job check` as before (cables with no length, no plan).

## Nov 10 library parts (hub, build c917a6b4)
- PB-1-12 to PB-1-16 (under-desk duress, LENSLD2) moved from job Typical I6 to library Typical I10. Typicals renumbered.

- Hub, Nov 10 look pass 11: I5 maker reads "Eastern DataComm", as I7.

## Nov 10 look pass 11 layout
Backup: scratchpad fixbak/look11/<Job>/. Build v315.
- PD B01, Notes box cutting cone C-1-07: the Notes list (8 notes) fits nowhere else on the Sheet without covering a cone or the plan's dimension strings (tried top left: it cut C-1-05's cone). Moved the plan up instead, Devices riding along: `act --action '{"type":"movePlan","sheetId":"B1","dxIn":0,"dyIn":-1.0}'`. The Notes stay bottom left and now clear both street-side cones. Scale, Device spots on the plan and every cable length unchanged (Cable Schedule compared before and after).
- PD B02, B03 sideways room names: NOT turned. `sheet rotate-plan` can turn a plan with its Devices, but the dry run puts the turned plan at y -4.4 to 27.3 on a 22.9 in Sheet: the building (157 ft long) no longer fits at 3/32" and would drop to 1/16". The architect's own plan mixes both ways: CORRIDOR, CLOSET, LAUNDRY and every dimension read upright now and would go sideways. Needs the architect's plan with level text, or leave.
- Community Center, Public Works, Welcome Center B01: left out of the set. Logged reason (top of this file and Nov 9 look fixes): ClickUp had no plan for these three sites, so B01 has no backdrop and no Device on it (all cameras Unplaced, no spots made up). In the set it would print an empty plan page. A site plan for each is the fix. No change, no re-issue.
- Re-issued Cape May New Police Department.pdf: 29 pages, 0 warnings. `job check "Cape May PD"`: ok, every check passes. Looked at B01 from the issued PDF.

## Nov 10 spot read fixes
Backup: scratchpad fixbak/spotC/<Job>/ for Community Center, Public Works, Welcome Center. From audit-nov9/look11/spot-C.md.
- Covers printed the working words "(Calculator 07/08/26)" under the revision. Fix on each of the three: `front set <job> --basisLine ""` and `front revision <job> --edit 0 --basis ""`. Each cover now reads "Revision 0".
- LEFT: street address (the source gives city and ZIP only, none typed); no lengths (all Devices Unplaced, no site plan); Public Works C-1-01 Camera Type blank; Drawing List rule and the Legend gap are code.
- Re-issued: Cape May Community Center Cameras.pdf, 8 pages, 1 warning (10 Devices Unplaced), `job check` fails 'cables' only (10 rows with no length), known. Cape May Public Works Solar Camera.pdf, 6 pages, 1 warning (1 Device Unplaced), `job check` ok. Cape May Welcome Center Cameras.pdf, 7 pages, 1 warning (5 Devices Unplaced), `job check` fails 'cables' only (5 rows with no length), known. Looked at each A01.

## Nov 10 site plan (traced by us from a public aerial)
Done Nov 12, build eeda1ebf. Backups: scratchpad fixbak/site/<Job>/. Pictures (150 dpi): audit-nov9/bg-nov10/site-public-works-after.png, site-welcome-center-after.png. Imagery and its source notes: ../04-cape-may/plans/site-public-works-aerial.jpg + .txt, site-welcome-center-aerial.jpg + .txt.
Imagery for both: USGS The National Map, USGSNAIPPlus ImageServer (public domain; USDA NAIP flown 08/09/2023, 0.3 m), fetched by bounding box only, exported in NJ State Plane feet at 0.5 ft per pixel, north up. No name or address was sent to any service. The source files give no address: each site was placed from general knowledge of the town and checked by eye on the aerial.
How drawn (both): the job's own B01 (it was in the job, out of the set) took the aerial with `sheet plan --file ... --fit`, then `sheet scale --from --to --length --snap`, `sheet set --in-set on`, title "Site Plan", `sheet north --deg 0`, `sheet display --tone photo --opacity 45` (the aerial stays as a faint underlay). Line work with `plot act --actions` (drawPolygon with gray fill for buildings, drawCircle, drawPolyline for road edges, dashed pavement edges and the railroad) and `shape text` for names. The three stock notes on B01 were replaced by site notes.
Scale: true, not NTS. The export is georeferenced with a known ground size per pixel (1 px = 6 in), so the Drawing Scale was set from two points 80% of the picture's width apart with that length. Note 1 on each Sheet says so and says "Field verify"; it does not say "Not to scale".

### Cape May Public Works
- B01 Site Plan, 1" = 60'-0", north up. Shows: the yard at the end of Canning House Lane (name from the U.S. Census street map), 15 building outlines, the water tank, the parking lot, pavement edges (dashed, approximate), the south access road, the railroad on the east side. Labels: CANNING HOUSE LANE, PUBLIC WORKS YARD, PARKING, WATER TANK, RAILROAD.
- C-1-01 (solar pole camera) is NOT placed: no source gives its spot. A boxed line under the yard name and note 2 say the spot is to be confirmed on site. No head end: the camera has no cable (note 3).
- Cable Schedule: 0 rows before and after (`schedule show` byte for byte the same).
- Re-issued Cape May Public Works Solar Camera.pdf: 7 pages (was 6), 1 warning (1 Device Unplaced, as before). `job check`: ok, every check passes. "Plot" is nowhere in the PDF text. Looked at B01 at 150 dpi: reads as a drafted site plan over a faint aerial.

### Cape May Welcome Center
- B01 Site Plan, 1" = 40'-0", north up. Shows: the depot building, the platform canopy, the railroad, the parking lot edge (dashed), Broad Street, Elmira Street and Lafayette Street (names from the U.S. Census street map; road edges set by eye on the aerial). Labels: WELCOME CENTER, PLATFORM, PARKING, RAILROAD and the three streets.
- The site is an assumption: the Welcome Center is taken to be the rail depot on Lafayette Street. Note 3 on the Sheet asks the City to confirm.
- C-1-01 to C-1-05 and the MDF are NOT placed: no source gives a spot (boxed line and note 2).
- Cable Schedule: 5 rows, byte for byte the same before and after. All 5 still have no Length: lengths need the cameras and the MDF on the plan, and those spots are not in the sources. Nothing typed.
- Re-issued Cape May Welcome Center Cameras.pdf: 8 pages (was 7), 1 warning (5 Devices Unplaced, as before). `job check` fails 'cables' only (5 rows with no length), as before. "Plot" nowhere in the PDF text. Looked at B01 at 150 dpi.

### Cape May Community Center
- NOT DONE, job untouched. The source files name the site only "Cape May Community Center" and I could not place the building with confidence. Public sources reachable by box query (USGS structures, GNIS, Census roads) do not list it; OpenStreetMap and the state parcel service were blocked or need a login. A guess from memory (a city building beside the Franklin Street School) is not good enough to draw. Needs the street address from the City or the PM; then the same steps apply.
- `job check` still fails 'cables' (10 rows with no length); 8 pages, 1 warning, as before.

### Tool notes
- `sheet scale --snap "1\" = 80'-0\""` is refused as not standard; 1" = 60' and 1" = 100' are taken. An engineer's 80 scale would have fitted Public Works better.
- `sheet plan` help says a scale label is "as printed on 11x17" but Viewport inches are about 2.18 times that (1" = 40' is 18.33 ft per Viewport inch). Had to learn it from the reply's feetPerInch.
- `plot act` drawPolyline takes points off the Sheet with no word; road lines were clipped to the picture in our own script first.
- A turned `shape text` sits by its first letter's baseline, so centring a street name in a road is by trial.
- The sweep script printed "--put-in B01," with a trailing comma; the put-in still worked.

### Nov 12 site plan fixes after look pass 15 (build 5990b2c4)
Backup: scratchpad fixbak/site2/<Job>/. Hub decisions kept: true georeferenced scale stays.
- Public Works B01: note 4 added, "The site is taken to be the Public Works yard at the end of Canning House Lane. Confirm the site with the City." Re-issued: 7 pages, 1 warning (C-1-01 Unplaced), `job check` ok, Cable Schedule 0 rows as before.
- Welcome Center B01: the name WELCOME CENTER now sits inside the building outline; the pointer box sits against the building's west side; the railroad line stops north of the platform (it no longer runs through the platform or the building); street edge lines are cut at the Broad/Elmira crossing. Note 2 reworded to say what the sources hold.
- Cameras, read again (welcome-center-cameras.xlsm and community-center-cameras.xlsm, every tab but the price lists; survey deck all 9 pages): NO camera has a named location in any source. The calculators give counts ("Number of Outdoor Cameras: 5", Community also "Number of Indoor Cameras: 5"), part numbers and mounts (L-Bracket Mount x4, Corner Mount ACC-MNT-CORNER-1 x1) and nothing else; "Site Name" is blank; the deck covers the Police Department only. "Corner Mount" is a part, not a place: it does not say which corner. So Welcome C-1-01 to C-1-05: not placed. Community C-1-01 to C-1-10: not placed. No source names the head end room or side: no MDF tag placed. No length typed.
- Welcome Center re-issued: 8 pages, 1 warning (5 Unplaced), `job check` fails 'cables' only (5 rows, no length), Cable Schedule byte for byte as before.
- Pictures refreshed: audit-nov9/bg-nov10/site-public-works-after.png, site-welcome-center-after.png.
- Left (low, from look 15): Public Works dashed yard edge under the yard name; no building named there (no public source names them); pointer boxes a line taller than their words (code).

- Nov 13 v348: cable lengths the source does not give now print TBD (`device set --cableLength TBD`); cables check passes.
