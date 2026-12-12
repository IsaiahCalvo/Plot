# Mountainside schools alarm (ClickUp 86agrafx8, spare taken for #17): gaps found while rebuilding in Plot

#17 Curious Children (86a8u3u6v) had no attachments (SOW text only), so this thread took the spare Mountain Side Verkada Alarm.
Originals: ../17-mountainside/originals/ (diagram.pdf: 2 pages, Beechwood and Deerfield schools, raster plans + vector symbols; df-alarms.xlsx, bw-alarms.xlsx: EDC labor calcs, BOMs empty).
Job: ../jobs/Mountainside Schools. Scripts: ../17-mountainside/work/ (extract.py reads the symbols, build.py maps them to Sheet inches).
Status key: OPEN, FIXED (branch/PR), WORKAROUND.

1. FIXED in PR #144 (bef5d27f; checked on a copy of the job Nov 3 20:40: zones per panel from Z2, expanders 4 to a chain over RS-485 1-4, contacts run to their BE's zone, each BE to the one before it) (shared) Two alarm panels in one job: intrusion-points.ts takes panels[0] for everything. All 22 BE32s, 7 keypads and 4 strobes of BOTH schools land on BP-1-01 (Beechwood); Deerfield's BP-1-02 gets no RS-485 devices and no zones of its own (it is never pushed into `boards`).
2. FIXED in PR #144 (bef5d27f; checked on a copy of the job Nov 3 20:40: zones per panel from Z2, expanders 4 to a chain over RS-485 1-4, contacts run to their BE's zone, each BE to the one before it) (shared) Expander chains: expander n<4 goes on RS-485 1, every other expander on RS-485 3, so 18 BE32s sit on one chain (limit 4) with no warning. Deerfield alone needs 14 BE32s: 4 chains. Plot should spread expanders over the free ports and warn past what the panel can take.
3. FIXED in PR #144 (bef5d27f; checked on a copy of the job Nov 3 20:40: zones per panel from Z2, expanders 4 to a chain over RS-485 1-4, contacts run to their BE's zone, each BE to the one before it) (shared) Zone numbers run job-wide (panel 1-32, then each expander's 8 in tag order across the job), so Deerfield's points read zone 115 etc. Each panel should number its own zones from 1.
4. FIXED in PR #144 (bef5d27f; checked on a copy of the job Nov 3 20:40: zones per panel from Z2, expanders 4 to a chain over RS-485 1-4, contacts run to their BE's zone, each BE to the one before it) (shared) Cable Schedule homes every door contact and motion to the MDF ("Termination Location: MDF", lengths 220-395 ft, To blank), though the Intrusion Zone Schedule lands it on a zone of the nearest BE32. A zone device's run should go to its board, and an expander's bus run to the expander before it in the chain (or the panel).
5. OPEN (S37: left open, no Verkada "motion sensor with video" product found; Verkada lists BR-series motion sensors only, and the job leaves the model to the quote. Needs the model from the quote) No Block for a "motion sensor with video" (7 + 8 on the map). Placed as MS (BR11, I4) with description "Motion sensor with video"; model and typical left to the Verkada quote.
6. FIXED (S37, PR #160: library Type I9, two GRI 4460A in series on one zone, drawn on a pair of doors; BOM buys 2 per door. Re-run: `device set` the 24 double-door DPCs to `--typical I9`) No double-door contact typical (two GRI 4460A in series on one zone). Placed one DPC per double door with description "Double door, both leaves on one zone".
7. FIXED (PR #143, = S27: Arch D prints 2x the 11x17 page, so the scales are true on both) `sheet scale --snap` takes 11x17 scale names (by design, 24/11 rule), but a new job prints Arch D, so a snapped 1" = 40'-0" plan prints "1" = 18'-4"" on B01. On an Arch D set the snap should offer Arch D names (or the job should start 11x17).
8. NOTE Campus job: tags number across both schools (DPC-1-01..28 Beechwood, DPC-1-29.. Deerfield). No building letter in tags. OK for a district set, worth a choice.
9. NOTE Adding a closet in a second building auto-adds a fiber backbone (N1) between the two MDFs. Two separate schools have no backbone; removed by hand.
10. NOTE Raster plans: the diagram's JPEGs are stored flipped (PDF image matrix with negative d). Plot read the PNGs fine once turned upright outside Plot.
11. NOTE No OCR (Davion gap 19): room names read by hand off the images for Locations.
12. FIXED (Nov 13: no Campus Backbone Riser when no backbone crosses buildings) Campus job with no backbone between buildings still prints C01 Campus Backbone Riser with two empty boxes. Took it out with sheet set C01 --in-set off; Plot should leave it out when no backbone crosses buildings.
13. FIXED in PR #144 (5d9b47d3; expander Location naming no closet = field mount) (shared, with 4) Riser C02/C03 draws every BE32 inside the MDF box and every door contact and motion as a home run to the MDF. The expanders sit in corridor ceilings; the riser should show the panel's RS-485 chains out to the expanders and the zones on each.
14. NOTE Riser pages of a campus job carry the set's site, not their building's; gave C02/C03 their own site by hand.
15. OPEN `plot bom add` (PR #133) is not on the PR #33 branch yet, so the 24 second contacts on double doors can't go on the BOM.
16. FIXED in PR #144 (5d9b47d3) (shared, with 4/13) G02/G03 wall layouts hang every BE32 on the MDF plywood (8 at Beechwood, 14 at Deerfield) with a current row each. Expanders mount in the field near their zones (corridor ceilings per the map); only the BP52 belongs on the closet wall.
17. FIXED in PR #144 (bef5d27f; checked on a copy of the job Nov 3 20:40: zones per panel from Z2, expanders 4 to a chain over RS-485 1-4, contacts run to their BE's zone, each BE to the one before it) (shared) Type I1 says the fire alarm tie-in takes panel zone 1, but the Intrusion Zone Schedule hands BP-1-01 Z1 to a door contact (DPC-1-22). Plot should keep Z1 for the tie-in (or drop the note when the job has none).
18. OPEN Intrusion Zone Schedule: "Device Tag" column prints the prefix (DPC, MS) while Point Name holds the tag; zones not grouped by panel or school, so a two-school set reads as one list. Zones also skip (BE-1-02 gets none: nearest-board picking sends its neighbours elsewhere) - fine for wiring, but worth a look.

## State (Nov 3, ~19:05 UTC)
- Built: 22-page set (C01 left out). B01 Beechwood (54 Devices: BP52, 8 BE32, 3 BK22, 2 BZ32, 12 motions incl. 7 with video, 28 door contacts), B02 Deerfield (79: BP52, 14 BE32, 4 BK22, 2 BZ32, 14 motions incl. 8 with video, 44 door contacts). Every symbol sits where the original map has it (checked by overlay). Own site and address per school on B01/B02/C02/C03. Eight notes per plan. Closets existing, network by others. Deerfield's expanders, keypads and strobes typed to Panel BP-1-02.
- `job issue` has no warnings, but zones, chains, riser, wall layouts and cable runs are wrong until gaps 1-4, 13, 16, 17 are fixed (sent to the hub). No revision recorded yet: record Rev 0 after those fixes.
- Map legend says 14 double doors at Deerfield; the map shows 13.

## Re-check on PR #144 (Nov 3, 19:35 UTC, on a copy of the job)
- Items 1-4 and 17 fixed. BP-1-01 has 8 BE32s (BE-1-01..08) and BP-1-02 has 14 (BE-1-09..22), each with its own keypads and strobes. Zones are numbered per panel with Z1 left free. RS-485 chains fill 1, 3, 2, 4, four to a chain. Each expander's cable goes to the one before it, and the first goes to the panel. Contacts and motions go to their board's zone.
- Issued copy: 22 pages, no warnings, Intrusion Zone Schedule grouped by panel (S01-S03). Sync: matches the plan.
- Note: BE-1-02 lands no zones (nothing near it). That matches the original placement, so I left it.
- Still open: 13 (riser draws BE32s in the MDF) and 16 (wall layout hangs them on the MDF board). Record Rev 0 on the real job once #144 is in the PR #33 branch.
- 19:40 UTC re-check on PR #144 at 5d9b47d3: items 13 and 16 fixed too. C03 riser draws "To Alarm Expanders (Typ. of 14): BE-1-09 thru BE-1-22" outside the MDF, with (10) D3 + (1) D4 into BP-1-02 (4 chain heads, 4 keypads, 2 strobes, 1 motion). G03 wall layout holds only BP-1-02 and lands those 11 runs. The issued copy has 22 pages and no warnings. All Mountainside gap items for the alarm logic are closed. Only Rev 0 is left, after the merge into PR #33.

## Floor plan walk, desk vs issued PDF (Nov 3, thread "Walk rebuilt jobs' floor plans")
Method: copy of the PLT, desk in Chromium vs `plot page render` per plan Sheet; screens and all jobs in clickup-rebuilds/floor-walk/.
- B02: Notes stored top left (1.34,0.80, placed false); desk draws them top left, Issue prints top right. B01 matches. Desk saved tagKept only.

## Nov 9 audit fixes (fixer D)
Audit: ../audit-nov9/D.md. Backup: scratchpad fixbak/Mountainside Schools/.
Checked the hub's riser work (not redone): C01 "Alarm Riser, Beechwood" (BP-1-01, BE-1-01..08) and C02 "Alarm Riser, Deerfield" both in the set, the blank C03 gone. B01 note 3 prints "See C01".
Changed:
- B02 (Deerfield) note 3 printed "See C01" ({sheet:riser} is the first riser), but Deerfield's riser is C02: `plot sheet notes "Mountainside Schools" B02 --edit 3 --text "See C02 for closets, backbones and head-end equipment."` (typed, so `notes --make-live` must not turn it back to {sheet:riser}).
- 24 double doors on I6 bought one contact each: `plot device set "Mountainside Schools" DPC-1-18 ... DPC-1-28 DPC-1-60 ... DPC-1-72 --typical I9` (the 24 Devices described "Door Contact, double door (two GRI 4460A in series)"; the library I9 = two 4460A in series on one zone). GRI 4460A now 96 (48 single + 2x24). Then `plot typical renumber` (Issue asked: I1-I6, I9 -> I7). I7 prints on S07 beside I6.
- No backbone between the two schools: `plot gear hide "Mountainside Schools" "MDF, Beechwood School" FE-1` and the same for "MDF, Deerfield School". FE-1 off the BOM.
Re-issued: `plot job issue "Mountainside Schools" --out "Mountainside School District.pdf"` -> 22 pages, Arch D, 0 warnings. Looked at C01 and S07.
Left:
- 15 "motion sensor with video" still bought as BR11 (BR11 x26): model unknown (gap 5), needs the Verkada quote. For Isaiah.
- Patch panel + NM2 cable manager still bought in each MDF (switch, rack, PDU, UPS by others). Not in the audit and no source says either way. For Isaiah: set them by others if the district's network is existing.
- C01 prints no revision row (it was out of the set at Rev 0 on Nov 3). For Isaiah: record Rev 1 for this re-issue (`plot front revision`), which also covers the C01/C02 swap.
- Plot side: Issue didn't warn that a riser with 54 Devices was out of the set; {sheet:riser} on a two-site job points every plan at the first riser.

## Nov 9 look fixes
Look report: audit-nov9/look/B.md (Mountainside). Backup: scratchpad fixbak/look/Mountainside Schools/. Sheets B01 and B02.
- B01 "MDF (West Office)" label under a device symbol and two bubbles: `closet spot "MDF, Beechwood School" --sheet B01 --at 5.4,14.5` puts it on clear paper just west of the office wing. Runs that measure to the MDF tag read about 1.5 in (30 ft) longer.
- Bubbles on room names: pinned each one to clear paper or a blank part of the room with `device tag <tag> --at dx,dy`. B01 now shows 110, media center, gym, maint, staff, 132 and cafeteria in full; B02 shows CR 18, CR 16, CR 15, CR 14, CR 13, Media Center, Boys Locker Room, Girls Locker Room, Stage, CR 21, CR 3, CR 2, CR 33 and CR 35. The commands:
  - `device tag DPC-1-05 --at -0.75,-0.1`
  - `device tag MS-1-08 --at -0.75,0`
  - `device tag KP-1-02 --at -0.28,0.85`
  - `device tag BE-1-01 --at -0.75,0.1`
  - `device tag DPC-1-27 --at 0.75,0.1`
  - `device tag DPC-1-26 --at 0.95,0.25`
  - `device tag DPC-1-14 --at 0,0.65`
  - `device tag BE-1-06 --at 0.35,-0.75`
  - `device tag BE-1-13 --at 0,0.72`
  - `device tag DPC-1-41 --at 0.85,-0.2`
  - `device tag DPC-1-72 --at 0.73,0.37`
  - `device tag MS-1-20 --at 0.63,0.35`
  - `device tag DPC-1-39 --at 0.8,-0.1`
  - `device tag MS-1-21 --at 0.75,-0.25`
  - `device tag KP-1-05 --at 0,-0.6`
  - `device tag BE-1-20 --at 0.8,0.3`
  - `device tag DPC-1-68 --at -0.7,0.1`
  - `device tag BE-1-19 --at -0.85,-0.1`
  - `device tag DPC-1-56 --at 0.75,0.35`
  - `device tag DPC-1-33 --at -0.3,-0.67`
  - `device tag BE-1-15 --at -0.55,0.41`
  - `device tag BE-1-16 --at -0.6,-0.25`
  - `device tag MS-1-23 --at -0.2,-0.6`
  - `device tag MS-1-07 --at 0.9,0.1`
  - `device tag BE-1-10 --at 0.6,0.45`
  - `device tag DPC-1-72 --at 0.73,0.24`
  - `device tag MS-1-20 --at -0.79,0.39`
  - `device tag DPC-1-40 --at 0.85,-0.1`
- B01 plan sat left of center: `act movePlan B1 dx 2.5` moved the plan with its Devices, MDF tag and pinned bubbles 2.5 in right; the Notes went to the clear top left corner by themselves. Scale stays 1" = 20'-0" (the plan is as tall as the sheet, so it cannot go larger).
- Left (code side): every device type is the same white bubble, no legend with counts on the plan sheet. Left (job): some bubbles still sit on walls and fixtures, there is no free paper for 54 and 79 bubbles at this size.
Issue: "Mountainside School District.pdf", 22 pages, Arch D, no warnings before or after.


## Nov 9 look pass 2 fixes
Fixer 1. CLI: scratchpad/w33 (now at f5fbec59, PR #193 merged: wall layouts pack onto fewer pages and the {sheet:schedule:..} note warnings are gone). Backup of the .plt: scratchpad/fixbak/look2/<Job>/.
- Plan tone: `sheet display "Mountainside Schools" all --tone faded --contrast auto --opacity 100` (B01 0, B02 9: the scans are already black line work, so they now fade to the standard gray).
- Far pins: `device tag "Mountainside Schools" MS-1-07 DPC-1-24 DPC-1-26 --back`.
- B01 MDF tag floated in white space left of the building: `closet spot "Mountainside Schools" "MDF, Beechwood School" --sheet B01 --at 11.5,16.14`. It now sits against the West Office's south wall, nearer the alarm panel than before (cables measure to it; the spot is closer to the panel, so lengths move a little toward the truth).
- Issued `Mountainside School District.pdf`: 22 pages (was 23: the newer build packs the wall layouts onto one page less), 0 warnings. Looked at pages 4, 5.
- Left, code: small gray device squares that look alike, loose "K" on the keypad, one-closet risers.
- Nov 9 (hub): C01 retitled "Alarm Riser, Beechwood and Deerfield Schools" (shared Sheet); empty out-of-set C02 deleted so the diagram is C02.

## Nov 10 content check (checker B, build a0a755f8 v310)
Report: audit-nov9/content-check/B.md. Job not changed, not re-issued.
- Counts match the map symbol for symbol (diagram.pdf legends): Beechwood 17 single + 11 double doors, 5 + 7 motions, 3 keypads, 8 hubs, 2 siren/strobes; Deerfield 31 + 13 (legend 14, logged), 6 + 8, 4, 14, 2.
- OPEN (big): the original's star is "Wireless Hub", and both calculators price the sensors as wireless (bw-alarms.xlsx / df-alarms.xlsx LaborCalc: Door Type 4 "MONITOR ONLY", Wiring Requirements "WIRELESS", 41 and 61 points at 0.33 h; "Number of Wireless PIMS/GWEs" 11 and 16; "Shielded Runs for GWE or Sub Boards" 10 and 16 = hubs + siren/strobes). The set draws each hub as a wired Verkada BE32 expander and every door contact (GRI 4460A, L3) and motion (BR11, D4) as a wired zone run: 98 sensor cable runs, zone landings and a wired-contact BOM the original does not have. The originals name no model (both BOMs are empty), so nothing was changed: the hub, sensor and "motion with video" models must come from the Verkada quote. The hub also drew a BP52 panel, cellular and licenses per school; the map shows no panel.
- OPEN: the map's red lines chain the hubs (Beechwood 3 chains: 2, 3, 3; Deerfield 4 chains: 4, 3, 3, 4). Plot chains the expanders in tag order (2 chain heads at Beechwood: BE-1-01, BE-1-05); not checked hub by hub.

## Nov 10 look pass 11 layout (fixer Y: plan size)
- B01 Beechwood plan size: LEFT at 1" = 20'-0". With its bubbles the plan is 17.9 in tall on the Arch D print; the frame is 21 in. The next larger standard scales are 1/16" = 1'-0" (1.25 times: 22.3 in, taller than the frame) and 1" = 10'-0" (2 times). Nothing between fits, so no larger true scale exists for this Sheet. No job change (untouched backup in scratchpad fixbak/look11/Mountainside Schools/).

## Nov 10 spot read fixes
Backup: scratchpad fixbak/spotB/Mountainside Schools/. Faults: audit-nov9/look11/spot-B.md.
- B02: BP-1-02's leader ran through "MDF (Main Office)". Moved the bubble, not the closet tag: `device tag "Mountainside Schools" BP-1-02 --at 1.82,1.06`. The bubble now stands right of the label in the corridor, leader clear of the words, and it is off "CR 31" too.
- S03: SS-1-04 Device Type read "Exterior" (the word was typed in the Device's description, which prints as the type). `device set SS-1-04 --description "" --location "Media Center (exterior)"`: type reads "Siren Strobe (BZ32)" like the other three; the map draws this one outside the Media Center wall, so the word stays in the Location.
- Sensors, wired or wireless (content check's open item), read again from diagram.pdf (ClickUp file name "Mountainside Schools Alarms diagram 3-2026 revised count using BE32 wired hubs") and both calculators. NOT settled by the source, job not changed:
  - For the set as drawn: the file name says BE32 and "wired hubs"; the map's red lines chain the hubs only; the calculators count "Shielded Runs for GWE or Sub Boards" 10 (Beechwood, 8 hubs + 2 siren strobes) and 16 (Deerfield, 14 + 2). So the hubs are Verkada BE32 on a wired, shielded bus, as the set has them (22 BE32 on D3).
  - Against wired sensors: the map's legend still calls the star "Wireless Hub" and draws no line to any door contact or motion; both calculators put all 41 and 61 points in "Door Type 4 (DPI ONLY)", Wiring Requirements "WIRELESS", 0 wiring hours, 0.33 h a point. The originals name no sensor model and both Hardware BOM tabs are empty.
  - So the hub model and its bus are confirmed; whether the 98 contact and motion runs (L3, D4) are in the price is not. The BE32 is a wired expander, so the set's wired zones are the consistent reading, but the labor sheets do not carry that cable. Needs the Verkada quote or the designer.
- Left: "Motion sensor with video" with no model (gap 5, needs the quote); cable E2 on I1 not in the Legend, BP-01-23/24 cable numbers, C01 Deerfield line, G01 and S04 keys, Abbreviations, Arch D frame offset: code. Bubbles on room names on B01/B02 (low, not in this pass).
- Issued `Mountainside School District.pdf`: 18 pages, 2 warnings (both MDF walls are existing with no layout: by design). job check ok (all checks pass, cables 133 rows, counts 133/133). Looked at B02 and S03.

## Clean scan trial (Nov 12, v348): not applied
`sheet clean-scan "Mountainside Schools" all --ground auto --darken 50`, then B01 again with `--ground 85 --darken 100`, on a scratch copy. The printed plan looks the same either way: these are blue-grey map pictures and the Sheet's display fade sets how pale they print, not the cleaner. Live job left as it is. Picture: audit-nov9/bg-nov10/cs-trial-mountainside-B01-issued-over-cleaned.jpg.
