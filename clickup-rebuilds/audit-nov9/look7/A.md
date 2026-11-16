# Look pass 7, helper A (Nov 10, build 77777dd3)

Nine jobs. Looks only; no job file changed. Worked from copies of each job's main PDF taken at 02:22 UTC; all nine were stamped 02:14 to 02:16 UTC Nov 10.

Checks 1 to 9 were not scored by hand: the result is the machine's, from check-v7/<Job>.json. By eye I checked the key plan on partial plans and where the cones point.

How far I looked: every Sheet of every job as a thumbnail; the plans of Davion (B01, B02), Cape May PD (B01), Avon (B02), CPC (B02), Calvary (B01, B02) and Camden (B01) at 90 to 110 dpi, with zooms at 200 to 250 dpi; PD's riser at 80 dpi. Schedules, wall layouts and details were judged from thumbnails and extracted text, not read line by line. SE-011 and the originals were not opened again; the bar is as measured in pass three.

Left out as told mid pass by the coordinator: a short Patching Schedule alone on D01 and a schedule's short last page (fixed in the next build). They are still there on Avon, Camden, Community and Welcome D01 and are not counted below.

Pictures are in `img/` with the prefix `A-`. Side: job = fixable with the CLI or the job's data; code = how Plot draws.

## Result table

| Job | Looks | Machine check | Final |
|---|---|---|---|
| Davion | EQUAL | pass | BETTER |
| Cape May PD | EQUAL | pass | BETTER |
| Avon | WORSE | pass | WORSE |
| CPC High Point | EQUAL | pass | BETTER |
| Calvary Old Bridge | WORSE | pass | WORSE |
| Camden Academy | WORSE (missing plan only) | pass | WORSE |
| Cape May Community Center | WORSE (missing plan only) | fail: cables (10 of 10 rows with no length) | WORSE |
| Cape May Welcome Center | WORSE (missing plan only) | fail: cables (5 of 5 rows with no length) | WORSE |
| Cape May Public Works | WORSE (missing plan only) | pass | WORSE |

Three jobs are BETTER: Cape May PD, CPC High Point and Davion. Davion is the weakest of the three: see its cone fault.

## Davion: EQUAL on looks, machine pass, final BETTER

