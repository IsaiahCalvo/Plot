# Alpine Learning Center, Verkada access control update (ClickUp 86adv4rff): gaps found rebuilding in Plot

Job: /mnt/project-files/clickup-rebuilds/jobs/Alpine Learning Group/ (issued "Alpine Learning Group.pdf", 18 pages, Arch D). Originals: ../31-alpine-learning/originals/ (alpine-learning-center.pdf = EDC Visio design, one 34 x 22 in page, "Verkada Physical Security Updates 2025", Updated 12-10-2025 REV A; ac-calc.xlsx = EDC AC labor calculator and hardware BOM). Backdrops and scripts: ../31-alpine-learning/work/.
Status key: OPEN, WORKAROUND, NOTE. Built Nov 12 on CLI w33.

Why this job is number 31: the task named for it, Immaculate Conception School Paging (86acumvyu), has no usable drawing. Its one attachment (kept in ../31-immaculate-conception/originals/ics-floor-plans.pdf) is five raster floor plans about 800 x 450 px with no device marks, no scale and no scope; the task's only words are a sales note that Bogen speakers are to be added. Nothing to place a Device from. Alpine was picked from the same list: a complete EDC design with marks, scope and BOM.

What the job is: replace the Mercury panels in two closets with five Verkada AC42 controllers and put AD34 readers on 14 doors (17 readers). IDF-1 (Tel/IT room, second floor of the addition): doors AC-1 to AC-8, three AC42. IDF-2 (room 143 of the school building): doors AC-9 to AC-14, two AC42. Four doors get new strikes (one HES 1500, three HES 9600); two elevator readers; one existing Aiphone.

