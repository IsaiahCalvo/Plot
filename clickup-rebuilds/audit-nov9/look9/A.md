# Look pass 9, helper A (Nov 10, build f3c78d96)

Nine jobs. Looks only; no job file changed; ClickUp not used. Worked from copies taken at 04:41 UTC; all nine PDFs are stamped 04:36 UTC Nov 10 (the brief says about 04:40 to 05:00; a later re-issue would not be in this report).

Machine results are read from check-v297/<Job>.json, not scored by hand.

How far I looked: every Sheet of every job as a thumbnail; every riser (Davion C01, Cape May PD C01, Avon C01, CPC C01 and C02, Calvary C01) at 90 dpi with zooms at 200 to 220 dpi; every wall Sheet at 70 dpi with font sizes read from the file; the schedule Sheets that changed at 60 to 70 dpi; one plan each on Davion, Avon, CPC and both on Calvary at 100 dpi. Detail Sheets were judged from thumbnails only. SE-011 was not opened again; the bar is as measured in pass three.

Baseline for FIXED / STILL: look7/A.md plus the A lines in look8.md (my look8/A.md holds only its header).

## Result table

| Job | Looks | Machine check | Final |
|---|---|---|---|
| Davion | EQUAL | pass | BETTER |
| Cape May PD | EQUAL | pass | BETTER |
| Avon | WORSE | pass | WORSE |
| CPC High Point | EQUAL | pass | BETTER |
| Calvary Old Bridge | WORSE | pass | WORSE |
| Camden Academy | WORSE (missing plan only) | pass | WORSE |
| Cape May Community Center | WORSE (missing plan only) | fail: cables | WORSE |
| Cape May Welcome Center | WORSE (missing plan only) | fail: cables | WORSE |
| Cape May Public Works | WORSE (missing plan only) | pass | WORSE |

No verdict changed since pass eight.

## Risers (the main change this pass)

