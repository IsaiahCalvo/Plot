# Look pass 26, checker A: jobs 35 (Clifton access control) and 36 (Rutgers Prep LENS-IP)

Read-only. Machine check run fresh on S/w33 at 411650b0. Nothing changed; both set PDFs have the same md5 at the end as at the start (job 35 a0c9f8c4..., job 36 1de12889...).

## Verdict

| Job | Sheet | Look beside SE-011 | Machine | Final |
|---|---|---|---|---|
| 35 Clifton Blue Academy Access Control (14 pages) | B01 First Floor | BETTER, narrowly | fails `counts` only (desk station, known) | |
| | B02 Second Floor | EQUAL | | |
| | **job** | EQUAL or better on both | 10 of 11 | **EQUAL** (BETTER the day `counts` passes) |
| 36 Rutgers Prep LENS-IP (9 pages) | B01 Upper and Middle School Level 01 | EQUAL | 11 of 11 | |
| | B02 Lower School Level 01 | BETTER | | |
| | B03 Upper School Level 02 | EQUAL | | |
| | **job** | EQUAL or better on all three | pass | **BETTER** |

No Sheet is WORSE. Job 35 is held at EQUAL only by the known `counts` fail; the drawings themselves need nothing more to pass by eye.

## Machine check

- Job 35: ok false. `counts` fails: 10 on plans, 11 counted, DS-1-01 counted and not on a plan (known). Links 78, cable rows 15, tags 10; all other checks pass.
- Job 36: ok true, 11 of 11. Links 94, cable rows 11 (3 TBD lengths, known), counts 13 of 13, tags 13.

## Job 35: content against the access layout and the calculator

Spots, Device by Device (source legend: 2 double doors with maglock, REX and intercom end point; 5 single doors with a position switch; IDS panel, expansion module, keypad; 1 master station).

| Source | Set | Spot |
|---|---|---|
| 2DR-001 + ICEP-001, west Entrance 134 S.F. | IC-1-01 | Right door. The symbol sits in the middle of the door opening; the source draws the TD33 on the wall east of the door, by the Bathroom, about 4 ft away |
| 2DR-002 + ICEP-002, south-east Entrance 143 S.F. | IC-1-02 | Right door. Same: symbol in the opening, source icon on the wall west of the door |
| 1DR-001, lobby south door | DPC-1-01 | Right |
| 1DR-002, east door by the elevator | DPC-1-02 | Right |
| 1DR-003, 1DR-004, north-east pair | DPC-1-03, DPC-1-04 | Right |
| 1DR-005, second floor walkway door | DPC-2-01 | Right |
| IDXM-001, by the elevator | WH-1-01 | Right |
| IDP-001, IDKP-001, lobby by the office wall | BP-1-01, KP-1-01 | Right |
| ICMS-001, parked off the plan | DS-1-01, not placed | Known |

Counts: 2 intercoms, 5 door sensors, 1 panel, 1 hub, 1 keypad, 1 desk station. All equal the source.

BOM against the estimate: equal line for line on every Verkada, Schlage, SDC and Altronix part (TD33-HW 2, ACC-INT-ANGLE-4 2, BP32-HW-NA 1, WH52-HW 1, BK22 1, QC11-W-HW 5, LIC-TD-3Y-CAP 2, LIC-TX-3Y-CAP 1, ACCX-TBL-3 1, ACCX-TBL-STD-1 1, ACC-EV3-1 1, M420P 2, 623-RD-EX-SF626 2, SCAN 2B 2, 4460A 2, AL175ULX 1). Differences that are new here:

1. Tablet stand prints as "Apple iPad Stand", maker Apple. The estimate calls ACCX-TBL-STD-1 a Verkada part ("Stouchi Tablet Stand"). Wrong maker and name on the BOM.
2. Cable lines do not follow the estimate. The estimate buys 3 lots of EDC18/4PLSh at 50 ft and one 1,000 ft box of Cat6 (GENGS6PL-WH); the set lists cable types E1, E2, L2, L3, L4 and 300 ft of Cat6 for 5 runs (213 ft measured). The calculator counts 3 Cat6 controller runs, the set draws 5 (both intercoms, panel, keypad, hub). The 5 are right for the gear; the estimate is short two runs. One note line on the BOM would settle it.
3. "Junction Box (by others)" x 2 is on the BOM and not on the estimate. Harmless, since it says by others.

