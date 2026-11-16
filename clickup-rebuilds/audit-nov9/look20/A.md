# Look pass 20, checker A: Alpine Learning Group (job 31) and Manchester HS Phase 3 (job 32) (Nov 12, about 21:38 to 21:50 UTC)

Read-only. No job file, ClickUp item, device or repo touched. Both PDFs had the same checksum when I finished as when I copied them.

Files read:
- `jobs/Alpine Learning Group/Alpine Learning Group.pdf` (21:19, 18 pages, Arch D)
- `jobs/Manchester HS Phase 3/Manchester Regional High School Access Control Phase 3.pdf` (21:36, 16 pages, Arch D)
- Originals: `31-alpine-learning/originals/` (EDC Visio page as PDF, calculator workbook); `32-manchester-phase3/originals/` (Visio file, April 3 PDF, calculator workbook). The Visio file was read two ways: its page XML for the words and quantities, and a LibreOffice print of it for the pictures.
- Machine check run fresh on both (w33 at e932a70d).

How far I looked:
- Every page of both sets at viewing size; every plan Sheet whole and then in crops at 150 dpi beside the same piece of the original at 300 to 400 dpi.
- Every door and reader mark matched to its mark in the original (Alpine 17 readers, 2 closets, intercom, mech area marker; Manchester 22 doors, 6 gateways, 3 existing hubs, 3 closets).
- Legend, riser, diagram, point schedule, cable schedule, wall pages, BOM and door details read as text and compared with the plans and with each calculator's hardware list line by line.
- Not checked: wire colours and terminal names against the makers' guides; cable part numbers; the April 3 Manchester PDF beyond its counts (the builder built the Visio and calculator scope, and those two do agree).

## Verdicts

| Job | Looks | Machine | Final |
|---|---|---|---|
| Alpine Learning Group | WORSE (B02 and B04 backdrops) | pass, all 11 (links 167, text 4.5 pt, counts 22 new and 1 existing, tags 23) | WORSE |
| Manchester HS Phase 3 | WORSE (both plan backdrops) | fail: plans (no north arrow on B01, B02); the other 10 pass (links 155) | WORSE |

Neither is BETTER or EQUAL. Both are held down by the plan pages, and in both the cause starts in the source (raster only), but in both the rebuild's own picture work or bubble placing makes it worse than it need be. Both also carry content faults a buyer or installer would trip on; they are listed below and do not depend on the looks verdict.

## Alpine Learning Group

### Content against the original, door by door

All 14 doors and 17 readers are on the plans, each on the right door and the right side of it, with the right source name and old reader tag:

| Source | Readers | Rebuild | Sheet | Spot | Scope words |
|---|---|---|---|---|---|
| AC-1 | R1 | CR-2-01, IC-2-01 (E) | B04 | right | right |
| AC-2 | R2, R3 | CR-2-02, CR-2-03 | B04 | right | plan note right; point schedule names one reader |
| AC-3 | R4, R5 | CR-2-04, CR-2-05 | B03 | right | same |
| AC-4 | R6 | CR-2-06 | B03 | right | right |
| AC-5 | R7, R8 | CR-2-07, CR-2-08 | B03 | right | HES 1500 right; point schedule names one reader |
| AC-6 | R9 | CR-2-09 | B03 | right | right |
| AC-7 | R10 | CR-2-10 | B03 | right, but see fault 3 | HES 9600 right |
| AC-8 | R11 | CR-2-11 | B03 | right | right |
| AC-9 | R12 | CR-2-12 | B03 | right | right, to IDF-2 |
| AC-10 | R13 | CR-2-13 | B03 | right | right, to IDF-2 |
| AC-11 | R14 | CR-1-01 | B01 | right | right |
| AC-12 | R15 | CR-1-02 | B01 | right | HES 9600 right |
| AC-13 | R16 | CR-1-03 | B02 | right | HES 9600 right |
| AC-14 | R17 | CR-1-04 | B02 | right | maglock right |

IDF-1 and IDF-2 are where the source's red rings are. The mech area marker is at the source's ring. Counts agree across Legend (17 readers, 5 panels, 1 existing intercom), plans, riser, diagram and BOM.

BOM against the calculator:

