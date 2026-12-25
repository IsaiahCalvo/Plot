# Look pass 14, checker A (Nov 10, about 15:50 to 16:05 UTC)

Five sets that were WORSE in pass 13 on plan looks, read again beside Schneider SE-011. Looks only; no job file, ClickUp item or repo touched.

Files read (copied at 15:52 UTC; checksums matched the job folders afterwards):
- St Leos: `jobs/St Leos/St Leos-check.pdf` (15:50, 30 pages; the issued set as told)
- Calvary Old Bridge: `jobs/Calvary Old Bridge/Calvary Chapel & School Old Bridge.pdf` (15:47, 19 pages)
- Avon: `jobs/Avon/Avon Elementary School.pdf` (file time moved from 15:29 to 15:53 while I worked; same bytes as my copy, 14 pages)
- South Amboy: `jobs/South Amboy/South Amboy Public Schools.pdf` (15:48, 29 pages)
- Hazlet Schools: `jobs/Hazlet Schools/Hazlet Township Public Schools.pdf` (15:51, 14 pages)

How far I looked:
- Read at size (150 dpi on the Arch D sets, 200 dpi on the 11x17 sets, in tiles): St Leos B02, B03, B04, B05, B06; Calvary B01, B02; Avon B01; South Amboy B03, B04, B06; Hazlet B02.
- Seen whole-Sheet only (about 75 to 110 dpi, not tile by tile): Avon B02, B03; St Leos B01. Seen small only (about 45 dpi): South Amboy B01, B02, B05; Hazlet B01, B03, B04. These were not said to have changed; I carry pass 13's judgement for them and did not re-read their names.
- Every other page of all five: 30 dpi thumbnails only. Nothing broken seen.
- Sources: St Leos camera layouts (both files, all pages) and the access layout `originals/layout.pdf` (School first floor zoomed; Parish page seen small only); Calvary `originals/design.pdf` (addon sketch zoomed at 600 dpi).
- SE-011: the contact sheet only (`handoff/schneider-compare-nov9/se-011-pages.png`), as in pass 13.
- Machine check run fresh with `plot job check` on each job.

## Result table

| Job | Looks | Machine | Final | Moved since pass 13 |
|---|---|---|---|---|
| St Leos | WORSE, on one Sheet only (B02, B03, B04, B06 now EQUAL, close; B05 short) | pass | WORSE | no, much nearer |
| Calvary Old Bridge | EQUAL (B02 EQUAL; B01 EQUAL, close) | pass | BETTER by the brief's rule | yes, up from WORSE |
| Avon | EQUAL by a hair (B01 now EQUAL, close) | pass | BETTER by the brief's rule | yes, up from WORSE |
| South Amboy | WORSE by a hair (B04 now EQUAL, close; B06 still short) | pass | WORSE | no, nearer |
| Hazlet Schools | EQUAL (B02 now EQUAL, close) | fail: plans (no bar scale B01 to B04), cables (no lengths) | EQUAL (machine fail bars BETTER) | yes, up from WORSE |

A word on the two BETTER rows: they are BETTER only because the brief's rule says EQUAL looks plus a machine pass is BETTER. Neither plan set looks better than SE-011's CAD plans. Avon is a cleaned photocopy; Calvary B01 is a screened aerial. If the lead wants "BETTER" to mean more than that rule, read both as EQUAL.

## St Leos: looks WORSE (one Sheet); machine pass; final WORSE

The four traced Sheets are a real change of kind: they now read as drafted line plans with typed names, not as traced scans. A contractor can work from them.