## Sources and how the plans were made
- The Visio page holds three raster plans and an aerial: Dahn & Krieger LV.01 (ground and second floor of the addition, printed "SCALE: 1/8" = 1'-0""), Perkins Eastman LS-002 (Adult Learning Center life safety plan) and a hand-marked scan of the school building's first floor. No vector plan exists for this job.
- Reader spots are exact: the Visio PDF's reader icons are vector, so each of the 17 spots, both closets, the intercom and the mech-area note were read off as page points and carried through each picture's transform (work/pts.py, work/place.py).
- LV.01 scale: 6.548 px a foot, checked by a 3 ft door leaf and the sheet's 1.4 aspect. So B01 and B03 are true 1/8".
- LS-002 has no printed scale on the piece the Visio shows. The Visio lays it over LV.01 lined up wall to wall; I kept that line-up (7.05 px a foot against LV's 6.548) and built one composite second-floor picture. B04 prints 1/8" on that footing. EDC's pick: marked in the Sheet notes.
- The school building sketch has no scale. Working scale from the two skylight bays that also show on LV.01 (36.96 ft apart). B02 is marked NTS and its note says so.
- The pictures were upscaled 3x and sharpened so the print reads; they are still raster.

## Choices (EDC's picks, not from the source)
- Tags: CR-f-nn by floor, with the source's AC-n as the door name on every row. IDF-1 and IDF-2 keep the source's names.
- Which AC42 takes which door: ACP-2-01 AC-1 to 4, ACP-2-02 AC-5 to 7, ACP-2-03 AC-8, ACP-1-01 AC-9 to 12, ACP-1-02 AC-13 and 14. The source gives only the count per closet.
- Typicals: A1 (lock with REX, for the exit-device doors AC-6, 8, 9), A2 (electric strike, AC-5 HES 1500-630, AC-7/12/13 HES 9600-630), A3 (reader only: second readers and both elevator readers), A4 (job-made: reader replacement, existing lock and door contact reused: AC-1 to 4), B1 (maglock, AC-14, parts marked existing).
- Which door gets which strike: the calc buys one HES 1500 and three HES 9600 and the page's callouts name the doors; the 1500 went to the one recessed opening the callout names.
- Cable lengths: none are in the source. Existing reused cable (EX) on AC-1 to 4, 13, 14 carries no bought length. The four composite runs EDC pulled earlier from IDF-2 (LX) are typed estimates along the plan path through the skylight-bay match: 115, 135, 130, 210 ft. New door cable on AC-5 to 8 is Plot's estimate, 40 to 75 ft. All marked "verify". The calc buys no door cable at all (labor line: reuse wiring); B03 note 7 says so.
- Revision 0 dated 11/12/26, status "For Review", basis "EDC design Rev A, 12-10-2025". Job number blank (ClickUp gives none).

## Gaps and faults in Plot

### Broken
1. OPEN Panels ignore a Device's closet. AC-9 and AC-10 are on the second floor but wire to IDF-2 on the first (`device set --closet IDF-2`). The cable schedule followed; the panels did not: both doors landed on IDF-1's controllers. Expected: a door lands on a panel in the closet its cable goes to. WORKAROUND: `panel assign --pairs`.
2. OPEN `closet add` for the second IDF invents a CAT6 backbone to the first (24 ft) though the two sit in different buildings on Sheets with no shared scale. Expected: no backbone until asked, or a blank length. WORKAROUND: `riser backbone remove`.
3. OPEN A cable that crosses to a closet on another Sheet gets a made-up length (90 or 160 ft, "backbone to IDF-2") or prints blank with a warning. There is no "length not known, field verify" state, so the choice is a guess or a warning. WORKAROUND: typed `--cableLength` from the plan path.
4. OPEN Removing the intercom Typical dropped Sheets H03 and I01 and moved the access point schedule onto G01 without a word in the reply's changes. Expected: the reply lists Sheets that go.
5. OPEN `device set --typical none` is refused ("Typical NONE is not in this Project") though `--closet none` works. `--typical ""` does it.

### Missing
6. OPEN No "existing, reused" state for a part. A reused lock, door contact or REX can only be marked by others, and prints "(by others)". On an upgrade job most door hardware is existing and EDC still lands it. Expected: a third state, printed "(existing, reuse)", kept off the BOM.
7. OPEN No Typical for a reader swap on a door whose lock, contact and cable stay. Built A4 in the job from the library strike door (`spec from`, edit, `typical new --wiring`). This is EDC's most common Verkada upgrade.
8. OPEN No electrified exit device Typical. Used the electrified lock door with the lock model typed.
9. OPEN No elevator call reader detail. A13 (reader only) prints "No lock"; the AC42 relay in the call-button circuit is in a Sheet note only.
10. OPEN Licenses count per reader Device: 17. EDC buys 13 (LIC-AC-5Y-CAP): the in and out readers of one door are one door, and the calc counts as it does. Expected: one licence per door, with second readers free. Left as Plot counts, noted on G04.
11. OPEN The AC42 battery is fixed at Verkada ACC-BAT-4AH. EDC buys its own 12 V 5 Ah (calc: x5). No way to change the panel's battery part; a `bom add` line doubles it.
12. OPEN A PNG plan cannot take `--printed`. The source prints 1/8" but the picture's px-per-foot has to be worked out and fed through `sheet scale --from --to --length`.
13. OPEN An existing intercom (status existing) still took Typical A9 (a Verkada TD53), added its detail Sheets and changed the Systems Description to "Access Control and Intercom". Expected: an existing Device by others adds no detail and no system.
14. NOTE Raster-only source: no room names as text, so Locations were typed from the pictures; the plan cannot beat a CAD set by eye. Plot has no clean-up for a scan beyond tone and opacity.

### Awkward
15. OPEN The AL600ULACM lock supply showed for the A1 doors, then went once the lock rows were marked by others. The rule is not shown anywhere; a user cannot tell why a supply came or went.
16. OPEN The riser is titled "Security Systems Riser" on an access-only job.
17. OPEN The key plan sets B01 and B02 side by side by Sheet order. They are two buildings; B03 and B04 (two halves of one floor) pair right. No way to say which Sheets share a key plan.
18. OPEN One picture over two Sheets is five steps (plan, resize-plan, move-plan, crop, same again). `matchline add` on the second Sheet is refused because the first made the pair; the refusal reads as an error.
19. OPEN `typical new --from-library A8` is refused when the job already holds that library Typical under another code; a job variant needs the spec round trip.
20. OPEN Existing reused cables (EX) still take an estimated length on the Cable Schedule unless each is cleared by hand.

## What the original shows that the rebuild does not
- The aerial photo with "NEW ADDON" and the customer's logo.
- Red callout text beside each door on the plan (the rebuild carries the same words in Sheet notes and the Access Control Point Schedule).
- EDC's Visio legend symbols; the rebuild uses Plot's.
- The calc's unpriced option lines (TD33 intercom, angle mount, iPad): no quantity given, so not on the BOM.
- All four plans on one page. The rebuild has four plan Sheets, three at 1/8".

What the rebuild adds: riser, controller wiring by port, door details for each door type, cable and patching schedules, wall layouts for both closets, BOM, drawing list.

## Result
18 pages, 0 issue warnings. `job check`: ok, all 11 checks pass (links 167, text height min 4.5 pt, cables 24 rows, tags 23 Devices). `plot check` passes. Every plan Sheet looked at beside the original.
Left open: cable lengths are estimates (the source has none); the door-to-controller split and the B02 scale are EDC's picks; licences print 17 against the calc's 13.

## Nov 12 look pass 20 fixes (job side; CLI w33 at 24656241)
Backup of the job file before this pass: scratchpad fixbak/look20/. Pictures: audit-nov9/bg-nov10/l20-alpine-*.jpg.
1. B02 backdrop cleaned. work/clean_b02.py takes the school sketch (work/sk.png, the source picture turned upright and cropped as before), whitens the ground, drops every speck under 14 px that touches nothing, takes out 103 pen ticks and stray marks picked by number on a numbered print, the "Horn" note, the name and "merged" beside 103, the X scribble south of corridor 110 and the tail of the struck circle. Walls, printed fixtures, dashed lines and the handwritten room numbers (100 to 147, 113a, Class 1, Class 2, Corridor 110) stay. Left as they are, since they are drawn across printed lines: the struck circle over the grate at the south west corner (only its long straight runs are kept, so a rounded trace of the circle still shows), the scribbles in the row of stalls south of 142, a crescent beside 142. Old picture kept as work/b03-before-look20.png. Same size, same box: no Device moved.
2. B03 and B04 backdrop (one picture, work/b02.png) rebuilt with the LV.01 part cut 64 px further east (work/mkplans_look20.py, `comp(lv, raw, 1900)`): the outside stair landing and stair east of Mech 220 are back under CR-2-10. The first build is reproduced exactly by the same script with 1836. The ramp lines east of the stair run off the source picture's edge. CR-2-10's bubble moved up off the landing. Old picture kept as work/b02-before-look20.png.
3. B04: CR-2-01's bubble moved off "EXIT #A" (leader to the east). Six names typed as Text over white boxes cut to the old smudge only: VESTIBULE, LOBBY, WAITING AREA, ADMIN OFFICE, COAT CLOSET, CORRIDOR (by Exit B). Not typed, since the source picture does not let us read them for sure: every room number, the second line under VESTIBULE and under CORRIDOR, and every other room name on the Sheet. Title is now "First Floor Plan, Adult Learning Center": LS-002 names no floor and numbers its rooms in the 100s. A Sheet note says the floor is level with the Addition's second floor and why the Devices carry floor 2 tags (they were not renamed), and a second note says which names were typed.
   Finding, not changed: LS-002's own title block reads "SCALE: 3/32" = 1'-0"" while B04 prints 1/8" on the Visio's line-up with LV.01 (see Sources above). EDC to pick.
4. Point Schedule notes: AC-2, AC-3 and AC-5 now say outside and inside readers with both old tags (the note is the first Device's description: CR-2-02, CR-2-04, CR-2-07).
5. Inside readers CR-2-03, CR-2-05, CR-2-08 moved from A3 to a new Typical A5, "Verkada Second Card Reader, Inside of a Door with a Reader on Each Side" (A3's wiring, reader drawn on the secured side). Its notes send the reader to the door's own Typical for the lock and say the source does not tell whether the two readers share a port (EDC to confirm). A3 keeps the two elevator readers. Cable Schedule: three rows change Typical A3 to A5, nothing else (32 rows, 2,160 ft before and after).
6. A1 (AC-6, AC-8, AC-9) is now "Verkada Door, Inside Reader, Electrified Exit Device (Panic Bar)": the lock part is the exit device (by others), the power transfer hinge is gone from the art, the key, the Legend and the BOM, and the reader is drawn on the secured side (one elevation, Exit side). Ingress and egress words quote the source ("Internal Reader Only", wired into the exit device) and ask EDC to confirm how the door works from each side. The REX leads stay drawn, worded "where the exit device has a request-to-exit switch; field verify": no source lists a REX or a door contact at these doors. The three Devices' lockModel words were cleared (they printed in the BOM's Part Number cell).
7. A4: the art's lock part now reads "Electric Lock, Existing (by others)" with a "Lock" coil, and the contact "Door Contact, Existing", so art and key agree.
8. G04: a Text under the table says the list counts one licence a reader (17) and the estimate buys 13 LIC-AC-5Y-CAP; order the 13 unless EDC says otherwise. Gap 10 stays open (no way to set the licence count).
Result: 18 pages, 0 issue warnings, `job check` ok, all 11 pass (links 171). `plot check` passes.

Tool faults met in this pass
19. OPEN `shape text --center ... --font arial` with a two-line text is refused ("One line of Text can turn or take a typeface. Give each line its own box"), though the help says a name of several lines is centered line by line. Each line typed as its own Text.
20. OPEN `typical wiring --file-notes` on a job Typical put the spec's Ingress, Egress and Fire Alarm paragraphs into the notes list as well as leaving the operation fields to be set by hand, so the detail printed them twice (same family as Manchester gap 3). WORKAROUND: no --file-notes, then `typical edit --ingress --egress --fireAlarm --note ...`.
21. NOTE `typical edit --note` given several times replaces the whole notes list; the help does not say so.
22. OPEN A schedule Sheet has no notes (`sheet notes G04 --list` gives frame null), so a BOM remark has to be a loose Text placed by eye under the table; it will not follow the table if rows are added.
23. OPEN No licence count or licence rule can be set (gap 10): the BOM still buys 17.
24. NOTE `device tag --at` words its offset as "Sheet inches"; it counts Viewport inches (1.96 moved the bubble 1.80 in on the paper).

## Nov 12 look pass 23 fixes (job side; CLI w33 at 24656241)
Backup of the job file before this pass: scratchpad fixbak/look23/. Pictures: audit-nov9/bg-nov10/l23-alpine-*.jpg.
1. B04: every room tag that cannot be read is whited out in the backdrop picture itself (work/untag_look23.py on work/b02-before-look23.png gives work/b02.png: 50 tight boxes, each over one tag's name lines, number box and SQ FT line). This is our change, not the source: the scan shows a tag in each room and none of them reads. Kept: walls, doors, EXIT #A and #B, the three capacity tags, the four TD notes, travel paths, FEC marks. The six typed names stay (the old smudge under each is now gone from the picture too, so the second line and the strike under VESTIBULE are gone). Small losses where a tag sat on linework: two dots of the dotted travel path by Exit B, part of the dashed turning circle in the toilet core, a few pixels at the tip of three closet door swings, and in the two staff toilet rooms the room outline under the number box was drawn back by the script. Sheet note 8 now says the unreadable room tags were removed by Eastern DataComm and room names and numbers are to be field verified. Same picture size, box and crop on B03 and B04: no Device moved (`device list` the same before and after). B03's own part of the picture (below the match line) is untouched.
2. B04: CR-2-03's symbol moved 0.13 in up off Exit B's capacity tag (`device symbol --by=0,-0.13`); its true spot keeps its dot.
3. B02: the two ACP symbols moved 0.48 in down off the handwritten "143" (`device symbol --by=0,0.48`); each keeps a dot and a short leader at its true spot. The pen crescent and tick under "142" are whited out (two boxes added to work/clean_b02.py; old picture work/b03-before-look23.png). The stall row south of 142 was looked at again and left: it is printed plan (stall doors and fixtures, drawn in the wall weight and joined to the walls), not pen.
Cable Schedule: every row the same before and after (32 rows).
Result: 18 pages, 0 issue warnings, `job check` ok, all 11 pass.

Tool faults met in this pass
25. NOTE A Device symbol moved with `device symbol --by` leaves a dot and leader at the true spot, which is right, but in a small closet the dot, the leader, the closet marker's arrow and the symbol now crowd one another (B02, IDF-2); there is no way to say "this spot is nominal, move the Device and keep its cable length".
26. NOTE Room tags can only be hidden by wipeout Shapes or by editing the picture; a wipeout Shape cannot follow a tilted tag or spare a wall under it, so the picture was edited.

## v347 (Nov 12, S/w33 at ddef27be)
Backup: scratchpad fixbak/v347/Alpine Learning Group/. Nothing in the job needed changing; re-issued on the new build.
- Backbones: `riser show` lists none between IDF-1 and IDF-2 (the invented one was removed in an earlier pass and has not come back).
- Reused and typed rows: all eight EX rows and four LX rows carry a "To" (their ACP and board). EX rows print "Existing cable: not measured" and no length.
- Second readers CR-2-03, CR-2-05, CR-2-08: each has its own Cable Schedule row with a "To", but on the panel each still shares its door's port (`panel show ACP-2-01`: AC-2 on port 2 holds CR-2-02 and CR-2-03; AC-3 on port 3 holds CR-2-04 and CR-2-05; ACP-2-02 AC-5 on port 1 holds CR-2-07 and CR-2-08). Left so: the source does not say whether the two readers of a door share a port (EDC to confirm), and all four ports of ACP-2-01 are taken by doors.
Result: 18 pages, 0 warnings, `job check` ok, all 11 pass.

Tool faults
27. NOTE `closet edit <job> IDF-2 --backbone none` is refused ("plot closet edit takes no --backbone"); only `closet add` takes it. On a closet that already exists the way is still `riser backbone remove`.
28. NOTE `job check` counts 24 cable rows where the Cable Schedule prints 32 (the eight EX rows are not counted); the reply does not say why.
