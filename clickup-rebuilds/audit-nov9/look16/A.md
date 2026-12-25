# Look pass 16, checker A (Nov 12, about 19:50 to 20:00 UTC)

Two sets that were WORSE by a hair in pass 15, each held by one Sheet, read again beside Schneider SE-011. Looks only: no job file, ClickUp item, device or repo touched.

Files read (copied 19:51 UTC; checksums matched the job folders when I finished):
- St Leos: `jobs/St Leos/St Leos-check.pdf` (19:49, 30 pages; the issued set as told)
- South Amboy: `jobs/South Amboy/South Amboy Public Schools.pdf` (19:50, 29 pages)

How far I looked:
- Read at size, tile by tile: St Leos B02 to B06 (150 dpi on Arch D; B05 also at 300 dpi at the head end); South Amboy B01 to B06 (200 dpi on 11x17; B06 also at 300 dpi, and its tag box at 150 dpi in two renderers).
- St Leos B01: whole Sheet at about 75 dpi, and the Early Learning Center at 400 dpi.
- Every other page of both sets: thumbnails (22 and 45 dpi). Nothing broken seen.
- SE-011: the contact sheet only (`handoff/schneider-compare-nov9/se-011-pages.png`). Its plans are CAD floor plans with every Device placed.
- Sources: not opened. Device spots were not checked against the customer's layouts; the gap logs were read for what was done and why.
- Machine check run fresh with `plot job check` on each job.

## Result table

| Job | Looks | Machine | Final | Moved since pass 15 |
|---|---|---|---|---|
| St Leos | EQUAL by a hair (B05 now EQUAL by a hair) | pass, all 11 checks | BETTER by the brief's rule | yes, up from WORSE |
| South Amboy | WORSE by a hair (B06 now EQUAL, close; B01 and B02 short on a fresh read) | pass, all 11 checks | WORSE | no, nearer |

A word on each row.
- St Leos is BETTER only because the brief's rule says EQUAL looks plus a machine pass is BETTER. B05 does not look like a Schneider plan: it is a traced roof edge with seven Devices in it and no door. I took it as EQUAL by a hair on the same bar pass 15 used for the traced site plans (Camden, Public Works): the Sheet is plain about what it is, nothing on it is wrong at a glance any more, and it does more than those two because every Device is placed. On this one Sheet Schneider is still ahead. If the lead wants BETTER to mean more than the rule, read St Leos as EQUAL.
- South Amboy: the fault that held it (B06) is cleared. It stays WORSE on my reading of B01 and B02, which nobody had read at size since pass 13. Neither Sheet has changed since Nov 10 (I compared with `bg-nov10/sa5-B01-after.png` and `sa5-B02-after.png`: same eaten names). Pass 12 saw some of these names and ranked them low; pass 13 held B04 for four eaten names of the same kind. I applied the B04 bar. This is a different ranking of old faults, not a new break. If the lead rules them low, as pass 12 did, South Amboy is EQUAL on looks and BETTER by the rule.

## St Leos: looks EQUAL by a hair; machine pass; final BETTER by the rule (moved up)

Pass 15 faults on B05:
- "IDF 2 (Office)" and both routes end outside the outline: FIXED. The IDF 2 spot is just inside the east edge; both "TO IDF 2" routes end at it; the tag words stand outside with a straight leader that crosses the outline once.
- No note that the outline is a roof edge: FIXED. Note 6: "Building outline traced by Eastern DataComm from the aerial (roof edge). Interior walls and doors are not shown. Field verify each device spot and door."
- No door marked: STILL (source limit, known; note 6 now says so).
- Note mark 5 floats outside the outline: STILL (low).