No closet is off its Sheet and none is cut at a frame on any of my five risers. Closets on one floor now sit side by side (Davion's three IDFs, Calvary's MDF and IDF 1, CPC's three on C01).

| Job | Sheet | Finding | Side | Severity | Picture |
|---|---|---|---|---|---|
| Davion | C01, IDF (Electric Room 144) | NEW. The cable line from the patch panel down to BE-1-01 runs through the label "(4) D3, (2) L3, (5) D4" (between the count and the code) and touches "A1 Patch Cords". | code | low | A-davion-1.jpg |
| Davion | C01 | Top quarter of the Sheet is blank above the Mezzanine band; the three closets sit in the lower third. Reads fine; balance only. | code | low | |
| Avon | C01, MDF (201A) | NEW. The line from SW to ACP-2-03 runs through the "A1" label of ACP-2-03. | code | low | A-avon-1.jpg |
| Avon | C01 | STILL. Left 60% of the 1st and Ground bands empty. | code | low | |
| Calvary | C01 | NEW. MDF and IDF 1 sit side by side but not level (MDF box about 0.5 in lower), in a band a quarter of the Sheet high; top 40% and bottom 35% blank. No line crosses a box or text. | code | low | A-calvary-old-bridge-1.jpg |
| CPC | C01 | STILL. One row of three closets mid Sheet (about a third used). Backbone lines enter each dashed box through its lower edge; nothing crosses text. | code | low | |
| CPC | C02 | Lower right quarter blank (three buildings in a 2 by 2 grid). No crossing. | code | low | |
| Cape May PD | C01 | Clean. Fills the Sheet, no crossing. | | | |

## Davion: EQUAL on looks, machine pass, final BETTER

- G02 to G04 tables under the wall smaller than the rack's: FIXED (6 pt throughout).
- K01 one-row Intercom Schedule alone: FIXED (rides on G07 under the Cable Schedule).
- B01 office wing cones: STILL busy but lighter than pass seven; every tag reads. Medium to low.
- B01 IDF label covered by the ACP symbol ("IDF (Electric [ ]om 144)"): STILL.
- B02 "TO IDF" under arrowheads; B02 no key plan: not looked at again this pass; carried as STILL.
- NEW: C01 line through a cable label (above). Drawing List names G07 "Cable Schedule 3 of 3" only; the Intercom Schedule riding on it is not named (code, low).

## Cape May PD: EQUAL on looks, machine pass, final BETTER

- G02 text under the wall 5.32 pt beside the rack's 6 pt: STILL (low). The Sheet is full and balanced; the Terminations table runs on in the next column cleanly.
- NEW: Drawing List names G05 "Cable Schedule 3 of 3" only; the Intrusion Zone Schedule riding on it is not named (code, low).
- G07 (Bill of Materials 2 of 2) is about 40% full. Low; not a short schedule alone.

## Avon: WORSE on looks, machine pass, final WORSE

- B01 to B03 blurry fire-plan backdrop with grid letters, "Playground", "Lincoln Ln.": STILL (job, medium). The one fault that keeps it from EQUAL.
- "--" in the cable half of the lock bubbles: STILL (code, low).
- Bubbles about 0.38 in: STILL, low. C02 one column under a full LAN bar: STILL, low. A02 L6 with no maker or part: STILL (job, low).
- G01 now carries the three-row Patching Schedule under the Cable Schedule: no short schedule alone. G01 and G03 are both named "Schedules" in the Drawing List; neither row says which schedules (code, low).
- NEW: C01 line through "A1" (above).

Fewest fixes to EQUAL: one. A clean backdrop for B01 to B03. It would then be BETTER.

## CPC High Point: EQUAL on looks, machine pass, final BETTER

- B02 oversized "MDF (Admin Building)" label with the PA-1-01 leader through it: STILL (code, low).
- B02 to B05 no room names, bubbles about 0.38 in: STILL, low.
- Cable Schedule LDS-01-01 has no "To" end: STILL (job, low).
- G02: three unsurveyed walls in three columns, "Equipment to fit" rows read whole ("PA-1-01, MA-EWR-10-17SD, 21"x20.5"x18" (HxWxD)"), 6 pt. Balanced. Good.
- G01 carries the Patching Schedule; K01 holds three short schedules, half full. Fine.
- BACK (was FIXED in pass seven): G03 Device Count row EXP prints "LENS, no Typical yet" (job, low).

## Calvary Old Bridge: WORSE on looks, machine pass, final WORSE

- G02 one narrow column on a blank Sheet: FIXED. The unsurveyed MDF wall now rides on G01 under the schedules, and G02 is the surveyed IDF 1 wall, full and balanced. G01 reads well.
- "Equipment to fit" empty part between commas: FIXED ("ACP-1-02, 24"x20"x6" (HxWxD) (by others)").
- B02 backdrop a tilted, blurry, scribbled sketch on an aerial: STILL (job, high).
- B01 "PROOF" watermark, "k-Up/Drop-Off" cut at the edge, picture 45% of the Sheet width: STILL (job, medium).
- B01 two bubble styles: STILL (code, medium). B02 five cone colors; bubbles about 0.3 in: STILL, low.
- BB-01-01 no "To" end: STILL (job, low).
- NEW: D01 holds the 16-row Patching Schedule alone; lower 45% of the Sheet blank (code, low; A-calvary-old-bridge-2.jpg).
- NEW: the Drawing List row G01 says "Schedules"; it does not name the wall layout or the schedules on it (code, low).
- NEW: C01 closets not level, Sheet mostly blank above and below (above).
- BACK: G04 Device Count row EXP prints "LENS, no Typical yet" (job, low).

Fewest fixes to EQUAL: three (was four). A clean redrawn plan for B02; a B01 picture without the watermark and cut street name; one bubble style on B01.

## Camden Academy: WORSE (missing plan only), machine pass, final WORSE

- Patching Schedule now on G01 with the other schedules: no short schedule alone.
- C01 labels smaller than Public Works' diagram; arrowhead on the SOL symbol; no address line in the title block: STILL, low.

But for the missing plan: EQUAL on looks, BETTER overall.

## Cape May Community Center, Welcome Center, Public Works: WORSE (missing plan only)

Machine: Community and Welcome fail cables; Public Works passes.

- Welcome: Patching Schedule (5 rows) now on G02: FIXED.
- Community: 10-row Patching Schedule STILL alone on D01 (top third of the Sheet; G02 is full, but G01 has room beside the wall). Code, low.
- "Unplaced" on every row of the Sheet column (Community, Welcome): STILL, low.
- C01 one or two icons on a full Sheet: STILL on all three, low.
- Cable Schedule with no lengths (Community, Welcome): STILL (job, medium; the machine fail).
- Drawing List says "Schedules" for G02 / G01; does not name the schedules.

But for the missing plan each would be EQUAL on looks. Public Works would then be BETTER; Community and Welcome also need cable lengths.

## One line per job

- Davion: BETTER. Top fault: busy cones in B01's office wing; new: riser line through a cable label.
- Cape May PD: BETTER. Top fault: 5.3 pt text under the G02 wall.
- Avon: WORSE. Top fault: backdrop. One fix to EQUAL.
- CPC High Point: BETTER. Top fault: oversized MDF label on B02.
- Calvary Old Bridge: WORSE. Top fault: B02 backdrop. Three fixes to EQUAL.
- Camden, Community, Welcome, Public Works: WORSE for the missing plan only.

WORSE jobs that would be EQUAL with only a clean backdrop: Avon. Calvary would not (two bubble styles on B01).

## New or still-open faults by owner

1. Risers (code, low): a line through a cable label inside a closet (Davion C01, Avon C01), new; side-by-side closets not level and a mostly blank Sheet (Calvary C01), new; blank top quarter (Davion C01); empty bands (Avon C01); one row mid Sheet (CPC C01).
2. Schedules and tables (code, low): Patching Schedule alone on D01 (Calvary 16 rows, Community 10 rows); the Drawing List says only "Schedules" or the long schedule's name and names no ride-along (Calvary G01 with its wall, Davion G07 Intercom, PD G05 Intrusion Zone, Avon G01 and G03, the satellites); "Unplaced" in the Sheet column (Community, Welcome).
3. Wall and panel layouts (code, low): PD G02 5.3 pt text under the wall. Fixed: Calvary G02 column, Davion G02 to G04 size, "Equipment to fit" commas.
4. Plan tags and bubbles (code): two bubble styles on Calvary B01 (medium); "--" in Avon's lock bubbles; bubbles 0.3 to 0.38 in; arrowhead on a symbol (Camden).
5. Floor plan engine (code): Davion B01 cones in the office wing (medium to low) and covered IDF label; CPC B02 oversized MDF label; Calvary B02 five cone colors.
6. System diagram (code, low): one or two icons, or one column, on a full Sheet (three satellites, Avon, Camden).
7. Plan tone (job): Calvary B02 (high), Calvary B01 and Avon B01 to B03 (medium).
8. Job data (hub): no cable lengths on Community and Welcome (medium, the machine fail); "LENS, no Typical yet" back on CPC G03 and Calvary G04; no "To" end on CPC LDS-01-01 and Calvary BB-01-01; Avon L6 maker; Camden address line.

Pictures: look9/img/A-davion-1.jpg, A-avon-1.jpg, A-calvary-old-bridge-1.jpg, A-calvary-old-bridge-2.jpg.
