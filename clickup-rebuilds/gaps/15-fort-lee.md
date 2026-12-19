# #15 slot: Fort Lee BOE Paging (ClickUp 86adr5fdu), gaps found rebuilding in Plot

Slot #15 was Hackley School, Verkada AC (86acukapg). Its only file is an AC labor calculator (76 existing doors, head-end swap to 1 AC12 + 15 AC42 + 2 AC62 in 11 closets, 76 LIC-AC-5Y-CAP). No plans, door list or Visio, so it can't be rebuilt. Saved at ../15-hackley/originals/ac-calc.xlsx. Spare New Hartford AC was also checked: SOW text only, no files. Took spare Fort Lee BOE Paging.

Job: ../jobs/Fort Lee BOE (Fort Lee BOE School No. 2 Annex.plt), issued set ../jobs/Fort Lee BOE/Fort Lee BOE-check.pdf (15 pages).
Originals: ../15-fort-lee/originals/ (paging-layout.pdf = EDC layout 12/05/25 by Rachel Bonnema; annex-scans.pdf = owner's scans, used as the plans). Work files: ../15-fort-lee/work/.

## What the rebuild has (the original was 2 marked-up scans + a 3-row legend)
- A01 cover (client, site address, systems, Rev 0 12/05/25), A02 legend with Typicals table, A03 drawing list.
- B01/B02 on the owner's scans, placed, turned upright, scaled 1/8" = 1'-0" off the stair treads and doors (no printed scale), speakers registered onto the original icons by image matching (ORB, reg.py). Old tags kept as oldTag (SPK-001 ... NODE-001).
- 6 speakers: 5 Bogen CSD2X2VRU 2x2 drop-ins, 1 Bogen SPT15A horn at Entrance 2. Nyquist head end (V2) on the Mech. wall. Two zones (Floor 1 with the horn, Floor 2), home runs drawn, riser up Stair S-A.
- New Typical V3 "2' x 2' Drop-In Ceiling Speaker" (CSD2X2VRU, from Bogen's spec sheet: rotary taps 4/2/1/0.5/0.25 W, red 70 V / yellow 25 V / black COM leads, four seismic tabs, drops into 2x2 grid with no tile cut). Plot check passes.
- G01 wall layout, G02 Cable Schedule (lengths), G03 BOM (parts with makers), K01 AV and Paging, K02 Paging Zones (7% / 3% load), K03 Amplifier, V01-V03 details, D01 Patching.
- Notes: scale caveat, zone wiring, riser path, head end location, and the owner's hand marks (S strobes, L lockdown) flagged as outside this paging scope, to confirm before bid.

## Gaps (OPEN unless marked). Shared ones sent to the hub.
1. OPEN (shared, desk vs PDF) When the plan picture covers the General Notes' corner, the issued PDF put the Notes block bottom-left, but the desk drew it in the middle of the building over speakers and home runs. Workaround: moved the plan left so the top-right corner is clear; both then agree. The desk still draws that block running past the sheet border into the title block (frame x 26.7 + 6.4 wide > viewport 32.25); the PDF keeps it inside. Screens: work/desk-b02.png vs work/issued-b02.png.
2. OPEN (shared) No Bogen CSD2X2 / CSD2X2VRU 2x2 drop-in speaker in Plot (no stencil, no library Typical). Built V3 from V1, using the back-can art as the speaker's own back box. A Typical made with `typical new --wiring` leaves every parts row's Maker and Part blank, so the BOM reads TBD until you patch the rows (`typical edit --patch`, work/v3patch.json).
3. OPEN (shared) `typical wiring <job> V2 --wiring` (re-importing the head end's wiring to fix words) blanked Maker and Part on all eight parts rows: the BOM went TBD. Patched back by hand (work/v2patch.json). Same family as Davion gap 26.
4. OPEN (shared, library) V17 Nyquist head end names other Typicals in fixed words: "To Zone 1 Speakers (Type V11)", "From LENS Relay (Type V15)", note 4 "(Type V15)". V15 in the library is the Wall Cabinet, the job's speakers are other Typicals, and renumbering changes them. The Cable Schedule prints "To Zone 1 Speakers (Type V11)". These should be live references or plain words.
5. FIXED (Nov 13: a paging-only closet gets no rack) A paging-only closet still gets a full rack: MDF holding one wall-cabinet head end got a wall rack, 48-port Aruba switch, patch panel, cable manager, PDU and UPS. `gear hide` takes the others off but refuses the rack ("Pick the rack size"), so an empty rack (by others) prints on G01. No "no rack" choice. The hidden switch still lists on the BOM under Head End.
6. OPEN (shared) Legend: the SPT15A horn reads "Speaker, interior (SPT15A)" (it's an exterior horn) with the ceiling speaker's symbol. `front legend --words` is per Block, so the two SPK rows can't be worded apart. The PA Block reads "Paging Adapter" in the Legend and Abbreviations even when it is the Nyquist head end (fixed the Legend row by hand, the abbreviation stays).
7. OPEN (shared) Horn's cable tag is HRN-01-02 while its Device is SPK-1-02 (V1 label rule HRN-xx-yy on an SPK Block).
8. FIXED (Nov 13: a 70 V zone loops speaker to speaker (PR #153)) The Cable Schedule, BOM and B01 Note 1 treat each speaker as its own home run to the head end (6 runs, 263 ft), while the speaker Typicals say loop in and out on one zone line. No daisy-chain run per zone, so feet and boxes overstate and the zone's run length check uses one speaker's run.
9. FIXED (Nov 13: a typed port keeps the cable's tag) Typing "By school IT" in Switch port: Issue then says it is not a port, yet the value stuck and the cable label changed to "PA-02-By school IT" with a "put a new label on" warning. A refused port should not rename a cable. Undone.
10. OPEN (shared) K01 AV and Paging Schedule's head-end row shows Model NQ-E7010 and Notes "Nyquist I/O Controller" (and that was its default Description); the head end's main part is NQ-SYSCTRL (the BOM's Devices row says NQ-SYSCTRL).
11. NOTE `device set PA-2-01 --description` added Sheet D01 (Patching Schedule) in the same step, with no word why. It is right to have it (the head end's CAT 6), but it appeared on an unrelated edit.
12. NOTE No status for "owner wants this later / bid alternate": the owner's strobe (S) and lockdown (L) marks went in as plan notes, not Devices.
13. NOTE No head-end model on the original (legend says only "NODE PA"); used EDC's library Nyquist head end (V17) with C4000 B1 (2 zones) and an APC SMT1500C UPS shelf (EDC's pick on Davion). Confirm.
14. NOTE Plans are phone scans with no scale; the Floor plan card warns the scan "was drawn at 1" = 9'-1 1/8"". Lengths are approximate (note 4 on each plan).
15. NOTE The cover prints the revision's basis in big type and wraps a long one; kept it short.
16. OPEN Network port for the head end's CAT 6 stays "not chosen" (school IT's switch, unknown). Real open item, left as Issue's one warning.

## Nov 9 audit fixes (fixer D)
Audit: ../audit-nov9/D.md. Backup: scratchpad fixbak/Fort Lee BOE/.
- No job-side change needed: the audit's three SHORT items (G01 Key/gear text "Type V17" for the V2 head end; V01 horn label "HRN-xx-yy" vs cable SPK-01-02; riser PP drawn with nothing buying it and "(5) U1" vs G01's "(6) U1") are Plot code (library gear default text, typical label rule, risers).
- Re-issued: `plot job issue "Fort Lee BOE" --out "Fort Lee BOE-check.pdf"` -> 16 pages, 11x17, 2 warnings:
  - "Not landed: PA-2-01's cable PA-02-01 ... no port is chosen": real open item (school IT port unknown, gap 16). When known: `plot device set "Fort Lee BOE" PA-2-01 --switch <sw> --switchPort <n>`.
  - "HRN-01-02 is now SPK-01-02 ... put a new one on": informational (tag rule fixed after Rev 0, nothing installed). For Isaiah: record Rev 1 with `plot front revision` when this set goes out.

## Nov 9 design fixes
Backup: scratchpad/fixbak/design/Fort Lee BOE/.
- `device set PA-2-01 --switchPort 1` (first port on "School network (by others)"). B02 note 7 now ends "port 1 shown, port by school IT, confirm at install."
Issued `Fort Lee BOE-check.pdf` (the job's only PDF): 16 pages, 0 warnings. Looked at B02.

## Nov 9 look fixes
Backup: scratchpad/fixbak/look/Fort Lee BOE/.
- Speaker lines redrawn parallel to the walls (the building sits 35 degrees off the sheet, so "square" is along its own axes). B02: one trunk up the corridor to the head end, each speaker's branch square to it; the star at the lobby is gone.
  - `pathway edit B02/1 --points "7.713,9.553 11.343,12.095 13.84,8.528"`
  - `pathway edit B02/2 --points "15.262,16.32 10.647,13.088 13.84,8.528"`
  - `pathway edit B02/3 --points "18.437,13.61 13.591,10.217 13.364,10.541 12.738,10.102 13.84,8.528"` (through SPK-2-01)
  - `pathway edit B01/1 --points "11.474,18.387 13.838,15.008 15.321,16.046 18.271,11.833"` (along the room, across to SPK-1-01, straight up to Stair S-A)
  U1 234 to 231 ft, same order (300 ft). Tags placed themselves again; SPK-2-03 is off "200".
- Left: branches still cross their own classrooms (the speakers are mid-room). Scan crop at the top and left (street names only). Grey wash and speaker/horn look are code.
Issued `Fort Lee BOE-check.pdf` (the job's only PDF): 16 pages, 0 warnings before and after.


## Nov 9 look pass 2 fixes
Fixer 1. CLI: scratchpad/w33 (now at f5fbec59, PR #193 merged: wall layouts pack onto fewer pages and the {sheet:schedule:..} note warnings are gone). Backup of the .plt: scratchpad/fixbak/look2/<Job>/.
- No change, not re-issued. B02's gray satellite surround, specks and the hand-written street name are in the owner's scan; the building sits 35 degrees off the sheet, so no crop takes them off without cutting the building, and covering was ruled out. Speaker runs are already square to the building. Speakers joined to nothing on C02: code. (A re-issue on the newer build would clear the two {sheet:schedule:..} warnings.)

## Nov 9 v252 fixes
Backup: scratchpad/fixbak/v252b/<Job>/. CLI: scratchpad/w33 (289522a5 at the start; the hub moved it to a793159a, PR #212/#213, mid-run, and the final issue and page looks are on a793159a).
- Horn SPK-1-02 (Exterior, Entrance 2): `device aim "Fort Lee BOE" SPK-1-02 --deg 210`, square off the south wall toward entrance 2.
Issued `Fort Lee BOE-check.pdf` (the only PDF in the folder): 14 pages, 0 warnings. Looked at B01.

## Nov 10 look pass 5 fixes

- Tags on room names, pinned clear (`device tag`): B01 `SPK-1-01 --at 0.87,-1.9` (off "Special Services", now above the words); B02 `SPK-2-02 --at -0.6,-1.5` (off "202"), `SPK-2-03 --at 0.36,-1.75` (off "200"). Each bubble stands on open floor with a leader to its speaker.
- Left: the speaker symbols themselves still sit at their surveyed spots on the room names (moving a Device moves the design); the long diagonal speaker lines and the "A1,(2)U1" cell are code side; backdrop is the owner's scan (plain plans come later).

## Nov 10 backdrop clean
Backup: scratchpad/fixbak/bg-nov10/Fort Lee BOE/. Build 97f7f1a4 (v300). Scripts: 15-fort-lee/work/bg_nov10_footprint.py, bg_nov10_clean.py.
- New backdrop `15-fort-lee/originals/annex-scans-clean.pdf` (2 pages, 612 x 792 turned 270 like the job's copy, 1275 x 1650 px each) on B01 (page 1) and B02 (page 2). Box, crop and 1/8" scale kept; all 7 Devices on the same spots.
- Taken off: the aerial photo around the building, grid lines and grid labels, PROOF watermark, hand-written address and legend, S and L pen circles, red shut-off stamps and leaders, numbered entrance discs, ink flecks. Nothing drawn: where a mark lay over the plan the gap is bridged along the building's two wall directions from the pixels on each side.
- B01 grey block (the part of the building not on this plan) kept as one flat tone, 60 % lighter than the scan's.
- Display: both `--tone faded --contrast 38 --opacity 100` (was photo, 18 and 11). Auto gave B01 82 (it measured the grey block), which crushed the stair lines, so set by hand.
- Notes B01/7 and B02/6 reworded: the S and L hand marks are on the owner's scan and are taken off this backdrop.
- Left: "207" keeps the scan's white stripe and lost the foot of the 2 under the pen circle; "S-A" on B01 lost the top of the A (pen circle over it); outer wall line is broken in a few short places (grid crossings, south wall under a pen circle, B01 south door swing gone); corridor fill shows faint patches where the L circles were; shut-off and entrance stamps are gone with the ground (FACP, sprinkler/gas, water, electrical, key box, entrances 1 to 4), say if any should come back as a note. Long diagonal speaker lines: code.
- Issued `Fort Lee BOE-check.pdf`: 13 pages, 0 warnings; job check passes. Pictures: audit-nov9/img-bg10/fortlee-B01-before.jpg, -after.jpg, fortlee-B02-before.jpg, -after.jpg.

- Hub, Nov 10: B01 and B02 contrast raised from 38 to 60 so the walls print darker.

### Nov 10 backdrop clean, round two (B01 only)
Backup: scratchpad/fixbak/bg-nov10r2/Fort Lee BOE/. Script: 15-fort-lee/work/bg_nov10_clean_r2.py (+ bg_nov10_greysq.npy, the traced grey block). B02 and its file untouched.
- New B01 backdrop `15-fort-lee/originals/annex-scans-clean-b01-r2.pdf` (1 page, same size and turn). Box, crop, 1/8" scale kept; 7 Devices on the same spots. Display set back to the hub's faded / contrast 60 / opacity 100.
- Grey block: fill white; its roof edge kept as a thin dark line traced from the scan's grey-to-ground colour change (three straight fits: north-west, south-west and north-east sides). It meets Stair S-B's own walls at both ends, so S-B is joined to the building.
- Outer wall breaks: cause found and fixed. Three clean-up passes were eating wall pixels (pink paving read as a red mark; dark line pixels read as ink flecks; the whole grid-line band masked, not just the light line). Wall pixels that show through a grid line now stay; a gap bridges when both ends are wall-dark.
- South wall by SPK-1-02: the opening is a real door in the scan (leaf and swing outside the wall), left open; leaf and upper swing restored, lower swing is too faint in the scan to keep. East of the door the wall's outer line is whole; its inner line has one short gap where a jog sat wholly under the pen circle and grid line (ends do not line up, not bridged).
- "Special Services 101-" cut name is the source's; left.
- Issued `Fort Lee BOE-check.pdf`: 13 pages, 0 warnings; job check passes. Picture: audit-nov9/img-bg10/fortlee-B01-after2.jpg.

## Nov 10 content check (checker A)
Read against paging-layout.pdf (two pages, legends and marks, viewed beside B01 and B02): 5 CSD2X2VRU, 1 SPT15A at Entrance 2, NODE PA on the Mech. wall, rooms, old tags, site and date all match. No change to the job, not re-issued.

## Nov 10 spot read fixes
Backup: scratchpad fixbak/spotB/Fort Lee BOE/. Faults: audit-nov9/look11/spot-B.md.
- Revision 1 description was internal wording ("Revised to the originals (Nov 9 audit)"): `front revision "Fort Lee BOE" --edit 1 --description "Speaker runs and tags revised"` (what Rev 1 changed for the customer: speaker tags HRN to SPK, speaker lines redrawn). Prints on every title block and A03.
- Left, code: G01 "Type V17" key words, "(6) U1" / "Runs 6", Zone 1 longest run 64 ft, BoM U1 run count, UPS not on the wall layout, small title block type. PA-2-01 spot is as the EDC layout marks it.
- Issued `Fort Lee BOE-check.pdf`: 13 pages, 0 warnings; job check ok (all checks pass). Looked at B01.
