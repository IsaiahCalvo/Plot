# Look pass 18, checker A: Rahway Franklin ES (job 29) and Rahway Roosevelt ES (job 30), first look (Nov 12, about 20:58 to 21:10 UTC)

Read-only. No job file, ClickUp item, device or repo touched. Both PDFs had the same checksum when I finished as when I copied them.

Files read:
- `jobs/Rahway Franklin ES/Franklin Elementary School, Pre-K Conversion.pdf` (20:51, 15 pages, 11x17)
- `jobs/Rahway Roosevelt ES/Roosevelt Elementary School, Pre-K Conversion.pdf` (20:56, 13 pages, 11x17)

How far I looked:
- Every page of both sets rendered at 150 dpi and read whole. Every plan Sheet also read at 200 dpi in tiles.
- Originals: the architect's vector A and E sheets rendered at 130 to 400 dpi where outlets are; EDC's highlighted scan read page by page, with every yellow mark found by a colour search and then looked at; both memos; the email.
- Roosevelt E1.1 and E1.2 read outlet by outlet against A3.11RS and A3.21RS (the builder had not).
- SE-011 plan page SEC-B03 rendered for the comparison.
- Machine check run fresh on both.
- Not checked: cable lengths on Roosevelt (estimates with no route), part numbers, link targets one by one (the machine check passes links and bookmarks).

## Verdicts

| Job | Looks | Machine | Final | Content against the originals |
|---|---|---|---|---|
| Rahway Franklin ES | WORSE, by one fix (B05 prints no room name). The other four plans are EQUAL. | fail: plans, cables, tags | WORSE | Misses 2 new data ports that EDC highlighted |
| Rahway Roosevelt ES | EQUAL | fail: plans, cables, tags | EQUAL (not BETTER: the machine check fails) | 1 outlet drawn new that is existing, 1 new outlet missed, 1 existing outlet missed, 1 relocated access point not shown |

Neither set should go out until the content lines below are fixed. The looks verdicts are about the drawing only.

## The owner's question: do the plans beat SE-011's CAD plan pages by eye?

They equal them, and in two ways they are already ahead. They are not yet better overall.

Ahead of SE-011:
- The plan is true CAD line work at 3/16" or 1/4", against SE-011's 1/16". Room names, areas and ceiling heights read at arm's length; on SE-011 the room names are too small to read.
- Each tag sits on the architect's own symbol with a short leader or none, and the plan is not crowded.

Level with SE-011: crisp print at any zoom, split bubbles, numbered notes, bar scale.

Behind SE-011, and what would make each set BETTER by eye:
1. One floor is cut into area Sheets with a key plan that is only boxes (Franklin B04 and B05 even show a tiny copy of the plan as scribble). SE-011 shows the whole floor on one Sheet. The architect's own key plan (the whole school with the area marked, in the title block of A3.11FS, A3.21FS, A3.11RS, A3.21RS) is the fix. Code side (gap 7 in the Franklin log).
2. Room names cut by the crop (list below). A plan whose room tag is cut reads as a careless crop.
3. The note box is a white block laid over the plan's top right corner on Franklin B01, B02 and Roosevelt B02, B03, B04. SE-011's notes stand in clear paper.
4. No home runs. SE-011 shows none either, but a cabling set with a line from each drop to its closet (Roosevelt has the rack on B04) would beat it outright.
5. The architect's power symbols and their (N) and (E) letters print at the same strength as the walls, so the eye has to hunt for the data tags among receptacles. SE-011 fades the whole backdrop and prints only its own devices bold. A slightly lighter backdrop (not as pale as Faded) or bolder Plot symbols would lift the tags.
6. No north arrow (the source has none). SE-011 has none either, so this costs nothing by eye, only on the machine check.

## Machine check (run fresh, both match the builder's report)

| Check | Franklin | Roosevelt |
|---|---|---|
| links, bookmarks, text height (4.5 pt), template words, title block, cones, legend, counts | pass (97 links) | pass (61 links) |
| plans | fail: north arrow missing on B01 to B05 | fail: north arrow missing on B01 to B04 |
| cables | fail: 28 of 28 rows have no length | fail: 4 of 13 rows have no length (DO-01-01, -02, -07, -08) |
| tags | fail: DO-1-02, DO-1-05 on no other page | fail: 7 existing ports on no other page |

Owners: plans is job side but needs a fact (north; it can be taken from a public map of the two addresses and marked "verify"). Cables is a code gap (no "closet to be confirmed" state, no riser length per Sheet) plus an open fact. Tags is code side (the check counts Existing Devices that Plot keeps off every schedule).

---

