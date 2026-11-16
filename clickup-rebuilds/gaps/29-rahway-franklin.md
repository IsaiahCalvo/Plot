# Rahway, Franklin Elementary School, Pre-K Conversion, network drops (ClickUp 86ahjxmev): gaps found rebuilding in Plot

ClickUp task: "Rahway Cabling New Additions (RES and FES)" (status "missing / awaiting detail"; one task for two schools, Roosevelt is job 30).
Job: /mnt/project-files/clickup-rebuilds/jobs/Rahway Franklin ES (PLT, issued "Franklin Elementary School, Pre-K Conversion.pdf", 15 pages, 11x17).
Originals: ../29-rahway-franklin/originals/ (4 files). Work files and renders: ../29-rahway-franklin/work/.
ClickUp calls for both Rahway jobs: see the foot of gaps/30-rahway-roosevelt.md.
Status key: OPEN, WORKAROUND, NOTE, FINDING.

## Sources used
- fes-networking-loc.pdf: the architect's (Parette Somjen, PSA) Permit Set of 08/15/25, 12 sheets, 42 x 30 in, true vector CAD with a text layer on the A sheets. Used: A3.11FS (first floor power, data and furniture, Areas A, B, C), A3.21FS (second floor, Area E), E0.1FS (legend), E1.1FS and E1.2FS (electrical new work; no text layer, read by eye).
- memo-wap-wiring-card-swipe.pdf: PSA memo of 1/2/26 asking for low-voltage cable to two District access points on the second floor (red X on A2.21FS).
- franklin-highlighted-drops-electrical.pdf: EDC's own work on the task: a legal-size scan with the data drops highlighted by hand. This is "the original" the rebuild is measured against.
- email-rachel-to-lw-bar.pdf: says the scope is not settled, the count is rough, single or dual drops are not known, and the plans name no closet.

## What the rebuild has
15 pages: Cover (rev 0, For Review), Legend, Drawing List, B01 Area A at 3/16", B02 Area B at 1/4", B03 Area C at 1/4", B04 Area E North at 3/16", B05 Area E South at 1/4" (the architect's vector plans, cropped per area, printed in their own line colour), C01 Network Riser, C02 Network Diagram, D01 Patching, G01 Closet (existing conditions), G02 Cable Schedule and BOM, T01 and T02 details (J1 wall outlet, W1 access point).
17 new Devices, 2 existing: 11 new data outlets, 2 existing outlets shown as E, 6 access point drops. Each outlet sits on the architect's own data symbol (spots taken from the triangle strokes in the PDF, to a point). Each Device has its room as Location.

