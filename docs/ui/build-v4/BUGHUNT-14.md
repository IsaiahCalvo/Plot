# Bughunt 14: a renovation and a cameras-only parking lot

Run 2026-10-07 on `claude/gallant-brahmagupta-12ilw6`. Bughunt 13 stressed a three-floor school. This one walks two other kinds of job. Job A is a renovation: a library with cameras and a panel already on the wall, an existing closet whose network is by others, new doors added to the existing panel, a revision cloud and a second issue. Job B has cameras only: a parking lot on an aerial, cameras on poles, a PoE switch in a pole enclosure, long outdoor runs, and no access control at all.

How: `plot` (headless) built both jobs, as an agent would, on a throwaway jobs root in the worktree (deleted after). The desk ran on the Vite dev server on 127.0.0.1 in Chromium at 1440 x 900 (and 390 wide once) through Playwright, one browser at a time. Every issued set was read page by page with `pdftoppm` and `pdftotext` and set beside `docs/design/schneider-guide/`.

- **Job A**, "Elm Street Library Renovation", job 26-140, on the demo office plan. MDF in Storage, wall existing, network by others. Five cameras, four described as existing (two to remain, one to remove, one to relocate) and one new, moved to a Layer named Existing. ACP-1-01 (AC42) described as existing, with doors 101 to 103, then door 104 added in a cloud for Revision 1.
- **Job B**, "Riverside Commuter Lot", job 26-141, Video Surveillance only, on the demo aerial scaled to 400 ft across the lot. MDF in the building, ENC-1 on pole P6 in building "Parking Lot" with a Switch Device. Four pole domes (three N12 on outdoor CAT6 to ENC-1, one N13 on fiber), a license plate camera (Q3) at the entrance 638 ft from the MDF, and two building cameras.

## Fixed

Tests: `test/bughunt-14.test.ts` (7).

### 1. A site job could not use EDC's pole cameras (High)
- Steps: `plot device add Lot --block CD63 --sheet B01 --at 17.4,8.2 --typical N12` (and Q3, N13, S1). In the desk, the Typical pick on a camera.
- Expected: N12 (pole, outdoor CAT6), N13 (pole, fiber through the NetWay), Q3 (license plate on a pole) and S1 (PTZ on a pole) come in from the EDC library, as the 2026-10-02 pole rulings describe.
- Got: "There is no Typical N12 in this job or the EDC library." The four pole details were drawn and ruled but never put in the library a job reads, so a parking lot could only use wall-mount details.
- Now: the library carries N12, N13, Q3 and S1 beside the Verkada camera details; no Block takes them by default (`typicals-builtin-cameras.ts`).
- Fixed in: 8b4fe4e.

### 2. A pole camera printed on a ceiling or a wall (Medium)
- Steps: give cameras N12 and Q3; read the Camera Schedule (N01).
- Expected: Surface and Installation say Pole.
- Got: N12 domes printed Surface "Ceiling", Installation "Pendant" (the pendant cap on the pole arm); the Q3 printed Surface "Wall".
- Now: a detail whose title ends on a pole mount prints Surface "Pole", Installation "Pole", Ceiling Type and Wall Type "N/A" (`set-schedules/camera.ts`). Ruling recorded.
- Fixed in: 8b4fe4e.

### 3. The pole enclosure's riser page showed no cameras (Medium)
- Steps: three lot cameras homed to ENC-1 in building "Parking Lot", the site plan in the main building. Read C02 and C03.
- Expected: C03 shows the cables coming into ENC-1.
- Got: C02 drew them running off the page "To ENC-1, Parking Lot (See C03 for Continuation)", but C03's ENC-1 box had nothing coming in: only its backbone.
- Now: on a closet's own page, groups from another building's page come in from the top edge with their bundle count, under "To Main Building (See C02 for Continuation)" (`riser-draw-links.ts`).
- Fixed in: 8b4fe4e.

### 4. An existing closet listed gear by others as "EDC equipment to fit" (Medium)
- Steps: MDF wall existing, network by others. Read G02.
- Expected: what EDC brings, and what others bring, kept apart.
- Got: "EDC equipment to fit: Rack space: 9U for PP-1, SW-MDF, NVR-1, PDU-1, UPS-1", while the key marked SW-MDF, NVR-1, PDU-1 and UPS-1 "(by others)".
- Now: the table is "Equipment to fit": "Rack space: 3U for PP-1" and "Rack space: 6U for SW-MDF, NVR-1, PDU-1, UPS-1 (by others)"; a wall box by others says so (`wall-fields/columns.ts`).
- Fixed in: 8b4fe4e.

