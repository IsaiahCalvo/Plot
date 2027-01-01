# Look pass 17, checker A, South Amboy only (Nov 12, about 20:35 to 20:45 UTC)

Same bar and same read-only rules as pass 16. No job file, ClickUp item, device or repo touched.

File read (copied 20:36 UTC; checksum matched the job folder when I finished): `jobs/South Amboy/South Amboy Public Schools.pdf` (20:33, 29 pages).

How far I looked:
- Read at size, tile by tile at 200 dpi: B01, B02, B03, and the changed parts of B06 (also at 300 dpi).
- B04 and B05: pixel for pixel the same as the pass 16 renders (compared at 200 dpi, 0 pixels differ), so pass 16's reading stands; looked at whole only.
- Every other page: thumbnails at 45 dpi. Nothing broken seen.
- Text search of all 29 pages for the old closet words.
- Sources not opened: I did not check that the head end belongs in room 255 or that "250" and "247" are read right; the gap log gives the reasons.
- Machine check run fresh with `plot job check "South Amboy"`.

## Verdict

| Looks | Machine | Final | Moved since pass 16 |
|---|---|---|---|
| EQUAL by a hair (B01 and B02 now EQUAL, close) | pass, all 13 "ok" lines true, 162 Devices on plans | BETTER by the brief's rule | yes, up from WORSE |

BETTER here is the brief's rule (EQUAL looks plus a machine pass). The plans are still cleaned scans with typed names, B05 and B06 are the customer's hand sketch, and Schneider's CAD plans are cleaner line work. If the lead wants BETTER to mean more than the rule, read South Amboy as EQUAL.

## Pass 16 faults

- B01 eaten names "436", "435", "Lab" (434), "Guid.", "Comp.": FIXED. All five read whole.
- B01 "443" cut at the edge and "442" struck by the match-line words: FIXED. Both stand whole beside the line ("443" left of it, "442" right of it); the words "MATCH LINE - SEE B02" run clear between them. B02 shows the same two names the same way.
- B02 "256" under SVR-1-01's bubble: FIXED. "256" is whole; the bubble stands clear.
- B02 "MDF (256)" tag on the Library wall with no leader: FIXED, and the name corrected. The tag reads "MDF (255)", stands in the Library's clear floor, and its leader bends once and ends with an arrow inside room 255, beside ACP-1-01, ACP-1-02, ACP-1-03 and SVR-1-01. No page says "MDF (256)" any more; "MDF (255)" is on the plan, risers, wall layouts and schedules alike.
- B02 "255", "102", "135", "109", "250" eaten: FIXED. All read.
- B02 "Library/" under PIM-1-01's bubble: FIXED. "Library/ Media Center 500" is whole; PIM-1-01's bubble stands west of the match line with a level leader to its symbol.
- B02 names under CR-1-34 and CR-1-39, CR-1-03 on "103", CR-1-01 on "104": FIXED ("B", "P. 247", "103", "104" all clear).
- B03 "IDF 1" tag outside the building with no leader: FIXED. The words stand below the building and a short leader with an arrow runs up into the "S." room by Door 16/17.
- B06 no note about the room's name: FIXED. Note 4: "The head end room has no name on the school's plan. Confirm the room's name and number with the school."
- Code faults from pass 16 (tag box sides in a coarse Poppler picture, match-line words, route label halo on B05): STILL, see below. The match-line one no longer shows, because the job side moved the names.

## Per Sheet

