# Look pass 25, checker A: Alpine Learning Group (job 31) and Manchester HS Phase 3 (job 32), after the look 23 fixes

Read-only pass. Nothing changed. Both PDFs have the same md5 after the pass as before.

Not re-reported: north on Manchester, licence count 17 against 13, the MP1501, Trove and battery BOM lines, the riser's omissions.

| | Alpine Learning Group | Manchester HS Phase 3 |
|---|---|---|
| File judged | `Alpine Learning Group.pdf`, 22:28, 18 pages, md5 e42eb59b... | `Manchester Regional High School Access Control Phase 3.pdf`, 22:28, 15 pages, md5 29e585fb... |
| Machine (`plot job check`, w33 at 0216e892, run fresh) | PASS, 11 of 11 (links 171, tags 23) | 10 of 11; `plans` fails for the north arrow on B01 and B02 only (links 154, tags 33) |
| Looks beside SE-011 | B01 EQUAL, B02 EQUAL, B03 EQUAL, B04 EQUAL (was WORSE) | B01 WORSE, B02 WORSE, both by the backdrop alone |
| Final | **BETTER** (looks EQUAL on every plan Sheet, machine passes) | **WORSE** |

---

## Alpine Learning Group

### Look 23 findings

| Finding in look 23 | Now |
|---|---|
| B04: about twenty smudged room tags beside six typed ones | CLOSED. Every unreadable tag is gone; walls, doors, EXIT #A and #B, the three capacity tags, the TD notes and travel paths stay. Note 8 says the tags were removed by Eastern DataComm and names and numbers are to be field verified. |
| B04: VESTIBULE showed the old second line and a strike | CLOSED. The six typed names stand clean on white. |
| B04: CR-2-03's symbol on Exit B's capacity tag | CLOSED. The symbol is above the tag with a dot at its true spot; "100 / 36" / 180" reads whole. |
| B02: ACP symbols on "143" | CLOSED. See below. |
| B02: pen crescent and tick by 142 | CLOSED. Gone. The stall row is printed plan, as the builder says, and is rightly left. |

No Device moved; counts and schedules are as in look 23.

### Looks

- **B01 Ground Floor, Addition: EQUAL.** Unchanged.
- **B02 First Floor, School Building: EQUAL.** Clean sketch, hand-written numbers all readable now including 143.
- **B03 Second Floor, Addition: EQUAL.** Unchanged.
- **B04 First Floor, Adult Learning Center: EQUAL** (was WORSE). `img/A-alpine-B04.jpg`, `A-alpine-B04-exitA.jpg`, `A-alpine-B04-exitB.jpg`. A clean wall plan with the two doors, their EXIT marks and the six rooms round Exit A named. No unreadable word is left on the Sheet. It is plainer than SE-011, whose rooms are all named, so it is EQUAL and not BETTER. Two small marks of the clean-up show at full size: two blank patches in the toilet core where a tag sat on the fixtures, and a short gap in the dotted travel path by Exit B. Neither is seen at viewing size.

No plan Sheet is BETTER than SE-011 by eye; all four are EQUAL. With the machine check passing, the job is BETTER by the rule.

### The two ACP symbol moves on B02: keep them

Pictures: `img/A-alpine-B02-ACP-before.jpg` and `img/A-alpine-B02-ACP-after.jpg`.

They read **better** than before. Do not put them back.

- Before: the two ACP boxes sat on top of the hand-written "143", so the one number that names the closet was half hidden, and the closet label's arrow pointed at blank floor under them.
- After: "143" reads whole. The two boxes sit together against the room's south wall, still inside room 143, and the closet label's arrow lands right at them.
- The cost is small: each box has a dot and a short stem above it, and the arrow tip lands between the two stems, so that inch is busy. It still reads at once as "two controllers in 143". If the builder wants it tidier, nudge the label's arrow tip a little left of the stems; that is optional.

### Fixes left

None needed. Optional, job side: the arrow tip above; redraw the two fixture patches in B04's toilet core. Better than any edit: LS-002 as a PDF from EDC, which would give B04 its room names back.

---

## Manchester HS Phase 3

### Look 23 findings

| Finding in look 23 | Now |
|---|---|
| Nothing says which wings each Sheet shows | CLOSED. Each Sheet has a key plan: the school's outline with the shown part hatched inside a dashed frame. `img/A-manchester-keyplans.jpg`. It is a traced outline made by the builder, which the gap file says; the Sheets do not say so, and a one-line note would be honest ("Key plan outline traced from the source plan, not to scale"). |
| CR-2-08 on "WOMEN" | CLOSED. The bubble is at the top of the classroom to the west on a leader that crosses one wall; "WOMEN", "LOUNGE", "MEN" and "STORAGE" all read. `img/A-manchester-B02-south.jpg` |

No bubble is on a room name on either Sheet now.

### Looks

- **B01 Lower Level: WORSE.** `img/A-manchester-B01.jpg`
- **B02 Upper Level: WORSE.** `img/A-manchester-B02.jpg`

Everything the builder can do on these two Sheets is done: marks right, bubbles clear of names, closets labelled, notes useful, key plans in. The one thing left is the paper under them. The backdrop is a small soft picture blown up: walls are heavy black with fuzzy edges, room names ghost and double, and the number under every name is a grey bar. Beside SE-011's clean line plan it reads as a photocopy. That is the source's limit and no job-side step removes it.

Machine: fails on north only, which the source does not give.

### Fixes left

Not job side. From the customer or EDC: a clean plan of these wings (PDF or CAD) and north. With those two, the set would reach BETTER without further work on content. Optional, job side: the one-line note on the key plan's origin.

---

## Faults by owner after this pass

Job side: none that changes a verdict. Optional items are listed under each job.

Code side (unchanged, one line each): second reader of a door has no port in the Cable Schedule (Alpine); analog intercom on the LAN (Alpine); no way to make a key plan from a picture plan and its crop (Manchester's had to be drawn outside Plot); leader paths cannot be set.

Customer or EDC: a clean plan and north for Manchester; LS-002 as a PDF and its scale (3/32 in. on its own title block, 1/8 in. on B04) for Alpine.

## Pictures

In `img/`: A-alpine-B01, B02, B03, B04, B02-ACP-before, B02-ACP-after, B04-exitA, B04-exitB; A-manchester-B01, B02, B02-south, keyplans (all .jpg).