### 5. Deleting a closet left its switch behind with cameras on it (Medium)
- Steps: Land all in the MDF, then delete the MDF (closet card or `plot closet delete`). Issue.
- Expected: the cameras' cables wait to land again, and Issue says so.
- Got: the Cable Schedule still read "SW-MDF port 1" to "port 5" for a switch in no closet, G02 drew a made-up closet's "SW-1" beside it, and Issue said nothing.
- Now: the closet's own switches and patch panels go with it and their cables open: Issue lists each "Not landed" camera. A switch drawn on a plan is a Device and stays. Undo brings it all back (`links/actions.ts`).
- Fixed in: 8b4fe4e.

### 6. An existing panel marked by others was still on EDC's Bill of Materials (Medium)
- Steps: `plot gear set Reno MDF ACP-1-01 --by others` (the way to say the panel is already there). Read G01 and G04.
- Expected: by others on both.
- Got: G01 said "By others", but G04's Head End listed the AC42 board and its battery as EDC's to buy.
- Now: every Head End row of that panel ends "(by others)" with no TBD maker (`set-schedules/bom.ts`).
- Fixed in: 33800da.

### 7. Two buildings' MDFs both made a switch named SW-MDF (Low)
- Steps: rename ENC-1 (Parking Lot) to MDF, or start a campus with an MDF in each building. Land all.
- Got: two switches named "SW-MDF", so the Cable Schedule's "SW-MDF port 1" meant two different ports.
- Now: a closet whose name another building's closet shares makes "SW-MDF Parking Lot" (`newSwitchName`, `land-all.ts`).
- Fixed in: ee76e98.

### 8. "This job has: MDF, MDF, Parking Lot" (Low, words)
- Steps: name a closet that is not there, in a job with "MDF" and "MDF, Parking Lot".
- Got: the list ran the two names together with commas.
- Now: "This job has: MDF; MDF, Parking Lot." (`agent/refs.ts`).
- Fixed in: ee76e98.

### 9. Deleting a panel did not say four doors land on it (Low)
- Steps: pick ACP-1-01 on B01, press Delete.
- Got: "Delete ACP-1-01? Renumber the tags after it, or leave a gap in the numbers." Issue then listed four "Not landed" doors.
- Now: the box says first "CR-1-01, CR-1-02 and 2 more land on it. Their cables wait to land again." (or "Plot moves them to another panel." when the job has one). A switch Device names its cameras the same way (`landed-on.ts`, `stencil.ts`).
- Fixed in: 851e6b2.

## Left, with a recommendation

