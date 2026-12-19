# Rahway, Roosevelt Elementary School, Pre-K Conversion, network drops (ClickUp 86ahjxmev): gaps found rebuilding in Plot

ClickUp task: "Rahway Cabling New Additions (RES and FES)" (the same task as job 29; this is the Roosevelt half).
Job: /mnt/project-files/clickup-rebuilds/jobs/Rahway Roosevelt ES (PLT, issued "Roosevelt Elementary School, Pre-K Conversion.pdf", 13 pages, 11x17).
Originals: ../30-rahway-roosevelt/originals/ (5 files). Work files and renders: ../30-rahway-roosevelt/work/.
ClickUp calls used for jobs 29 and 30 together: 13 (1 filter_tasks, 1 search, 4 get_task, 7 downloads). Read-only.
Tasks looked at and not taken: Immaculate Conception School Paging (86acumvyu: one small floor plan PDF, no description; left as a spare), South River ELC Building 2 (86a8tftzg: no attachments), Manchester Phase 3 AC (86ag82z4a: Visio diagram + calculator, no architect plan; a spare for an access control job).
Status key: OPEN, WORKAROUND, NOTE, FINDING.

## Sources used
- res-networking-loc.pdf: PSA Permit Set of 08/15/25 for Roosevelt, 9 sheets, 42 x 30 in, true vector CAD. Used: A3.11RS (first floor power, data and furniture, Areas A and B) and A3.21RS (second floor, Area C). Its legend says "single data port, refer to electrical drawings". Note GN6: the District furnishes and installs data cable for new data ports; the G.C. does conduit, pull strings and back boxes. A3.21RS draws "IT RACK" in IT Office 227D.
- memo-wap-wiring-card-swipe.pdf: PSA memo of 1/2/26: cable for two District access points on the second floor (red X on E1.2RS), and added door hardware at door 227D (not EDC's request).
- roosevelt-highlighted-drops-electrical.pdf (EDC's hand-highlighted scan), email-rachel-to-lw-bar.pdf, memo-res-electrical.pdf (power outlets at the security desk, not low voltage).

## What the rebuild has
13 pages: Cover (rev 0, For Review), Legend, Drawing List, B01 Area A at 1/4", B02 Area B West at 1/4", B03 Area B East at 1/4", B04 Second Floor Area C at 3/16" with the IT rack tagged on a leader, C01 Network Riser (IT Rack on floor 2, drops on both floors), C02 Network Diagram, G01 Closet (existing conditions), G02 Cable Schedule, BOM and Patching, T01 and T02 details.
13 new Devices, 7 existing: 11 new single data ports (4 on floor 1, 7 on floor 2), 7 existing ports shown as E, 2 access point drops. Every port sits on the architect's data symbol (taken from the PDF's strokes with work/tri.py, then checked by eye on work/src/m3a.png, m3b.png, m4.png).
The nine second floor cables have lengths (25 to 75 ft, 440 ft in all) to the IT rack.

## Choices made (EDC's picks are marked)
- Scope: network drops only. Door 227D hardware (the memo's second item) is left out.
- Closet: "IT Rack", room "IT Office 227D", floor 2, at the architect's IT RACK symbol. It is the only closet the set shows, so first floor ports are homed there too (plan note asks District IT to confirm). Wall existing, network by others, patch panel by EDC.
- One CAT 6 per port (the legend says single data port). EDC's pick: the job's J1 was changed to one jack (Leviton 41080-1WP one-port faceplate, one 61110-RW6 jack), because the library has no one-jack wall outlet.
- Access points: the two red X on the memo's scan of E1.2RS, placed by their share of the floor's width and height (about 2 to 3 ft true): one in Speech 226, one in Reception 227. EDC's pick: Typical W1 with the access point and mounts furnished by the District.
- Locations are the architect's room names. DO-1-03 "Storage Room 305F" and DO-1-06 "Corridor" are my reading of which room each existing port faces.
- North arrow hidden on B01 to B04: the architect's set shows no north.
- Address: 811 St. Georges Avenue, Rahway, NJ 07065 (the architect's title block on the Roosevelt sheets). Job number blank.
- No home runs drawn: the set gives no routes. The Cable Schedule says "Estimate: no route drawn" for the second floor lengths.
- Not done: the E sheets (E1.1 and E1.2) were not read outlet by outlet against the A sheets, as was done for Franklin, where the E sheets added four outlets. The legend sends the reader to them, so this count may be short.

## Machine results
- Issue: 4 warnings. Three are "prints no length" for the four first floor cables (the path from each first floor area up to 227D is not on any sheet in the set), one is the existing closet wall.
- `job check`: links, bookmarks, text height, template words, title block, cones, legend, counts pass. Fails: plans (north arrow hidden, no north in the source), cables (4 of 13 rows with no length, as above), tags (the 7 existing ports are on no other page).
- `plot check` (Typicals): passes.

## Gaps in Plot (new here; see 29-rahway-franklin.md for the ones both jobs share)
Broken
1. OPEN `sheet plan --file ... --crop` on a Sheet that already has a plan resets that Sheet's Display to Faded. B01 to B03 printed gray-blue beside B04 until `sheet display all --tone color` was run again. (With gap 1 of job 29: re-placing a plan also leaves the Devices behind.)
2. OPEN The J1 detail's section view keeps the words "(2) CAT6 Cables (A1) to Patch Panel in IDF" after the wiring was cut to one jack and one cable and the home was retyped "To Patch Panel in IT Office 227D". The callout is fixed art, not drawn from the wiring.

Missing
3. FIXED (Nov 13: closet spot "IT Rack" --sheet B01 --at x,y on each Sheet puts the closet there; that Sheet's cables measure to it) A first floor port homed to a closet on the second floor in another wing: Plot needs a home run "ending where the riser goes down" on each Sheet. With three part plans of floor 1 there is nowhere true to end it. Wanted: type the riser's place once (or a length to add per Sheet) and let the Sheets measure to it.
4. OPEN One-jack wall outlet Typical (same as job 29 gap 5); here the source says single, so the job's J1 had to be rewired by hand.
5. NOTE (Nov 13, kept: a switch takes its closet's name as SW-MDF does, and the riser draws the one closet as the main) A closet named for what the plan calls it. "IT Rack" works as a name, but the switch then prints as "SW-IT Rack" and the riser has no MDF/IDF role for it.

Awkward
6. NOTE The closet tag sat on the architect's own "IT RACK" words until moved with `closet spot --label`. Plot could look for clear paper for a new tag.
7. NOTE The Cable Schedule's "Estimate: no route drawn" is right, but nothing on the plan tells the reader the lengths are estimates.
8. NOTE The BOM total line says "The plans and Legend also show 7 existing": good. The riser leaves existing ports out and the diagram counts them; the two pages do not agree on what they show.

## What the original shows that the rebuild does not
- EDC's highlighted scan also marks the E sheets' tele/comm outlets; those were not cross-read (see Not done).
- Door 227D's added hardware (card reader, power supply) from the memo.
- Speakers, clocks, cameras and fire alarm on the reflected ceiling plans A2.11RS and A2.21RS: by others or by the District's other vendors; not in this request.

## Open facts for Isaiah
- Does every new port land at the IT rack in 227D, or is there a first floor closet?
- The riser path from Areas A and B up to 227D (drives four lengths).
- Whether the E sheets add ports the A sheets do not show.

## Look 18 fixes (Nov 12, build e8bb10de)

Backup of the job before these: scratchpad `fixbak/look18/Rahway Roosevelt ES/`.

What changed (each checked against the source first):
- DO-1-07 in Classroom 104 is existing (the N there belongs to the fire extinguisher). It left the Cable Schedule.
- New outlet DO-2-09 on the Reception 227 west wall (E1.2RS; A3.21RS does not draw it; note 9 on B04).
- Third existing port in the Security Office, DO-1-11 (E1.1RS draws three, A3.11RS two; note 9 on B02). E1.1RS and A3.11RS put these ports about a foot apart along the wall; the new one sits just below the pass window as E1.1RS draws it.
- Relocated access point WAP-1-01 in Classroom 104 (R on E1.1RS), one new CAT 6, as on Franklin (note 9 on B03).
- Counts now: 11 new outlets, 9 existing, 3 access point drops, 14 cable rows. Legend, riser, Cable Schedule, BOM and Patching Schedule agree.
- B02 and B03 are now 3/16" (were 1/4") and overlap: the Stair 2, 104B Storage and Corridor tags are whole on both, the notes stand in clear paper, the bar scale is off the plan.
- B04: top hatch cropped so the notes stand clear; the IT rack label stands above the plan and its arrow ends on the rack box's top edge, off the words (`closet spot --label 21.4,4.3 --tip 21.42,5.95`).
- B04 home runs: three routes to the IT rack, above the ceiling. The routes are EDC's pick; note 10 says the lengths are estimates scaled along them (519 ft for the ten second floor cables). Floor 1 has no home runs and no lengths: the riser path is not on the source.
- Backdrop: Color at 50 percent. Switch prints TBD, existing, by District; cable manager hidden. ESL, C, CR, D hidden from Abbreviations.

Machine results: 13 pages, 5 warnings (DO-1-07 now existing, three "no length" for floor 1, one existing wall). `job check` fails plans (north arrow off), cables (14 rows, 4 floor 1 rows with no length) and tags (9 existing Devices on no other page). All else passes.

Tool faults in this round:
- Broken: `sheet plan "Rahway Roosevelt ES" B02 --file .../res-networking-loc.pdf --page 3 --crop 375,1035,1350,1780` left the Devices behind, as on Franklin. A re-place that keeps the same `--at` (B04) needs no moves.
- Broken: `device move ... --to x,y --sheet B02` refuses "already on B02".
- Missing: `typical wiring "Rahway Roosevelt ES" W1 --wiring w1.json --file-parts` replies "takes no --file-parts"; the Aruba mounts stay on the BOM.
- Awkward: the home run prints "TO IT RACK" beside the rack, over the architect's own "IT RACK" words; no flag moves or hides that label.
- Awkward: the closet spot does not follow a moved plan either, and the lead's rule is never `--at`; the plan had to keep its old offset so the spot stayed true.
- Awkward: J1's section art says "(2) CAT6 Cables (A1) to Patch Panel in IDF" on a one-jack outlet with no IDF.
- Awkward: the riser still names the switch "SW-IT Rack".

## Look 19 fixes (Nov 12, builds c2bee6c5 then e932a70d)

Backup before these: scratchpad `fixbak/look19/Rahway Roosevelt ES/`.

- B03 crop widened left (x 1005): "104C COPY ROOM", "104A RESTROOM", "104B STORAGE" and "STAIR 2" are whole. B02 crop widened right (x 1425): no cut letters; plan moved left so the notes stay clear.
- DO-2-08's bubble stands above the wall on a leader, off its "(E)". DO-2-09 moved onto the Reception face of the wall; its bubble stands in the Reception floor on a leader.
- B04 home runs rerouted (EDC's pick still): the long one leaves 227B by its door, runs the corridor south of the bathroom, turns north past the conference room into the IT office by its door and west to the rack; the Speech room run sits above the CORRIDOR tag, not on its edge. The short DO-2-05 run was deleted; DO-2-05 joins the long one. Ten floor 2 cables now total 601 ft (estimate).
- e932a70d: outlets now take library Typical J4 (one jack), renumbered to J1; its section says "(1) CAT6 Cable (A1) to Patch Panel in IT Rack" and its notes name IT Office 227D. W1 `--file-parts` took; AP mounts are off the BOM.

Machine results: 13 pages, 5 warnings. `job check` fails plans (north arrow) and cables (4 floor 1 rows, no riser path). Tags now passes.

Tool faults in this round:
- Missing: no line weight, colour or dash option for a home run. `pathway add` and `pathway edit` take only --kind, --size, --to, --spacing, --points, --square, --devices; `sheet display` styles the floor plan only. The home runs still print as black hairlines like the architect's lines.
- Awkward: "TO IT RACK" still prints over the architect's words beside the rack.
- Awkward: J4's library note says "in the IDF"; retyped by hand for this job.
- Fixed on e932a70d: `sheet plan --file --crop` with a new `--at` carried the B02 Devices and kept the display.

## v343 round (Nov 12, build 24656241)

Backup before these: scratchpad `fixbak/v343-rahway/Rahway Roosevelt ES/`.

- Key plans: B01, B02, B03 carry the architect's First Floor Key Plan from A3.11RS (`--from-plan 2740,588,2973,795 --width 2.8`, marks Area A and Area B); B04 carries A3.21RS's Second Floor Key Plan (`--from-plan 2740,592,2973,797`, marks Area C). Whole outline, no stray lines.
- B04 home runs print navy and read apart from the architect's lines; "TO IT RACK" is gone where the closet label points. No route clash showed in navy; routes unchanged.
- B01 crop widened right so "108A RESTROOM" is whole (it was cut at the edge). The Device, display and notes followed on their own.
- J1 (library J4) note: the library's own note 2 still reads "patch panel port in the IDF" (`typical show` on a fresh J4 in a test job with a closet named IT Rack). The retyped note naming IT Office 227D stays.

Machine results: 13 pages, 5 warnings. `job check` fails plans (north arrow) and cables (4 floor 1 rows); the rest pass. Pictures: `audit-nov9/bg-nov10/rah-v343-roosevelt-B01.jpg` to `-B04.jpg`.

Tool faults:
- Awkward: `typical new <job> --kind network --from-library J4` then `typical show <job> J4` gives note 2 as "... matching CAT6 patch panel port in the IDF", in a job whose only closet is "IT Rack (IT Office 227D)". If the closet name is meant to fill in only on the printed page, `typical show` does not say so.

## Look 21 fixes (Nov 12, build 24656241)

Backup before these: scratchpad `fixbak/look21/Rahway Roosevelt ES/`.

- B04 home runs redrawn as ten routes, one per Device, each with its own stub onto the shared trunk (the overlapping legs print as one navy line). Stubs stay in the Device's room where they can; DO-2-02's drops through 227C to the corridor corner. Routes are still EDC's pick. New total 587 ft for the ten floor 2 cables (was 601).
- The two arrowheads now stop short of the architect's "IT RACK" word: the south trunk ends just under the rack box, the Speech room run ends at the box's west edge. Lengths run to those ends, about a foot short of the rack spot.
- DO-2-09's bubble moved off the trunk into the Reception floor (`device tag --at 1.6,1.7`).
- Switch ports: DO-2-09 set to port 14; ports 1 to 14 are all used, none skipped.

Machine results: 13 pages, 5 warnings; `job check` fails plans (north arrow) and cables (4 floor 1 rows) only. Picture: `audit-nov9/bg-nov10/rah-look21-roosevelt-B04.jpg`.

Tool fault:
- Awkward: `pathway add ... --devices DO-2-04` on a route that passes DO-2-03 also took DO-2-03, which already had its own route in the same batch; `pathway edit "Rahway Roosevelt ES" B04/1 --devices DO-2-04` put it right. A stub that ends on another route (no closet end) is not a thing the command offers, so each Device needs a whole route to the rack.

## v347 (Nov 12, S/w33 at ddef27be)

Backup before these: scratchpad `fixbak/v347/Rahway Roosevelt ES/`.

- `device set "Rahway Roosevelt ES" DO-1-01 DO-1-02 DO-1-08 WAP-1-01 --cableLength TBD`: the four floor 1 runs have no riser path on any source, so their Cable Schedule rows now print Length TBD with Pathway "Length to be verified in field" (they were blank). The ten floor 2 rows are unchanged.

Machine results: 13 pages, 3 warnings (DO-01-07 existing to remain; the four TBD lengths; the existing wall). `job check` ok, all 11 pass (cables: 14 rows, 4 TBD).

Tool faults: none.
