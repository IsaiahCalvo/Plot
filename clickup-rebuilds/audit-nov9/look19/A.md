# Look pass 19, checker A: Rahway Franklin ES and Rahway Roosevelt ES after the look 18 fixes (Nov 12, about 21:27 to 21:45 UTC)

Read-only. No job file, ClickUp item, device or repo touched. Both PDFs had the same checksum when I finished as when I copied them.

Files read:
- `jobs/Rahway Franklin ES/Franklin Elementary School, Pre-K Conversion.pdf` (21:26, 16 pages)
- `jobs/Rahway Roosevelt ES/Roosevelt Elementary School, Pre-K Conversion.pdf` (21:26, 13 pages)

How far I looked:
- Every page of both sets rendered at 150 dpi. Every plan Sheet read whole; the changed places read at 200 to 300 dpi (Franklin B01, B04, B06; Roosevelt B03, B04).
- Each fix checked against the source pictures from pass 18 (the architect's vector sheets and EDC's scan), not against the gap log's word.
- Schedules, riser, legend and closet page read as text and compared with the plans for counts.
- Machine check run fresh on both.
- Not checked again: Franklin B02, B03, B05 at tile size (read whole only; nothing on them moved but the notes), part numbers, Roosevelt's lengths.
- Not counted, as told: by-others AP mounts on the BOM, Franklin's closet "Verify in field", north arrow, the tags check on existing Devices.

## Verdicts

| Job | Looks | Machine | Final | Moved since pass 18 |
|---|---|---|---|---|
| Rahway Franklin ES | EQUAL | fail: plans, cables (33 of 33 rows no length), tags | EQUAL | up from WORSE |
| Rahway Roosevelt ES | EQUAL | fail: plans, cables (4 of 14 rows no length), tags | EQUAL | same; content now right |

Neither is BETTER. By the brief's rule the machine check alone holds both at EQUAL. By eye, too, neither beats SE-011 yet; the reasons are below.

## The seven pass 18 findings

| # | Finding | Now | How I checked |
|---|---|---|---|
| 1 | Franklin: two new data ports at the security desk missing (PSA memo 1/9/26, scan pages 10 and 11) | CLOSED | New Sheet B04 "First Floor, Area D" at 1/4". DO-1-09 stands on the Gold Office side under the master station, DO-1-10 on the vestibule side beside the intercom box, as the sketch draws them. The existing Gold Office port is DO-1-11 (E). The sketch's "WAP R" in the vestibule is WAP-1-05. Note 4 says the spots are scaled from the sketch. Four cable rows and two patch rows added. |
| 2 | Franklin: B02 note 8 wrong | CLOSED | Now "The south wall outlet is drawn on both A3.11FS and E1.1FS." True. |
| 3 | Franklin: B05 (now B06) no room name | CLOSED | "208 ESL 9 334 SF 7'-0"" prints whole with its leader. |
| 4 | Roosevelt: DO-1-07 drawn new, source says existing | CLOSED | B03 shows a plain ring with E; no cable row, not on the riser's floor 1 list, not in Patching. |
| 5 | Roosevelt: Reception 227 west wall outlet missing | CLOSED | DO-2-09 on the partition by the 227B door, as E1.2RS. Note 9 names the source. Cable row DO-02-09 added. |
| 6 | Roosevelt: third existing port at the Security Office missing | CLOSED | DO-1-11 (E) between DO-1-04 and DO-1-05, below the pass window, as E1.1RS. Note 9 on B02 says so. |
| 7 | Roosevelt: relocated access point in Classroom 104 not shown | CLOSED | WAP-1-01 on the west side of 104, about where E1.1RS puts it. Note 9 on B03. |

Counts now agree across Legend, plans, riser, diagram, Cable Schedule, BOM and Patching on both jobs: Franklin 13 new outlets, 3 existing, 7 access points, 33 cables; Roosevelt 11 new, 9 existing, 3 access points, 14 cables.

Other pass 18 faults: room tags whole on Franklin B01 ("F STORAGE") and B05 ("214A BATHROOM", "STAIRS 1", "CORRIDOR"): FIXED. Note boxes off the plan: FIXED on all but a hair at Franklin B01 and B06. Switch model and amps: FIXED (prints "Existing network switch, by District (model not seen), TBD"). Legend's C, CR, ESL: FIXED, gone on both. Roosevelt IT rack arrowhead on the architect's words: FIXED. "IDF" in the J1 and W1 detail art, and Roosevelt J1's "(2) CAT6 Cables": STILL (code).

## What still keeps each from BETTER by eye

### Franklin

