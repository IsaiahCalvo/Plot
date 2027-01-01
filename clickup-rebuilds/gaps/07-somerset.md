# Somerset County ES AC Addon Phase 1 (ClickUp 86aj0gdce): gaps found rebuilding in Plot

Job: /mnt/project-files/clickup-rebuilds/jobs/Somerset County ES (issued: "Somerset County ES Phase 1.pdf", 15 pages, Arch D, no Issue warnings).
Originals: ../07-somerset/originals (design.pdf REV B 7-13-26, sow.docx Rev C, scope.md, ac-quote.xlsm, preferred-parts.xlsx). No Visio on the task.
Cleaned plan: ../07-somerset/plans/first-floor-clean.pdf (script in the thread's scratch; method below).
Plot branch used: claude/gallant-brahmagupta-12ilw6 (PR #33) at a4463906.
Status key: OPEN, WORKAROUND, NOTE. "Shared" = sent to the hub.

## What the job has
- B01 First Floor Plan (both wings), 1" = 14'-8" on Arch D. Phase 1 only: IC-1-01 (AC-1 Main Entrance, TD53 + M450 maglock + PIR + push button + DPI + FA release), CR-1-01 (AC-5 Gym, AD34 + HES 9500 + DPI, banana composite L), CR-1-02/03 (time clocks), ACP-1-01 (AC42-1, Main Office IDF). Nine plan notes from the SOW; Phase 2 spots (AC-2/3/4/6/7, AC42-2) as gray boxes.
- Three new Typicals: A1 Verkada Door, HES 9500 rim strike, no REX; A2 Verkada Intercom Door, Maglock, REX PIR + push button, FA release (TD53 as controller, AL600ULACM, REX relay 2 and PB NC break lock power in the box); A3 Time and Attendance Reader (no door). All pass `plot check`.
- BOM matches the quote's hardware: TD53, 3 AD34, AC42, ACC-BAT-4AH, M450, 2 GRI 4460A, AL600ULACM, XMS2, 623RD EX, HES 9500-630, 3 door licenses + 1 intercom license. Network gear set to existing / by others (SOW excludes it).
- Added beyond the original: H01/H02 panel pages, termination schedule, cable schedule with tags, I01, K01, wall layout, BOM, 24 VDC advice for the 195 ft maglock run.

## Gaps
1. WORKAROUND (big) The architect plan is two raster pictures of an old EDC paging job, with ~70 green/blue speaker dots and red stars baked in. Plot has no wipeout / whiteout of part of an underlay (AutoCAD WIPEOUT, Bluebeam Erase Content). Cleaned outside Plot: rebuilt the page with only the two images and their clips, masked green/blue/red pixels, filled gray areas by inpainting, white elsewhere. Room numbers under dots were lost (210, 211, 212, 218A), so they are typed back as text boxes.
2. NOTE No printed scale. Scaled from the gym: free-throw circle and lane 12 ft = 4.8 pt/ft. Worked with `sheet plan --printed "1\" = 15'-0\""`.
3. OPEN `sheet plan` reply says drawingScale "1/32\" = 1'-0\"" while the B01 title block prints 1" = 14'-8" (Arch D). `sheet scale --snap "3/32\""` instead blew the plan up to 66 in wide (off the sheet). The scale words in replies vs the title block are confusing.
4. FIXED in PR #142 (shared) No Phase / Future status. Phase 2 doors (5 doors + a second AC42) can only be text boxes. Want "Future (Phase 2)": drawn gray, tag kept, off BOM, cables, panels and schedules (or a separate Phase 2 BOM).
5. OPEN No `plot draw text` command. `act drawText` with origin {x,y} fails "Drop the Text box in the Viewport null" (it needs xIn/yIn); without widthIn/heightIn the box comes out ~3 x 1 in. Shape list shows no text or box, so you can't find which is which.
6. OPEN (shared) `typical new --wiring` makes the parts rows with blank maker and part number even when the part's productId names them ("Schlage M450") so the BOM says TBD. Had to `typical edit --patch` the parts rows.
7. OPEN (shared) BOM lead part: a typed Model (`device set --model TD53`) on a door whose Typical has the door contact as key 1 replaced the DOOR CONTACT's part number with TD53. leadPart only finds the intercom when its parts row reads exactly "Verkada TD53"; otherwise falls to key 1.
8. OPEN (shared) Intercom Schedule (K01) Manufacturer/Model read key 1: with the door contact first (as library A9 has it) it printed "GRI 4460A" as the intercom. Workaround: reordered the wiring so the intercom is key 1. Library A9 is likely hit too (Davion?).
9. OPEN (shared) Duplicate cable tags from library A9: A1 "IC-xx-yy" and E1 "IC-D-xx-yy" both print IC-01-01 on the Cable Schedule. Renamed E1's label to ICR-D-xx-yy here.
10. OPEN (shared) `typical renumber` does not move note references: note "{sheet:typical:A11}" broke after A11 became A2 (Issue warned). Renumber should update {sheet:typical:...} in notes.
11. OPEN (shared) Licenses are fixed at 3-Year (LIC-AC-3Y-CAP, LIC-TD-3Y-CAP); the quote sells 5-Year (LIC-AC-5Y-CAP, LIC-TD-5Y-CAP). Needs a job-wide license term.
12. OPEN Loose BOM items in the quote not on Plot's BOM: ACC-AD-BP backplate, ACC-EV3-1 card pack, ACC-INT-ANGLE-2 as its own line. `plot bom add` (PR #133) is not on the PR #33 branch yet.
13. FIXED (Nov 13: a one-closet job gets its riser (C01 Access Control Riser)) No riser (Section C) for a one-closet job. Even one AC42 + one intercom gets a system riser on a Schneider set.
14. NOTE Panel type A gives the AL600ULACM two 12 V 7 Ah batteries with maker/part TBD; the quote has none. Good catch by Plot, but it reads TBD.
15. NOTE The AL600 is drawn in the IDF; AC-1's lock cables (E1, E2, L4) run 195 ft to it. Valid (FA tie-in sits there), but 12 V on 18 AWG drops ~1.2 V at 500 mA. Plot has no voltage drop check for lock runs. Added a 24 VDC note by hand.
16. OPEN BOM cables: a composite L (banana) prints as its four parts and orders "1 box of 1000 ft" of each code even for a 10 ft REX run (7 boxes on this small job). The quote buys one 500 ft banana roll + 1000 ft reels. Want composite as one line and short leftovers off whole boxes.
17. OPEN Wall layout key reads "Existing Rack (by others) (by others)". The horizontal cable manager has no tag; `gear set` needs its hidden id hcm0.
18. NOTE Cover: no place for the site aerial or door photos the original carried; a long basis line prints huge on the cover (shortened it).
19. NOTE Locations typed by hand (raster plan, no OCR; same as Davion gap 19).
20. NOTE XMS2 and 623RD EX have no maker in the quote; the BOM says TBD.

## Floor plan walk, desk vs issued PDF (Nov 3, thread "Walk rebuilt jobs' floor plans")
Method: copy of the PLT, desk in Chromium vs `plot page render` per plan Sheet; screens and all jobs in clickup-rebuilds/floor-walk/.
- B01: desk moved Notes to top left on open and saved; Issue prints them bottom middle under the plan.

## Nov 9 audit fixes (fixer B, wfix build 120dcede)
- `plot front revision "Somerset County ES" --edit 0 --put-in C01`.
- `plot schedule licenses "Somerset County ES" 5`: G04 now buys LIC-AC-5Y-CAP x3 and LIC-TD-5Y-CAP x1, as ac-quote.xlsm sells.
- `plot bom add ... --maker Verkada --part ACC-AD-BP --qty 1` and `... --part ACC-EV3-1 --qty 1` (both quote lines).
Re-issued `Somerset County ES Phase 1.pdf`: 16 pages (Arch D). 1 warning.
Left:
- Warning "Typical A2 key 4 lists XMS2, but its wiring drawing still draws Bosch DS160": the library has no XMS2 part (library gap). Building one by hand with replacePart would make up terminals.
- Code: short leftovers still buy whole 1000 ft boxes (L2/L3 for 10 ft runs). The quote buys 1 banana roll and 2 reels.
- Not done: the Phase 2 doors as Future Devices and the original's door photos. This needs the door-by-door Phase 2 hardware typed in from design.pdf. It is a larger data entry job, not a one-line fix.

## Nov 9 design fixes
Backup: scratchpad/fixbak/design/Somerset County ES/.
- A2 key 4: the quote buys XMS2 ("Exit Motion Sensor, Passive Infrared, EEB use Suggested, White Finish" = Securitron XMS2); the drawing drew a Bosch DS160. The drawn part is now the XMS2, built from Securitron's XMS2 installation instructions (https://securitron.com/content/dam/assa-abloy/americas/ems/securitron/document/AADSS1256856.pdf): terminals + and - (12-24 VDC, 20-70 mA), IN+ and DEVICE (lock control, 1 A at 30 VDC), REX COM / NO / NC (1 A at 30 VDC, signal only); 7.125 x 1.75 x 1.87 in; jumpers, no DIP switches.
- Wiring as Securitron shows it: the maglock's + runs through IN+ to DEVICE (was the DS160's relay 2), REX NO/COM to the intercom's IN 2 (was relay 1), 12 VDC from the supply's AUX to + and -. Notes 6 and 7 reworded.
- Commands: `spec from A2`, edit the REX part and its landings, `spec check` (pass), `typical wiring A2 --wiring`. The row still reads "Request-to-exit Motion Sensor, white, XMS2".
Issued `Somerset County ES Phase 1.pdf`: 16 pages, 0 warnings. A2 detail rendered and checked; `plot check` passes.

## Nov 9 look fixes
Backup: scratchpad/fixbak/look/Somerset County ES/. CLI: w33. Report: audit-nov9/look/A.md.
- Backdrop rebuilt (high). The first clean-up masked every blue pixel, and the room numbers are navy, so it ate them. New method (scratchpad/lookA/som/clean2.py, relabel.py, build.py): take the two plan pictures from design.pdf, mask only solid green/blue blobs (colour mask, 11 px opening so thin text survives) and the red asterisks, fill with the local background (white, or the gym's grey). Seven numbers that sat under a dot (212, 212A, 206, 205, 235, 227, 230) were retyped into the picture at the plan's own size and colour. Door swings a dot covered are left as small gaps. New file: 07-somerset/plans/first-floor-clean2.pdf.
- Placed at the same size and spot: `sheet plan "Somerset County ES" B01 --file .../first-floor-clean2.pdf --printed '1" = 15'-0"' --scale '1/16" = 1'-0"' --crop 324,300,1880,1475 --at 0.4828,-1.152` (reply box 0.483,-1.152 34.773x22.5, same as before; device list and Cable Schedule byte-identical).
- The four tiny retyped numbers (210, 211, 212, 218A) removed with `plot act eraseAt`: the plan shows its own again.
- Pale walls: `sheet display B01 --tone color --opacity 75`.
- Phase 2 labels: 15 pt, darker (`plot act setTextSize`, `resizeShape`, `shape style --line-color 444444`); "AC-3 (Phase 2)" moved off "Main Entrance" to 14.3,16.35.
Issued `Somerset County ES Phase 1.pdf`: 16 pages, 0 warnings (0 before).
Left: plan size (1/16" is the largest standard scale that fits: 3/32" is 33 in wide); black blocks west of the gym are in the original picture; "SEE NOTE 5" by IC-1-01 and the door-by-door scope boxes (the note list stays). Code: "A1,L" cell overflow.


## Nov 9 look pass 2 fixes

Build: PR #33 head f718e8d (scratchpad w33 CLI). Backup of the .plt before the first change: scratchpad fixbak/look2/<Job>/. Source list: audit-nov9/look2/C.md.

- Fixed (B01, page 4): "SEE NOTE 5" no longer prints over the IC-1-01 symbol and "SEE NOTE 4" no longer touches the bubble. moveMarker: note 5 marker to (13.35,10.83), in the open vestibule below the intercom; note 4 marker 0.45 in left.
- Left: plan on under half the Arch D sheet (1/16 in scale is the largest standard scale that fits the crop; 3/32 would be 33 in wide) and the Arch D paper pick itself: not changed, the set's paper is a project decision. "A1,L" cell, legend on the plan, riser / diagram fill: code side.
- Re-issued (also carries the earlier removal of the word "Plot"; pdftotext finds no "Plot"): Somerset County ES Phase 1.pdf, 16 pages, Arch D, no warnings. Looked at page 4.


## Nov 10 look pass 6 (job-side fixes, build 6f707add)

Backup of the .plt before the first change: scratchpad fixbak/look6b/Somerset County ES/.

- Check 5, ACP with no bubble on B01: `device tag "Somerset County ES" ACP-1-01 --at 1.5,-0.45`. The bubble now prints right of the IDF label with a leader to the symbol (first try 0.7,-0.7 sat on "(Main Office)"). Plan bubbles 5, Legend 5, Device Count 5.
- Check 9, C01 and C02 job name: `sheet title "Somerset County ES" C01 --field projectName --value "Somerset County ES: Physical Security Updates 2026"` (the one edit set C02 too). Both now read as the cover and the other 11 Sheets.
- Check 7, ACP-1-01 Ethernet row with no "To": `device set "Somerset County ES" ACP-1-01 --switch "PoE Switch (By Others)"` (the same words IC-1-01's row prints; the closet's switch is by others). The row now reads "PoE Switch (By Others), port not chosen": the port is the school IT's to give, so none typed.
- Check 7, CR-D-01-01 L2 row with no "To": LEFT. CR-1-01's cable is the banana composite L (what the quote buys), and Type A1 is "No REX", so the composite's L2 pair has nothing to land on. The "To" cell is gray (Plot fills it), and taking L2 off would swap the composite for three loose cables on the Bill of Materials. Code side: an unused member of a composite should print "Spare" or no row.
- Re-issue: `Somerset County ES Phase 1.pdf`, 13 pages, 1 warning, new and expected: "Not landed: ACP-1-01's cable ACP-1-01 reaches PoE Switch (By Others), but no port is chosen." The switch is the school's, so the port is theirs to pick; the row now names its "To" end, which is what check 7 asks (hub ruling: a blank port where the switch is by others passes).

## Nov 10 content check (checker C)
Checked against design.pdf (REV B), sow.docx (Rev C) and ac-quote.xlsm. Device counts, models, licenses, door hardware, closet, panel and the cover and notes match. scope.md is the older Rev A (lever trim at AC-1); the set rightly follows REV B / Rev C. Nothing changed.
OPEN:
- Time clock cable. Note 7 on B01 says "18/4 shielded" (design.pdf, AC42-1 box: "An 18/4 shielded cable will be required for each attendance reader"), and the quote buys EDC18/2PLSh "RS485 Data Shielded 1000'" plus EDC18/2PLUnSh. The Cable Schedule and BOM run both time clocks on L1 (22AWG 1P + 18AWG 2C, Remee 725936). Changing it means a new cable type and new wiring in Typical A3; L1 is also a member of the banana composite L, so its row cannot simply be reworded.
- CR-1-03 Location "Career Center corridor": no original names a Career Center (the plan picture's room labels cannot be read; sow.docx calls it "Time and attendance (gym side)"). Left as typed.

## Nov 10 spot read fixes
Backup: scratchpad fixbak/spotB/Somerset County ES/. Faults: audit-nov9/look11/spot-B.md.
- 24 VDC against 12 VDC (HIGH): design.pdf, sow.docx, scope.md and ac-quote.xlsm name the M450 and AL600ULACM and give no voltage. The 24 VDC note was the rebuild's own advice (gap 15), not the source's. Source silent, so the Typical and schedules stand (12 VDC) and B01 note 9 now says so: "set to 12 VDC, as L02 and the Power Supply Board Schedule show ... about 195 ft on 18 AWG: measure the voltage at the lock under load at start-up and report a low reading to the designer." OPEN for the designer: 12 V over 195 ft of 18 AWG; no voltage drop check in the build.
- "18/4 shielded" against L1: B01 note 7 now reads "Run reader cable L1 (22AWG 1P and 18AWG 2C, see the Legend)"; Typical A3's last note (`typical edit A3 --note` x4) now names L1 the same way and says the design calls for a shielded reader cable (drain to the controller's drain screw), without "18/4 ... per the quote". OPEN, source disagrees with itself: design.pdf says 18/4 shielded per attendance reader; the quote buys EDC18/2PLSh and EDC18/2PLUnSh reels; the job runs L1 (Remee 725936). Not changed: no source gives one part for it.
- ACP-1-01 "port not chosen": `closet land-all` landed IC-1-01 on SW-IDF port 1 (it did not take the ACP, which had the typed switch "PoE Switch (By Others)"); then `device set ACP-1-01 --switch SW-IDF --switchPort 2`. Both rows and the Patching Schedule now name SW-IDF, as the rack elevation does. Ports are placeholders (switch by others): B01 note 5 says so.
- CR-D-01-01 L2 with no To end: LEFT, code. `schedule set cable --row CR-D-01-01 --col To` is refused ("Plot's own value"); the leg is the banana composite's spare REX member on a "No REX" Typical.
- Left, code: cable D1 on A2's push button not in the Legend, "A1,L" bubble, BoM "Where: ACP-1-01" for the supply and batteries, starred footnote, AL600ULXB box label, small title type.
- Issued `Somerset County ES Phase 1.pdf`: 12 pages, 0 warnings; job check ok (all checks pass, cables 9 rows). Looked at B01, G01.