Which panel: the two intercoms, the panel, the keypad and the hub each home run to the MDF switch; lock power and lock cables land on the Altronix supply in the MDF; REX and door contact land on the intercom at the door (10 ft). This matches the calculator. On the riser, WH-1-01 is called "Wireless Hub with PIM" and BP-1-01 is drawn inside the MDF box, while the plan puts it in the lobby (the builder lists this already).

## Job 35: looks

**B01 First Floor (3/16"): BETTER, narrowly.** Firm grey vector plan with every room name readable, navy home runs to an MDF mark, tag bubbles on leaders clear of the walls, nine notes that say what is EDC's pick, north and bar scale. SE-011 has none of the runs, closet mark or notes. Lacks, none of them enough to drop it:

1. The trunk from WH-1-01 down to IC-1-02 runs straight through the words "ENTRANCE 143 S.F." and "FIRST FLOOR 3,479 S.F." (picture A-clfac-B01-southeast). Moving that leg about 3 ft east clears both.
2. DPC-1-02's bubble hangs far out to the east on a long leader, outside the dimension string, when there is room right beside the door.
3. The two IC symbols sit in the door openings, not on the wall where the source draws the TD33 (see the table).
4. The plan fills about half the Sheet; the scale cannot go larger on Arch D, so the left third is empty.

**B02 Second Floor (1/4"): EQUAL.** Whole floor, one wireless sensor, clean, with note that it takes no cable. The DPC-2-01 bubble sits tight against the "EXST'G. WALKWAY TO REMAIN" text. A one-Device Sheet gives nothing to rise above SE-011 with.

## Job 36: content against design sheet MAP-3

The map draws 6 indoor and 5 outdoor strobes, L-IP-B and L-IP-EXP; its scope box says 7 indoor and 3 outdoor. The set follows the drawn map and says so (note 8 on B01). That is the right call; EDC should confirm the count with the customer.

| MAP-3 | Set | Spot |
|---|---|---|
| Indoor 1 | ST-I-1-05, Barn 399 (Lower School) | Right |
| Indoor 2 | ST-I-2-01, Upper School Level 02 corridor | Right |
| Indoor 3 | ST-I-1-01, Baldwin Hall | Right |
| Indoor 4 | ST-I-1-02, link north of the Library | Right |
| Indoor 5 | ST-I-1-03, Senior Lounge | Right |
| Indoor 6 | ST-I-1-04, Upper School west wing corridor | Right |
| Outdoor 1 | ST-E-1-04, west of Barn Annex | Right |
| Outdoor 2 | ST-E-1-01, Middle School east wall by the Lobby | Right |
| Outdoor 3 | ST-E-1-05, Lower School east wall by Office 308 | Right |
| Outdoor 4 | ST-E-1-02, west of Sophomore Lounge | Right |
| Outdoor 5 | ST-E-1-03, south of Senior Lounge | Right |
| L-IP-B | LENS-1-01, by Senior Lounge | Right |
| L-IP-EXP | EXP-1-01, Lower School IDF | Right |

All 13 at the map's spots. BOM against the design sheet: 1 LENS-IP head end, 1 LENSEXP-2, 11 LENSRECT37B, 11 runs of 18/2 (8 measured, 813 ft). Equal.

Which panel (EDC's pick; the design sheet does not say, and the notes say so): LENS-1-01 takes six (ST-I-1-02, -03, -04, ST-I-2-01, ST-E-1-02, -03); EXP-1-01 takes five (ST-E-1-04, -05, ST-I-1-05 and the two Middle School strobes). Two things on G01:

1. The Cable Schedule lands all six base strobes on "Strobe output 1" and "Strobe output 2", three on each. The base panel's own outputs are not named one per strobe as the expansion's are (ACM8 outputs 1 to 5).
2. The LENS Device Schedule prints load "4 of 10" for the expansion although five strobes land on it. If "4" is amps (5 x 0.79 = 3.95 A) the column needs its unit; if it is a count it is wrong.

## Job 36: looks

**B01 Upper and Middle School Level 01 (1" = 20'): EQUAL.** Both buildings whole, Lower School outline cut and marked "LOWER SCHOOL (SEE B02)", key plan, navy runs, eight strobes and the head end tagged, a plain navy callout for the two Middle School runs that go to the other building. It beats SE-011 on runs, key plan and notes, and gives it back in two places:

1. At the head end the "TO LENS-1-01" label, three arrowheads, the ST-I-1-03 leader and the panel symbol pile over "SENIOR LOUNGE"; the room name is half hidden (picture A-rut-B01-headend).
2. The run to ST-I-1-02 crosses the words "SOPHMORE LOUNGE".
3. Room tags are very small at 1" = 20'. This is the scale's cost and SE-011 at 1/16" shares it, so it does not count against.

Clear 1 and 2 and this Sheet is BETTER.

**B02 Lower School Level 01 (3/32"): BETTER.** Whole wing turned as the architect draws it, three runs gathered along the corridor to EXP-1-01, key plan with the wing hatched, north, seven notes. Every room name is clear of the runs. Small things only: ST-I-1-05's run drops straight down the Barn and out through its wall with no door shown (the note says routes are to be field verified); the EXP-1-01 bubble's leader crosses the LS Steam wall.

**B03 Upper School Level 02 (1/8"): EQUAL.** One strobe, a callout for the run down to LENS-1-01, clean. No key plan on this Sheet though B01 and B02 have one. One Device gives no room to rise.

## Faults by owner

Job side (builder can fix in the job):
- Clifton B01: move the trunk leg off "ENTRANCE 143 S.F." and "FIRST FLOOR 3,479 S.F."; pull the DPC-1-02 bubble in; set IC-1-01 and IC-1-02 on the wall beside the door as the source draws them.
- Clifton BOM: tablet stand maker and name; one note on the Cat6 count against the estimate.
- Rutgers B01: clear "SENIOR LOUNGE" (move the "TO LENS-1-01" label and the ST-I-1-03 bubble) and reroute the ST-I-1-02 leg off "SOPHMORE LOUNGE".
- Rutgers B03: add the key plan.

Code side (Plot):
- A way to say "location by owner" so a Device with no spot in the source does not fail `counts` (job 35's only machine fail, known).
- Cable Schedule: a LENS-IP base panel's strobes share two output names; each strobe should land on its own output.
- LENS Device Schedule: load column has no unit and reads as a count that is one short.
- Riser draws a Device inside the closet box when the plan has it in another room; hub label "with PIM" (builder already lists these).

Customer / EDC:
- Rutgers: MAP-3 scope box (7 indoor, 3 outdoor) against its own drawing (6 and 5).
- Clifton: the estimate carries 3 Cat6 runs where the gear needs 5.

## Fewest fixes to BETTER

- Job 35: one thing, and it is the known one. Either EDC gives the desk station a spot or Plot gets a "location by owner" state. The looks are already there. The B01 trunk move is worth doing but is not needed for the verdict.
- Job 36: nothing. It is BETTER now. Clearing "SENIOR LOUNGE" on B01 would lift that Sheet from EQUAL to BETTER.

## Pictures (look26/img/)

- A-clfac-B01.jpg, A-clfac-B02.jpg: the two plans whole
- A-clfac-B01-mid.jpg: lobby, MDF mark, panel and keypad
- A-clfac-B01-southeast.jpg: trunk through the room names, IC-1-02 at the door
- A-clfac-back.jpg: back pages montage
- A-clfac-orig-first.jpg, A-clfac-orig-second.jpg: EDC's access layout, both floors
- A-rut-B01.jpg, A-rut-B02.jpg, A-rut-B03.jpg: the three plans whole
- A-rut-B01-headend.jpg: the crowd over Senior Lounge
- A-rut-B01-middle.jpg: Middle School strobes and the callout
- A-rut-B02-idf.jpg: runs arriving at EXP-1-01
- A-rut-orig-MAP3.jpg: the customer's MAP-3