1. **No closet, so no home runs and no lengths.** Six plan Sheets show dots and no cabling. This is the largest gap by eye and it waits on a fact. Open fact.
2. **Six small pieces and a key plan of boxes.** B03, B04 and B06 fill less than half their frame. B04's key plan is four boxes in a row that say nothing about where Area D is in the school. SE-011 shows a floor whole. The architect's own key plan would fix it. Code side.
3. **B04, the security desk, is crowded** (new this pass, low, job side). DO-1-09's bubble covers the relocated receptacle and part of the pass window; DO-1-10's triangle covers the first letter of the architect's intercom label, which now reads "C"; DO-1-10's bubble covers the wall end. The two bubbles want to stand off in clear floor on leaders. Picture `img/A-franklin-B04-desk.jpg`.
4. **Cover names one memo** (new, low, job side). A01 still prints "(PSA Permit Set 08/15/25, memo 1/2/26)". The Revision Log on A03 names both memos.
5. Note box edge still clips the hatch's corner on B01 (top right, a sliver) and B06 (the builder owns this one). Low.
6. Backdrop at 50 percent: the tags now stand out well, which was the aim. The cost is that thin existing walls and the (N), (E) letters are faint; they still read at 11x17. Not a fault; do not go lighter.
7. Switch ports in the Cable Schedule run out of order (DO-1-09 on port 30, WAP-1-05 on 29). Low, code or job.

### Roosevelt

1. **The home runs on B04 read as architect's lines** (new, medium). They are hairlines in the same black and weight as the plan, with no arrowheads but at the rack. One runs along the top edge of the architect's "CORRIDOR" room tag and looks like part of the tag; the long one from 227B runs straight up through 227C's wall. SE-011 has no home runs, so this is the one place Roosevelt could beat it outright, and it does not yet: at reading size the routes are hard to find. They want a heavier or coloured dashed line. Code side (line style), job side (keep routes off tags). Picture `img/A-roosevelt-B04-homeruns.jpg`.
2. **"TO IT RACK" prints over the architect's "IT RACK" and "ELEC." words** (builder's own note; low, code).
3. **B03's left edge cuts two room tags** (new, low, job side): "104C COPY ROOM" prints as "' ROOM / ) SF" and "104A RESTROOM" as "ROOM / 3 SF 9'-6"". They are whole on B02, but a cut tag on any Sheet reads as a careless crop. Picture `img/A-roosevelt-B03-cut-tags.jpg`. B02's right edge likewise cuts two "(" letters.
4. DO-2-08's bubble now covers the "(E)" under its own symbol; DO-2-09's bubble covers the door jamb and its triangle sits in the wall's thickness, not on the Reception face. Low, job side.
5. Key plan of boxes on B01 to B03, none on B04. Code side.
6. T01 still contradicts itself (one jack in the title and wiring, "(2) CAT6 Cables (A1) to Patch Panel in IDF" and a two-port plate in the art). Code side, medium: a crew reads the section.
7. Floor 1 has no home run, no riser mark and no length. Open fact.

### Both

A north arrow, a closet for every drop, and lengths on every row are what the machine check wants. With those and the key plan, Roosevelt B04 is one line-style fix from beating SE-011's plan pages; Franklin needs the closet first.

## Per plan Sheet

Franklin:
- B01 Area A (p4), 3/16": EQUAL. Tags whole, "F STORAGE" whole. Sliver of note box over the hatch, top right.
- B02 Area B (p5), 1/4": EQUAL. Notes now bottom right in clear paper. Note 8 right.
- B03 Area C (p6), 1/4": EQUAL. Unchanged.
- B04 Area D (p7), 1/4": EQUAL. New. Room names whole (Gold Office, VP Office, Security Vestibule). Desk cluster crowded (above). Picture `img/A-franklin-B04-areaD.jpg`.
- B05 Area E North (p8), 3/16": EQUAL. Four more room tags whole; reads as a full wing now.
- B06 Area E South (p9), 1/4": EQUAL, up from short. Room tag back. Picture `img/A-franklin-B06.jpg`.

Roosevelt:
- B01 Area A (p4), 1/4": EQUAL. Unchanged.
- B02 Area B West (p5), 3/16": EQUAL. Nine room names whole, three existing ports at the Security Office, notes and bar scale clear. Picture `img/A-roosevelt-B02.jpg`.
- B03 Area B East (p6), 3/16": EQUAL. DO-1-07 existing, WAP-1-01 added. Two tags cut at the left edge. Picture `img/A-roosevelt-B03.jpg`.
- B04 Area C (p7), 3/16": EQUAL. DO-2-09 added, rack label clear, home runs drawn but faint. Picture `img/A-roosevelt-B04.jpg`.

Other pages, both jobs: riser, diagram, closet page, schedules and details carry no security words and agree with the plans.

## Fewest fixes left

- Franklin, job side: spread DO-1-09 and DO-1-10 on B04; name both memos on the cover.
- Roosevelt, job side: widen or trim B03's left edge so no tag is cut; move DO-2-08 off its "(E)".
- Code side, in order of what the eye gains: a home run line that stands apart from the plan; the architect's key plan; J1's art drawn from the wiring; the home run label placed in clear paper.
- Facts: Franklin's closet; Roosevelt's riser path; north.