# Rahway Franklin ES

## Content differences from the originals

Sheet by Sheet count, rebuild against A sheets, E sheets and EDC's highlighted scan:

| Area | A sheet | E sheet | EDC scan highlights | Rebuild | Result |
|---|---|---|---|---|---|
| Area A, room 16 (B01) | 1 new, 1 existing | 1 new, 1 existing, 2 access points marked R | 2 | DO-1-01, DO-1-02 (E), WAP-1-01, WAP-1-02 | agrees |
| Area B, room 1B (B02) | 2 new (desk, south wall), 1 existing | 2 new, 1 existing, 1 access point | 3 | DO-1-03, DO-1-04, DO-1-05 (E), WAP-1-03 | agrees |
| Area C, Copy Room (B03) | 3 new | 2 new, 1 access point | 3 on A, 2 on E | DO-1-06 to DO-1-08, WAP-1-04 | agrees (3 drawn, note 8 says so) |
| Area E, 214, 211, 209 (B04) | 2 new in 214 | 2 in 214, 1 in 211, 1 in 209 | 2 on A, 4 on E | DO-2-01 to DO-2-04, WAP-2-01 | agrees |
| Area E, ESL 208 (B05) | 1 new | 1 new | 1 | DO-2-05, WAP-2-02 | agrees |
| Area D (ALT.), security vestibule and Gold Office | 1 existing (A3.12FS) | 1 existing (E1.3FS) | scan pages 10 and 11: 2 new, 1 existing | nothing, no Sheet | **MISSED** |

1. HIGH, job side. **Two new data ports at the security vestibule desk are missing.** EDC's scan has two more pages the gap log never mentions: page 10 is a PSA memo of January 9, 2026, "Electrical Outlets and Dataports at FES Security Vestibule" ("The District has requested that there be additional electrical outlets and dataports installed"), and page 11 is its sketch, a marked-up E1.3FS headed "PROPOSED CHANGE ORDER" with a DATAPORT key. EDC highlighted two data ports marked N on it: one on the Gold Office side of the security window under the master station, one on the vestibule side beside the intercom. EDC also highlighted the existing port (E) on the Gold Office south wall on this page and on A3.12FS. The permit set (A3.12FS, E1.3FS) shows only the existing one, which is why a read of the vector set alone misses them. The rebuild leaves out Area D whole. The email sets aside only the "IT Card Swipe" file, not this memo. Result: 13 new outlets, not 11; a sixth plan Sheet (Area D) is needed. Pictures: `img/A-franklin-scan-p11-changeorder.jpg`, `img/A-franklin-scan-p11-desk.jpg`.
2. LOW, job side. B02 note 8 is wrong on a fact. It says "A3.11FS marks that spot (N) with no data symbol." A3.11FS draws a solid black triangle marked (N) on the 1B south wall; the rebuild's own Sheet shows it peeking out beside DO-1-04. The outlet is on both sheets. Pictures: `img/A-franklin-A311-southwall-src.jpg`, `img/A-franklin-B02-southwall.jpg`.
3. NOTE. The four first floor access points are from E1.1FS (two marked R). EDC's scan highlights no access point. The plan notes say so; fair.
4. No outlet added that the originals do not show. Rooms are right (16, 1B, CR, 214, 211, 209, 208).

## Per page

