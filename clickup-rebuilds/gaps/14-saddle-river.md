# Saddle River Day School, Paging (ClickUp 86ac9wx7m): gaps found while rebuilding in Plot

Job #14 on the list was Porcelanosa (Cameras, 86afxk05h): its ClickUp task has no description and no attachments, so this thread took spare Saddle River Day School Paging (claim in ../spare-claims.md).

Job: /mnt/project-files/clickup-rebuilds/jobs/Saddle River. Originals: ../14-saddle-river/originals/ (layouts-v5.pdf = the 11/14/2025 Version 5 speaker layouts, E200-E203). Scripts: /mnt/project-files/clickup-rebuilds/14-saddle-river/work/.
Status key: OPEN, FIXED (branch/PR), WORKAROUND, NOTE.

What the original had: four takeoff-tool pages (an architect's E200-E203 power plans flattened to one picture each) with 97 colored speaker dots, a count legend per page, and three red callouts about conduit routes. No head end, zones, amps, riser, typicals, cable schedule or cover.

1. FIXING (draft PR #143, not merged yet; then re-place Saddle River on Arch D) On an Arch D job (`act setPrintPaper archD`), `sheet plan --printed '1/8" = 1'-0"'` picks scales from ARCH_SCALES, which read true on 11x17 (CANVAS_PER_PRINTED_11X17 = 24/11). The Arch D title block then prints "Drawing Scale 1" = 9'-9 3/8"". `--scale` takes the same 11x17 labels, so no true Arch D 3/32" is possible. WORKAROUND: job left on 11x17 (plans at 3/64" and 3/32").
2. NOTE The takeoff PDF is pictures only (no words, no vector lines). Speakers found by the dots' colors (counts match the legend: 97). Room names read by eye from the picture; `plan text` and room-match can't help. A picture-only plan needs OCR (tesseract worked; see Davion gap 19).
3. NOTE Cleaning a takeoff export: old dots, their gray "SPK-019 LENSSPKR" labels and the red/orange markups had to be painted out of the picture before placing it, or they print under Plot's symbols. Plot has no "hide colored markups" or "mask an area of the underlay" tool (Bluebeam has Erase / Whiteout).
4. OPEN (shared, sent to hub) CLI undo journal keeps 20 whole documents with underlay bytes. Three Sheets each holding the 11 MB cleaned PDF made a 47 MB PLT and a 516 MB journal; every write then failed "Invalid string length". WORKAROUND: one small single-page PDF per Sheet (65-540 KB, plan only), journal file deleted once.
5. FIXED (Nov 13: a one-closet job gets its riser (C01 Paging Riser)) A one-closet job gets no riser at all (riser-sheets.ts). Paging with the head end in one room has no riser page, though paging-design.md 5a wants one (head end, amp channels, a line per zone).
6. OPEN (shared) Speaker tap is per Typical, not per Device: every V2 speaker counts 2 W, every V1 1 W. Exterior A6T cabinets and noisy rooms need higher taps; zone watts and load % read low.
7. OPEN (shared) No library Typicals for these speakers: Bogen CSD2X2VRU (2x2 drop-in), Bogen MB8TSLVR (surface metal box), JBL Control 126WT (in-wall), AtlasIED SHS-3T2 (hidden), Bogen A6T / A2T / S5T (cabinet, wall bracket, indoor/outdoor). WORKAROUND: V1 lay-in and V2 wall baffle with the real model typed on each Device; the detail sheets show Bogen S86T725 / WBS8T725 parts.
8. OPEN (shared) V18 zone cable home text says "Type V11" whatever the zone's speakers use.
9. FIXED (Nov 13: a 70 V zone loops speaker to speaker (SPK-P1-02 to SPK-P1-01 ...)) Cable Schedule: every 70 V speaker gets its own home run to the amp channel, plus a ZN zone cable per channel. A 70 V zone loops speaker to speaker; the rows double up.
10. NOTE Basement callout in the original says "added wall baffles and for Boiler Room added one horn", but the legend counts 8 MB8TSLVR and no horn. Built as the legend (8 metal box speakers); the boiler room may want a horn (V3) for noise.
11. NOTE Design added beyond the original: Nyquist C4000 head end (PA-1-01, V17) and three NQ-A4060-G2 amps in Data G-106 (MDF), 7 zones (Basement; Lower Level Classrooms; Lower Level Halls and Commons; Lower Level Admin and Lobby; Exterior; Upper Level Classrooms and Labs; Upper Level Halls), one bridged channel each, one spare channel; room for every speaker.
12. FIXED in PR #159 (Legend rows by typed Model; A6T/A2T exterior). Was: Legend names each speaker row by its Typical's part ("Speaker, interior (WBS8T725BR)"), not the model typed on the Devices (C126WT, MB8TSLVR, A6T ...), and calls exterior A6T cabinets "interior". One SPK Block gives one row per Typical, so seven speaker models collapse into two rows.
13. FIXED in PR #159 (amps fill the head end's spare space, then two to a 10U cabinet, as the BOM buys them; no rack for the owner uplink). Was: G01 wall layout draws each NQ-A4060-G2 (AMP Block) as its own 21x20.5x18 in wall box "in a 10U wall cabinet", and the V17 head end as another cabinet with "space for a second amplifier". Three extra amps should go in one rack or a taller head-end cabinet. Land all also adds a 12U rack, patch panel, PoE switch and 2000 VA UPS (by others) for 4 network jacks; on a paging-only job that rack is noise.
14. NOTE At 3/64" on 11x17 (gap 1) the Lower Level plan is crowded: 61 bubbles. Arch D at 3/32" (twice the size) would read cleanly; or split B02 into two viewports.
15. FIXED here: PA Block's Legend row read "Paging Adapter" for the Nyquist head end; set with `front legend PA --words`.

Result (Nov 3): 17 pages issued, no warnings: A01-A03, B01-B03, G01 head-end wall layout, G02-G03 Cable Schedule, G04 BOM, K01-K02 AV and Paging Schedule, K03 Paging Zone Schedule (7 zones, run lengths 53-227 ft, all under max), K04 Amplifier Schedule, V01-V03 details. `plot check` passes. Desk checked in Chromium (B02, B03, V01; no console errors). PDF: jobs/Saddle River/Saddle River Day School.pdf.

## Floor plan walk, desk vs issued PDF (Nov 3, thread "Walk rebuilt jobs' floor plans")
Method: copy of the PLT, desk in Chromium vs `plot page render` per plan Sheet; screens and all jobs in clickup-rebuilds/floor-walk/.
- B02: desk Notes bottom left, Issue top right. Rest matches (desk ▲N note markers vs PDF "SEE NOTE N" text is deliberate, print-markers.ts).

## Pending recheck (Nov 3, 20:11)
Draft PR #153 (not merged yet) covers gaps 7 (partly: V20 CSD2X2VRU drop-in, V19 BDT30A horn), 8, 9 and the paging riser (5). Once #143 and #153 land in the PR #33 branch: put Saddle River on Arch D, give the 54 CSD2X2VRU speakers V20, re-check the Cable Schedule, riser and K-sheets, and re-issue.
Update 20:50: #153 also adds a per-speaker Tap (W) field (gap 6) and Typicals V22 MB8TSLVR, V23 Control 126WT, V24 SHS-3T2, V25 A6T, V26 A2T (gap 7; S5T still missing). On recheck: set each speaker's Typical by model, taps (exterior A6T higher), then re-issue.

## Nov 9 audit fixes (fixer C, wfix build)
Backup: scratchpad/fixbak/Saddle River/.
- Item 1, the speakers moved to the library Typicals by typed model (models from the layouts-v5 legends): `device set "Saddle River" <tags> --typical V20` for CSD2X2VRU x54, V22 MB8TSLVR x8, V23 Control 126WT x19, V24 SHS-3T2 x6, V25 A6TWHT/A6TBLK x7, V26 A2TWHT x1. Then `typical delete V1` (old generic lay-in, 0 Devices), `typical renumber` (now V1 wall baffle, V2 head end, V3 amp, V4 CSD2X2VRU, V5 MB8TSLVR, V6 Control 126WT, V7 SHS-3T2, V8 A6T, V9 A2T), and `block typical SPK --typical V4` (the renumber had left SPK with no default).
- The Bogen S5T (SPK on B03, 2): there is no library Typical, so they stay on the old wall-baffle Typical (now V1). The BOM buys "S5TW" by the typed model, but V1's detail and its Parts description still show an 8 in wall baffle. Needs a library S5T Typical (code).
- The BOM now buys 54 CSD2X2VRU, 19 Control 126WT, 8 MB8TSLVR, 6 SHS-3T2, 5 A6TWHT + 2 A6TBLK, 1 A2TWHT, 2 S5TW, which matches the takeoff. No S86T725/RE84/TB8/WBS8T725 left.
- Issued: 22 pages (was 18: three more V detail sheets, and a Patching Schedule D01 for PA-1-01 and the 3 amps appeared with the Typical change), 5 warnings. V04, K03 and G04 checked.
Warnings left:
- New, real: "Paging (must fix)": Zone 3 Lower Level Halls and Commons has 47.8 W on 961 ft of 18/2 (limit 830 ft), and Zone 6 Upper Level Classrooms and Labs has 39.6 W on 1367 ft. They show up now that the library Typicals give real taps and the 70 V zones loop. Fix with 16/2 (U1H) or by splitting the zone: a design choice, for Isaiah.
- AMP-01-07..09 renumbered to AMP-01-01..03 after Revision 0: real. Record a revision or relabel: for Isaiah.
Left:
- For Isaiah:
  - Item 4, per-speaker taps: the takeoff is a picture with no taps.
  - Item 5, the Arch D / 3/32" move: the original layouts are A4, so the sheet size is a presentation choice.
- Code:
  - Item 2 (no S5T library Typical), item 3 (C01 riser draws per-floor bundles, not one line per zone), item 6 (V2's 1500 VA UPS prints TBD/TBD).
  - The V6 Device row prints Manufacturer "TBD" for "Control 126WT", while its Parts row says JBL.

## Nov 9 look fixes
Look report: audit-nov9/look/B.md (Saddle River). Backup: scratchpad fixbak/look/Saddle River/. Sheets B01 and B02.
- B02 conduit routes no longer drawn: the original's two conduit paths are back as conduit pathways, traced from originals/layouts-v5.pdf page 2. `pathway add --sheet B02 --kind conduit --points "19.875,12.813 19.875,12.534 18.337,12.534"` (Data G-106 out along Corridor C01, note 5) and `--points "22.976,12.273 22.976,10.841"` (Boys Toilet G-100C up to Conference Room 114, note 6). `pathway edit B02/4 --size ""` and B02/5: the original gives no conduit size, so none prints. BOM and Cable Schedule are unchanged (checked by diff).
- B02 "SEE NOTE 5" now sits on its conduit (`sheet notes B02 --marker 5 --at 18.55,12.85`, old marker deleted with `act deleteMarker`); "SEE NOTE 6" was already beside its conduit.
- B02 home run through bubble SPK-1-39: `device tag SPK-1-39 --at -0.94,0.46` takes the bubble off the trunk line.
- B02 MDF label: no bubble sits on the "MDF (Data G-106)" label now (Plot re-placed PA-1-01 and the amps after the pin; checked in the picture). The closet spot stays on its room: there is no clear paper within reach, and moving it would add about 50 ft to all three home runs, which are already near the 70 V length limit.
- B01 SPK-P1-04 on the water heaters, "SEE NOTE 4" floating: `device tag SPK-P1-04 --at -0.95,0.45` and the note 4 marker moved beside the speaker (`sheet notes B01 --marker 4 --at 16.9,13.85`, old marker deleted).
- Left, job: B01 fills a third of the sheet. It is already at 3/32", the largest standard scale the whole page fits at; 1/8" needs a crop and a re-place that moves the plan under 8 Devices, a pathway and a marker. Low, left. The home run arrows and leaders still cross the MDF label and "TO MDF" still touches "Storage" (the room is ringed by 9 bubbles).
- Left, code: bubble size on a dense plan (57 bubbles), pale plan, one bubble style for six speaker models.
Issue: "Saddle River Day School.pdf", 22 pages, no warnings before or after.


## Nov 9 look pass 2 fixes

Build: PR #33 head f718e8d (scratchpad w33 CLI). Backup of the .plt before the first change: scratchpad fixbak/look2/<Job>/. Source list: audit-nov9/look2/C.md.

- Fixed (B02, page 5): MDF cluster. `closet spot "Saddle River" MDF --sheet B02 --at 19.9,12.9` (label moved 0.44 in left so home run B02/2 ends at its right edge and no line runs through the words; pathway lengths untouched). Note 5 marker moved 0.85 in left (moveMarker). setDeviceTag: PA-1-01 (-1.12,0.42), AMP-1-01 (1.1,0.3), AMP-1-02 (0.87,1.05), AMP-1-03 (0.15,1.05), SPK-1-36 (-0.5,1.05). No bubble touches the label and no leader crosses it now.
- Learned: a hand-set tag closer than one bubble width to its symbol snaps against the symbol; set it farther to get a leader.
- Left: "TO MDF" still sits on the pale Storage / DRY PIPE room text (it follows the home run's end; code places it). Plan tone: `sheet display all --contrast auto` changed nothing (already faded 100, contrast 27/51/50), so the pale plan is code side. Speaker models one symbol, crushed "A1,(2)U1" cells, riser and system diagram fill: code side.
- Re-issued: Saddle River Day School.pdf, 22 pages, 11x17, no warnings. Looked at page 5.

## Nov 9 v252 fixes
Backup: scratchpad/fixbak/v252b/<Job>/. CLI: scratchpad/w33 (289522a5 at the start; the hub moved it to a793159a, PR #212/#213, mid-run, and the final issue and page looks are on a793159a).
- B02 "TO MDF" on the Storage room text: Plot prints one TO MDF per closet, beside the first home run drawn. The two home runs that come in from the top and the right were deleted and drawn again with the same points, closet and Devices (`pathway delete "Saddle River" B02/1 B02/2`, then `pathway add --sheet B02 --kind homeRun --points "6.34,7.44 18.6,7.44 18.6,11.09 20.34,11.09 20.34,12.6" --to MDF --devices <29 tags>` and `--points "27.13,7.44 22.4,7.44 22.4,12.75 21.3,12.75" --to MDF --devices <16 tags>`), so the run from below is first and carries the words, in clear paper left of its arrow. Lengths are the same to the tenth (187.3, 108.9, 99.1 ft) and the Cable Schedule is unchanged. The runs are now B02/1 (from below), B02/4 and B02/5.
- `device tag "Saddle River" PA-1-01 --at -2.05,0.07`: with the larger ring of PR #212 its bubble sat on the words; it now sits left of the MDF tag, off every room name.
- (Tried first: `pathway edit --to none` on the other two. It moved the words but Issue then warns "A home run names no closet", so it was put back.)
Issued `Saddle River Day School.pdf`: 22 pages, 0 warnings. Looked at B02.
Left: no horn to aim. The six SHS-3T2 hang on a speaker Typical, so they draw as speakers (Legend "Speaker, interior (SHS-3T2)") with no mouth or arcs; making them horns means a horn Typical, which changes the BOM.

## Nov 10 look pass 5 fixes

- B02 (the MDF is on B02, not B01): tag bubbles pinned clear at the MDF. `device tag AMP-1-01 --at 1.45,-0.35`, `AMP-1-02 --at 1.56,0.29`, `AMP-1-03 --at 0.75,0.85`, `PA-1-01 --at -2.2,0.1`. No bubble now touches another bubble, an AMP symbol, SPK-1-36 or the MDF label.
- "SEE NOTE 5" marker moved from under PA-1-01 to open floor in Corridor C01 (`act moveMarker` dx 0.75, dy 1.39; now 18.45,14.24). SEE NOTE 4 and 6 already stand clear; left.
- Left: "TO MDF" under SPK-1-36's symbol (Plot places it, code side); pale backdrop (plain plans come later); markers print with no leader (code side).

- Nov 10 (hub), look pass 7: faint hairline plans. `sheet display B02 --contrast 90 --weight 0.5`, same on B03, B01 contrast 90. Looked at B02 and B03: walls and room outlines now read under the bubbles.

## Nov 10 content check (checker C)
Backup: scratchpad fixbak/content/Saddle River/. Source for every fix: originals/layouts-v5.pdf (room labels read at 600 dpi beside each speaker dot).
Counts by model and by floor match the three legends (8 / 34+9+6+5+2+1 / 10+20+2 = 97). Notes 4 to 6 match the three red callouts. Seven Locations were wrong and are fixed with `device set "Saddle River" <tag> --location`:
- SPK-1-37 "Corridor C02" -> "Girls Toilet G-100B" (page 2: dot SPK-026 sits in the Girls Toilet, the twin of the Boys Toilet dot, on the same orange cable path).
- SPK-1-38 "Corridor C01" -> "Specialty Classroom G-103B" (page 2: dot SPK-030 is south of the Lobby wall, inside G-103B).
- SPK-1-51 "Specialty Classroom G-102" -> "Specialty Classroom G-103" (page 2: dot SPK-029 is south of the wall between G-102 and G-103).
- SPK-1-52 "Lobby G-100" -> "Exterior, Main Entry at Room G-100A" (page 2: A6TW dot SPK-054 is outside, east of G-103B and south of the Lobby wall, beside vestibule G-100A).
- SPK-2-16 "Room 210" -> "Faculty Room 210"; SPK-2-17 "Room 210" -> "Corridor C04A" (page 3: dot SPK-027 is in the small space labelled Corridor C04A, east of 210); SPK-2-18 "Office 212" -> "Faculty Office 212".
Re-issued: 20 pages, 0 warnings, `job check` passes.
OPEN (design, not changed): zones are the rebuild's own. SPK-1-52 is an exterior cabinet on zone 4 (Admin and Lobby), SPK-1-38 is a classroom speaker on zone 3 (Halls and Commons). Moving them changes zone watts and run lengths.

## Nov 10 library parts (hub, build c917a6b4)
- SPK-2-19 and SPK-2-29 (Bogen S5TW) now take library Typical V27 (S5T on its wall bracket). Typicals renumbered; V06 Sheet gone (19 pages).

## Nov 10 look pass 11 layout (fixer Y: plan size)
Backup: scratchpad fixbak/look11/Saddle River/. Pictures: scratchpad y11/sr-b03-before.png, sr-b03-a.png.
- B03 Upper Level plan was a narrow strip at 3/64". Now 1/16" = 1'-0" (1.33 times), the next architect's scale. To make it fit, the plan is cropped to the building: `sheet plan B03 --crop 144,148,2180,880` takes off the column grid tails left of and above the walls (no wall, room name or Device is outside the crop). Then `sheet scale B03 --from 14.92,13.48 --to 23.92,13.48 --length "88'" --snap "1/16\" = 1'-0\""`: 9 Sheet inches at 3/64" are 88 ft, so the true scale is kept and only the size on the Sheet changes; the 32 speakers and the home run moved with the plan. Display unchanged (faded, contrast 90, weight 0.5). Notes now sit bottom left, clear of the plan.
- Checked: the Cable Schedule is the same before and after (108 rows, no length changed); bar scale reads 0, 4, 8, 16 ft. About 0.3 in clear to each side frame on the 11x17 print.
- B02 stays at 3/64" (it fills its Sheet), so the two floors now print at different scales; each title block and bar scale says its own.
- Re-issued `bash sweep/run.sh "Saddle River"`: Saddle River Day School.pdf, 19 pages, 0 warnings. `job check` passes (all 11 checks).
- Nov 10 hub: V8 and V9 subtitles set to the library's new titles with the size (PR #313), so the two Bogen cabinet details read apart.
