# Avon by the Sea (ClickUp 86aj6mkvz): gaps found while rebuilding in Plot

Job: /mnt/project-files/clickup-rebuilds/jobs/Avon. Build files: ../05-avon/work/. Originals: ../05-avon/originals/.
Status key: OPEN, FIXED (branch/PR), WORKAROUND, NOTE.

What the job is: the ClickUp title says "Access Control, Paging and Phones", but every attachment is the wireless lock phase only (Avon Elementary, 505 Lincoln Ave): 26 interior locks on the School's existing Verkada system. 23 Schlage LEBMS + 1 LEBMD (deadbolt) on 6 ENGAGE GWE gateways, 2 AD-400-993S exit trims on Von Duprin 9827 SVR devices (Media Center 110, Cafeteria 208) on 2 PIM400-485s, 3 Verkada AC12s, AL600, UPS in the MDF (201A, second floor). Originals: 3-page Visio/PDF (17x11, Pictometry fire pre-plan backgrounds), AC calculator, SOW. No paging or phone files.

1. FIXED (branch claude/project-thread-6zew3t, PR #145) (shared, sent to thread "Add Schlage ENGAGE wireless locks") Plot knows only the Schlage AD-400 + PIM400-485 wireless line (C1, C2, M4). No Typical for the Schlage LE/LEB (ENGAGE) mortise lock, the LE with deadbolt, or the ENGAGE GWE gateway. WORKAROUND: job-local Typicals C3 (LEBMS), C4 (LEBMD), M5 (GWE, terminals from the GWE install guide pp.9-12), work/C3.json, C4.json, M5.json. Library C3 (Schlage LE) and M10 (ENGAGE GWE) added; Avon keeps its own C1/C2/M2 (LE mortise, LE deadbolt, GWE), which Plot now reads as ENGAGE. Nov 3: M2 key row given "on a Single Gang Box" (no back box warning gone).
2. FIXED (branch claude/project-thread-6zew3t, PR #145) (shared, same thread) panel-layout/wireless.ts: isGatewaySpec matches only "PIM400", so GWE Devices never land on an AC12 and the H Sheets / Termination Schedule miss them; the "No gateway" finding names only PIM400/M4. pairLocks pairs a lock with the nearest gateway of any family, so on a floor with a PIM the LE locks pair with the PIM. WORKAROUND: each lock's Panel field names its gateway. Gateway detection reads PIM400-485, GWE and PIM400-1501; ENGAGE locks pair only with GWEs, AD locks only with PIMs; "No gateway" names the right gateway and reach. Nov 3: cleared the Panel field on WL-2-09 and WL-3-06; re-issued with 0 warnings, gateways per AC12 as planned.
3. OPEN No Typical for a pair of doors with wireless exit trim on an exit device (AD-400-993S on a Von Duprin 9827 SVR with RX-LC). WORKAROUND: job-local C5 from C1 with opening pair and an exitDevice part. The door drawing shows the push bar but not the vertical rods, and Plot moved the bar to 47.5 in to clear the trim (it sits at the bar in real life).
4. NOTE The old set's plans are Pictometry fire pre-plan aerials with no scale. Plot's sheet scale needs a known length; used the old set's gateway coverage circles as 60 ft across (the SOW's 25-30 ft RF radius). Lock-to-gateway runs then measure 7-27 ft, all inside the LE's 30 ft.
5. NOTE The old PDF draws the plan as 189 picture strips (3029 x 11 px). Plot can't use the old page as an underlay without the old symbols on it; pulled the strips back into clean plan PNGs (work/plans/plan-N.png) outside Plot.
6. NOTE Original specifies 18/4 plenum shielded for gateway runs (RS-485 + 12 V on one cable). The GWE guide asks for shielded twisted pair for RS-485 (Belden 9841/9842). Kept Plot's L6 (18/2 + 22/2 twisted pair, shielded): better than the original.
7. NOTE LE data sheet 111389 gives no escutcheon size; C3/C4 keep the AD-400's drawn size.
8. OPEN (shared, sent to hub) Opening the job in the desk moved the plan Notes block (auto-placed) from the top right onto the building (over Science 015 on B01, the same on B02/B03) and saved it, with nobody touching anything. The command line's issue had printed it top right. The desk's blank-spot finder treats a picture underlay as blank. WORKAROUND: moveNotes with auto false to the playground (top left).
9. OPEN (shared, sent to hub) A grayscale JPEG (8-bit L) as a floor plan: page render shows nothing and the issued PDF prints it as black bands with three tiny copies of the plan. The same picture saved as RGB JPEG works. Plot should convert, or refuse with a message.
10. OPEN (shared, sent to hub) Renumber Typicals rewrites "Type M5" in Typical notes, but not "Types C3 and C4", not a library note that names a library code the job never had (M4's "(Type C1)" now points at the LE lock), and not typed plan notes ("Type C4" on B01). Fixed by hand.
11. OPEN (shared, sent to hub) A sheet scale snap moved the plan: `sheet plan --fit` then `sheet scale --snap` re-centers it, so a second placing of the same picture (PNG to JPEG) lands elsewhere and the Devices no longer sit on it. Had to nudgeUnderlay back. Re-placing the same-size picture should keep the plan's spot and scale.
12. OPEN (shared) Legend calls the wireless locks "Electronic lock, interior, electrified mortise / electrified trim". They are battery locks, not electrified. Legend has no separate symbol for ENGAGE vs AD gateways (the original had green and red). Abbreviations list C Camera, MD, IP, VLAN that the set never uses.
13. OPEN (shared) Bill of Materials: gateway rows (M1, M2) and the L6 cable have a blank System; Verkada door licenses (LIC-AC-5Y-CAP x26) don't come in for wireless doors; wall layout's AL600 and UPS are not on the BOM. WORKAROUND: Other Items (license x26, AL600ULACMCB, 2 batteries 12 V 6 Ah, UPS, 3 patch cords, 5 AA 24-packs), all from the calculator.
14. NOTE "No back box" warning on every GWE gateway. The GWE mounts on its own plate on the ceiling/wall or on a single-gang box; it needs no back box. Left as a warning until the ENGAGE gateway lands in Plot.
15. NOTE Company phone: Plot prints 201-457-3311; EDC's original title block and SOW print 888-902-4091. Ask Isaiah which goes on sets.
16. NOTE Original task title says AC, Paging and Phones (PBX, paging, lockdown notification). ClickUp holds only the wireless lock files, so only that phase is rebuilt.

## Result (Nov 3)
15 pages: A01-A03, B01-B03 (Ground/First/Second, 1/16" on 11x17, clean aerial plans), D01, G01-G04 (wall layout MDF 201A with 3 AC12 + AL600 + UPS, cable schedule 8 L6 runs 775 ft, BOM), H01-H02, L01 (C1 LE, C2 LE deadbolt, C3 AD-400 pair), M01 (M1 PIM, M2 GWE). Rev A 06/29/26. Issue warnings left: 6 "Not landed" + "No back box" (ENGAGE gateway, gaps 1-2) and 11 "No gateway" on the ground floor (same cause). The original had 3 plan pages only: no typicals, schedules, wall layout, BOM, cover or legend.

## Floor plan walk, desk vs issued PDF (Nov 3, thread "Walk rebuilt jobs' floor plans")
Method: copy of the PLT, desk in Chromium vs `plot page render` per plan Sheet; screens and all jobs in clickup-rebuilds/floor-walk/.
- B01-B03 match (checked 201A/MDF area at 72% vs 150 dpi PDF). Desk did not save on open.

## Hub re-issue on #33 at a9e40d0 (Nov 3, after PR #147)
- No Other Items rows were left; #147 now lists LPS-1 AL600 and UPS-1 from the wall layout. Set `schedule licenses 5` so the 26 door licenses are LIC-AC-5Y-CAP as the calc sells. Re-issued, 15 pages.

## Nov 9 audit fixes (fixer B, wfix build 120dcede)
Changed (backup of the .plt in scratchpad/fixbak/Avon/):
- `plot front revision Avon --edit A --put-in C01` (the Drawing List had no X for the riser).
- `plot bom add Avon --description "Cat6 patch cord" --part EDCPC6-30-WH --qty 3 --system "Access Control"` and `plot bom add Avon --description "AA battery 24-pack" --part PC1500BKD --qty 5 --system "Access Control"` (ac-calc.xlsm Parts Calculator: 3 x EDCPC6-30-WH, 5 x PC1500BKD).
- `plot gear set Avon MDF LPS-1 --model AL600ULACMCB --maker Altronix --description "Lock Power Supply, 8 Fused Relay Outputs, FA Disconnect" --amps 3.5` (the calculator sells AL600ULACMCB; a typed model lost the maker and amps, so they were typed back).
- AC12s were left alone, as the hub asked. On wfix they draw on G02 again and the 3 "AC12 at its door" warnings are gone.
- Tried `sheet layer Avon B03 Coverage --show`: it still draws a reach circle on every C1 lock, all in one color. Undone (code: radio-range.ts partRole).
Re-issued `Avon Elementary School.pdf`: 16 pages, 0 warnings.
Left:
- Code: G03 still lands GW-03-01 and PIM-03-01 both on "ACP-3-01, board A" (it ignores the Panel field; H01/H02 are right). C01 calls the PIM400s "GWE" and names floors 1st/2nd/3rd. Coverage colors and lock circles (see above). The A1 patching for the AC12s still buys a 1000 ft box for 75 ft. The Von Duprin part string is cut short.
- For Isaiah: the calculator's Parts List/BOM tabs say 1 x EDCPC6-30-WH at $50; its Parts Calculator says 3 at $15. 3 went on the BOM. L6 has no maker or part (the calc prices a generic "ShPL 18/4"). The company phone (gap 15) is still open.
- Still open: gaps 3, 8-12 (Legend abbreviations IP/MD/NC/VLAN, C3 rods).

## Nov 9 look fixes
Backup: scratchpad fixbak/look/Avon/.
- B01-B03: aerial cropped to clear the frame and north arrow (`sheet plan <sheet> --crop 64,185,3029,1975`), plan and devices moved together (`act movePlan`, total dx -0.9, dy -2.31), Notes moved to the blank strip under the plan (`act resizeNotes` 26 in wide at 1.3,19.95). No note box on the picture now.
- Gateway range circles on: `sheet layer <B01|B02|B03> Coverage --show`. The two AD (PIM400) gateways GW-2-03 and GW-3-02 drew 200 ft circles that tinted the whole sheet; drawn at 30 ft as the original draws them (`device range <gw> --reach 30`). No coverage gaps reported.
- Issued Avon Elementary School.pdf: 16 pages, warnings 0 -> 0.
- Left: "Install AD-400 SVR crash bar" stays a numbered note (no arrow callout placed). "5th Ave." is cut by the picture's own edge. Bubbles over room labels, riser layout: code.


## Nov 9 look pass 2 fixes
Fixer 1. CLI: scratchpad/w33 (now at f5fbec59, PR #193 merged: wall layouts pack onto fewer pages and the {sheet:schedule:..} note warnings are gone). Backup of the .plt: scratchpad/fixbak/look2/<Job>/.
- C01 riser floor names now read as the plans (Second / First / Ground Floor). Plot has no floor-name setting (floorName() prints 1st/2nd/3rd), so three white Text boxes sit over the band names: `act --actions` with three `drawText` on C1 at 29.7,6.98 / 29.7,14.27 / 29.7,21.57 (1.75 x 0.62 in, 15 pt, background white). The page stays live; if the riser's bands ever move, move the three boxes with them (`shape list Avon C01`).
- "Plot" is off the customer text (done earlier); checked the issued PDF text: no "Plot".
- Issued `Avon Elementary School.pdf`: 16 pages, 0 warnings. Looked at C01 (page 7).
- Left: Legend Cable Types lists only L6 while the Cable Schedule uses A1 for the AC12 patching (the Legend lists codes the Devices use: code). L6 has no maker (the calc prices a generic 18/4: for Isaiah). Aerial plans stay in Color. System diagram column, "--" lock cells, D01 alone: code.

## Nov 10 look pass 5 fixes

- A02 Cable Types omitted A1: the three AC12s had no cable, so the Legend had no Device using A1. `device set "Avon" ACP-2-01 ACP-2-02 ACP-2-03 --cable A1`, then `closet land-all "Avon" MDF` (the three "Not landed" warnings that came with the cable are gone; SW-MDF ports 1 to 3). A02 now lists A1 (Belden 24130091000) and L6. Bill of Materials is unchanged in kind: A1 3 runs, 75 ft, order 100 ft; L6 8 runs, 775 ft.
- L6 manufacturer: NOT FILLED. The calculator prices a generic "ShPL 18/4" with no maker or part; no part is invented. For Isaiah: the L6 maker and part.
- C01 floor-3 tags in the "2nd Floor" band: the school numbers its floors Ground (rooms 0xx), First (1xx), Second (2xx); the job had them as building floors 1, 2, 3, so Second Floor Devices read -3-. DECIDED (Claude): the tags follow the school's floors. Plot takes no floor 0 or G ("Type a building floor of 1 or more, P1 ..., LL for a lower level"), so Ground is LL.
  - `sheet floor "Avon" B01 --floor LL`, `sheet floor "Avon" B02 --floor 1`, `sheet floor "Avon" B03 --floor 2`. The floor counters do not start again, so each floor was renumbered from 01: `device renumber "Avon" WL-1-12 .. WL-1-20`, `GW-1-04 GW-1-05 GW-1-06`, `WL-2-10 .. WL-2-15`, `GW-2-04 GW-2-05`.
  - New tags: Ground WL-LL-01 to 11, GW-LL-01 to 03; First WL-1-01 to 09, GW-1-01 to 03; Second WL-2-01 to 06, GW-2-01, GW-2-02, ACP-2-01 to 03. Order within each floor is as before (old WL-2-09 is WL-1-09, old WL-3-06 is WL-2-06, old ACP-3-0x is ACP-2-0x).
  - `closet edit "Avon" MDF --floor 2`. Gateway Panel fields typed again: `device set GW-LL-01 GW-LL-02 GW-LL-03 --panel ACP-2-01`, `GW-1-01 GW-1-02 GW-2-01 --panel ACP-2-02`, `GW-1-03 GW-2-02 --panel ACP-2-03` (same panels as before under their new names).
  - Note 9 on each plan names the new tag: B01 WL-LL-06, B02 WL-1-09, B03 WL-2-06.
  - C01 now reads ACP-2-01 to 03 and GW-2-xx in "2nd Floor", GW-1-xx in "1st Floor", GW-LL-xx in "Ground Floor".
  - Left by this choice: the Cable Schedule heads the Ground rows "Lower Level" (Plot's name for LL; no floor-name setting). Code: a ground floor (G or 0) as a building floor, or a floor name per Sheet.
  - Every tag on B02 and B03 changed, so the sweep recorded Revision B "Revised to the originals (Nov 9 audit)" 11/09/26. To go back: the .plt before this pass is in fixbak/look5/Avon/.
- Not touched: plan tone (set by hand, no `--tone auto`), backdrops.
- Re-issued: Avon Elementary School.pdf, 15 pages, 0 warnings. Looked at A02, C01, B03, G01.

- Nov 10 (hub), build 6f707add (PR #233): Ground is now a real floor. `sheet floor Avon B01 --floor G`: tags read WL-G-01 to 11, GW-G-01 to 03; B01 note 9 names WL-G-06. The LL stand-in is gone.

## Nov 10 backdrop clean

Build 97f7f1a4 (v300). Backup of the .plt: scratchpad fixbak/bg-nov10/Avon/.
- B01 to B03: the fire pre-plan photo is now a line drawing of the building alone. New pictures `05-avon/plans/plan-1-clean.jpg`, `plan-2-clean.jpg`, `plan-3-clean.jpg` (same 3029 x 2079 px as `plan-N-rgb.jpg`, which stay untouched), built by `05-avon/work/clean_bg_nov10.py <1|2|3> <src> <out>`.
- Taken off: the aerial photo around the building, the fire plan's grid lines (9 across, 12 down; inside the building each is bridged straight across from its two sides, and wall ink lying along a grid line is kept), grid letters, exit number discs, shut-off signs, the copyright line; paper tone to white, lines to black, light sharpen. Nothing drawn: no wall, word or room name added. The building outline in the script only says where the picture is cut (outer face of the outer wall, corners checked on 2x views).
- DECIDED (Claude): "Playground", "Lincoln Ln." and "5th Ave." go with the aerial. They are white letters on the photo, the grid lines cross them and the Sheet's crop cuts two of them at its edge; turned dark they came out broken. The address is in the title block. (`NAMES=1` in the script turns them back on.)
- Placed with `sheet plan Avon B0N --file .../plan-N-clean.jpg`: plan box, crop (64,185,3029,1975) and scale 1/16" unchanged; all 37 Device spots unchanged (compared before and after).
- Display set by hand, no `--tone auto`: `sheet display Avon B01,B02,B03 --tone faded --contrast 0 --opacity 100` (was photo, opacity 70, contrast 33 / 33 / 48).
- Re-issued: Avon Elementary School.pdf, 14 pages, 0 warnings; `job check Avon` passes. Looked at B01, B02, B03 at 100 dpi.
- Still wrong: room names keep the fire plan's white halo and are soft (a scan); the salesman's pen marks stay ("No Lock", circled numbers, the scribble on S-4); the building sits turned about 4 degrees as on the fire plan; some second floor walls are faint in the source (north wall of 208); exterior door swings and the stair landing outside S-2 are cut with the aerial; no street names on the plans now.

- Hub, Nov 10: B01 to B03 contrast set to 45 by hand so the cleaned walls print darker.

## Nov 10 content check (checker D)
Backup: scratchpad/fixbak/content/Avon/. Read against ac-calc.xlsm (Bill of Materials, Parts Calculator), design.pdf (3 pages, hardware lists and INSTALLATION NOTES) and sow.docx (Device Schedule). 26 locks by floor (11 / 9 / 6), 23 LEBMS + 1 LEBMD + 2 AD-400-993S part strings, 6 GWE + 2 PIM, 3 AC12, AL600ULACMCB, LIC-AC-5Y-CAP x26, room names in the SOW's order, MDF 201A, scope notes (cores, active leaf, no power to doors, max four gateways per run, no GWE with PIM): match.
- Old tags were blank though the original numbers every lock and gateway. Fix: `device set <tag> --oldTag`: WL-G-01..11 = WL-1-01..11, WL-1-01..09 = WL-2-01..09, WL-2-01..06 = WL-3-01..06, GW-G-01..03 = GW-1-01..03, GW-1-01..03 = GW-2-01..03, GW-2-01..02 = GW-3-01..02 (sow.docx Device Schedule; design.pdf tags).
- Plan note 5 (B01 to B03) said "within 30 ft of its locks". design.pdf INSTALLATION NOTES: "Mount gateways in ceiling within 25 ft line-of-sight of associated locks." Fix: `sheet notes <sheet> --edit 5`. The Typicals' 30 ft stays: it quotes the LE data sheet.
- Plan note 6 said gateway power runs "on its own cable". design.pdf: "carried on the same 18/4 run". Fix: `sheet notes <sheet> --edit 6` ("carried on the same cable as its RS-485 data").
- UPS read "APC SMT1500RM2U". ac-calc.xlsm Bill of Materials: LENSUPS1500a x1. Fix: `gear set Avon MDF UPS-1 --model LENSUPS1500a --maker EDC --description "Uninterruptible Power Supply (1500a)" --units 2` (it stays where it was in the rack).
- Exit device part was cut short ("9827-EO-F-US26D-3'-LBR-499F + RX-LC"). ac-calc.xlsm: "9827-EO-F-US26D-3'-LBR-499F-LBS-PBT=US32D-SNB-WD-HMF" x2 and "Switch Kit-RX-LC-CON" x2. Fix: C3 parts row key 3 (`typical edit Avon C3 --patch`).
- Wrong cross references in two Typical notes (left from a renumber, gap 10): M1 note 3 said its locks are "Type C1" (they are C3, the AD-400 trim); M2 note 3 said "Types C3 and C4" (the LE locks are C1 and C2). Fixed with `typical edit --patch`.
- Re-issued: 14 pages, 0 warnings; `job check` passes. No tag moved, so no new revision.
- OPEN: lock supply batteries print "Altronix BT126, 12 V 7 Ah" x2 (Plot's pick for the AL600); the calc buys "Standard Battery, 12v6AH" x2. No job-side setting for the battery row found.
- OPEN (logged): L6 has no maker or part (calc: generic "ShPL 18/4", 1000 ft); patch cords 3 (Parts Calculator) vs 1 (Bill of Materials tab); rack, switch and PDU print by others though the originals name none of them.

## Nov 10 look pass 11 layout
Backup: scratchpad fixbak/look11/Avon/. Build v315.
- Revision Log rows B and C read the same. They are two issues: B is the Nov 9 renumber to the originals; C was recorded by the sweep on Nov 10 01:22 UTC right after the hub's "Ground is now a real floor" change (tags WL-LL/GW-LL became WL-G/GW-G), with the sweep's fixed words and date. Corrected C: `front revision Avon --edit C --description "Ground floor tags renumbered (WL-G, GW-G)" --date 11/10/26`.
- Re-issued Avon Elementary School.pdf: 14 pages, 0 warnings. `job check Avon`: ok. Looked at A03 and its title block.

## Nov 10 spot read fixes
Backup: scratchpad fixbak/spotC/Avon/. From audit-nov9/look11/spot-C.md.
- Revision B description "Revised to the originals (Nov 9 audit)" is working wording on a customer title block. Fix: `front revision Avon --edit B --description "Revised to the customer's layout"`. Date, by and Sheets unchanged.
- LEFT, code: Board Schedule "doors" wording for gateway boards, gateways under "At the door", PIM cable tags, two Sheets named "Schedules". L6 has no maker in the source. Display tone not touched.
- Re-issued Avon Elementary School.pdf: 14 pages, 0 warnings. `job check`: ok. Looked at A01.

## Nov 10 backdrop round 5 (cleaned by us)
No plain line plan exists; B01, B02 and B03 are "cleaned by us" from the fire pre-plan scan. Backup: scratchpad fixbak/bg5/Avon/. Before/after pictures of the issued Sheets: audit-nov9/bg-nov10/avon5-B01..B03-before.png / -after.png.
- Source check: the Pictometry pictures inside originals/design.vsdm (visio/media/image10, 13, 14.png, 2700 x 1851) are the same grey scans as plan-N-rgb.jpg (same grid, same pen marks, no sharper), so they are not a cleaner source. Not used.
- New pictures 05-avon/plans/plan-1-clean5.jpg, plan-2-clean5.jpg, plan-3-clean5.jpg, built from plan-N-clean.jpg by work/clean_bg_round5.py; same 3029 x 2079 px. Corridor tint and paper noise to white (all three floors now have white corridors; stair fills keep their grey so the white "S-1" names still read), ink to black.
- White boxes cut tight to the mark, none over a wall or a room name: B01 the pen "No Lock" and circled 3 in Kinder. 010; B02 the pen circle and "No Lo" at the north exit; B03 the two "Attic Access" label boxes (their letters did not survive the scan), the "ACCESS WINDOW" label box, two pen circled S marks by 208, three ghost smudges in the open roof area. Nothing drawn.
- Left because they sit on a wall, a door or stair lines: the pen circled 2 at the Main Office door and the scribble on S-4 (B01), "ck" of "Lock" on the door frame (B02), the right rim of one circled S and the attic leaders (B03).
- `sheet plan Avon B0N --file .../plan-N-clean5.jpg`: box, crop (64,185,3029,1975) and 1/16" scale unchanged. Display set by hand, no `--tone auto`: color, opacity 55, contrast 45 (was faded 100/45): the walls and names print as crisp neutral grey instead of a pale blue wash.
- Checked: 37 Devices identical, Cable Schedule 11 rows 0 differ, `job check` passes; re-issued 14 pages, 0 warnings.
- Still wrong: the building sits turned about 4 degrees (turning it would move every Device off its door); room names keep a soft scan edge; some second floor walls are faint in the source.

## Nov 10 look pass 12 fixes
Backup: scratchpad fixbak/look12A/Avon/. From audit-nov9/look12/A.md. Build 7a3a19fb. Before/after pictures: audit-nov9/bg-nov10/avon6-B01, avon6-B03 -before.png / -after.png.
- B01 "Fac. 002" cut by a white band, smear under "001A": both are the fire plan's grid line. plan-1-rgb.jpg (the scan) shows "002" and "001A" whole apart from that line. New picture 05-avon/plans/plan-1-clean6.jpg from plan-1-clean5.jpg (work/clean_bg_round6.py, same 3029 x 2079 px): the gap in "002" is closed only in columns with letter ink right above and below it (46 columns); the two grid dashes beside "002" and the smear under "001A" are under tight white boxes. No wall or word added. `sheet plan Avon B01 --file .../plan-1-clean6.jpg`: box, crop and 1/16" scale unchanged; display put back by hand (color, opacity 55, contrast 45; no `--tone auto`). B02 and B03 keep plan-N-clean5.jpg.
- B01 "T.= T.": NOT changed. The scan shows two whole names "T." and "T." with the toilet rooms' fixtures drawn between them; nothing is smeared, the marks are the plan's own. The "1" of "001A" has a vertical grid line through it in the scan itself: left.
- B03 bubbles and label on "201A" and "S-1": tags only, no Device moved. `device tag Avon ACP-2-01 --at -0.2,-1.59`, `ACP-2-03 --at 2.0,-0.09`, `ACP-2-02 --at 2.5,1.11`; `closet spot Avon MDF --sheet B03 --label 26.5,5.4` (the words stand east of the building with a leader; the tag's spot is where it was). "201A" and "S-1" read whole now.
- Level the three pictures: NOT done on the job. Plot has no command to turn a plan by an angle (`sheet rotate-plan` and the `turnPlan` action take 90 degrees only, PDF plans only): code fault. Tried on a throwaway copy (work/level_trial_round6.py): each picture turned about the MDF tag's spot, every Device given the same turn with `device move --to`, the tag left alone. The walls measure 4.7 to 5.8 degrees off; at 5.2 the building sits level and every Device is on its door (pictures audit-nov9/bg-nov10/avon6-level-trial-B01.png, -B03.png). But the Cable Schedule moves: its estimates run square to the Sheet, so three rows change at every angle tried (4.7 to 5.4): GW-G-02 105 to 100 ft, PIM-01-01 130 to 135 ft, ACP-2-03 30 to 25 ft (total 850 to 845 ft). Cable lengths must not change, so the job keeps its turn. For Isaiah or the hub: accept those three lengths and the trial can be run on the job as it is.
- Checked: 37 Device spots identical, Cable Schedule 11 rows identical (850 ft), `job check` passes; re-issued Avon Elementary School.pdf, 14 pages, 0 warnings. Looked at B01 and B03.
- SEEN, not changed: the MDF tag on B03 stands in the room the scan names "Servers 201B"; the three AC12s stand in "201A" next door, and the closet is called MDF (201A) (design.pdf). The tag was not moved (cables measure to it).
- Still wrong: the turn; a thin dashed leftover of the same grid line across Fac. 002 to 001B (it crosses walls); fuzzy scan strokes.
- LEVELLED (hub decision, Nov 10, after the note above): "levelled by us; lengths re-estimated square to the walls". Backup before it: scratchpad fixbak/look12A-level/Avon/. One pass at 5.2 degrees (work/level_apply_round6.py): each picture turned about the MDF tag's spot with white ground at the corners, new pictures plans/plan-1-level6.jpg (from plan-1-clean6.jpg), plan-2-level6.jpg and plan-3-level6.jpg (from plan-N-clean5.jpg), same 3029 x 2079 px; `sheet plan Avon B0N --file`: box, crop (64,185,3029,1975) and 1/16" scale unchanged; display put back by hand (color, opacity 55, contrast 45; no `--tone auto`). All 37 Devices given the same turn with `device move --to`; the three pinned ACP tag offsets and the MDF label (`closet spot --label`) turned to match; the MDF tag's spot (22.336, 6.506) not moved. North arrow turned with the picture: `sheet north Avon B01|B02|B03 --deg 354.8` (it was 0, the default; the originals give no north, so it only keeps its place against the building).
  - Cable rows that changed (old to new), all estimates with no route drawn: GW-G-02 105 ft to 100 ft; PIM-01-01 130 ft to 135 ft; ACP-2-03 30 ft to 25 ft. The other eight rows are identical. Total 850 ft to 845 ft.
  - Re-issued Avon Elementary School.pdf: 14 pages, 0 warnings; `job check` passes. Looked at B01, B02, B03 (audit-nov9/bg-nov10/avon6-level-B01..B03-after.png): building level, every Device on its door, names whole, nothing cut at the frame.
  - Still wrong: the scan's own skew (uprights sit up to about half a degree off after the turn); fuzzy scan strokes; the thin grid leftover across Fac. 002 to 001B.

- After look 13: WL-G-01 bubble moved off "Main Off. 001" on B01 (`device tag Avon WL-G-01 --at 0.55,0.45`, tag only). Re-issued on v327: 14 pages, 0 warnings.

## Nov 10 look pass 13 fixes (names retyped by us)
Backup: scratchpad fixbak/look13/Avon/. From audit-nov9/look13/A.md. Build e09b6eea. Pictures: audit-nov9/bg-nov10/avon7-B01-before.png, -after.png. Scripts: 05-avon/work/clean_bg_round7.py, look13-addnames.py, look13-names.json.
- B01 backdrop: new picture 05-avon/plans/plan-1-level7.jpg from plan-1-level6.jpg (same 3029 x 2079 px, white only, nothing drawn). `sheet plan Avon B01 --file .../plan-1-level7.jpg`: box, crop (64,185,3029,1975) and 1/16" scale unchanged; display put back by hand (color, opacity 55, contrast 45; no `--tone auto`). B02 and B03 untouched.
  - Grid line leftover across Fac. 002 to 001B: the loose dashes on open floor are gone (9 specks, each joined to nothing, within 6 px of the line: beside the west wall, right of "002", before the wall at 002A, west of the Superint. door). Pieces joined to a wall or a letter stay (the grey wedge in the 2 of "002", the dashes in the door swing at Superint. 001B, which are the door's own dashed arc).
  - "BA/Dir. of Curr. 001A": the scan's letters whitened (each letter's own ink grown 4 px; the last r of "Curr." by a box ending 1 px short of the cabinet line it touches). No wall under the white.
- RETYPED BY US, B01, one name: "BA/Dir." / "of Curr." / "001A" (three Text shapes, bold, grey #737373, 21.5 pt, turned 5 degrees like the names beside it). Source: plans/plan-1-rgb.jpg (the customer's fire plan scan) reads "BA/Dir. of Curr. 001A" whole; only the fire plan's grid line crossed the D and the 1. The room numbering (001, 001A, 001B) agrees.
- "T." / "T.=T." NOT changed: the marks between the two "T." names are the toilet fixtures of the two toilet rooms, one each side of the wall between them (two ovals in plan-1-rgb.jpg). Not a smear.
- Left: "Food Serv. / P.E. Off. 002A" (first letter chewed; it runs up the Sheet and was not asked for), "Lang. 013" ragged L, blotchy stairs, fuzzy strokes.
- How the Text went in: `plot act` `editVerb` paste of Text shapes with `face: bold`, `family: verdana`, `rotDeg: -5` and the stroke's colour. A plain Text box (`drawText`) prints navy whatever colour it is given, cannot turn, and is bold only when centred, so it could not match the scan's names.
- Checked: 37 Device spots identical, Cable Schedule byte for byte the same (11 rows), `job check` passes; re-issued Avon Elementary School.pdf, 14 pages, 0 warnings. Looked at B01 at 150 and 300 dpi.

## Nov 10 symbols moved off room names (dot and leader on the true spot)

Looked at B01 to B03 at 200 dpi for Device symbols on room names: none. Nothing moved, job file not touched, not re-issued. Seen and left: on B01 WL-G-06's bubble (not its symbol) covers half of the small "T." by Music 007; on B03 the MDF closet leader's arrowhead lands on "Server 201B" (closet tags do not move). Pictures: audit-nov9/bg-nov10/sym-avon-B01..B03-before.png (the after files are the same render).

## Nov 10 look pass 14 fixes

From audit-nov9/look14/A.md. Done Nov 10 to Nov 12, build eeda1ebf. Backup: scratchpad fixbak/look14/Avon/. Pictures: audit-nov9/bg-nov10/avon8-B01-before.png, -after.png. No backdrop file changed; no Device moved.
- Bubbles off the two small names (tags only): `device tag Avon WL-G-06 --at 0.95,-1.82` (the bubble now sits up the corridor on a leader; "T." by Music 007 is whole) and `device tag Avon WL-G-07 --at 0.31,0.72` (bubble against its symbol inside the Kinder room; "Cl." is whole). GW-G-02's bubble was tried in a new spot, landed on a wall, and was put back to auto (`--back`).
- RETYPED BY US, B01, two names (source: plans/plan-1-rgb.jpg, which reads "World Lang. 013" and "Food Serv./ P.E. Off. 002A"):
  - "Lang.": paper Wipeout `--points "10.167,15.682 11.765,15.631 11.765,16.150 10.167,16.191"` over that word only, then `shape text Avon B01 --at 10.135,15.652 --text "Lang." --size 34.76 --color 737373 --bold --font verdana --rotate 355`. "World" and "013" are the scan's own.
  - "Food Serv./": paper Wipeout `--points "19.082,1.516 19.367,1.516 19.265,3.409 18.990,3.409"`, then `shape text Avon B01 --at 19.193,3.070 --text "Food Serv./" --size 20.74 --color 737373 --bold --font verdana --rotate 273`. "P.E. Off." and "002A" are the scan's own. The F is ragged in the customer's scan too.
  - Both white patches cover only the word's own remains; no wall under them. The retyped words are in a slightly thinner, wider face than the scan's names beside them.
- Left: "Elev. Mach." ragged end, blotchy stairs, fuzzy strokes (the scan itself).
- Checked: 37 Device spots identical, Cable Schedule byte for byte the same, `job check` passes; re-issued Avon Elementary School.pdf, 14 pages, 0 warnings. Looked at B01 at 150 dpi.
- Nov 12, build a50e66e2 (v336): B03 MDF label leader redrawn with `closet spot "Avon" MDF --sheet B03 --label 26.38,5.03 --knee 22.92,6.386`; the arrow now comes in from the right between "Server" and "201B" instead of across both. The spot itself (the arrow's point) sits at the edge of that room name and did not move, so the arrowhead still touches the top of the "B". `schedule show cable` byte for byte the same. Re-issued, 14 pages, 0 warnings; `job check` passes, all 11 checks. Picture: audit-nov9/bg-nov10/avon9-B03-after.png. Backup before: scratchpad fixbak/v336/Avon/.

## Nov 12 v338 pass (B03 MDF arrow into room 201A)

Build e8bb10de (v338). Backup: scratchpad fixbak/v338/Avon/. Pictures: audit-nov9/bg-nov10/v338-av-B03-before.png, -after.png.
- `closet spot "Avon" MDF --sheet B03 --label 26.38,5.03 --knee 24.62,5.68 --tip 24.67,6.255`: the leader now comes down through room 201A's door and the arrow lands inside 201A, beside the "A" (it landed on the name "Servers 201B" next door). The spot itself did not move (`--at` not used); cables still measure to it.
- Retyped names (B01 "BA/Dir. of Curr. 001A", "Lang.", "Food Serv./"): each stands in its room where the scan had it; none re-centered.
- Checked: Cable Schedule byte for byte the same (11 rows, 845 ft). Re-issued with sweep-nov12.sh: 14 pages, 0 warnings; `job check` passes.