- B01 (p4): site aerial as a key; as before.
- B02 (p5) School first floor: EQUAL (close). Crisp walls, every name typed and whole ("SECUR.", "OFF.", "VP", "NURSE", "TEACH.", "BOILER", "KITCHEN", "CAFETERIA", room numbers). Checked against the access layout: ACP-1-01 and CR-1-01 at entrance 1A by Secur., ACP-1-02 by B, CR-1-02 at the east door of the church entrance wing. All four match. Still unfinished: the whole plan sits tilted about 7 degrees (as the aerial does); the Cafeteria and Kitchen have no south wall and the three wings' walls stop in mid-air at the top, with no break line; four thin grey rectangles (the stairs) carry no name and read as stray outlines; the cable route runs through "VP", "NURSE", "TEACH." and the small "O."; "TO MDF" touches "O."; ACP-1-02's bubble sits on a wall. Pictures A-stleos-B02.jpg, A-stleos-B02-zoom.jpg.
- B03 (p6) Parish lower level: EQUAL (close). Clean, 1/4", names whole, IDF 1 label reads well. CR-P1-01 at the exterior stair door east of the Boiler, as the source shows. Still unfinished: walls run off the top frame with no break line (Meeting Rm. 2, S., Work/Storage are off the Sheet); the Boiler's north wall is a thin line where the corridor meets it, thick elsewhere; the room under "T." (the stair) has no name. Picture A-stleos-B03.jpg.
- B04 (p7) Parish first floor: EQUAL (close). Names all whole now ("GIRLS LOCK.", "KITCHEN", "MEETING", "WORK", "ADMIN. OFF.", "CONFESS.", "VESTING"). Rooms match the camera layout. Device spots match the pass 13 placement (CR-1-03 west door by the chapel stair, CR-1-04 Kitchen east door, CR-1-05 foot of the corridor, CR-1-06 west door of C. AAC13). I did not zoom the Parish page of the access layout, so these are checked against the earlier Sheet, not the source. Still unfinished: tilt; the east wing's walls stop in mid-air after "O. AAC12" and AAC10 has no south wall, no break line; "CONFESS." sits on its wall and is very small; DS-1-03's bubble sits on the Kitchen's west wall; IC-1-01 and IC-1-02 stand about 5 ft off the west wall with no door drawn beside them (the source's Main Entrance is there; a door mark would settle it); thin unnamed rectangles at the chapel, Living Room and AAC10. Pictures A-stleos-B04.jpg, A-stleos-B04-zoom.jpg.
- B05 (p8) Early Learning Center: short, unchanged. Seven Devices (CR-1-07, CR-1-08, IC-1-03, IC-1-04, DS-1-04, ACP-1-04, IDF 2) sit on a blurred roof aerial at "1/8 inch" with no wall or door to be seen. "IDF 2 (Office)" stands in the trees outside the roof. A contractor cannot tell which door each reader is on. Beside four clean line plans this Sheet now stands out. Picture A-stleos-B05-zoom.jpg.
- B06 (p9) School second floor: EQUAL (close). Clean, names whole ("CANDLE RM.", "PRIEST DRESS.", "MECH.", "LOFT", "CONFESS.", "VEST."). Still unfinished: the "MDF (2nd Floor IDF)" label box lies across the closet's own walls; "LAB" and the north walls are cut at the top frame; thin unnamed rectangles; the south wall under "CONFESS." is a thin line. Pictures A-stleos-B06.jpg, A-stleos-B06-zoom.jpg.
- Other pages: nothing broken (thumbnails). No "TBD" in the text.

Not checked: the access layout shows a door "1DR-014" between the Boiler's "S." and the Cafeteria; B02 has no Device there. I did not find out whether that door is in this job's scope.

Fewest fixes to EQUAL (job side): B05 only. Trace the Early Learning Center outline with its doors as a plain line plan (the source gives only the aerial, so the outline and door marks are all that can be drawn), or failing that a sharp aerial with the doors marked.
Beyond that it still needs (for a finished look): break lines where walls leave the Sheet or stop; names or stair marks on the thin rectangles; the two thin-line walls made thick; the MDF label moved off the closet walls on B06; door marks at IC-1-01 and IC-1-02.

## Calvary Old Bridge: looks EQUAL; machine pass; final BETTER by the rule