Sixth-pass faults:
- IDF label covered by the ACP symbol (B01, office wing): STILL. It reads "IDF (Electric [ACP]om 144)".
- K01 Intercom Schedule, one row alone on a sheet: STILL. (Not a Patching Schedule, so I kept it; drop it if the next build's fix covers it.)
- G02 tables under the wall layout smaller than the rack's: STILL (4.96 pt).
- B02 "TO IDF" under two arrowheads by C-2-01: STILL.
- No cones: FIXED. Cones on B01 and B02.
- L01 4.08 pt text: FIXED (door details one per Sheet, smallest drawing text 5 pt or more). L01 and L02 do not look empty: each has the door elevation, the wiring and the notes.
- Two job names in the title block: FIXED by the machine's title block check.

New:
- B01 office wing (lower left): about fifteen interior cones of one purple stack three to five deep. The fill goes dark enough that room walls and the travel-distance notes under it are hard to read, and the camera symbols are hard to pick out. The warehouse half of the Sheet reads well. This is the one Sheet on my nine that now reads too busy. I kept the job at EQUAL because every tag and symbol is still legible; a lighter cone fill, or shorter cones indoors, would settle it.
- B02 Mezzanine shows a small part of the building and has no key plan. The machine passes it. Low.
- Cones point sensibly: exterior cameras look out from the wall, warehouse cameras look down the aisles.

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 4 (B01) | Office wing | Stacked purple cones darken the plan; walls and symbols hard to read. | code, job | medium | floor plan engine (cones) | A-davion-1.jpg |
| 4 (B01) | Office wing | IDF label covered by the ACP symbol. | code | low | floor plan engine | A-davion-1.jpg |
| 20 (K01) | Whole sheet | One-row Intercom Schedule alone on a sheet. | code | low | schedules and tables | |
| 11 (G02) | Under the wall layout | 5 pt tables beside the rack's 6 pt. | code | low | wall and panel layouts | |
| 5 (B02) | Stair, by C-2-01 | "TO IDF" under two arrowheads and a camera symbol. | code | low | floor plan engine | |
| 5 (B02) | Whole sheet | No key plan on a partial floor. | job | low | floor plan engine | |

## Cape May PD: EQUAL on looks, machine pass, final BETTER

Sixth-pass faults:
- G02 tables under the wall layout a point smaller than the rack's: STILL (4.98 pt).
- No cones: FIXED. B01 to B03 carry cones. B01 does not read too busy: cones overlap two deep at most and room names stay legible.
- B01 tag range label 4.33 pt: FIXED (4.5 pt).
- C01 superscripts 4.2 pt: FIXED (4.6 pt).

New: none. Cones point into rooms and corridors; the two exterior cones on the south wall are cut flat at the plan edge, which is the agreed clipping.

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 12 (G02) | Under the wall layout | 5 pt text beside the rack's 6 pt. | code | low | wall and panel layouts | |

Picture of B01 with cones: A-cape-may-pd-1.jpg.

## Avon: WORSE on looks, machine pass, final WORSE

Sixth-pass faults:
- B01 to B03 backdrop a blurry fire-plan photo with grid letters, "Playground" and "Lincoln Ln." showing through: STILL. This is the fault that keeps the job from EQUAL.
- Bubbles about 0.38 in: STILL, low.
- C01 left 60% of the 1st and Ground bands empty: STILL.
- C02 one column under a full-width LAN bar: STILL.
- A02 Cable Types, L6 has no maker or part: STILL.
- No schedule lists the 26 locks: FIXED. The Point Schedule on G03 lists every WL tag with its gateway, Typical, Plan Tag and Sheet.
- "Lower Level" against "Ground Floor": FIXED. The Cable Schedule group and the tags (WL-G-xx) now say Ground.

New:
- B01 to B03: every lock bubble prints "--" in its cable half (26 bubbles). Pass four removed "--" from no-cable Devices; it is back here. Low.

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 4-6 (B01-B03) | Backdrop | Blurry fire-plan photo; grid letters and street names show through. | job | medium | plan tone | A-avon-1.jpg |
| 4-6 | Lock bubbles | "--" in the cable half of all 26 lock bubbles. | code | low | plan tags and bubbles | A-avon-1.jpg |
| 4-6 | Whole plan | Bubbles about 0.38 in. | code | low | plan tags and bubbles | |
| 7 (C01) | 1st and Ground bands | Left 60% of two of three bands is empty. | code | low | risers | |
| 8 (C02) | Whole sheet | One column of icons under a full-width LAN bar. | code | low | system diagram | |
| 2 (A02) | Cable Types | L6 has no maker or part. | job | low | job data (hub) | |

Fewest fixes to EQUAL: one. Replace the three backdrops with a clean plan. It would then be BETTER, since the machine check passes.

## CPC High Point: EQUAL on looks, machine pass, final BETTER

Sixth-pass faults:
- B02 "MDF (Admin Building)" label about twice the height of other plan text: STILL. The leader of PA-1-01 also runs through the label.
- B02 to B05 no room names (source has none); bubbles about 0.38 in: STILL, low.
- C01 one row of three closets on a full sheet: STILL (it now stands mid Sheet).
- Cable Schedule row LDS-01-01 has no "To" end: STILL. The machine's cable check reads lengths only, so it passes.
- "LENS, no Typical yet" in the Device Count: FIXED.
- X03 3.71 pt text and C02 3.88 pt superscripts: FIXED (4.93 pt and 4.6 pt).

New: none. B02 to B05 are whole buildings and B01 is the site plan that places them, so no key plan is needed. No cameras, so no cones.

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 5 (B02) | MDF label | Bold navy label at twice the height of other plan text; a leader crosses it. | code | low | floor plan engine | |
| 5-8 (B02-B05) | Whole plan | No room names (source has none); bubbles about 0.38 in. | job | low | floor plan engine | |
| 9 (C01) | Whole sheet | One row of three closets on a full sheet. | code | low | risers | |
| 13 (G01) | Cable Schedule, LDS-01-01 | No "To" end. | job | low | job data (hub) | |

## Calvary Old Bridge: WORSE on looks, machine pass, final WORSE

Sixth-pass faults:
- B02 backdrop a tilted, blurry, scribbled sketch on an aerial: STILL (high).
- B01 "PROOF" watermark, "k-Up/Drop-Off" cut at the edge, picture 45% of the sheet width: STILL.
- B01 two bubble styles (existing Devices a name alone, new ones the full ring): STILL.
- B02 five cone colors over the sketch: STILL.
- G02 one narrow column of tables on a blank sheet: STILL.
- B02 bubbles about 0.3 in: STILL, low.
- Cable Schedule row BB-01-01 has no "To" end: STILL (the machine reads lengths only).
- B01 existing cameras have no cone: FIXED. They carry small teal cones; B01 does not read too busy.
- B02 no key plan: FIXED. A hand-drawn key plan stands bottom right with the addon wing hatched and a "KEY PLAN" label. It is small (about 0.7 in wide) but reads.
- EXP with no bubble: FIXED (EXP-1-01 has a bubble and leader at IDF 1).
- "E" marks 2.75 pt: FIXED (4.58 pt).
- "LENS, no Typical yet": FIXED.

New: none. Cones point sensibly on both Sheets.

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 5 (B02) | Backdrop | Tilted, blurry scan of a marked-up sketch on an aerial. | job | high | plan tone | A-calvary-old-bridge-1.jpg |
| 4 (B01) | Backdrop | "PROOF" watermark; "k-Up/Drop-Off" cut at the edge; 45% of the sheet width. | job | medium | plan tone | A-calvary-old-bridge-2.jpg |
| 4 (B01) | Bubbles | Two bubble styles on one sheet. | code | medium | plan tags and bubbles | A-calvary-old-bridge-2.jpg |
| 10 (G02) | Whole sheet | One narrow column of tables on a blank sheet. | job, code | medium | wall and panel layouts | |
| 5 (B02) | Cones | Five cone colors over the sketch. | job, code | low | floor plan engine | A-calvary-old-bridge-1.jpg |
| 5 (B02) | Bubbles | About 0.3 in. | code | low | plan tags and bubbles | |
| 12 (G04) | Cable Schedule, BB-01-01 | No "To" end. | job | low | job data (hub) | |

Fewest fixes to EQUAL: four. A clean redrawn plan for B02; a B01 picture without the watermark and cut street name; one bubble style on B01; and G02's lone column joined to G03 or the Schedules Sheet. The first alone would not do it.

## Camden Academy: WORSE (missing plan only), machine pass, final WORSE

Sixth-pass faults:
- C01 labels and cloud smaller than Public Works' same diagram: STILL.
- Callout arrowhead lands on the SOL symbol: STILL.
- Title block has no address line: STILL.
- Scale stated with nothing to scale: FIXED (B01 reads NTS).
- No cones: the machine passes cones; on a sheet with no plan there is nothing for a cone to show. Not a fault.

New: none. B01 is half filled by Gridless's solar study chart, with a box that says no site plan came with the job; that is the known missing plan.

| Page | Where | Fault | Side | Severity | Owning area |
|---|---|---|---|---|---|
| 5 (C01) | Labels | Labels and cloud smaller than on Public Works' diagram. | code | low | system diagram |
| 4 (B01) | Pole | Callout arrowhead lands on the SOL symbol. | code | low | plan tags and bubbles |
| all | Title block | No address line. | job | low | job data (hub) |

But for the missing plan this set would be EQUAL on looks, and BETTER overall.

## Cape May Community Center, Welcome Center, Public Works: WORSE (missing plan only)

Machine check: Community fails cables (10 rows, none with a length); Welcome fails cables (5 rows, none with a length); Public Works passes.

Sixth-pass faults:
- C01 one or two icons on a full sheet: STILL on all three.
- Community, Welcome Cable Schedule has no Length column: STILL (the machine's fail).
- Public Works Abbreviations list CR, DC and GB: FIXED (C and PoE only).
- Public Works Legend row has no Qty: FIXED (Qty 1).

New:
- Community, Welcome: the new Sheet column prints "Unplaced" on every row of the Patching Schedule and the Cable Schedule (10 and 5 rows each). Blank, or a note once, would read better. Low.

| Job | Page | Where | Fault | Side | Severity | Owning area |
|---|---|---|---|---|---|---|
| all three | 4 (C01) | Whole sheet | One or two icons on a full sheet. | code | low | system diagram |
| Community, Welcome | 7 (G02) | Cable Schedule | No Length column (machine fail). | job | medium | job data (hub) |
| Community, Welcome | 5, 7 (D01, G02) | Sheet column | "Unplaced" on every row. | code | low | schedules and tables |

But for the missing plan each of the three would be EQUAL on looks. Public Works would then be BETTER. Community and Welcome would also need cable lengths, which come with placing the cameras on a plan.

## One line per job

- Avon: WORSE, 6 faults (0 high), top fault: plan backdrop is a blurry fire-plan photo. Machine pass.
- CPC High Point: BETTER (EQUAL on looks, machine pass), 4 faults (0 high), top fault: oversized MDF label on B02.
- Calvary Old Bridge: WORSE, 7 faults (1 high), top fault: B02 backdrop is a scribbled, blurry sketch. Machine pass.
- Camden Academy: WORSE for the missing plan only, 3 faults (0 high), top fault: no address line in the title block. Machine pass.
- Cape May Community Center: WORSE for the missing plan only, 3 faults (0 high), top fault: Cable Schedule with no lengths. Machine fail (cables).
- Cape May PD: BETTER (EQUAL on looks, machine pass), 1 fault (0 high), top fault: 5 pt tables under the wall layout.
- Cape May Public Works: WORSE for the missing plan only, 1 fault (0 high), top fault: one icon on the System Diagram sheet. Machine pass.
- Cape May Welcome Center: WORSE for the missing plan only, 3 faults (0 high), top fault: Cable Schedule with no lengths. Machine fail (cables).
- Davion: BETTER (EQUAL on looks, machine pass), 6 faults (0 high), top fault: stacked cones darken B01's office wing.

WORSE jobs that would be EQUAL with only a clean backdrop: Avon. Calvary would not (two bubble styles on B01 and the lone G02 column remain).

## Faults that repeat, by owning area, most common first

1. System diagram (5 jobs: three satellites, Avon, Camden): one or two icons, or one column, on a full sheet. Code, low.
2. Job data (hub) (6 jobs): no cable lengths on Community and Welcome (medium, the machine fail); a cable with no "To" end on CPC and Calvary; L6 maker on Avon; no address on Camden.
3. Floor plan engine (3 jobs): stacked cones darken Davion B01's office wing (medium); closet label covered (Davion) or oversized (CPC); "TO IDF" under arrowheads and no key plan on Davion B02; five cone colors on Calvary B02.
4. Plan tags and bubbles (4 jobs): "--" in Avon's lock bubbles; two bubble styles on Calvary B01 (medium); bubbles 0.3 to 0.38 in (Avon, CPC, Calvary); arrowhead on a symbol (Camden).
5. Wall and panel layouts (3 jobs): Calvary G02's narrow column (medium); 5 pt tables under a wall layout beside 6 pt rack tables (PD, Davion).
6. Schedules and tables (3 jobs): "Unplaced" on every row of the Sheet column (Community, Welcome); Davion's one-row Intercom Schedule alone on K01. Code, low.
7. Plan tone (2 jobs: Calvary high, Avon medium): poor source pictures. Job side.
8. Risers (2 jobs: Avon, CPC): empty lower bands; one row of closets on a full sheet. Low.

Fixed since the sixth pass: cones on Davion, PD and Calvary's existing cameras; all text under 4.5 pt (Davion L01, PD B01 and C01, CPC X03 and C02, Calvary's "E" marks); Davion's two job names; Avon's lock schedule and "Lower Level"; "LENS, no Typical yet" on CPC and Calvary; Calvary's B02 key plan and EXP bubble; Camden's scale; Public Works' Legend Qty and abbreviations.