- B01 (p4) North West: EQUAL (close), up from short. Every room name and number reads. Nothing broken by the fix. Low: the retyped names are in a lighter, thinner face than the scan's heavy one, so "436", "435", "442", "443", "Guid.", "Comp." look a shade paler than "437" or "440"; the L of "Lab" in "Comp. Lab 444" still has a nick; "Library/ Media Center" is typed small (about a third the height of its neighbours) at the foot of the Sheet left of the match line, which reads as a quiet pointer to the room that lies mostly on B02 and is fine; the grey "29 Middle School Entrance" lozenge is half rubbed; walls rubbed white at door groups. Pictures A-southamboy-B01.jpg, A-southamboy-B01-zoom1.jpg, A-southamboy-B01-zoom2.jpg.
- B02 (p5) North East: EQUAL (close), up from short. The Middle/High head end is now plain: tag, bent leader, arrow in room 255, four pieces of gear in that room. Low: "255" stands turned among wall scraps and a white patch, between the ACP and SVR symbols (it reads); a small name by "S." south of 110 still prints "I." (a half-eaten "T."); CR-1-40's leader brushes the foot of the "6" in "246"; "135" and "247" are in the thinner face; the L of "Lab" (444) has the same nick; a speck under the C of "Center". The gap log owns a slight doubt on the last digit of "250". Pictures A-southamboy-B02.jpg, A-southamboy-B02-mdf.jpg, A-southamboy-B02-zoom.jpg.
- B03 (p6) West: EQUAL (close), confirmed. "O. 185" now whole. Low, STILL: "284" prints with its first digit half gone and reads like "384" or "?84"; "Dishwash" has a rubbed w; "Dark Rm. 170" has a light rub on the a; IDF 1's room is still an assumption (note 4 says field verify). Pictures A-southamboy-B03-idf1.jpg, A-southamboy-B03-284.jpg.
- B04 (p7) East: EQUAL (close), unchanged from pass 16.
- B05 (p8) ES first floor: the customer's hand sketch, unchanged from pass 16. Low, STILL: the "TO MDF (EAST OF RM 3)" label's halo covers lines by Maint. Storage.
- B06 (p9) ES partial ground floor: EQUAL (close). Note 4 added; plan as pass 16. Low, STILL: corridor south wall rubbed thin under and left of the tag; the handwritten "0" in the head end room. Pictures A-southamboy-B06-zoom.jpg, A-southamboy-B06-note4.jpg.
- Other pages: nothing broken (thumbnails). The 78 re-estimated lengths were not checked row by row; the Cable Schedule pages print whole and the machine check's cable test passes.

## Was anything broken by the fixes?

No. Checked one by one:
- "Library/ Media Center" typed small at the match line on B01: reads well, clear of walls and of the line.
- "442" and "443" beside the line on B01 and B02: whole, clear of the match-line words, same on both Sheets.
- "284" on B03: not made worse; it was half hidden before and still is.
- "Dishwash": unchanged.
- No bubble that was moved now sits on another name or wall that I could find on B02.

## Fewest fixes left

To EQUAL: none.
To be safe at EQUAL (job side, all low): on B03 make "284" read (the source says 284); on B02 retype the "T." that prints "I." and lift CR-1-40's leader off "246"; mend the nicked L of "Lab" (444) on B01 and B02.
Beyond that: the school's name for the Elementary head end room and a check of IDF 1's room (both already asked for on the Sheets).

## New faults since pass 16, by owner

Job side:
- B02: small "T." south of 110 prints "I." (low; old, not listed before).
- B02: CR-1-40's leader touches the foot of "246" (low).
- B01, B02: "Lab" of Comp. Lab 444 has a nicked L (low; old, not listed before).

Code:
- Retyped plan names come out lighter than asked: bold "verdana" prints as a thinner sans face than the scan's heavy letters, so retyped names look paler than their neighbours (B01, B02, also B04). Low.
- Carried, seen again: closet tag box loses a side in a coarse Poppler picture ("MDF (255)" on B02 shows no bottom side at 200 dpi; "IDF 1" on B03 and the B06 tag print four sides at 200 dpi and above).
- Carried: the match-line words cannot be placed and the line's white casing eats names it crosses (worked round on the job side).

## Open faults holding the verdict

None.

Pictures: look17/img/A-*.jpg (10 files).