- B01 (p4): EQUAL (close), unchanged since pass 13. Low, STILL: white blots under "MDF" and the south offices; the MDF label covers half of an "O."; "K30" grid mark prints through "Stud. Center"; the neighbours' names print larger than any room name; the "S." by "Sprink." is half under a cone. Picture A-calvary-B01-zoom.jpg.
- B02 (p5): EQUAL, up from WORSE. A level drafted plan: even walls, door swings, typed names ("ELECTRICAL ROOM", "PRIVATE ROOM 1 to 4", "BREAK ROOM", "CLOSET 1, 2", "STORAGE ROOM 1", "HALLWAY"). The best plan Sheet of the five. Checked against the customer's sketch: all 17 marks sit at the same door or wall (AC addon 1, 2, 3 as CR-1-01, -02, -03; EXT-7 as C-1-06; MS-EXT-3 and -4 as C-1-07 and C-1-08; the four INT cameras; the fisheye; S1 to S3; both lockdown buttons; the IDF). Low: about nine bubbles sit on walls (CR-1-01, C-1-01, C-1-02, C-1-04, CR-1-02, CR-1-03, BB-1-01, LENS-1-01, C-1-05); five wall stubs at the south edge stop with no break line; the stair the sketch shows at the east end is not drawn; three small unnamed boxes on walls. Pictures A-calvary-B02.jpg, A-calvary-B02-zoom.jpg.
- Other pages: nothing broken (thumbnails).

Not checked: "PRIVATE ROOM 4" (west room) could not be read in the source, which has only pen scribble there; "Private Room 1" appears twice on B02, as it seems to in the sketch. Someone who knows the building should confirm both names. The A1 TBD rows and Old Tag "INT-8" from pass 12 were not rechecked.

Fewest fixes to EQUAL: none.
Beyond that: move the bubbles off the walls; clean the B01 blots.

## Avon: looks EQUAL by a hair; machine pass; final BETTER by the rule

- B01 (p4): EQUAL (close), up from short. All three pass 13 fixes are in: WL-G-01's bubble is clear of "Main Off. 001" (FIXED); "T. T." reads, with a pale smear left between (FIXED, near enough); "BA/Dir. of Curr. 001A" is retyped whole (FIXED; it is in a thinner face than its neighbours). Low, STILL: WL-G-06's bubble covers half of the small "T." and WL-G-07's covers "Cl." (both were there in pass 13, not listed then); the "a" of "World Lang. 013" is chewed; "Food Serv." has a ragged F; "Elev. Mach." ends ragged; stairs S-1, S-2, S-4 are dark blotches; walls are fuzzy photocopy strokes. Picture A-avon-B01-zoom.jpg.
- B02 (p5), B03 (p6): EQUAL, as pass 13 (seen whole-Sheet, not re-read tile by tile). Low, carried: "Maint." reads "Malnt."; the MDF leader's arrowhead on "Server 201B"; pale "208".
- Other pages: nothing broken (thumbnails).

Fewest fixes to EQUAL: none.
Beyond that: slide WL-G-06 and WL-G-07 off "T." and "Cl."; retype "Lang."; a redrawn line plan is the full cure for the fuzzy strokes.

## South Amboy: looks WORSE by a hair; machine pass; final WORSE

- B01, B02 (p4, p5): carried as EQUAL (close); seen small only this pass.
- B03 (p6): EQUAL (close). Names whole and bold; symbols and bubbles clear of the big names. Low: "384" half hidden; "Dishwash" has a rubbed w; "O. 185" half rubbed; a pale name ghost under CR-1-69; "S." cut at the match line; walls rubbed white around door groups. Picture A-southamboy-B03-zoom.jpg.
- B04 (p7): EQUAL (close), up from short. "Sci. Lab 223", "Sci. Lab 222", "Sci. 224", "Vocal", "Fac. Prep. 323" are all whole (FIXED). Low: rub marks left under "324" and beside "217", "219", "220"; CR-1-80 touches "216" and CR-1-89 touches "219"; corridor walls ragged at the doors; the picture fills under half the Sheet. Picture A-southamboy-B04-zoom.jpg.
- B05 (p8): the customer's hand sketch; carried (low).
- B06 (p9): still short, nearer. "Boiler Room" is retyped whole (FIXED). STILL: the MDF room, the one room this Sheet is for, has a white gap in its top wall, a bottom wall broken into dashes, and a smear under ACP-P1-01's bubble; "49" is cut by the picture's top right edge; the "MDF (3)" label lies on the corridor wall with no leader to the room. Picture A-southamboy-B06-zoom.jpg.
- Other pages: nothing broken (thumbnails).