| Line | Calculator | Set | |
|---|---|---|---|
| AC42 | 5 | 5 | right |
| AD34 | 17 | 17 | right |
| EV3 cards | 1 | 1 | right |
| HES 9600-630 | 3 | 3 | right |
| HES 1500-630 | 1 | 1 | right |
| HESCUT-MTK, 9000 MTK | 1, 3 | 1, 3 | right |
| Door licence LIC-AC-5Y-CAP | 13 | 17 | WRONG (gap log 10). The gap log says it is "noted on G04"; no such note prints on G04 |
| Battery | EDC 12 V 5 Ah x5 | Verkada ACC-BAT-4AH x5 | WRONG (gap log 11) |
| Door cable | none bought | L, L1, L3, L4 with reels to order | B03 note 7 explains; G04 itself does not |

### Faults

High and medium:

1. **B02 is a dirty scan** (job side). The school building sheet prints with speckle over the whole ground and the customer's pen marks ("Horn", "merged", ticks, a struck circle). It is NTS and says so. The walls and the hand-written room numbers do read, and the three marks on it are easy to find, but beside SE-011's plain line plans it reads as a field sketch. Earlier passes brought scans like this to EQUAL by whitening the ground and boxing out pen marks; the same would do here. Picture `img/A-alpine-B02.jpg`, `img/A-alpine-B02-speckle.jpg`.
2. **B04's room names cannot be read** (source limit, job side to soften). The life safety picture is sharp in its walls but every room tag is a smudge at 1/8" ("VESTIBULE 100" is a guess from the shape). The source is no better. The two doors on it are found by the "EXIT #A" and "EXIT #B" marks, which do read, and CR-2-01's bubble sits on top of "EXIT #A". Picture `img/A-alpine-B04-exitA-names.jpg`.
3. **CR-2-10 (AC-7) stands in blank paper on B03** (job side). The source puts R10 on the outside stair landing east of Mech 220. The rebuild's backdrop is cut at the dashed line there, so the landing and stair are gone and the reader and its bubble float off the building. The spot is right; the paper under it is missing. Pictures `img/A-alpine-B03-idf1-CR-2-10.jpg` beside `img/A-alpine-original-idf1.jpg`.
4. **The second reader at three doors is half lost in the schedules** (code side, with job side words). CR-2-03, CR-2-05 and CR-2-08 are on the plans and in the Cable Schedule, but the Point Schedule has one row a door and names one plan tag; its notes for AC-2 and AC-3 say "Replace the outside reader" where the source says outside and inside; G02's "Runs" counts 4 for ACP-2-01 where six reader cables land. In the Cable Schedule CR-2-03 and CR-2-05 land on "ACP-2-01, board A" with no port, and CR-2-08 lands on the same four Door 1 screws as CR-2-07. Their Typical, A3, says "opens no door and drives no lock" and "Egress: None: there is no door", which is wrong for an inside reader on a locked door. Picture `img/A-alpine-G01-point-schedule.jpg`, `img/A-alpine-L02.jpg`.
5. **Question for EDC that the set hides: two readers on one door port.** The source puts three AC42 in IDF-1 for 8 doors and 11 readers. Two would hold 8 doors; three are needed only if each reader takes its own port. The rebuild lands in-and-out pairs on one port and leaves ACP-2-03 with one door. That may be right, but it is EDC's call and the set does not flag it.
6. **Nine Cable Schedule rows have no "To"** (code side). Every EX and LX row for a door with a lock (CR-D-01-02, 01-03, 01-04, 02-01, 02-02, 02-04, 02-06, 02-12) and CR-2-06 show the closet but not the controller, while the reader-only rows beside them do. Sheet note 1 sends the installer to this schedule for the landing. Picture `img/A-alpine-G03-cable-schedule.jpg`.
7. **The existing analog Aiphone is drawn on the network** (code side; gap log 13 in part). C02 hangs it off the LAN on a thick "Physical Network Connection" and counts it among IDF-1's "4 Devices". G03's Intercom Schedule lands it in IDF-1; the source says only that it stays and unlatches the door. Picture `img/A-alpine-C02-intercom-on-LAN.jpg`.
8. **Three panic bar doors are called mortise locks** (job side for the name, code side for the missing Typical; gap log 8). AC-6, AC-8, AC-9: Legend, BOM and L01 say "Electrified Mortise Lock with REX Switch" and add an "Electrified Power Transfer Hinge (by others)" x3 that no source names. The source also says "Internal Reader Only" at these doors; L01 draws the reader on the entry side and says free egress at all times. If the card is on the inside, the detail does not describe the door. EDC to confirm; the rebuild should not state it either way without a note.
9. **Licence and battery lines differ from the estimate** (code side; table above). A buyer reading G04 orders 4 licences too many and the wrong battery.

Low:

