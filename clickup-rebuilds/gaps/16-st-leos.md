# St. Leos Lincroft AC (ClickUp 86aa6vkw6, spare for #16 Morristown): gaps found while rebuilding in Plot

#16 Morristown Camera System (86aadczwp) had no files, only service notes, so this thread took the spare St. Leos.
Job: /mnt/project-files/clickup-rebuilds/jobs/St Leos (set: "St Leos-check.pdf", 31 pages, Arch D).
Work files: ../16-st-leos-lincroft/ (originals, cleaned plans, wiring specs).
Status key: OPEN, WORKAROUND, NOTE.

What the job is: access control add-on for a 4-building campus (School, Parish Center + Gym, ECLC), 9 Verkada AD34 doors and 4 TD33 intercom doors, 3 AC12 (one at the door) and 2 AC42, 4 iPad desk stations. Source: one 3-page layout PDF (raster CRG emergency maps with old Survey tags) and four Verkada calculators.

Built: B01 site aerial (Esri, 1"=60'), five cleaned plan sheets at 1/16", 3 closets (existing, network by others), 5 panels, 13 doors with old tags kept, 4 desk stations, home runs, 8 door types (TD33 wiring built from Verkada's install guide), cover, Revision 0 10/28/25, 13 plan notes from the scope. `plot check` passes. BOM matches the calculators (9 AD34 door licenses, 4 TD33 licenses, 4 iPads, 4 stands, 4 TX licenses, 5 6400 strikes, 3 HES 9400, ND96, M420P, SCAN II, 623 button, 13 GRI 4460A, Adams Rite 4500).

## Gaps

1. OPEN (= S21 Varisco item 3) An AC12 mounted at its door: the door's cables are still measured and labelled to the closet (AC1's reader cable reads 125 ft "home run to MDF" though the AC12 is 10 ft away). Plot needs "door cables land on their ACP" when the ACP is out on the floor. Workaround: plan note.
2. FIXED (PR #144, 7ec77811: a New ACP runs its own A1 on the Cable Schedule and BOM) An ACP's own CAT6 network run is not added. Workaround: `device set ACP-... --cable A1`.
3. FIXED (Nov 13: riser backbone edit --existing on) A backbone can't be marked existing or by others. Here the fiber between the three buildings is existing.
4. OPEN No TD33 part in the library. Built here from the Verkada TD33 install guide (pigtail p.11, wiring p.13; datasheet 802.3af 11.5 W, one dry relay 30 VDC 1 A). Spec: ../16-st-leos-lincroft/work/a11.json (now Typical A2). Hub should add it.
5. FIXED (PR #145, Nov 3: library parts schlage-m420p, schlage-scan-ii, schlage-623rd-ex; swap B1's parts with Use a library part) Calculator parts with no library match: Schlage M420P maglock (library has Securitron M62), Schlage SCAN II REX (library has Bosch DS160), Schlage 623-RD-EX button. Parts rows patched; B1's wiring drawing still names M62/DS160 (parts rows and drawing labels can disagree).
6. FIXED BY HAND Parts rows came from the wiring with blank maker/part (= S12-2, S16-6), so BOM read TBD and licenses were short (only B5's 1 door license). Patching every Typical's parts rows with `typical edit --patch` fixed licenses (9 door + 4 intercom) and makers.
7. OPEN (= S16-8) K01 Intercom Schedule prints the door contact (GRI 4460A) as each intercom's maker/model: it reads key 1, not the TD33.
8. OPEN (= S26-7) DS desk station has no Typical: BOM prints "Desk stations, no Typical yet", no TX license; Issue nags no height/back box/voltage/cable/label/termination for all four. iPads, stands and LIC-TX added as loose BOM items.
9. FIXED (Nov 13: D1/E1 rows read To Junction Box) B1 (library maglock door) D1/E1 cable rows print a blank "To".
10. NOTE (= S11) Arch D title blocks print 1" = 7'-4" for a 1/16" pick.
11. OPEN No tool removes old markup (Survey tags, door hexes, symbol discs) from a raster plan. Done outside Plot with OpenCV (colour masks + FSR inpaint); some soft patches remain where tags sat on busy aerial.
12. NOTE New jobs start on 11x17; EDC sets are Arch D.
13. OPEN Floors go P1, 1, 2 ...; no "LL" / Lower Level name, so the Parish lower level is floor P1.
14. OPEN (= S25-18) Riser title "Security Systems Riser, Early Learning Center" printed over the next title block box. Workaround: shorter title.
15. OPEN Lock hardware can't vary per door within one Typical, so one strike change means a new door type (8 types for 13 doors here).
16. NOTE Desk vs Issue: B04's notes sit bottom right in the desk, top right in the PDF (= S15-16).
17. NOTE Two "TO IDF 1" labels stack at one spot on B04 (= S12-4).
18. NOTE AL600 lock supply battery prints TBD maker/part (= S26-19).

## Design findings (for EDC, not Plot)
- The calculators have no lock power supply though the scope says "external PSU"; Plot adds 2 AL600ULACM with batteries.
- TD33 relay sits on the unsecured side (exposed release). Plot flags it; accepted as Verkada wires it, but Verkada's secure relay accessory is the better fix.
- Gym door AC13 needs an Adams Rite 4500 deadlatch with the 6400; AC2 needs conduit extended. Both added to the BOM as Other Items.

## Nov 9 audit fixes (fixer D)
Audit: ../audit-nov9/D.md. Backup: scratchpad fixbak/St Leos/.
Changed:
- Desk stations were bought twice (8 iPads / 8 stands / 8 TX licenses). Removed the old loose Other Items now that Plot buys DS itself: `plot bom remove "St Leos" --id bi1`, then `--id bi2`, `--id bi3`. BOM now: 4 iPads, 4 ACCX-TBL-STD-1, 4 LIC-TX-3Y-CAP (= calculators).
- Existing closets, network by others: the FE-1 fiber enclosure, NM2 cable manager and PP-1 patch panel in all 3 closets set by others (matches the racks/switch/PDU/UPS already by others; the calculators buy none of them): `plot gear set "St Leos" "<closet>" FE-1|hcm0|PP-1 --by others` for "MDF, School Building", "IDF 1, Parish Center", "IDF 2, Early Learning Center". They still draw on G02-G04, marked (by others), and are off the buy list.
- B1 drawing vs parts rows (gap 5): swapped the drawn parts to the library's: `plot typical terminal "St Leos" B1 --edit '[{"op":"replacePart","part":"ML","with":<schlage-m420p, byOthers false>},{"op":"replacePart","part":"REX","with":<schlage-scan-ii>}]'` (terminal names match, every landing kept; `plot check B1` passes). Then `plot typical edit B1 --patch` to keep the parts rows on the calculator: M420P (EDC buys it, so not by others) and SCAN II with the church calculator's part number "SCAN 2B" (library default was SCAN-2W). Note for the hub: replacePart takes the library part's own byOthers, so the M420P row went "(by others)" and off the BOM until patched.
Re-issued: `plot job issue "St Leos" --out "St Leos-check.pdf"` -> 31 pages, Arch D, 6 warnings, all the DS-1-01..04 nags (no height/back box/voltage/cable/label/termination for Wi-Fi iPads): Plot code (Issue rules for desk stations, gap 8). The B1 drawn-part warnings are gone. Looked at L04 (B1 now draws the M420P with DPS/bond and SCAN II), G02, G06.
Left:
- LIC-AC-3Y-CAP prints 13, calculator 9. Hub decision (Verkada: a TD33 run as its own 1-door controller needs no door license). The job cannot say it: the 4 TD33 doors (IC-1-01..04, A2/A6/A7) are already on no panel and are panelJob ownController doors; bom-licenses.ts adds LIC-AC for every ownController door whose wiring has a strike or lock. Code rule to change: drop that ownController branch (LIC-AC only for a TD door landed on an ACP port). Then LIC-AC = 9.
- The DS Devices carry Model ACCX-TBL-2 (calculator: Apple 10.9" 64GB) but the BOM Devices row prints ACCX-TBL-3 (11" 128GB): the typed-Model-reaches-BOM fix doesn't cover the DS block. Plot code.
- N1 existing inter-building fiber still on the BOM (gap 3; `cable edit --existing yes` doesn't apply to backbones). Plot code.
- BOM "Where" column names the closets by their old names ("MDF (2nd Floor IDF)") while the closets are "MDF, School Building" etc. Plot code.
- CR-D-01-02 tag on three cables; B01 site plan has no building callouts / backbone route; lower level prints P1 (gap 13). Plot code.

## Nov 9 look fixes
Look report: audit-nov9/look/B.md (St Leos). Backup: scratchpad fixbak/look/St Leos/ (the .plt before any change). Sheets B01 to B05. No Device, part, Typical or cable changed; Devices kept their spots on the plans (checked in the pictures).
- B02 backdrop rebuilt (smears, ghost "CR-002", green blur at E11, stray green line). Source: the same raw crop the first clean used (plans/school-first.png, x 200, y 700, 1518 x 1115 px). New method (OpenCV in scratch): mask only the survey's own marks by color (its magenta-red lines, arrows and door hexes, hue 163+; the two green controller discs by hand circles; the eight grey label chips by hand boxes), 5 px grow, Telea inpaint radius 4. The two opaque callout boxes are filled flat with the nearby ground color. The map's own signs that the first clean had smeared (Sec., VP, Off., Electrical Shut Off, Gas, Storage Under Stairs, Water Shut Off, Church Entrance, the 1A star) are back. The picture went in at the same size and spot by replacing the stored file bytes (files.f2 in the .plt, same 1518 x 1115 px), because `sheet plan --file` would fit it again and move it under the Devices. New picture kept at 16-st-leos-lincroft/plans-clean/school-first-nov9.png.
  - Still not clean: small blurred spots remain where an icon sat on a room name or the entrance (about 40 px each), the "1A" star is part hidden, and the two callout boxes are flat grey blocks on the asphalt (there is nothing under them to bring back).
- B04 backdrop: tried the same method on parish-first; it was not better than what is there (more icons on room names, blue intercom discs close to the room-label blue), so the old picture stays. Left as is.
- B02 stray green line: it was in the last columns of the old picture; gone with the rebuild, and the white strip at the right edge is cropped off.
- Plan flush into the border, top (and bottom on B01): cropped each picture to leave a 0.3 in margin, plan and Devices not moved by the crop. Notes on top of the plan (B01, B04, B05): plan moved left with its Devices, closet tag, runs and markers (`act movePlan`), then cropped to stop short of the Notes.
- B04 "Parish Center" cut to "ish ter" at the left edge: covered with a wipeout in the asphalt color.
- B05 "TO IDF 2" on the "IDF 2 (Office)" label: closet tag moved 1.7 in right and up, onto the trees; the two runs now end 1.7 in short of it with "TO IDF 2" readable (run lengths to the tag grow by about 13 ft).
- B01 bare aerial: added a callout with a leader to the Early Learning Center building, "EARLY LEARNING CENTER. SEE B05.", on clear paper right of the aerial (the original boxes and names that building).
Commands:
  - `plot act St Leos --action {"type":"movePlan","sheetId":"B1","dxIn":-2.5,"dyIn":0} --label Move plan clear of the Notes`
  - `plot sheet plan St Leos B01 --crop 0,31,860,850`
  - `plot sheet plan St Leos B02 --crop 0,34,1496,1115`
  - `plot sheet plan St Leos B03 --crop 0,24,957,974`
  - `plot act St Leos --action {"type":"movePlan","sheetId":"B4","dxIn":-3.1,"dyIn":0} --label Move plan clear of the Notes`
  - `plot sheet plan St Leos B04 --crop 0,35,1290,1100`
  - `plot act St Leos --action {"type":"movePlan","sheetId":"B5","dxIn":-1.0,"dyIn":0} --label Move plan clear of the Notes`
  - `plot sheet plan St Leos B05 --crop 0,30,800,880`
  - `plot shape wipeout St Leos B04 --box 0.375,2.2,2.03,2.7 --color plan`
  - `plot closet spot St Leos IDF 2, Early Learning Center --sheet B05 --at 21.3,12.55`
  - `plot act St Leos --action {"type":"drawCallout","sheetId":"B1","tip":{"xIn":20.45,"yIn":15.37},"origin":{"xIn":26.3,"yIn":11.5},"widthIn":5.2,"heightIn":1.3,"text":"EARLY LEARNING CENTER. SEE B05.","sizePt":22} --label Name the Early Learning Center`
  - `plot shape style "St Leos" 59f3e08f --fill solid --fill-color 575d6c`
- Left, job: B05 is still a blurry blow-up of an aerial (no floor plan of the Early Learning Center in the originals). B04 smears (see above). B03 not in the report, only its top margin fixed.
- Left, code: door types all one white bubble on a busy color photo.
Issue: "St Leos-check.pdf", 31 pages, Arch D, no warnings before or after.


## Nov 9 look pass 2 fixes

Build: PR #33 head f718e8d (scratchpad w33 CLI). Backup of the .plt before the first change: scratchpad fixbak/look2/<Job>/. Source list: audit-nov9/look2/C.md.

- Fixed (pages 5-9): plan tone. `sheet display "St Leos" all --tone faded --opacity 100 --contrast auto` (contrast 28-36), then `sheet display "St Leos" B01 --tone color --opacity 100` (B01 is the bare site aerial with one callout: reads best in Color). B05 (blurry ECLC aerial) stays faded: the Devices are the message there. With the tone on, the blurred smears and the grey patches baked into the pictures fade to pale grey and no longer read as damage; bubbles and home runs are the strongest thing on the sheet.
- Fixed (B04): the dark wipeout rectangle top left was recolored to the faded plan's grey (`shape style 59f3e08f --fill-color c3c7d0`).
- Left: the smears and the two flat patches on B02 (right of F10, bottom right) are in the picture itself; cropping them off would cut CR-1-02 at the Church Entrance, so they stay (pale now). Words cut at the picture edge ("Parkin", "Afternoon Bus Lo") are the crop of the source map. Blurry B05 aerial: no better picture in the originals. "A1 / --" cells, C01 backbone riser, wall layouts "not surveyed": code side.
- Re-issued: St Leos-check.pdf (the job's main PDF name), 30 pages, Arch D, no warnings. Looked at pages 4-9.

## Nov 10 look pass 5 fixes

- B02: `device tag "St Leos" ACP-1-01 --at -0.92,-0.59`. The ACP-1-01 bubble now sits up and left of its symbol, clear of the CR-1-01 bubble and of "SEE NOTE 6".
- Left: backdrops (smears, PROOF watermark, aerial): plain plans come later. "L1+2" cell is code side.


## Nov 10 look pass 6 (job-side fixes, build 6f707add)

Backup of the .plt before the first change: scratchpad fixbak/look6b/<Job>/.

- Check 3, key plans on B02 to B06: Built-in key plans need two plan Sheets of one floor and building (not site plans), so this one is drawn by hand: `shape picture` (a gray thumbnail), then `plot act` with drawRectangle (frame; hatched ANSI31 box on the part this Sheet shows) and drawText "KEY PLAN". Picture: B01's site aerial (plans-clean/site-aerial.png), lower right of each Sheet. Boxes: the School Building on B02 and B06 (with the Church at its south end), the Parish Center on B03, the Parish Center and Gym on B04, the Early Learning Center on B05. ASSUMED from matching each map's building shape, parking lots and ball field to the aerial; no source names the buildings on the aerial but for the ELC.
- Check 9, two job names: the cover, A02, A03 and B01 read "Access Control Addon, Phase 2"; the other 22 Sheets read "Saint Leo the Great School - Access Control Addon". Made every Sheet read as the cover, as the brief says: `sheet title "St Leos" B02 --field projectName --value "Access Control Addon, Phase 2"` (the one edit set B02 to L04). ASSUMED the cover is the name meant. To check: the original layout (originals/layout.pdf) is titled "Saint Leo the Great School ... Access Control Addon" and says nothing of a Phase 2; if the cover is the wrong one, set the same field to the other name on A01.
- Check 9, two Systems Descriptions: B02 to B05 read "Access Control and Intercom". `sheet title "St Leos" B02 --field systemsDescription --value "Access Control and Video Intercom"` (as the cover; the one edit set all four).
- Re-issued with sweep/run.sh: St Leos-check.pdf, 26 pages, 3 warnings (the three closet walls marked existing with no layout: known, see above). Read back from the PDF: one job name and one Systems Description on all 26 pages, KEY PLAN on 5 pages.
- Left: tags in no schedule (DS-1-01 to 04), text under 4.5 pt at 11x17 (code); backdrops.

- Nov 10 (hub): job name set to "Access Control Addon" on every Sheet, as the originals say (the fixer had spread the cover's "Access Control Addon, Phase 2").

## Nov 10 backdrop clean

Backup of the .plt before the first change: scratchpad fixbak/bg-nov10/St Leos/.

- B02, B03, B04, B06 (emergency-map backdrops): rebuilt each picture as a plain grey drawing from the same map. New files, same pixel sizes: 16-st-leos-lincroft/plans-clean2/school-first-plain.png (B02), parish-lower-plain.png (B03), parish-first-plain.png (B04), school-second-plain.png (B06). Scripts: 16-st-leos-lincroft/work/prep.py and mapclean.py.
- What was removed: the aerial ground around each building (flat paper tone), the "PROOF" and map-maker watermarks, map colours, white grid lines and most grid labels, survey marks and smears. Kept: walls, room names, stairs, the map's own red signs and exit tags. Nothing drawn.
- Put in by swapping the stored picture bytes in the .plt, not `sheet plan --file` (that command re-fits the box and drops the Drawing Scale). Scales unchanged (B01 1" = 30', others 1/8").
- Display on B02, B03, B04, B06: photo (contrast 49, 45, 48, 47) changed to `--tone faded --contrast 40`. B01 and B05 untouched.
- B04: the old grey cover rectangle top left (shape 59f3e08f, it hid cut words) deleted from the .plt by hand; no longer needed.
- B05 aerial: LEFT as is. A same-size sharpen only brought out JPEG blocks, and a 2x picture breaks the crop (crop is in pixels). No better aerial in the originals.
- Devices: `device list` the same before and after.
- Re-issued with sweep/run.sh: St Leos-check.pdf, 28 pages, 3 warnings (the three known existing walls). `job check` passes, as before.
- Pictures: audit-nov9/img-bg10/st-leos-B02..B06-before.jpg and -after.jpg.
- Still wrong: the Notes block now lands inside the plan on B02 (Cafeteria) and B06 (Church), since those rooms are now blank paper and there is no CLI to place Notes (code). A few grid labels that touch walls remain (B02 D8, D9; B04 C2; B06 "C9" scrap). On B04 room names that sat under survey marks stay cut ("Chape", "Meeting", "Kitchen", "Girls Lock", "CCD Off."). Outside words (Staff Parking, Church Entrance) went with the ground. B03 is mostly blank with the small lower-level plan at the top. Walls print pale grey. B05 still soft.

### Nov 10 backdrop clean, round two (B02, B03, B04, B06; build v304)

Backup of the .plt before this round: scratchpad fixbak/bg-nov10r2/St Leos/.

- New pictures, three times the old pixel size (drawn crisp): 16-st-leos-lincroft/plans-clean3/school-first-line.png (B02), parish-lower-line.png (B03), parish-first-line.png (B04), school-second-line.png (B06). Scripts in 16-st-leos-lincroft/work/: mapclean2.py, wipes.py (hand boxes), swap3.py.
- Ground outside the building: white. Corridors and stairs: white (stair treads kept as light lines). Walls near black, room names dark grey.
- Removed whole: every red map stamp (FACP, AED, shut-offs, Roof Access, "Storage Under Stairs") with its leader, the green exit tags and discs (7C, 6C, 3A, 2B, 3B, EXTERIOR STAIRS, ELEV.), all grid letters, and cut scraps of names left beside survey marks (B02 "VI", "B"; B04 "fess.", "sting", "CD", "ne", "ls"). Walls bridged across a removed stamp or letter only where a straight wall runs on both sides in line.
- DECIDED: the map shows the corridor, stair and outer edges of the building only as a change of fill colour. With the fills gone those edges are kept as a thin dark line traced on the colour edge. This is the source's own edge, not a new wall; no edge is traced under or beside a survey mark, so the outline is open there. To undo: in mapclean2.py drop the `Ef` term.
- Put in by byte swap (swap3.py): picture width and height times 3, the pixel crop (clip) times 3; placement, scale and plan box untouched. Checked on a scratch copy first.
- Display on B02, B03, B04, B06: faded, contrast 40 changed to `--tone color --opacity 100` (prints the grey picture as it is; faded pressed the lines pale).
- Notes: the block now lands on clear paper on all four (B02 and B04 top right, B06 top left, B03 bottom left). No move of the plan was needed.
- Devices: `device list` the same before and after. Re-issued: St Leos-check.pdf, 28 pages, 3 warnings (known). `job check` passes, as before.
- Pictures: audit-nov9/img-bg10/st-leos-B02, B03, B04, B06 -after2.jpg (150 dpi).
- Still wrong: where survey marks covered the map the walls and outline stop (worst on B04: the parish corridor and gym are fragments; B03 boiler room has no lower outline); B04 names "Chape", "Meeting", "AAC1" stay cut; a few edge lines wobble where a watermark crossed the colour edge; walls print heavier than the device lines.

## Nov 10 content check (checker E)

Report: audit-nov9/content-check/E.md. Backup: scratchpad fixbak/content/St Leos/.
- AC4 (IC-1-04) lock hardware. Source: originals/layout.pdf p.1, red callout at the Early Childhood Learning Center: "AC4 has existing RIM surface strike to be reused." The set had it as an existing electrified rim latch (that is AC7, p.2 callout). New Typical A8 "Verkada TD33 Intercom Door, Existing Rim Surface Strike Reused, No REX": `spec from A7`, strike part set to existing, by others, `typical new --kind door --family A --wiring`, parts rows patched to A2's makers; `device set IC-1-04 --typical A8 --hardware "Existing rim surface strike, reused"`; `sheet notes B05 --edit 5`. The Device did not move. Set gains L07.
- REX push button part number. Source: originals/ac-calc-church.xlsx, Hardware+ BOM row 8: 623-RD-EX-SF626. `typical edit B1 --patch` (parts row 5 part number; was 623-RD-EX).
- Left open (originals unclear or disagree): door contacts 13 (layout legends) vs 11 (calculators); a third School door hexagon 1DR-014 with no AC number; MISC-COND is in the parish calculator while the set's conduit item is at AC2; notes from the ClickUp scope could not be checked (text not on hand).
- Re-issued with sweep/run.sh: St Leos-check.pdf, 29 pages, 3 warnings (known existing walls). `job check` passes.

## Nov 10 look pass 11 layout (fixer Y: smears)
Backup: scratchpad fixbak/look11/St Leos/. Script: scratchpad y11/erase.py; pictures y11/sl-b02-before/a, sl-b04-before/a .png.
- B02: new picture 16-st-leos-lincroft/plans-clean3/school-first-line-y11.png (copy of school-first-line.png, white painted over the broken speckle patch beside ACP-1-02, an unreadable stair scrap right of the curved wall, and two loose specks below ACP-1-01). No wall or room name painted.
- B04: new picture plans-clean3/parish-first-line-y11.png (white over the squiggle, arc, blob and dashes under "C." by CR-1-06 and ACP-1-03; grey smudges at two wall ends by CR-1-05 and IC-1-01; two loose specks). Straight wall pieces kept.
- `sheet plan B02 --file ...-y11.png`, `sheet plan B04 --file ...-y11.png`: box, crop and scale (1/8") unchanged; display put back with `sheet display B02,B04 --tone color --opacity 100 --contrast 40`. `device list` the same byte for byte.
- Left: walls and outline stop where survey marks covered the map; names cut ("Chape", "Meeting", "AAC1", "O." on B02, "1U4"); stair speckle on B02. NEEDS A BETTER SCAN (ClickUp list): plain plans for the School first floor (B02) and Parish Center first floor (B04); also B03, B06 and a sharper B05 as logged before.
- Re-issued `bash sweep/run.sh "St Leos"`: St Leos-check.pdf, 29 pages, 3 warnings (the three existing walls, known). `job check` passes.