Fewest fixes to EQUAL (job side, B06 only): redraw the MDF room's four walls with the line tool (as done on St Leos), clear the smear by the ACP, and uncut "49".
Beyond that: a leader on "MDF (3)"; clear the rub marks on B04.

## Hazlet Schools: looks EQUAL; machine fail; final EQUAL

- B01 (p4), B03 (p6), B04 (p7): carried as EQUAL; seen small only this pass.
- B02 (p5) Middle Road: EQUAL (close), up from short. Speaker symbols are off the room names (FIXED); "1 Patti / Music" is retyped clean (FIXED); "Door 3" is whole again, in a slightly smaller size (FIXED). Low, new from the fix: on eight rooms (11 Waugh, 12 Criscitello, 13 Obertlik, 8 Grabowski, 14 Arecchi, 15 Nicholl, 17 Pesci, 16 Korbul) the thin true-spot leader runs through the letters of the name; the names still read. Low, STILL: SPK-1-16's symbol touches the "6" of Kitchen and SPK-1-13's sits inside the oval beside "18"; the customer's ovals and ticks stay (notes 4 and 5 use them), with ticks through "Egan", "Cooper" and rooms 22 to 30. Pictures A-hazlet-B02-zoom.jpg, A-hazlet-B02-music.jpg.
- Machine: plans fail (no bar scale, B01 to B04), cables fail (no lengths). Known: the source gives neither.
- Other pages: nothing broken (thumbnails). G01 still table-only walls on a mostly blank Sheet (code, carried).

Fewest fixes to EQUAL: none on looks.
For BETTER it still needs: a bar scale and the cable lengths (not in the source).

## New faults since pass 13

Job side:
- Hazlet B02: true-spot leaders cross eight room names (low).
- St Leos B02, B03, B04, B06 (new with the traced plans, all low to medium): tilt of about 7 degrees; walls that stop in mid-air or leave the frame with no break line (B02 Cafeteria and Kitchen south, B04 east wing and AAC10, B03 and B06 top); thin unnamed rectangles for stairs; thin-line walls at B03 Boiler north and B06 under "CONFESS."; B06 MDF label across the closet walls; B04 DS-1-03 bubble on a wall and "CONFESS." on its wall.
- Calvary B02 (new with the traced plan, low): bubbles on walls; south wall stubs with no break line; east stair not drawn.

Code:
- none new.

## Open faults by owner

Job side (plans):
- St Leos B05: blurred aerial, no doors (medium; the one fault holding the job). Finish items on B02 to B06 as listed above (low).
- South Amboy B06: MDF room walls, smear, cut "49" (medium; the one fault holding the job). B03, B04 rub marks and touching bubbles (low).
- Avon B01: two bubbles on small names, "Lang.", "Food" (low).
- Calvary B01: blots, label on "O." (low). B02: bubbles on walls (low).
- Hazlet B02: leaders through names, two symbols touching numbers (low).

Job data (hub): Hazlet bar scale and cable lengths (machine fail). To confirm: Calvary B02 "Private Room 4" and the doubled "Private Room 1"; St Leos door 1DR-014 scope. Others carried from pass 12, not rechecked.

Code (carried, low, not rechecked this pass beyond what the plan tiles showed): St Leos route lines drawn straight through rooms and names (seen again on B02); St Leos IC bubbles print "A1,L" (seen again on B04, B05) and CR-1-02 prints "L+2" (seen again on B02); Hazlet G01 table-only walls on a mostly blank Sheet; St Leos H Sheets half blank.

Pictures: look14/img/A-*.jpg (17 files).
