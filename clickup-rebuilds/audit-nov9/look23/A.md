# Look pass 23, checker A: Alpine Learning Group (job 31) and Manchester HS Phase 3 (job 32), after the look 20 fixes

Read-only pass. Nothing changed. Both PDFs have the same md5 after the pass as before.

Not re-reported, as told: north on Manchester, licence count 17 against 13, the MP1501, Trove and battery BOM lines, and the riser's omissions.

| | Alpine Learning Group | Manchester HS Phase 3 |
|---|---|---|
| File judged | `Alpine Learning Group.pdf`, 22:12, 18 pages, md5 1c22212d... | `Manchester Regional High School Access Control Phase 3.pdf`, 22:12, 15 pages, md5 25d6cb8f... |
| Machine (`plot job check`, w33 at 24656241, run fresh) | PASS, 11 of 11 (links 171, counts 22 and 1 existing, tags 23) | 10 of 11; `plans` fails for the north arrow on B01 and B02 only (links 154, counts 30 and 3 existing, tags 33) |
| My look 20 job-side findings | 10 of 10 closed | 4 of 5 closed; one stays open (which wing each Sheet shows) |
| Looks beside SE-011 | B01 EQUAL, B02 EQUAL, B03 EQUAL, B04 WORSE (narrowly). Set: WORSE, by B04 alone | B01 WORSE, B02 WORSE. Better than look 20, still short |
| Final | **WORSE**, one job-side fix from BETTER | **WORSE** |

---

## Alpine Learning Group

### Look 20 job-side findings, one by one

| # | Finding in look 20 | Now | Checked how |
|---|---|---|---|
| 1 | B02 a dirty scan: speckle, pen marks | CLOSED | Ground is white, speckle gone, "Horn", "merged" and the ticks gone. Walls and the hand-written room numbers all stay (100 to 147, 113a, Class 1, Class 2, Corridor 110). `img/A-alpine-B02.jpg`, `A-alpine-B02-idf2.jpg` |
| 2 | B04 room names unreadable; CR-2-01 bubble on "EXIT #A" | CLOSED for the bubble and for the six names by the doors; the rest of the Sheet is as before (see looks) | CR-2-01 now stands east of the vestibule on a leader; "EXIT #A" and its capacity tag are clear. VESTIBULE, LOBBY, WAITING AREA, ADMIN OFFICE, COAT CLOSET, CORRIDOR are typed. Note 8 says which were typed. `img/A-alpine-B04-exitA.jpg` |
| 3 | CR-2-10 (AC-7) in blank paper on B03 | CLOSED | The landing and stair east of Mech 220 are back; the reader sits at the landing door as in the source; the bubble is above on a leader. `img/A-alpine-B03-CR-2-10.jpg` |
| 4 (words) | Point Schedule said "outside reader" at AC-2, AC-3 | CLOSED | AC-2 "R2 outside, R3 inside", AC-3 "R4 outside, R5 inside", AC-5 "R7 inside, R8 outside". Agrees with the source's reader tags. |
| 4 (Typical) | Inside readers on A3, "opens no door" | CLOSED | CR-2-03, CR-2-05, CR-2-08 are on new A5, "Second Card Reader, Inside of a Door with a Reader on Each Side". Legend counts A5 x3. A3 keeps the two elevator readers. |
| 8 | AC-6, AC-8, AC-9 called mortise locks, with a hinge nobody listed | CLOSED | A1 is "Inside Reader, Electrified Exit Device (Panic Bar)" on Legend, BOM, Point Schedule and L01. The power transfer hinge is gone from every page. Point Schedule says "New inside reader only", which is the source's "Internal Reader Only". |
| 9 (note) | Licence note said to be on G04 was not | CLOSED | G04 prints the note: 17 counted, estimate buys 13, order the 13. |
| 10 | B04 titled "Second Floor" with rooms in the 100s | CLOSED | Title is "First Floor Plan, Adult Learning Center"; note 7 says why the tags carry floor 2. |
| 14 | A4 key said lock, art said strike | CLOSED | No "Electric Strike (by others)" is left under A4; BOM row is "Electric Lock, existing, reused (by others)" x4. |
| 15 | REX and Fail Secure stated with no source | Softened | A1's REX is now worded "where the exit device has a request-to-exit switch; field verify". Fail Secure still prints for the four reused locks. Low. |

No new content fault came in with the fixes. Door count, reader count, old tags and Sheets in the Point Schedule are as in look 20 (14 doors, 17 readers).

Still open, all code side and all in look 20's list, so one line only: the second reader has no port of its own (CR-2-03 and CR-2-05 land on "ACP-2-01, board A" with no screws; CR-2-08 lands on the same Door 1 screws as CR-2-07); the analog intercom on the LAN in C02.

### Looks, Sheet by Sheet