## Choices made (EDC's picks are marked)
- Scope: network drops only (the task's name, and what the highlighted scan marks). The security vestibule devices of Area D (ALT.) on A3.12FS (relocated intercom AC, audio video AV, lock LK, card reader, pull station, new master station AM) are left out: the email sets the card swipe file aside.
- Outlet count is the union of the A sheets and the E sheets, with a plan note where they differ: Copy Room has 3 on A3.11FS and 2 on E1.1FS (3 drawn); the Pre-K 1B south wall outlet is on E1.1FS only (the scan highlights that spot); the outlets in 211 and 209 are on E1.2FS only.
- EDC's pick: each outlet is Typical J1 (2 jacks, 2 CAT 6). The legend calls it a "combination tele/comm outlet"; the email says single or dual is not known.
- Access points: 2 on the second floor from the memo's red X (spots read off the scan, about 2 ft true). 4 on the first floor from E1.1FS (two marked R in Classroom 16, one each in 1B and the Copy Room with no mark), placed by scaling from the room's walls. Whether the four first floor ones need new cable is an open question (plan note). EDC's pick: Typical W1 (ceiling grid); the access point is by the District.
- Closet: none in the sources. One closet "MDF (Verify in field)" was added with no spot on any plan, wall existing, network by others, patch panels by EDC. No lengths print (see gap 1).
- North arrow: hidden on all five plans. No sheet of the architect's set shows north.
- Address: 1809 St. Georges Ave, Rahway, NJ 07065, as the architect's title block prints it on the Franklin sheets.
- Job number blank. Status "For Review".
- Not carried over: the 3 existing outlets are shown only where their plan is in the set (2 of 3; the Gold Office one is on the Area D sheet, which has no new drop).

## Machine results
- Issue: 6 warnings. Five are "print no length" (one per plan Sheet) and one is "MDF wall is existing and has no layout". All six come from the unknown closet.
- `job check`: links, bookmarks, text height, template words, title block, cones, legend, counts pass. Fails: plans (north arrow hidden on B01 to B05: no north in the source), cables (28 rows with no length: no closet in the source), tags (DO-1-02 and DO-1-05 are on no other page: they are existing, and Plot keeps existing Devices off every schedule).
- `plot check` (Typicals): passes.

## Gaps in Plot
Broken
1. OPEN `sheet plan --crop` again on a Sheet that already has Devices re-centres the plan and leaves the Devices where they were. No warning. B01's four Devices sat 2.44 in off their symbols until moved by hand (`device move --by 0,-2.4432`). A user expects the Devices to ride with the plan, as `sheet move-plan` does, or a warning.
2. OPEN `typical wiring` ignores `byOthers` on a mount kit: W1's two HPE Aruba mounts stay on the BOM as EDC parts (6 each) after `byOthers: true`, while the access point row goes to "(by others)". A part with no `productId` is refused ("name the product by maker and model"), so "furnished by the District, model unknown" had to be typed as a made-up product name.
3. FIXED (Nov 13: job check passes with 6 Existing Devices) `job check` tags: an Existing Device fails "on one other page" because Plot keeps it off every schedule. Either list existing Devices somewhere (the Legend counts them) or leave them out of that check.

Missing
4. FIXED (Nov 13: closet --verify on; Cable Schedule prints TBD, job check passes) A closet whose place is not known. Real cabling requests start this way (the email says so). Plot has no "closet to be confirmed" state: the Cable Schedule is blank, Issue warns once per Sheet, `job check` fails, and the riser draws the closet on floor 1 as if known. Wanted: a closet marked "verify in field" that prints so on the riser, with lengths shown as "TBD" and one warning.
5. OPEN A wall data outlet with one jack. The library has J1 (2 jacks), J2 (4), J3 (ceiling, 1). A single wall drop is the commonest thing in a cabling job.
6. OPEN Several areas of one architect's page on one Sheet at one scale, each with its own Devices (the architect's sheet does exactly this: Areas A, B and C on A3.11FS). Viewports show several views of one placed plan, but each area here needed its own Sheet, so a 19-Device job has five plan Sheets.
7. OPEN The key plan on B01 to B03 arranges the three Sheets by where their crops sit on the architect's page, not in the building. The architect's real key plan (the whole school with the area hatched) cannot be brought in as the key plan.
8. OPEN Device spots from symbols. `plan text --strokes` gives strokes, but there is no "find this symbol" that returns every data triangle with its (N)/(E)/(R) mark. Done here with a script (work/tri.py). The E sheets have no text layer at all, so their tele outlets and WAP boxes were read by eye.
9. FIXED (Nov 13: the riser of a one-system job is "Network Riser") Riser and diagram titles are "Security Systems Riser" and "Security Systems Diagram" on a job whose only system is Structured Cabling. Retitled by hand.
10. OPEN The Legend's abbreviations list C (Camera), CR (Card Reader), ESL (Electric Strike Lock) on a job with none of them. Here "ESL" is also a room name (ESL 208).
11. OPEN A cropped plan keeps the cropped-out words in the PDF text layer (the architect's title block notes can be found by search on B01 to B05).

Awkward
12. NOTE `closet add --room` stops at 20 letters ("Existing, confirm with District IT" refused).
13. NOTE `sheet display --weight 0.4` thickens the plan's outline lettering into blobs on a CAD PDF whose text is drawn as outlines. `--tone color --opacity 65` reads best on this set; the default Faded printed the plan too pale.
14. NOTE Scales read true on 11x17 only: the architect's 1/4" sheet fits at 3/16" or 1/4" only after cropping each area tight. Arch D was not tried.
15. NOTE G01 lists a UPS, PDU and 48-port PoE switch "by others" for an existing closet nobody has seen. Hidden the UPS and PDU by hand; a closet set to existing and network by others should list only what the job adds.
16. NOTE J1's words say "Patch Panel in IDF" where the job has only an MDF.

## What the original shows that the rebuild does not
- The highlighted scan marks the architect's legend rows (data port, tele/comm outlet, TV data connection) and the sheet numbers. The rebuild's Legend is Plot's own.
- Area D (ALT.) security vestibule devices and the one existing outlet in the Gold Office.
- Speakers (S), clocks, fire alarm and the lighting control cables (CAT5 for the nLight bridge) on the E sheets: by others, not EDC's.
- Second floor reflected ceiling plan A2.21FS (the memo's sheet): the access points were moved onto the furniture plan instead.

## Open facts for Isaiah
- Which closet serves each area, and its room (drives every length).
- One jack or two at each outlet.
- Whether the first floor access points get new cable.

## Look 18 fixes (Nov 12, build e8bb10de)

Backup of the job before these: scratchpad `fixbak/look18/Rahway Franklin ES/`.

What changed (each checked against the source first):
- Area D added as plan Sheet B04 (A3.12FS, page 5 of the PSA set, 1/4"). From the PSA memo of 1/9/26 and its change order sketch (EDC scan pages 10 and 11): two new data outlets at the security desk (DO-1-09 Gold Office side, DO-1-10 vestibule side), the existing Gold Office outlet (DO-1-11, existing), and the relocated access point in the vestibule (WAP-1-05). Their spots are scaled from the sketch, and a note on B04 says so. Old B04 and B05 are now B05 and B06.
- Counts now: 13 new outlets (26 cables), 3 existing outlets, 7 access point drops, 33 cable rows. Legend, riser, diagram, Cable Schedule, BOM and Patching Schedule agree.
- B02 note 8 corrected: the south wall outlet is on both A3.11FS and E1.1FS.
- B06 (Area E South) shows the "208 ESL" room tag again (crop widened).
- Room tags whole: "F STORAGE" on B01, "214A BATHROOM", "STAIRS 1" and "CORRIDOR" on B05.
- Note boxes clear of the plan on B01 to B05 (plans moved left with `sheet plan --at`, or the notes moved). B06: the box still touches the hatch's top right corner by a hair; there is no clear paper wide enough at 1/4".
- Backdrop: Color at 50 percent (was 65), so the tags stand out from the power symbols.
- Closet gear: the switch prints "TBD, existing, by District (model not seen)"; no HPE Aruba model and no amps. The cable manager nobody has seen is hidden.
- Abbreviations: ESL, C, CR and D hidden.
- Revision 0 basis now names both memos (1/2/26 and 1/9/26).
- No home runs: the source shows no closet (EDC choice held).

EDC choices in this round:
- The two new security desk outlets take J1 (2 jacks) like the rest of the job. The memo says "dataports" and gives no jack count. Confirm.
- The vestibule access point is drawn as a relocated District unit with one new CAT 6, as the two in Classroom 16.

Machine results: 16 pages, 7 warnings (six "no length" by Sheet, one existing wall). `job check` fails plans (north arrow off: the source has none), cables (33 rows, none with a length: no closet spot) and tags (3 existing Devices on no other page). All else passes.

Tool faults in this round:
- Broken: `sheet plan "Rahway Franklin ES" B01 --file .../fes-networking-loc.pdf --page 4 --crop 850,330,1930,1200` moved the page and left the four Devices where they were. Same on every re-place (B02, B05). Each Device was moved by hand from its page point.
- Broken: `device move <job> DO-2-01 --to 25.647,6.898 --sheet B05` refuses with "DO-2-01 is already on B05". It should move it; without `--sheet` it works.
- Missing: `typical wiring "Rahway Franklin ES" W1 --wiring w1.json --file-parts` replies "plot typical wiring takes no --file-parts". The two HPE Aruba mounts (AP-MNT-B, AP-MNT-E) are still on the BOM though the file marks them by others.
- Missing: `closet edit "Rahway Franklin ES" MDF --room "Existing, confirm with District IT"` replies "Keep the room number under 20 letters". The closet still prints "MDF (Verify in field)".
- Awkward: re-placing a plan puts the Sheet's display back to Faded; `sheet display all --tone color --opacity 50` must be run again each time.
- Awkward: two gear boxes both set to model TBD merge into one BOM row under the first one's words ("Existing cable manager ... Qty 2, SW-MDF").
- Awkward: `sheet notes --list` gives frame x 26.7 for a block that prints at the top left (B03, B04); the frame it reports is not where it prints.
- Awkward: J1's section art still says "to Patch Panel in IDF".

## Look 19 fixes (Nov 12, builds c2bee6c5 then e932a70d)

Backup before these: scratchpad `fixbak/look19/Rahway Franklin ES/`.

- B04: DO-1-09 and DO-1-10 bubbles stand in clear floor on leaders (`device tag --at 4.6,-0.7` and `--at 3.05,0.85`).
- Cover A01 names both memos (`front set --basisLine`).
- Note box clear of the hatch on B01 (moved) and B06 (plan moved left, notes moved right).
- Switch ports: cleared every Device's switch and ran `closet land-all` again. Each Device's first cable now lands in tag order (outlets 1 to 24, access points 25 to 32). The second cable of a two-jack outlet keeps its old port (DOB-01-09 on 31, DOB-01-10 on 33); no command sets it.
- e932a70d: `typical wiring W1 --file-parts` took; the AP mounts are off the BOM (they print "furnished by the District (by others)"). Closet room is now "Existing, confirm with District IT".

Machine results: 16 pages, 7 warnings. `job check` fails plans (north arrow) and cables (33 rows, no closet spot). Tags now passes.

Tool faults in this round:
- Awkward: `device set --switchPort N` on a two-jack outlet moves only its first cable; the second keeps its port and the issue warns "Port taken". Nothing sets the second cable's port.
- Broken on c2bee6c5, fixed on e932a70d: re-placing B06 put its display back to Faded.

## v343 round (Nov 12, build 24656241)

Backup before these: scratchpad `fixbak/v343-rahway/Rahway Franklin ES/`.

- Key plans: B01, B02, B03 carry the architect's First Floor Key Plan cut from A3.11FS (`sheet key-plan --from-plan 2740,598,2973,738 --width 3.2`); B05 and B06 carry A3.21FS's (same box; it marks Area E and Area F). Each cut shows the whole outline, no stray lines. The first floor key labels only Area A; Areas B and C show as white patches with no name.
- B04 (Area D) keeps Plot's own key plan: A3.12FS's key plan is the same picture and marks Area A, and no page of the set marks Area D.
- Second-cable ports: tried again (cleared switch and port on every Device, `closet land-all`). The first cable of each outlet lands in order; the second still keeps its old port (DOB-01-09 on 31, DOB-01-10 on 33, DOB-02-01 on 14). No command sets it. Left.

Machine results: 16 pages, 7 warnings. `job check` fails plans (north arrow) and cables (33 rows, no closet spot); the rest pass. Pictures: `audit-nov9/bg-nov10/rah-v343-franklin-B01.jpg` to `-B06.jpg`.

Tool faults: none new but the second-cable port (above).

## Look 21 fixes (Nov 12, build 24656241)

Backup before these: scratchpad `fixbak/look21/Rahway Franklin ES/`.

- B04: DO-1-10's symbol moved 0.35 in left off the architect's "AC" label (`device symbol --by=-0.35,0`; true spot unchanged, a dot and leader mark it). Its bubble now stands below in the vestibule floor (`device tag --at 0,2.4`); the leader no longer crosses the "(R)" or the callout box.
- B03: crop tightened to the Copy Room (330,1245,700,1830), so most of the grey mass is gone; the two old wipeouts were deleted (the stray "1" they hid is outside the crop now). B06: crop trimmed a little (930,1375,1640,1860); the grey there is the architect's roof hatch between the room and its "208 ESL" tag, and cutting it would orphan the tag's leader. Both Sheets print at Color 40 (the others stay at 50) so the hatch is lighter.

Machine results: 16 pages, 7 warnings; `job check` fails plans (north arrow) and cables (no closet spot) only. Pictures: `audit-nov9/bg-nov10/rah-look21-franklin-B03.jpg`, `-B04.jpg`, `-B06.jpg`.

Tool fault:
- Broken: after `sheet plan "Rahway Franklin ES" B03 --file .../fes-networking-loc.pdf --page 4 --crop 330,1245,700,1830`, B03's architect key plan printed as an empty box. Running `sheet key-plan ... B03 --from-plan 2740,598,2973,738 --width 3.2` again brought it back. B06, re-placed the same way, kept its key plan.

## v347 (Nov 12, S/w33 at ddef27be)

Backup before these: scratchpad `fixbak/v347/Rahway Franklin ES/`.

- `closet edit "Rahway Franklin ES" MDF --verify on`: no source shows the closet. The riser now names it "MDF (Existing, confirm with District IT, verify in field)", all 33 Cable Schedule rows print Length TBD with Pathway "Closet to be verified in field", and Issue says so once.
- Second jacks put in order with `device cable-port <device> <port> --n 2`: every outlet now takes two ports in a row (DO-1-01 on 1 and 2 ... DO-1-09 on 13 and 14, DO-1-10 on 15 and 16, DO-2-01 on 17 and 18 ... DO-2-05 on 25 and 26). The seven access points moved up to ports 27 to 33 (`device set --switchPort`) to make room.

Machine results: 16 pages, 2 warnings (the verify-in-field closet; the existing wall). `job check` ok, all 11 pass (cables: 33 rows, 33 TBD).

Tool faults:
- NOTE `device cable-port` replies with an empty `changes.changed` list when it did move the port (the Cable Schedule shows the new port); only `"changed": true` says so.
- FIXED (Nov 13, PR #364: the second jack prints its own Patching row with its port) The Patching Schedule prints one row and one switch port an outlet (1, 3, 5 ...); the second jack's port shows only in the Cable Schedule's To cell.