10. B04 is titled "Second Floor Plan, Adult Learning Center" and its devices are tagged floor 2, while every room on it is numbered in the 100s. It is level with the Addition's second floor; the title should say so (job side).
11. Riser C01: the line from the floor 2 LX group drops to floor 1 and meets the EX branch, crossing ACP-1-01's line with no dot; it is not plain that CR-2-12 and CR-2-13 land on ACP-1-01. IDF-1's bundle is counted "(6) EX" and so on; IDF-2's has no count. Title "Security Systems Riser" on an access job (code side). Picture `img/A-alpine-C01-riser.jpg`.
12. G02: "Incoming Cables" for IDF-1 leaves out the six EX cables; IDF-2 has no incoming line at all though four LX and two EX land there (code side).
13. H01 is "Typical for" four controllers but shows ACP-1-01's doors only; ACP-2-01 (four A4 doors and two second readers) and ACP-1-02 (the maglock door) have no termination table at the panel (code side).
14. L02, Typical A4: the key says "Electric Lock, existing, reused"; the wiring art under it says "Electric Strike (by others)" (job side).
15. AC-14: REX motion sensor and push button "existing, reused" are on L03 and the BOM; the source names only the maglock. Fail Secure is stated for the four reused locks on AC-1 to AC-4 with no source (job side, low).
16. Key plan on B01 and B02 sets two buildings side by side as if they joined (gap log 17, code side).
17. Legend lists cables D1 and E1 and abbreviation "C Camera"; none is used on a Sheet (code side).

### What keeps it from EQUAL, and from BETTER

- Fewest fixes to EQUAL by eye: clean B02 (white ground, pen marks out); give CR-2-10 its landing back on B03; move CR-2-01's bubble off "EXIT #A" and, if it can be done, type the few room names on B04 that the doors sit by.
- Beyond that, to be BETTER than SE-011 it needs: the second readers carried through the schedules (4, 6), the intercom off the LAN (7), the exit device doors named for what they are (8), and the BOM's licence and battery lines matching the estimate (9). B01 and B03 already stand with SE-011's plan pages: crisp, true 1/8", names whole, notes clear of the plan. The machine check passes.

### Per plan Sheet

- B01 Ground Floor, Addition (p4), 1/8": EQUAL. Crisp, names whole, both readers and the marker right. Half the Sheet is empty paper. `img/A-alpine-B01.jpg`
- B02 First Floor, School Building (p5), NTS: WORSE. Speckle and pen marks. `img/A-alpine-B02.jpg`
- B03 Second Floor, Addition (p6), 1/8": EQUAL but for CR-2-10 in blank paper. `img/A-alpine-B03.jpg`
- B04 Second Floor, Adult Learning Center (p7), 1/8": short. Walls clean, names unreadable. `img/A-alpine-B04.jpg`

## Manchester HS Phase 3

### Content against the original, door by door

All 22 doors, 6 gateways, 3 existing hubs and 3 closets are on the plans at the Visio's own marks (checked in four crops; the pin match is exact). Scope built is the Visio and calculator scope, and those two agree line for line; the April 3 PDF is smaller, as the gap log says.

| Source | Qty | Rebuild | |
|---|---|---|---|
| Lower: wired doors (Door 16, Door 7, Courtyard) | 3 | CR-1-01, 1-02, 1-03, Typical A1 | right; strikes 9500, 9500, 9400 right |
| Lower: AD-400 mortise on PIM-1501-3 (BOE Break, Library Storage, Server Room) | 3 | CR-1-04, 1-05, 1-06 on PIM-1-01 | right |
| Lower: LEB (Maintenance) | 1 | CR-1-07 on GW-1-01 | right |
| Lower: NDEB (TV Studio, T Bathrooms x2) | 3 | CR-1-08, 1-09, 1-10 | right |
| Lower: GWE-4, 5, 6 | 3 | GW-1-01, 1-02, 1-03 | right |
| Upper: wired door (Main Office, AC-W-1) | 1 | CR-2-01, HES 1500 | right |
| Upper: AD-400-993S (Stage Doors) on PIM-1501-1 | 2 | CR-2-02, 2-03 on PIM-2-01 | right |
| Upper: AD-400 mortise (Main Office Bathrooms) on PIM-1501-2 | 2 | CR-2-04, 2-05 on PIM-2-02 | right |
| Upper: NDEB (NDE-1 to NDE-7) | 7 | CR-2-06 to 2-12 | right, old tags carried |
| Upper: GWE-1, 2, 3 | 3 | GW-2-01, 2-02, 2-03 | right |