1. **Plot has no existing, new or demolition state for a Device (gap, Medium).** How Isaiah fakes it today: a Layer named Existing for the old Devices and words in each Description ("Existing camera to remain", "to be removed", "to be relocated"), a Callout for a move, and `gear set <closet> ACP-1-01 --by others` for the existing panel. The Layer's color is only its pill; the Devices print in full color like new ones. Every existing Device still prints a tag bubble, a Camera Schedule row, a Cable Schedule cable, a Patching row, a riser count and a Bill of Materials line, so EDC would buy and pull cable for cameras already on the wall, and a camera to be removed reads as one to install. The Schneider sets in `docs/design/schneider-guide/` show no existing state at all: gear they do not provide is marked "(by others)", and changes are clouds with a delta. Recommend a Status on each Device: New (default), Existing to remain, Existing to remove, Existing to relocate. Existing prints gray with "(E)" after the tag, remove adds an X over the symbol, relocate draws a dashed leader to its new spot. Existing and remove Devices stay off the Bill of Materials, the Cable Schedule and the riser counts; the Camera and Point Schedules keep them with the Status in Notes. **Done** (`device-status.ts`): New, Existing to remain, Existing to relocate, Remove, from the selection bar's Status menu (many at once), the Device card and `plot device status`. Existing prints screened with an E, Remove dashed with an X, Relocate solid with an R and its old spot dashed with a leader. Existing and Remove stay off cable, the BOM, patching, the riser and Land all; the Device schedules mark existing rows "(Existing)"; removals go on a new Demolition List; the Legend lists the marks used. Rulings in `typicals-decisions.md`. Tests: `test/device-status.test.ts`.
2. **A pole enclosure draws as a closet wall (gap, Medium).** ENC-1 on pole P6 gets G02's 8 x 4 plywood, a 12U wall rack, a UPS and a PDU, and no row on the Enclosure Schedule. Plot has no kind of closet for an outdoor box. Recommend a closet kind "Pole or outdoor enclosure": its G page draws the NEMA 4X box (or the NetWay when N13 feeds it) with its switch, surge protectors and the 120 VAC by the electrician, and G01 lists it as an enclosure. **Done** (`wall-fields/enclosure-gear.ts`, `draw-enclosure.ts`): a closet Kind (Room, Pole enclosure, Outdoor enclosure) on the closet card and `plot closet add|edit --kind`. A pole draws the Altronix NetWaySP4BTWPX on its pole with a Ditek DTK-MRJPOE surge protector per camera; outdoor draws a NEMA 4X box with its switch and supply (typed parts). Each gets a G01 row and its gear on the BOM; the riser box reads "SW (NetWay), Surge (DTK-MRJPOE)". Tests: `test/pole-enclosure.test.ts`.
3. **Land all leaves fiber camera runs (Low).** N13's fiber (N1) is not landed, so Issue says "Not landed: C-1-02's cable C-01-02 (N1) has no far end", while the Cable Schedule's To column already reads "SW-MDF". Recommend Land all land a camera's fiber on the closet switch's next SFP port ("SFP 1"). **Done** (`land-all.ts`).
4. **A switch Device left without a closet (Low).** Delete ENC-1 while SW-1-01 stands on its pole: the pole cameras move to the MDF, but stay landed on SW-1-01, so the Cable Schedule says Termination Location "MDF (101)" and To "SW-1-01 port 1". Recommend a Device switch take its home closet as its closet, so the Links pane's "Wrong closet" check sees it. **Done**: Issue warns "SW-1-01 is in no closet: its closet was deleted, but 3 cables still land on it." with Show me (`links/check.ts`); sending the switch to a closet puts it there, cables and all (`land-all.ts`).

Overlaps: UI audit 15 (merged 5eab769) also changed the Camera Schedule's mount words ("tile mounts read Acoustical") in `set-schedules/camera.ts`; it merged clean beside the pole rule. Nothing from control sweep 3 touched these files.

## Checked and fine

- **Revisions:** Rev 0, then door 104 in a cloud with Revision 1 (its delta prints "1"), Rev 1 recorded: the cover says Revision 1, the Drawing List has two X columns and both Revision Log rows, every title block both rows. A new cloud takes the newest revision, as ruled in bughunt 10.
- **Undo and redo:** three clouds drawn, three Ctrl+Z, three Ctrl+Shift+Z; a fourth drawn and the page reloaded at once: it was saved. Deleted ACP, MDF, B01 and ENC-1 all came back with `undo`. A Typical still on Devices refuses to delete.
- **Cameras only:** no H, I, K or L pages, no Enclosure Schedule (it lists panels only), Legend with cameras and the switch only, riser with only camera groups, Patching Schedule by closet. Issue warns only about real things: the 638 ft license plate run ("CAT 6 stops at 295 ft, so it is 343 ft over"), the unlanded fiber, and the ruled Typical numbers.
- **Field of view:** heading, zoom and purpose from the camera card show on N01 (Set To, Heading, Purpose, Reach); a zoom past the lens is held to its widest.
- **Phone width:** the desk at 390 px has no sideways scroll.
- **Bad input:** a duplicate tag is refused; a blank drawing title and a mount height of "tall" are taken as typed (free text, as before).

## Tests

- `npx tsc --noEmit`: clean.
- `npx vitest run --maxWorkers=1 --exclude "**/*walk*"`: 338 files, 3680 passed, 3 skipped, 0 failed (three older tests updated to UI audit 15's new words: Acoustical tile mounts, the Block in a blank Patching Description, "26 of 41 Devices").
- `npm run test:walk` (throwaway jobs root): 97 steps, 0 failures.
- `npm run site:build`: built (36 files, 13.54 MB).
- `npm run test:rebuild`: 23 of 23 pages match.