Per Sheet:
- B01 (p4) Site Plan: carried, unchanged. A plain aerial with one pointer to the Early Learning Center. Low: the School, Church and Parish Center are not named.
- B02 (p5) School first floor: EQUAL, firmer. Break-line symbols at the three wings (top) and the Kitchen (bottom) read as drafted break lines. "VP", "NURSE", "TEACH." and the small "O." now print whole over the route. Low, STILL: ACP-1-01 and ACP-1-02 bubbles sit on walls; "SECUR." touches note mark 4; the Cafeteria has no south or east wall and no break line there; the "F" of "TO MDF" sits on a wall. Low, new: a speck of route line shows inside the small "O." and between the C and H of "TEACH." (see code). Pictures A-stleos-B02-zoom.jpg, A-stleos-B02-breaks.jpg.
- B03 (p6) Parish lower level: EQUAL. Break line at the top, "IDF 1 (Boiler Room)" boxed in its room with the route ending at it. Nothing new. Picture A-stleos-B03-zoom.jpg.
- B04 (p7) Parish first floor: EQUAL (close). Break lines at AAC10 and the east wing read well. "TO IDF 1" is clear of CR-1-05's route now (the T just touches it). Low, STILL: IC-1-01 and IC-1-02 stand about 5 ft outside the west wall with no door mark, and IC-1-02's route runs outside the building and through a stair. Low, new: the word "STAIR" at the south-west stair prints over the route and leaves three short dashes of route under it (see code). Picture A-stleos-B04-zoom.jpg.
- B05 (p8) Early Learning Center: EQUAL by a hair, up from short. Outline, name, key plan, 1/8" bar scale, head end inside, note 6. Low, new: three arrowheads (two routes and the tag leader) pile up on one point and there is no closet mark under them, so the head end spot reads as a small tangle; the outline is not square (its east side is about 6 degrees off its west side, drawn generously where trees hide the roof; the gap log says so, the Sheet's "field verify" covers it). Low, STILL: note mark 5 outside the outline; ACP-1-04's symbol sits on IC-1-04's route. Pictures A-stleos-B05.jpg, A-stleos-B05-zoom.jpg, A-stleos-B05-idf2.jpg.
- B06 (p9) School second floor: EQUAL. Break lines at the top; the "MDF (2nd Floor IDF)" leader bends once and its arrow ends inside the closet. Low: the leader's first leg is not level (it follows the plan's tilt) and passes through the word "STAIR" (the word prints whole). Picture A-stleos-B06-mdf.jpg.
- Other pages: nothing broken (thumbnails).

Fewest fixes to EQUAL: none.
To be safe at EQUAL (job side): a closet mark or a single arrowhead at the IDF 2 spot on B05; note mark 5 moved inside the outline by IC-1-04. Beyond that: door marks on B05 when someone has seen the building; a door mark at IC-1-01 and IC-1-02 on B04; building names on B01.

## South Amboy: looks WORSE by a hair; machine pass; final WORSE (nearer)

Pass 15 faults on B06:
- Tag "MDF (3)" on the corridor wall with no leader: FIXED. The words "MDF (East of Rm 3)" stand in the corridor's clear floor with a leader and arrow up into the room that holds ACP-P1-01 and SVR-P1-01.
- "Room 3" doubt: FIXED. Nothing in the set says "Room 3" or "MDF (3)". B05 note 4 reads "...drop to the MDF on the ground floor (the room east of Rm 3, see B06)..."; the B05 route label reads "TO MDF (EAST OF RM 3)". Tag, note and label agree.
- Blot by ACP-P1-01: PART, accepted. The fixture the source draws is still a half-rubbed scribble, but the bubble is off it and it now reads as its own thing in the bay between Rm 3 and the head end room.
- Tag box loses sides in a 150 dpi Poppler picture: STILL (code). Here it prints top and bottom only at 150 dpi in Poppler, four sides in MuPDF at 150 dpi and in Poppler at 300 dpi. Picture A-southamboy-B06-tag-poppler-vs-mupdf.jpg (top Poppler, bottom MuPDF).