Counts agree across Legend, plans, diagram and BOM (30 new, 3 existing).

BOM against the calculator:

| Line | Calculator | Set | |
|---|---|---|---|
| AD-400-993S, AD-400-MS, LEBMS, NDEBBD | 2, 5, 1, 10 | 2, 5, 1, 10 | right |
| MC-MT11, MC-GWE | 4, 6 | 4, 6 | right |
| HES 1500, 9500, 9400 | 1, 2, 1 | 1, 2, 1 | right |
| GRI 4460A | 4 | 4 | right |
| MC-MR52-S3B | 3 | 3 | right |
| PC1500BKD | 4 | 4 | right |
| Enclosure | Trove 2 x1, Trove 1 (MC-T1MK1F4SMC) x1 | Trove 2 x2 | WRONG (gap log 7) |
| Controller | MC-MP1501 x2 | MC-MP1502 x2 | WRONG (gap log 5) |
| Battery | 12 V 6 Ah x3 | 12 V 12 Ah x4, maker TBD | WRONG (gap log 8) |
| Licence | none | IPMC-UL x12 "22 Devices" | not in the estimate, and 12 for 22 is not explained (gap log 13) |
| Composite, 18/4 shielded | 800 ft, 1600 ft | 690 ft (reel of 1000), 950 ft (box of 1000) | estimates; the gateway cable order is 600 ft under the estimate |
| Rack, patch panel, switch | none | Existing Rack x2, Panduit CPP24FMWBLY x2, HPE Aruba JL677A x2, all "(by others)" | models that no source names |

### Faults

High and medium:

1. **Both plan backdrops are harder to read than the source picture** (job side, on a poor source). The Visio's picture is small and soft, but its room names can be made out (CLASSROOM, SCIENCE LAB, BOYS, GIRLS, WOMEN, MEN, LOUNGE, MAIN OFFICE, ATTENDANCE). The rebuild's upscale has turned them to black blots ("CLASSROCH", "MCHEN") and the walls to stair-stepped slabs. The crop to the wings at 1/16" is a good call and the marks are easy to find, but the paper under them is not a plan a contractor would call clean. Pictures `img/A-manchester-B02-south.jpg` beside `img/A-manchester-original-upper-south.jpg`; `img/A-manchester-B02-north.jpg` beside `img/A-manchester-original-upper-north.jpg`.
2. **Bubbles cover the room names that say which door is which** (job side). On B02 GW-2-01 covers "GIRLS", CR-2-09 covers "LOUNGE", CR-2-05 covers "MEN" and "WOMEN", CR-2-11 and CR-2-12 cover the two bathroom doors' own tags. Since the Locations are group words ("Faculty Room" three times, "Upstairs T Bathrooms" twice), those names are the only thing on the Sheet that tells one lock from the next.
3. **The BOM buys the wrong head end** (code side; table above). Two Trove 2 kits, two MP1502 and four 12 Ah batteries where the estimate has one Trove 2, one Trove 1, two MP1501 and three 6 Ah. B01 note 9 and B02 note 9 tell the reader what to furnish, but G04, C02 ("MC-MP1502 (2)"), G01's Enclosure and Board Schedules, G02 and H01/H02 all print the wrong part. Seven Sheets against two notes.
4. **H01 draws the two new MR52 on the new controller; the source puts them on the existing LP1502's bus** (code side; gap log 6). B01 note 9 says it right. H01 says "The panel shop builds this backplate" and shows no existing controller. A panel shop working from H01 builds it wrong. Picture `img/A-manchester-H01.jpg`.
5. **Switch and patch panel models that nobody saw** (job side to hide, code side for the default). G02 and G04 name an HPE Aruba CX 6100 JL677A and a Panduit CPP24FMWBLY in two closets marked "Existing conditions, field verify". Same fault as Rahway's switch model in pass 18. Picture `img/A-manchester-G02.jpg`.
6. **The riser leaves out most of the job** (code side; gap log 20). C01 shows 4 wired doors and 6 gateways. The 18 wireless locks, the three existing hubs and the five existing Troves are not on it, and the Library AC Closet is a box with a patch panel and a switch joined to nothing. Picture `img/A-manchester-C01-riser.jpg`.
7. **Two reader runs over Plot's 250 ft limit** (Door 16 at 275 ft, Door 7 at 270 ft). Not a fault of the set: B01 note 12 says so and names the Library closet's free input as the way out. Listed here because it is a finding EDC must answer before issue.
8. **No north arrow and no key plan** on either plan Sheet. The source has no north; the machine check fails on it. Each Sheet is a crop of the school and nothing on the Sheet says which part.