- A01 Cover (p1): fine. "Structured Cabling", address as the architect's title block.
- A02 Legend (p2): three symbols with counts 6, 11, 2: right. Abbreviations list C Camera, CR Card Reader, ESL Electric Strike Lock on a cabling job; CR and ESL are also this job's room names (Copy Room CR, ESL 208). Code, medium. Picture `img/A-franklin-A02-legend.jpg`.
- A03 Drawing List (p3): fine. Two thirds of the Sheet empty (as SE-011's).
- B01 First Floor Area A (p4), 3/16": crisp, true scale, tags clear. Faults: room tag "F STORAGE 131 SF 7'-5"" cut through its lower row by the crop (bottom left); the note box whites out the plan's top right corner (the grey "not in permit" hatch stops at a hard white edge); WAP-1-01's bubble sits on the north wall and tack board lines. Pictures `img/A-franklin-B01.jpg`, `img/A-franklin-B01-storage-cut.jpg`.
- B02 First Floor Area B (p5), 1/4": crisp, room names whole. Faults: note 8 (above); DO-1-04's triangle sits beside the architect's, not on it (the black one shows above left); note box over the plan's top right; DO-1-05's bubble stands on the hatch above the room, fine.
- B03 First Floor Area C (p6), 1/4": the best Franklin Sheet. Room name whole, three outlets each on its triangle, notes in clear paper. Low: DO-1-06's bubble touches "REFER."; half the Sheet is empty.
- B04 Second Floor Area E North (p7), 3/16": crisp, 214, 211, 209 whole. Faults: the top tag is cut to "1 | 64 SF | 9'-6"" (the name row "214A BATHROOM" is cropped off); stair and corridor carry no names (their tags are outside the crop); DO-2-01 and DO-2-03 sit on the room tag leaders; DO-2-04's triangle covers the architect's receptacle symbol; key plan is a scribble. Picture `img/A-franklin-B04-zoom.jpg`.
- B05 Second Floor Area E South (p8), 1/4": **no room name on the Sheet.** The architect's "208 ESL" tag is outside the crop and its leader runs off the plan's right edge to nothing. The title says only "Area E South". Medium, job side: this is the one fault that holds the set under EQUAL. Picture `img/A-franklin-B05-noname.jpg`.
- C01 Network Riser (p9): right words for cabling, no security words. The closet "MDF (Verify in field)" is drawn on floor 1 as if known. The lone "C6" beside the PP box is not explained.
- C02 Network Diagram (p10): fine, plain.
- D01 Patching Schedule (p11): one row per outlet, but each outlet has two runs and the row shows one switch port (1, 3, 5...). Low, code.
- G01 Closet, Existing Conditions (p12): nine tenths empty. Lists an "HPE Aruba CX 6100 48G ... JL675A (by others)" switch and "3.50 A" for a closet nobody has seen, and "Fit the equipment listed below". Medium, job side: do not print a make and model for the District's switch.
- G02 Schedules (p13): Cable Schedule has no Length or Pathway column at all, and "To" names "SW-MDF port n" (a switch by others) where a cabling crew wants the patch panel port. BOM: access point "TBD / TBD"; HPE Aruba mounts AP-MNT-B and AP-MNT-E listed as EDC parts (6 each) for an access point of unknown make; jack row says Qty 11 with "(Qty 2)" in the part number, so 22 jacks read as 11.
- T01 J1 detail (p14): says "Patch Panel in IDF" four times; the job has only an MDF. Code (fixed art), low.
- T02 W1 detail (p15): "thru J-hooks to IDF" twice; note 2 names AP-MNT-A, the parts list names AP-MNT-B. Low.

## Fewest fixes

- To EQUAL by eye: put the "208 ESL" room name back on B05 (widen the crop to take the tag, or add a text label). One fix.
- To be safe at EQUAL: widen B01's crop to take the whole "F STORAGE" tag; take "214A BATHROOM" whole on B04; move the note box off the plan on B01 and B02.
- To BETTER by eye: the architect's key plan in place of the boxes; home runs once the closet is known; the closet marked on a plan; a lighter backdrop or bolder tags; north arrow.
- Before it can be sent at all: add Area D with the two new data ports and the existing one; correct B02 note 8.

## Faults by owner

Job side:
- HIGH: Area D missing, 2 new data ports and 1 existing (scan pages 10 and 11).
- MEDIUM: B05 no room name.
- MEDIUM: G01 and G02 name a switch model and amps for an unseen closet.
- LOW: B01 "F STORAGE" tag cut; B04 "214A BATHROOM" name row cut; B02 note 8 wrong; note box over the plan on B01, B02; DO-1-04 beside its symbol; DO-2-04 on the receptacle symbol; DO-2-01 and DO-2-03 on tag leaders; T02 note 2 part number.
- Open fact: north; the closet.

Code side:
- MEDIUM: Legend abbreviations C, CR, ESL on a cabling job (gap 10).
- MEDIUM: no "closet to be confirmed" state: no Length column, 28 blank rows, closet drawn on floor 1 (gap 4).
- MEDIUM: key plan is boxes or scribble, cannot take the architect's key plan (gap 7).
- LOW: "IDF" in J1 and W1 fixed art (gap 16); mounts stay on the BOM after byOthers (gap 2); Patching shows one port for a two-run outlet; jack quantity reads 11 for 22; tags check counts Existing Devices (gap 3); cropped words stay in the text layer (gap 11: B01 still holds 28 "GFN" note lines).

---

# Rahway Roosevelt ES

## Content differences from the originals (E1.1 and E1.2 read outlet by outlet)

First floor:

| Place | A3.11RS | E1.1RS | EDC scan | Rebuild | Result |
|---|---|---|---|---|---|
| Classroom 108 south wall | new | new | yes | DO-1-01 new | agrees |
| Copy alcove 104C by Stair 2 | new | new | yes | DO-1-02 new | agrees |
| Refr. room by Storage 305F | existing | existing | yes | DO-1-03 (E) | agrees |
| Corridor wall west of 104C | existing | existing | yes | DO-1-06 (E) | agrees |
| Security Office east wall | 2 existing | **3 existing** | 2 on A, 3 on E | DO-1-04, DO-1-05 (E) | **1 existing missed** |
| Classroom 104 north wall | **existing** | **existing** | yes | **DO-1-07 drawn NEW** | **wrong: added drop** |
| Classroom 104 north east corner | existing | existing | yes | DO-1-10 (E) | agrees |
| Classroom 104 south wall | existing | existing | yes | DO-1-09 (E) | agrees |
| Classroom 104 south east corner | new | new | yes | DO-1-08 new | agrees |
| Classroom 104, west side | (ceiling, not on A3) | **WAP marked R** | not marked | nothing | **not shown** |

Second floor:

| Place | A3.21RS | E1.2RS | EDC scan | Rebuild | Result |
|---|---|---|---|---|---|
| Speech 226 north wall at desk | new | new | yes | DO-2-01 | agrees |
| CST Office 227C north wall | new | new | yes | DO-2-02 | agrees |
| CST Office 227B north wall | new | new | yes | DO-2-03 | agrees |
| CST Office 227B south wall | new | new | yes | DO-2-04 | agrees |
| IT Office 227D at desk | new | new | on E | DO-2-05 | agrees |
| Reception 227 north (bathroom wall) | new | new | yes | DO-2-06 | agrees |
| Reception 227 south wall | new | new | yes | DO-2-07 | agrees |
| **Reception 227 west wall, by the 227B partition** | receptacle only | **new tele outlet** | **highlighted on E1.2RS** | nothing | **MISSED** |
| IT Office 227D north wall | existing | existing | yes | DO-2-08 (E) | agrees |
| Access points | none | none (memo X on E1.2RS) | n/a | WAP-2-01 Speech, WAP-2-02 Reception | agrees with the memo |

1. HIGH, job side. **DO-1-07 is drawn as a new drop on a port both sheets mark existing.** A3.11RS draws receptacle (E), data port (E), fire extinguisher (N) on Classroom 104's north wall; the (N) belongs to the extinguisher. E1.1RS puts an E under the same tele symbol. The rebuild's own B03 shows "(E)" straight under DO-1-07's triangle. It should be an Existing Device. New ports on floor 1 are then 3, not 4, and cable DO-01-07, its J1 parts and its patch row go. Pictures: `img/A-roosevelt-A311RS-104-north.jpg`, `img/A-roosevelt-E11RS-104-north.jpg`, `img/A-roosevelt-B03-DO-1-07.jpg`.
2. HIGH, job side. **One new outlet missed: Reception 227, west wall.** E1.2RS draws a tele outlet beside the circuit 14 receptacle on the partition between Reception and CST Office 227B, with no E. A3.21RS shows only the receptacle there. EDC highlighted it. New ports on floor 2 are then 8, not 7. Picture: `img/A-roosevelt-E12RS-reception-west.jpg`.
3. LOW, job side. One existing port missed: E1.1RS shows three existing tele outlets on the Security Office east wall (one above the pass window, two below); the rebuild and A3.11RS show two. EDC highlighted all three on E1.1RS. Picture: `img/A-roosevelt-E11RS-security-office.jpg`.
4. MEDIUM, job side. E1.1RS shows an access point marked R (relocated) on the west side of Classroom 104. Franklin's set draws the same kind of access point as a drop with a "confirm with District IT" note; Roosevelt shows none on floor 1. Treat the two schools alike. Picture: `img/A-roosevelt-E11RS-104-wap.jpg`. (E1.1RS also shows a "WAP E" in the corridor by the Security Office: existing, no work.)
5. Net: the new outlet count stays 11 (minus DO-1-07, plus Reception west), but two rows of every schedule are wrong, and existing goes from 7 to 9.
6. The April 28 memo sketch (scan page 9) adds power receptacles only; no new data port there. Agrees with the builder.
7. Rooms: all Locations match the architect's tags.

## Per page

- A01 Cover, A02 Legend, A03 Drawing List (p1 to p3): fine. Legend still lists C Camera (code, as Franklin). "Wall Data Outlet, 1 Jack": right.
- B01 First Floor Area A (p4), 1/4": crisp, room 108 and 108A whole, notes in clear paper. Low: DO-1-01's bubble hangs over the south wall and the grey hatch; the "108A RESTROOM" tag runs to the plan's cut edge (its right box line is open).
- B02 First Floor Area B West (p5), 1/4": crisp, seven room names whole. Faults: the tag at the right edge is cut to "102 SF" (Stair 2's name row is on B03, and cut there too); the note box whites out the plan's top right; the bar scale stands on the plan's bottom right corner; existing ports print pale and small, which is right for existing but makes DO-1-03 to DO-1-06 easy to miss. Picture `img/A-roosevelt-B02.jpg`.
- B03 First Floor Area B East (p6), 1/4": crisp. Faults: DO-1-07 (above); left edge cuts the "STAIR 2" tag (its number cell is gone) and a tag below it to "0'-0""; note box over the plan's top right.
- B04 Second Floor Area C (p7), 3/16": the best Sheet in either set and the one that equals SE-011 outright: the whole area on one Sheet, nine room names whole, the IT rack on a leader. Faults: the leader's arrowhead lands on the architect's words and prints "IT [arrow]ACK"; WAP-2-02's symbol sits on the architect's key note "1" arrow; the note box cuts the hatch top right; nothing on the Sheet says the lengths are estimates; Reception west outlet missing. Picture `img/A-roosevelt-B04.jpg`.
- C01 Network Riser (p8): reads well: rack on floor 2, first floor drops rising to it. "DO-1-07" is in the floor 1 list (goes with fix 1).
- C02 Network Diagram (p9): fine.
- G01 Closet, Existing Conditions (p10): nine tenths empty; names an "HPE Aruba CX 6100 24G ... JL677A (by others)" switch and 3.50 A for the District's rack. Medium, job side.
- G02 Schedules (p11): Cable Schedule, BOM and Patching on one Sheet: reads better than Franklin's. Four floor 1 rows have no length; nine say "Estimate: no route drawn". "To" names a switch port by others. Mounts AP-MNT-B and AP-MNT-E as EDC parts.
- T01 J1 detail (p12): title says "1 Jack" and the wiring shows one, but the section still says "(2) CAT6 Cables (A1) to Patch Panel in IDF" and the front view draws a two-port plate. Code (gap 2), medium: the detail contradicts itself.
- T02 W1 detail (p13): "thru J-hooks to IDF" twice. Low.

## Fewest fixes

- To EQUAL by eye: none.
- To be safe at EQUAL: take the Stair 2 tag whole on one of B02 or B03; move the note box off the plan on B02, B03, B04; move the bar scale clear on B02; lift the IT rack arrowhead off the architect's words.
- To BETTER by eye: the architect's key plan; home runs to the rack on B04 (and a riser mark on B01 to B03); a plan note that lengths are estimates; a lighter backdrop or bolder tags; north arrow. With those B04 beats SE-011's plan pages.
- Before it can be sent at all: DO-1-07 to Existing; add the Reception west outlet; add the third Security Office existing port; decide on the 104 access point as Franklin did; fix T01's "(2) CAT6 ... IDF" words.

## Faults by owner

Job side:
- HIGH: DO-1-07 new where both sheets say existing (B03, C01, G02).
- HIGH: Reception 227 west wall outlet missing (B04, G02).
- MEDIUM: relocated access point in 104 not shown (B03).
- MEDIUM: G01 and G02 name a switch model and amps for the District's rack.
- LOW: third existing port at Security Office missing (B02); Stair 2 tag cut on B02 and B03; note box over the plan on B02, B03, B04; bar scale on the plan on B02; IT rack arrowhead on "IT RACK" (B04); WAP-2-02 on the key note arrow (B04); DO-1-01 over the wall (B01).
- Open fact: north; the riser path from floor 1 to 227D.

Code side:
- MEDIUM: J1 detail's fixed words and front view disagree with a one-jack wiring (gap 2).
- MEDIUM: key plan is boxes (Franklin gap 7); no riser length per Sheet (gap 3).
- LOW: Legend lists Camera; "IDF" in W1 art; mounts on the BOM after byOthers; tags check counts Existing Devices; "SW-IT Rack" as a switch name (gap 5); plan does not say lengths are estimates (gap 7).

---

## Seen on both jobs

1. A crop cuts room tags at the Sheet's edge and nothing warns (Franklin B01, B04, B05; Roosevelt B02, B03). A check for "room tag cut by the crop" or a crop that snaps outward to whole text would stop it. Code could help; today it is job side.
2. The default note box lands on the plan when the plan fills the frame (five Sheets).
3. The E sheets carry outlets the A sheets do not, and memo sketches carry outlets neither has. Both jobs lost outlets this way. The builder's script finds triangles only where the PDF has them as strokes on the A sheets; the E sheets and scans still need a person's read.
4. Security words left on a cabling set: only the Legend abbreviations. Riser, diagram, schedules and details are clean.