Per Sheet:
- B01 (p4) North West: short on a fresh read (was carried as EQUAL, close). Eaten or struck names: "436" reads "43b"; "435" reads "43" and a stump; "Sci. Lab 434" reads "Sci. Lat"; "Guid." has its top cut off; "Comp. Lab 444" reads "omp."; "443" loses half its last 3 at the picture's edge; the words "MATCH LINE - SEE B02" print down through "442". Low: the grey "29 Middle School Entrance" lozenge is half rubbed; walls rubbed white at most door groups. Pictures A-southamboy-B01-zoom1.jpg, A-southamboy-B01-zoom2.jpg.
- B02 (p5) North East: short on a fresh read (was carried as EQUAL, close). This is the Sheet that shows the Middle/High head end. "256", the MDF room, has its first digit under SVR-1-01's bubble; the "MDF (256)" tag lies on the Library's wall, a room away, with no leader (the same kind of fault that held B06); "255" reads "265." in a white rub patch among three ACP symbols; "Library/" has its L under PIM-1-01's bubble and the leader runs through "ib"; "Media Center" has a speckled hole between the words; "102", "135" and "109" each have a chewed 1; "250" reads "25("; a room letter is half under CR-1-34 and another name is under CR-1-39; CR-1-03 touches "103" and CR-1-01 touches "104". Pictures A-southamboy-B02-mdf.jpg, A-southamboy-B02-zoom.jpg.
- B03 (p6) West: EQUAL (close), confirmed. Names whole and bold. Low: "O. 185" half rubbed; "Dishwash" has a rubbed w; "384" half hidden; "IDF 1 (Storage, Door 16/17)" stands outside the building below the "S." room with no leader (note 4 says to field verify its room). Picture A-southamboy-B03-idf1.jpg.
- B04 (p7) East: EQUAL (close), confirmed. Every name whole. Low: rub marks under "324"; CR-1-80 touches "216" and CR-1-89 touches "219"; the retyped names are in a second typeface. Picture A-southamboy-B04-zoom.jpg.
- B05 (p8) ES first floor: the customer's hand sketch; carried. Note 4 reads well. Low, new: the longer label "TO MDF (EAST OF RM 3)" and its white halo cover the stair and wall lines by Maint. Storage, and three arrowheads meet under the word "OF". Picture A-southamboy-B05-tomdf.jpg.
- B06 (p9) ES partial ground floor: EQUAL (close), up from short. The head end room is whole (top and bottom walls), its tag is tied to it, and the words agree across the set. Low, STILL: the corridor's south wall is rubbed to broken thin lines for about 12 ft under and left of the tag; broken bits at the door recess west of the room; a handwritten "0" stands in the room between the two bubbles. Low, new: nothing on B06 says "East of Rm 3" is Eastern DataComm's description and the school's name for the room is to be confirmed (the gap log says to ask). Pictures A-southamboy-B06.jpg, A-southamboy-B06-zoom.jpg.
- Other pages: nothing broken (thumbnails).

Fewest fixes to EQUAL (job side, B01 and B02 only; the same cure B04 had): retype "436", "435", "Lab" (434), "Guid.", "Comp." on B01 and "255", "102", "135", "109", "250" on B02; move SVR-1-01's bubble off "256" and PIM-1-01's off "Library/" (tags only); give "MDF (256)" a leader into room 256 as B06 now has.
Beyond that it still needs: "442" clear of the match-line words; a leader on "IDF 1" on B03; a line on B06 that the room's name is to be confirmed; the corridor wall under the B06 tag mended.

## New faults since pass 15, by owner

Job side:
- South Amboy B01 (medium, old faults newly counted): five eaten names ("436", "435", "Lab", "Guid.", "Comp."), "443" cut at the edge.
- South Amboy B02 (medium, old faults newly counted): "256" under SVR-1-01's bubble; "MDF (256)" tag on the Library wall with no leader; "255", "102", "135", "109", "250" eaten; "Library/" under PIM-1-01's bubble.
- South Amboy B03 (low): "IDF 1" tag outside the building, no leader.
- South Amboy B06 (low): no note that the room's name is to be confirmed.
- St Leos B05 (low): three arrowheads piled on the IDF 2 spot with no closet mark; note mark 5 outside the outline (carried).

Code:
- Words printed over a route leave bits of the route showing: inside the small "O." and between C and H of "TEACH." (St Leos B02), three dashes under "STAIR" (St Leos B04). Low.
- Match-line words print through a room number: "MATCH LINE - SEE B02" through "442" (South Amboy B01). Low to medium. The lead may call this job side (move the match line).
- A route label's white halo wipes plan lines under it: "TO MDF (EAST OF RM 3)" (South Amboy B05). Low.
- Routes and a closet leader that end on one point stack their arrowheads (St Leos B05; South Amboy B05). Low.
- Carried, seen again: closet tag box painted fill over line, so a 150 dpi Poppler picture drops sides (South Amboy B06 top and bottom only; B02 "MDF (256)" no right side at 200 dpi).

## Open faults by owner (holding a verdict)

- South Amboy B01, B02 (job): eaten room names; on B02 the MDF room's number hidden and its tag not tied to the room. Subject to the lead's ruling on whether these stay low as in pass 12.
- St Leos: none.

Pictures: look16/img/A-*.jpg (18 files).