Low:

9. The exit device trim (C3) and the cylindrical lock (C4) are drawn with the mortise lever art (code side; gap log 10). Each detail on L02 fills the top fifth of its column; four fifths of the Sheet is blank. Picture `img/A-manchester-L02.jpg`.
10. G02 is two columns of small tables with the lower two thirds blank, and gives the upper closet a Trove 2's size.
11. Point Schedule names mix the source's words ("Door 16", "BOE Break", "TV Studio") with made tags ("D-1-09", "D-2-02"). Board Schedule calls the gateway controller's load "3 doors" (it is 3 gateways and 7 or 11 locks).
12. D3 prints as "Alarm Bus (Keypad, Expander, Siren Strobe)" on the Legend, Cable Schedule and BOM for the gateway bus (code side; gap log 15).
13. C4's order string on L02 drops the tail "-47267101" that the Visio and the calculator both carry (job side).
14. Parts list clutter: "Door Position Sensor, built into the LE lock ... Part of the lock" x11 (it covers ten NDE locks too) and "AD-400 DPS option" x7 (code side; gap log 18).
15. C02 lists three closets' device counts under a "LAN, 2 Switches" bar.
16. Legend abbreviation "PIM Gateway"; "C Camera" on an access job.

### What keeps it from EQUAL, and from BETTER

- Fewest fixes to EQUAL by eye: rebuild both backdrops from the Visio's picture with its greys kept (a smooth upscale, no hard threshold), then pull each bubble off the room name beside it on a leader. If a cleaner plan of this school exists (job 10's plan is true 1/8" and vector or near it), use that for the wings and this job reaches SE-011's level at once.
- Beyond that it still needs: a key plan or a note that says which wing each crop is; the head end on G04, G01, G02, C02 and H01/H02 matching the estimate (3, 4); the by-others switch and patch panel models off (5); a riser that shows the hubs and the wireless locks (6); north, which only the customer can give.

### Per plan Sheet

- B01 Lower Level (p4), 1/16" approximate: WORSE. Marks right, notes clear and useful, backdrop blotted. `img/A-manchester-B01.jpg`
- B02 Upper Level (p5), 1/16" approximate: WORSE. Same, and the busiest corridor has seven bubbles over its room names. `img/A-manchester-B02.jpg`

## Faults by owner

Job side (the builder can fix in the job):
- Alpine: B02 clean-up; B03 backdrop cut under CR-2-10; CR-2-01 bubble on "EXIT #A"; Point Schedule notes for AC-2, AC-3, AC-5; A3 used for inside readers; exit device doors named mortise locks, with a hinge nobody listed; A4 art says strike; B04 title; a G04 note for the licence count, which the gap log says is there and is not.
- Manchester: backdrop processing on B01 and B02; bubbles over room names; switch and patch panel models hidden or blanked; C4 order string; which wing each Sheet shows.

Code side (Plot):
- Second reader of a door not carried into the Point Schedule, run counts or panel terminations.
- EX and LX rows lose their "To" on doors with a lock.
- An existing analog intercom lands on the LAN in the diagram.
- Licence rule (per reader, not per door; and Manchester's 12 for 22); panel battery cannot be set.
- No MP1501, no Trove 1 pick, no existing controller as bus master, no existing panels or hubs on the riser, wireless locks absent from the riser.
- Lever art on exit trim and cylindrical lock details; D3's name; "3 doors" on a gateway board.
- Riser crossings with no dots; incoming cable counts that skip existing cables; panel "Typical for" showing one panel's doors only.
- Key plan pairs two buildings (Alpine); no key plan for a cropped raster (Manchester).

Facts only the customer or EDC can give:
- Alpine: are in-and-out readers on one port or two; are the inside readers at AC-6, 8, 9 for card-out; is cable in place to AC-5 to AC-8; the existing lock types.
- Manchester: which scope stands; Door 16 and Door 7 run lengths and where they land; north; a better plan.

## Pictures

In `img/`: A-alpine-B01, B02, B03, B04, B02-speckle, B03-idf1-CR-2-10, original-idf1, B04-exitA-names, C01-riser, C02-intercom-on-LAN, G01-point-schedule, G03-cable-schedule, L02; A-manchester-B01, B02, B02-south, original-upper-south, B02-north, original-upper-north, C01-riser, G02, H01, L02, original-lower, original-upper (all .jpg).