- **B01 Ground Floor, Addition: EQUAL.** As in look 20. Crisp, names whole.
- **B02 First Floor, School Building: EQUAL** (was WORSE). A clean black line sketch on white with hand-written room numbers. It is NTS and says so. It is not CAD, but nothing on it now distracts, and the two readers and IDF-2 are found at once. Three small things remain: the scribbles in the row of stalls south of 142 and the crescent by 142 (drawn across printed lines, so left); the two ACP symbols sit on the room number "143"; IDF-2's leader is a double line.
- **B03 Second Floor, Addition: EQUAL** (the one fault is closed). The ramp lines east of the stair still run off the picture's edge, which is the source's edge.
- **B04 First Floor, Adult Learning Center: WORSE, narrowly** (was "short"). The two doors can now be found and named: both EXIT marks are clear and the six rooms round Exit A are typed. What is left:
  1. About twenty other room tags on the Sheet are still smudges (every room down the north wing, the toilets, the conference rooms). Six crisp typed names beside twenty blurred ones makes the blur look worse than it did alone.
  2. Under the typed VESTIBULE the old second line and a strike through the top of the word still show.
  3. CR-2-03's reader symbol touches the corner of Exit B's capacity tag.
  
  SE-011 has no unreadable word on a plan page. This Sheet has twenty.

### The one fix to BETTER

Job side: on B04, white out every room tag that cannot be read (name and number box), leaving walls, doors and the EXIT marks, and tidy the VESTIBULE box. A plan with no room names away from the work is plainer than SE-011 but clean; a plan with smudges is not. With that, all four plan Sheets are EQUAL, the machine check passes, and the set is BETTER by the rule. If EDC can supply LS-002 as a PDF, use it and the Sheet is simply right.

---

## Manchester HS Phase 3

### Look 20 job-side findings, one by one

| # | Finding in look 20 | Now | Checked how |
|---|---|---|---|
| 1 | Both backdrops harder to read than the Visio's picture (names turned to blots) | CLOSED as far as the source allows | Greys are kept. CLASSROOM, LOUNGE, MEN, STORAGE, SCIENCE LAB, LANGUAGE LAB, MAIN OFFICE, ATTENDANCE, COURTYARD, AUDITORIUM, CAFETERIA read. The rebuild is now as readable as the source and no worse. `img/A-manchester-B02-south.jpg` |
| 2 | Bubbles over the room names | CLOSED but for one | GW-2-01, CR-2-09 and GW-2-02 stand in clear paper under the plan on leaders; CR-2-10, 2-11, 2-12 are in the corridor off the tags; CR-2-05 is off MEN and WOMEN by the Main Office; on B01 PIM-1-01, CR-1-06 and CR-1-08 are off their names. Left: CR-2-08 still laps the lower half of "WOMEN" and its number box. `img/A-manchester-B02-office.jpg`, `A-manchester-B01-library.jpg` |
| 5 | Switch and patch panel models nobody saw | CLOSED | No Aruba, JL677A, Panduit or CPP24 anywhere in the set. Both now print "Existing Network Switch, TBD (by others)" and "Existing Patch Panel, Field verify (by others)". The set is 15 pages because the wall layouts moved to G01. |
| 13 | C4 order string lost its tail | CLOSED | L02 prints NDEBBD-RHO-626-13-247-47267101, as the Visio legend and the calculator have it. |
| 8 (job part) | Nothing on the Sheet says which wing each crop shows | OPEN | Titles are still "Lower Level Floor Plan" and "Upper Level Floor Plan" on crops that cut the school on three sides, with no key plan and no note. |

Counts are unchanged and right: 22 doors, 6 gateways, 3 existing hubs, 3 closets, at the Visio's marks.

### Looks, Sheet by Sheet

- **B01 Lower Level: WORSE** (better than look 20). Notes are clear and useful, marks are right, the two closet labels sit off the plan. What it lacks against SE-011:
  1. The backdrop is a soft raster. Walls are heavy black slabs with fuzzy edges; names read but ghost ("CLASSROOM" is doubled), and the number under each name is a grey bar.
  2. The plan is cut on the top, right and bottom edges with building running off, and nothing says what part of the school this is.
  3. The notes take the top-left third and the plan the bottom-right half; the middle left of the Sheet is empty.
- **B02 Upper Level: WORSE** (better than look 20). Same backdrop. The south corridor is now readable: three bubbles drop to the clear paper below on long leaders, which works, though the leaders cross the corridor wall and two classrooms. CR-2-08 on "WOMEN" is the one bubble still on a name. Plan is cut on all four sides.

No fix on the job side brings these two to SE-011's level; the source picture will not carry it. What would:
1. A vector or clean plan of these wings from the customer (the gap file says job 10's plan does not cover them).
2. Failing that, job side, to get as near as the picture allows: a key plan or one note naming the wings each Sheet shows; move CR-2-08 clear of "WOMEN".

Machine: the only failing check is north, which the source does not give.

---

## Faults by owner (new or still standing after this pass)

Job side:
- Alpine B04: about twenty smudged room tags left beside six typed ones; VESTIBULE box untidy; CR-2-03 symbol on the Exit B capacity tag.
- Alpine B02: ACP symbols on "143"; stall scribbles (low).
- Manchester: no word or key plan saying which wings B01 and B02 show; CR-2-08 on "WOMEN".

Code side (unchanged from look 20, not repeated in full): second reader of a door has no port in the Cable Schedule; analog intercom on the LAN; no key plan for a cropped raster; leader paths cannot be set, so three Manchester bubbles had to leave the plan.

Customer or EDC: a clean plan for Manchester's wings and north; LS-002 as a PDF for Alpine B04; LS-002's own scale reads 3/32 in. while B04 prints 1/8 in. (the builder's finding, EDC to pick).

## Pictures

In `img/`: A-alpine-B01, B02, B03, B04, B02-idf2, B03-CR-2-10, B04-exitA, B04-exitB; A-manchester-B01, B02, B02-south, B02-office, B01-library (all .jpg).
