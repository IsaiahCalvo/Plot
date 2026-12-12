# Job 132: Elmwood Park schools paging and phone drops, Gilbert / Gantner / 16th Ave (ClickUp 86ahzxmhb)

- Job: jobs/Elmwood Park Schools/. Built Nov 14 on 85adaf4e (lead branch tip) from four System Surveyor layouts (Gilbert, Gantner 1st and 2nd floor, 16th Ave), three LENS Paging 1.6 calculators and three scope docs. 19 Pages, job check passes.
- Built: B01-B04, one own-site Sheet per plan, `sheet building` per school, `riser sites separate`. Plan = the layout's underlay picture on a same-size page, cropped; `device import --system-surveyor`. Per school an IDF (existing wall/rack, network by others), an existing Nyquist amp (V1) and, at Gilbert and Gantner, an existing LENS-2. 40 Bogen CSD2X2VRU on V2 in Classroom / Hallway zones, 2 RECT37 exterior strobes (X1 blue Gilbert, X2 red Gantner), 22 phone drops (J1 = library J4 one jack, patched to Wiremold surface box + raceway) found from the green triangles by pixel colour. Scale guessed from classroom sizes (layouts have none).
- Calculator compare: speakers 9 / 21 / 10 = 40 match LENSSPKR10; strobes LENSRECT37B 1 (Gilbert) and LENSRECT37R 1 (Gantner) match. Phone drops are scope-only (5 / 5+6 / 6 by the plans).

1. FIXED (218a4540: the import counts old tags per Sheet, so each school's SPK-001 places on its own Sheet; a second import onto the same Sheet still skips). GAP `device import --system-surveyor` skips a marker whose tag is already an old tag anywhere on the job, so the second school's SPK-001..009 were skipped ("already on the job"). Prefixing the first import's old tags did not fully help: the import compares the bare tag, so it re-placed four Gantner 2nd-floor speakers a second time (duplicates, deleted by hand). Old tags should count per Sheet (or per source PDF).
2. FIXED (ece55dc1: zones of the same name on two own-site Sheets are two zones, each on its own amp). GAP The speaker loop joins speakers of three own-site schools when their zone names match ("Classroom"): Issue asked for home runs to another school's speakers on each plan. Zones should stay inside a building / site. Worked round with school-named zones (Gilbert Classroom, ...).
3. FIXED (ece55dc1: an own-site Sheet's building follows its site; its closets take that building; the riser keeps own-site buildings apart by itself). GAP Own-site Sheets do not keep closets apart: `closet add --backbone existing` at the 2nd and 3rd school still drew backbones to the first school's IDF, and every Device homed to the first school's IDF until `sheet building` per Sheet plus `riser sites separate`. An own-site Sheet should imply its own building / site.
4. GAP Add-on speakers that extend from the nearest existing speaker: Plot loops 6 new runs from the IDFs (2,400 ft, 3 boxes); the real work is short extensions from the old wing's zone lines. No way to start a loop at an existing speaker or a point on the plan.
5. GAP "Paging (must fix): Tie LENS into paging" when the LENS controller and the amp are both existing (the tie is already there; the scope adds speakers to the system in place). Should be a note, or nothing, when both ends are existing.
6. GAP No red LENS strobe: the library X strobe is blue only (LENSRECT37B); EDC's calculators pick red or blue per school. Made X2 from a spec copy; the copy lost its cable rule and default cable ("No label", "Cable is TBD") until `typical edit --cable-rule --default-cable`.
7. NOTE Library J1 is a two-jack outlet with flush box / mud ring by others; EDC's phone drops are one jack on a surface box with Wiremold. Used J4 and patched keys 3-4. A surface-mount wall outlet preset would fit EDC's usual key.
8. NOTE Scope terminates the phone drops on a rack-mounted patch panel in the IDF; Plot buys none with network by others. Left (likely the owner's panel).
9. NOTE The import's old tags print nowhere, fine; tags renumber per floor across schools (SPK-1-xx shared by three schools).

## Re-check Nov 15 on lead d635e3f9 (scratch copy)
- Speaker loop across schools FIXED: with the school prefixes taken off the zone names ("Classroom", "Hallway" at all three schools), the BOM still shows 6 loops through 40 speakers, 2,400 ft, the same as with school-named zones.
- Own-site closets: NOT shown fixed on this job. Blank Sheet buildings with `riser sites separate` home all 69 Devices to Gilbert IDF. The closets keep the buildings I typed, so this may be my hand setup rather than the rule; a fresh own-site job would show it better.

## Fixes on abf68504 (lead thread)
- Own-site closets FIXED for the hand setup too: an own-site Sheet whose building is blank takes the building of the closets spotted on it, so with closets typed Gilbert / Gantner / 16th Ave and blank Sheets each school's Devices home to their own IDF (fresh three-school test job). Needs each IDF spotted on its school's Sheet (`closet spot`).

## Confirmed Nov 15 on lead abf68504 (rebuild thread)
- Confirmed on the scratch copy: with blank Sheet buildings, each school homes to its own IDF.
- 5 FIXED (1d5dd27a): no "Tie LENS into paging" finding when the LENS head end and every amplifier are existing.
- 6 FIXED: `spec from` writes the Typical's cable label rule and default cable, and `typical new --wiring` takes them. A strobe row patched red (`typical edit X6 --patch '{"parts":[{"key":1,"description":"LED Strobe, Red, with Bezel","partNumber":"LENSRECT37R"}]}'`) prints "(Tomar RECT-37, Red)" on the drawing, LENSRECT37R in the LENS schedule's EDC Part, and draws no drawn-part warning. Still no shipped red library Typical.

## Lead thread, Nov 15
- 4 FIXED (78c3363b): draw the old wing's speakers that end each zone line (`device add --block SPK --zone <zone>` at the spot, then `device status <job> <tag> existing`). New speakers on that zone then loop from the existing speaker nearest them ("To SPK-x" on the Cable Schedule), with no new run from the IDF; the existing speakers buy nothing. One drawn existing speaker per zone at the line's nearest end is enough.
