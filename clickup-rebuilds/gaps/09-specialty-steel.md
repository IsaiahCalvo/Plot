# Specialty Steel Treating Inc, CT (ClickUp 86agv19wm): gaps found rebuilding in Plot

Job: /mnt/project-files/clickup-rebuilds/jobs/Specialty Steel (13 pages, Arch D). Issued PDF: `Specialty Steel-check.pdf` beside the PLT.
Originals: ../09-specialty-steel/originals/ (pa-design.pdf, the one-page EDC PA design; quote-paging.xlsm, the LENS paging quote tool). Build files: ../09-specialty-steel/work/, plan: ../09-specialty-steel/plans/.
Status key: OPEN, FIXED, WORKAROUND, NOTE.

## What the job is
A 70 V PA system for a heat-treating plant, 12 Kripes Rd, East Granby CT. Algo 8301 SIP adapter (pages from the owner's Vonage phones, plus bells) into a Bogen TPU600-G2 600 W amp in the office headend closet. 13 Bogen BDT30A bi-directional horns at 30 W, one wall baffle at 1 W in Maintenance (SKR-14), 4 voice-activated strobes (VAR) in loud areas. Load 391 W (the design's own math: 30 W x 13 x 1.2 = 468 W).

## Built in Plot
- Cover with client, site address, systems, Rev A 03/02/26; Legend; Drawing List.
- B01 plant floor plan (the owner's plan from the design, cleaned), scale set off the aerial (cars ~15 ft, plant ~210 ft wide), 1/32" on 11x17 = 1" = 14'-8" on Arch D. Field verify.
- 19 Devices on the design's spots (HRN-1-01..13 keep SKR-1..13 as Old tag, SPK-1-01 = SKR-14, VAR-1-01..04, AMP-1-01), each with a location, zone 1.
- Typicals: V1 wall baffle (1 W tap), V2 head end (Algo 8301 + TPU600-G2 in a 12U wall rack, wired as the EDC design: 8301 LINE OUT to TEL INPUT, RELAY OUT to MUSIC INPUT MUTE, 70 V out to the loop), V3 BDT30A horn, V4 voice-activated strobe on the 70 V loop. All pass `plot check`.
- Plan notes from the design and quote: one 70 V loop, taps and 391 W of 480 W, 8301 on Vonage with bells, weekend/2nd shift work, J-hooks with 800 ft conduit as an option, confirm the strobe model.
- Cable, BOM, AV and Paging, Paging Zone and Amplifier schedules, wall layout (existing closet), details.
- Checked on the desk in Chromium (opens, no console errors) and in the issued PDF.

## Gaps (send the shared ones to the hub)
1. FIX IN PR #153 (not merged) (big, shared) Plot only knows Nyquist amps and the TPU60B/TPU-100B. Any other amplifier is read as an NQ-A4060-G2 at 120 W (paging-zones.ts ampProduct): Amplifier Schedule prints NQ-A4060-G2, 2 bridged channels, "Nyquist network"; the wall layout draws and keys an NQ-A4060-G2 in a 10U cabinet; Issue raises a false "Paging (must fix): 391 W on a 120 W channel (326%)". Worse: typing Model TPU600-G2 matches /TPU-?60/ and turns it into a 60 W TPU60B, and the wall layout then draws a UTI1 + TPU60B. Fix: add the TPU600-G2 (600 W, one 70/25 V output) and read the amp's model and watts from its Typical's amplifier part; anchor the regex.
2. FIX IN PR #153 (not merged) (big, shared) No paging riser for a non-Nyquist job. A one-closet paging job gets no C page; `sheet diagram --system paging` draws a Nyquist C4000, TL-SG1016PE, NQ-A4060-G2, "school network" and "page code is All Call", none of which are in the job. Removed it. Needs a riser drawn from the job's own head end (phone system, 8301, amp, 70 V loop with its horns, strobes and baffle).
3. FIX IN PR #153 (not merged) (shared) The 70 V loop is scheduled as 18 home runs to the amp: Cable Schedule HRN-01-01..VAR-01-04 each "To AMP-1-01, Ch 1", 3,450 ft, BOM "order 4 boxes". A 70 V line daisy-chains (the Typicals even say "To Next Speaker"); the quote priced about 800 ft. Plot should measure one loop in device order, not one run per speaker.
4. OPEN (shared) A Typical made from a wiring file gets parts rows with no maker or part number, though each part's keyText and productId name them (Bogen BDT30A, Algo 8301, Bogen TPU600-G2). BOM read TBD. WORKAROUND: `act editTypical` with the parts rows.
5. FIX IN PR #153 (not merged) (shared) Library V12's Algo 8301 part fails its own lint ("draws 15.4 W, more than PoE class 0 allows (13 W)"), so any wiring that reuses it needs --force.
6. OPEN (shared) A grayscale (or palette) PNG underlay shows on the desk but prints as a blue "Underlay" box in `page render` and the issued PDF, with no warning (pdf-write.ts decodePngRgb takes color types 2 and 6 only). WORKAROUND: RGB JPEG.
7. FIX IN PR #153 (not merged) (shared, small) Paging Zone Schedule "Max Allowed (ft)" prints 104.59183673469387.
8. OPEN (shared) A non-speaker device on the 70 V loop (voice-activated strobe) prints "Detail" in the AV and Paging Schedule's Notes, "Amplifier | 70 V Zone Output" instead of AMP-1-01, and is left off the Paging Zone Schedule.
9. OPEN (library) No horn Block (HRN made by hand; the Legend calls it "Speaker"), no BDT30A or bi-directional horn Typical (V3 is the SPT15A only), no single-amp telephone paging head end beyond V10 (UTI1 + TPU60B), no voice-activated strobe/relay part. BDT30A size in V3 is a guess (copied SPT15A box); strobe model TBD (not in the quote either).
10. NOTE Existing-closet wall layout still lists a patch panel PP-1 (EDC) and rack space for one CAT6 to the owner's switch. Fine for now.
11. NOTE The plan has no scale and no text (photo of the owner's evacuation map); Locations typed by hand from the map's labels.
12. NOTE (ClickUp tool) download_task_attachment returned a cut URL for "Specialty Steel Treating Inc, CT _Scope of Work_PA.docx" (ends at "CT"); both tries gave 403. SOW not read; the PDF and quote covered the scope. "Var_St_LENS Quote Tool 7.3.xlsm" belongs to another job (Varisco), skipped. 6 ClickUp calls used.

## Floor plan walk, desk vs issued PDF (Nov 3, thread "Walk rebuilt jobs' floor plans")
Method: copy of the PLT, desk in Chromium vs `plot page render` per plan Sheet; screens and all jobs in clickup-rebuilds/floor-walk/.
- B01: desk moved Notes to top left and saved; Issue prints top right. Otherwise match.

## Nov 3 20:11 status
PR #153 (draft, "Fix paging gaps") covers gaps 1, 2, 3, 5, 7, part of 9 (V19 BDT30A horn, HRN Block; strobe still a placeholder). Gap 6 comes with PR #143. Once merged: swap V3 for V19, re-run `sheet diagram --system paging`, re-issue and re-check.

## Nov 9 audit fixes (fixer B, wfix build 120dcede)
- `plot front revision "Specialty Steel" --edit A --put-in C01`.
- `plot device set "Specialty Steel" SPK-1-01 --model LENSSPKR8` (quote ESCNJ: LENSSPKR8 "Angled Metal Wall Speaker (w/ Vol)" x1). The G03 BOM now buys LENSSPKR8 in place of WBS8T725BR.
Re-issued `Specialty Steel Treating Inc.pdf`: 14 pages, 0 warnings.
Left:
- Code: a typed model Plot does not know keeps the Typical's maker and words ("Bogen, 8 in Wall Baffle Speaker"), so the maker/words on that row are not the quote's. K01 still prints WBS8T725BR.
- Code / For Isaiah: the 70 V loop is 1,330 ft against "Max Allowed 104 ft" on 18 AWG at 391 W, and Issue gives no warning. The quote priced about 800 ft of 18/2. Splitting the loop or upsizing the cable is a design pick.
- C01 still draws "(18) U1" home runs while G02 chains the loop (code).
- V4 strobe maker and part TBD x4. The quote has no strobe (gap 9).
- The original's photos are missing and B01 still shows the evacuation map's arrows and stars (job-side, cosmetic; not done).

## Nov 9 design fixes
Backup: scratchpad/fixbak/design/Specialty Steel/. CLI: w33 (PR #33 head).
- Zone 1 (391 W on one 1,330 ft loop of 18/2; chart allows 104 ft) split into five home-run loops by plant area, all on 16/2 (U1H), all in parallel on the TPU600-G2's one 70 V output (Bogen spec: 600 W, one 70/25 V output; total still 391 W, 65%):
  - 1 North: HRN-1-01, 05, 08 (90 W, 240 ft)
  - 2 West: VAR-1-02, HRN-1-06, 02, 03 (90 W, 290 ft)
  - 3 Center: VAR-1-03, HRN-1-09, 10, 07 (90 W, 270 ft)
  - 4 East: HRN-1-13, VAR-1-01, HRN-1-12 (60 W, 315 ft)
  - 5 South: VAR-1-04, HRN-1-04, SPK-1-01, HRN-1-11 (61 W, 475 ft)
  Chart limit at up to 100 W: 700 ft on 16/2 (415 ft on 18/2; loop 5 is past that, so one cable type, 16/2, for all five). At most three 30 W horns a loop: four (120 W) falls to 350 ft.
- Commands: `device set <tags> --zone "1 North" --cable U1H` (and 2 West .. 5 South); `device set AMP-1-01 --zone "1 North, 2 West, 3 Center, 4 East, 5 South" --cable "A1,(5)U1H"`; `spec from V2`, speaker cable code U1 -> U1H, home "To Zone Loops 1 to 5 (Five Home Runs)", note 3 reworded, note 5 added (land the five loops in parallel, barrier strip if the screws will not take five 16 AWG wires), `typical wiring V2 --wiring ... --keep-parts` (spec check passes). B01 note 1 rewritten for the five loops.
- Horns, baffle, strobes and taps unchanged (14 speakers, 391 W).
Issued `Specialty Steel Treating Inc.pdf`: 14 pages, 0 warnings. Looked at B01 and C01 (riser draws the five loops).
Left (code): the Zone Schedule names the loops "AMP-1-01, Ch 1..5" and the Amplifier Schedule lists only channel 1 (1 North, 90 W): Plot has no way to say "five loops on one output". U1H has no maker or part number (no source).

## Nov 9 look fixes
Backup: scratchpad/fixbak/look/Specialty Steel/. CLI: w33. Report: audit-nov9/look/A.md.
- Blank bands left and right, and the original's site photos missing: the plan cannot go up a scale (3/32" is 26 in tall on a 22.9 in sheet), so the bands now carry the original's photos. Seven site photos and the headend closet pair were cut from pa-design.pdf (200 dpi render, upright) and placed with `shape picture B01` (left column x 4.4, right column x 25.2, headend top left with the caption "Headend Closet in Office Area"); eight red dashed leaders (`plot act drawLine`) tie each photo to the spot the original points at.
- Notes moved to the right band: `plot act resizeNotes` B1 5.6 in wide at 26.0,6.9.
- AMP-1-01 bubble on "Inner Lab": `device tag AMP-1-01 --at -0.8,-1.7` (bubble above the plan on a leader; Inner Lab reads).
Issued `Specialty Steel Treating Inc.pdf`: 14 pages, 0 warnings (0 before). Cable Schedule identical before and after.
Left:
- "MDF (Office)" tag still sits on the Office room: moving the closet spot changes the measured lengths (tried 0.6 in up: seven runs grew 15 to 20 ft), so it was put back. The white patch beside it is the scan's own edge.
- G01 "Existing conditions" box: a picture placed on a page Plot draws does not print (tried, undone). The headend photo is on B01 instead. Code.
- Code: horn symbol with no aim, AMP cell text shrink. B01 still shows the evacuation map's arrows and stars (they are in the original's backdrop too).


## Nov 9 look pass 2 fixes

Build: PR #33 head f718e8d (scratchpad w33 CLI). Backup of the .plt before the first change: scratchpad fixbak/look2/<Job>/. Source list: audit-nov9/look2/C.md.

- Fixed (B01, page 4): plan tone applied. `sheet display "Specialty Steel" B01 --tone faded --opacity 100 --contrast auto` (contrast 13; `--contrast auto` alone left it in Color). The black machine blocks are now grey and the Devices stand out; the white rub-out patch by "MDF (Office)" is much weaker.
- Fixed: HRN-1-05 bubble no longer covers "Restroom" (setDeviceTag 0.4,0.1: sits right of the horn).
- Left: horn aim, symbol color, crushed "A1,(5)U1H" cell, system diagram: code side. G01 wall layout "not surveyed": no survey of the closet wall exists (only the photo on B01), so nothing to draw.
- Re-issued: Specialty Steel Treating Inc.pdf, 12 pages, Arch D, no warnings. Looked at page 4.

## Nov 9 v252 fixes
Backup: scratchpad/fixbak/v252b/<Job>/. CLI: scratchpad/w33 (289522a5 at the start; the hub moved it to a793159a, PR #212/#213, mid-run, and the final issue and page looks are on a793159a).
- Horns aimed as pa-design.pdf draws them: `device aim "Specialty Steel" HRN-1-01 HRN-1-05 HRN-1-08 --deg 180`; `HRN-1-13 HRN-1-12 HRN-1-02 HRN-1-07 --deg 270`; `HRN-1-06 HRN-1-09 HRN-1-10 HRN-1-03 --deg 90`. HRN-1-04 and HRN-1-11 (south wall) aim up into the plant, which is the unaimed direction.
Issued `Specialty Steel Treating Inc.pdf`: 12 pages, 1 expected warning (existing wall). Looked at B01.
- Nov 9 (hub): G01 wall sheet left out of the set (the existing MDF holds only the owner's patch panel and switch, so the page printed a sentence and nothing else). 11 pages.

## Nov 10 look pass 5 fixes

- B01: `device tag "Specialty Steel" VAR-1-02 --at 0.53,-0.75` (bubble now above its strobe, clear of HRN-1-06) and `device tag "Specialty Steel" HRN-1-05 --at 1.1,0.05` (bubble now right of its horn with a gap, no longer on the symbol).
- Note for code: a tag pin of 1.1 printed about 0.5 in from the symbol on this Arch D sheet, so the pin does not read as paper inches.
- Left: photo leader lines across the plan (not in this pass's list), blurry scan backdrop (plain plans come later).

- Nov 10 (hub), after tags PR #228: HRN-1-05 pin cleared; the bubble stands off its symbol by itself now.

## Nov 10 backdrop clean
Backup: scratchpad/fixbak/bg-nov10/Specialty Steel/. Build 97f7f1a4 (v300). Script: 09-specialty-steel/work/bg_nov10_clean.py.
- New backdrop `09-specialty-steel/plans/plant-plan-clean2.jpg` (2225 x 2601, same as plant-plan-clean.jpg) on B01. Box and 1/16" scale kept; all 19 Devices on the same spots.
- Taken off: grey paper cast and wrinkle shadows, the clip shadow and rub-out patch above the plan, the grey strip under it, 314 paper specks. Mild sharpen; thin lines on paper stretched toward black. Nothing drawn.
- Display: `--tone faded --contrast auto --opacity 100` (measures 0 now; was faded 17). `sheet plan` had reset it to Color, which printed the blocks solid black.
- Left: the picture is still a soft phone photo of the owner's evacuation map (route arrows, stars and numbered boxes are part of that print and stay); slight lean of the left wall (not squared, so Devices keep their place on the plan); the red dashed photo leaders are the job's own shapes, not backdrop.
- Issued `Specialty Steel Treating Inc.pdf`: 10 pages, 0 warnings; job check passes. Pictures: audit-nov9/img-bg10/specialty-B01-before.jpg, -after.jpg.

- Hub, Nov 10: B01 contrast set to 20 after trying 60 (60 filled the machine pads and hid their numbers).

## Nov 10 content check (checker D)
Backup: scratchpad/fixbak/content/Specialty Steel/. Read against pa-design.pdf (legend, tags, load math, title block) and quote-paging.xlsm (ESCNJ and Service Order tabs). 13 BDT30A horns (SKR-1 to SKR-13 as old tags), 1 wall baffle LENSSPKR8 (SKR-14), 4 voice-activated strobes, Algo 8301, TPU600-G2, headend closet in the office area, address, date 03/02/26, Rev A, load 391 W (design: 390 x 1.20 = 468 W, plus 1.2 W), notes on Vonage and bells, weekend / 2nd shift, 800 ft conduit option: match. Backdrop, crop, scale and display not touched.
- The quote's microphone was missing. quote-paging.xlsm ESCNJ: "LENSPAGMIC, LENS Goose Neck Microphone" x1. Fix: `bom add "Specialty Steel" --item Microphone --description "LENS Goose Neck Microphone" --maker "Eastern DataComm" --part LENSPAGMIC --qty 1 --system Paging`. On the BOM only: the design does not show where it goes, so it is not drawn.
- Re-issued: 10 pages, 0 warnings; `job check` passes.
- OPEN: the quote also lists "LENSPAGZONX, Additional LENS Paging 3 Zone Module" x1. It goes with LENSPAGAMP4, which the quote itself replaces ("TPU600-G2: USE THIS AMP NOT 250W"), and the design draws one 70 V loop with no zones. Not added.
- OPEN: quote lines with no part: "MISC, Spkr Brackets / MiSC Hardware" x1 and "LENSCC5, Connecting Cable (Paging)" x14. Not on the BOM.
- OPEN (logged): V4 strobe maker and part TBD (no original names one); the baffle row prints maker Bogen with part LENSSPKR8 (code); rack, shelf, power strip and receptacle print by others (the originals only show a photo of the closet); five 16/2 loops in place of the design's one 70 V loop (Nov 9 design fix).

## Nov 10 spot read fixes
Backup: scratchpad fixbak/spotC/Specialty Steel/. Faults from audit-nov9/look11/spot-C.md.
- Five Cable Schedule rows shared tag ZN-01-01. Cause: AMP-1-01's cable was "A1,(5)U1H", and Plot gives a counted cable one tag (the tag is Plot's). The five home runs already have their own rows (HRN-01-01, VAR-01-02, VAR-01-03, HRN-01-13, VAR-01-04, each "To AMP-1-01, Ch n"), so the count listed them twice. Fix: `device set AMP-1-01 --cable "A1,U1H"`. One ZN-01-01 row is left (amp to the zone loops, 35 ft); U1H is now 1,625 ft (was 1,765 ft with the four extra 35 ft rows). The B01 bubble reads A1,U1H.
- Typical V1 parts list and drawing named Bogen WBS8T725BR; the quote (ESCNJ) and the rest of the set say LENSSPKR8. Fix: `spec from V1`, part key text and product to "Eastern DataComm, Angled Metal Wall Speaker with Volume Control, LENSSPKR8", `typical wiring V1 --keep-parts`, `typical edit V1 --patch {parts}`. The drawn terminals and box size are still the library baffle's (no LENSSPKR8 part in the library).
- Typicals V1, V3, V4 said "U1" and "18/2 Speaker Cable"; the job runs U1H (16/2). Fix: in each spec the cable code U1 -> U1H and the callout "16/2 Speaker Cable (U1H)" (`typical wiring`, spec check passes), `typical edit V1|V3|V4 --default-cable U1H`, `typical edit V2 --default-cable "A1,U1H"`. The Legend no longer lists U1; the Cable Schedule's "out of step in 19 places" is gone ("Matches the plan").
- Microphone row Where cell "On the quote; the design does not show where it goes" -> `bom set --id bi1 --where "Location to be confirmed on site"`.
- LEFT, code: the U1H row words "6 runs looped through 19 speakers" (Plot counts cable rows, not speakers: the job has 14 speakers and 4 strobes); the Amplifier Schedule's one row (Ch 1, 1 North, 90 W, 15%) and the Zone Schedule's Ch 1 to 5 at 600 W each (zones and amps have no typed cells for this; Plot cannot say five loops on one output, logged Nov 9).
- Re-issued Specialty Steel Treating Inc.pdf: 10 pages, 0 warnings. `job check`: ok. Looked at B01, G01, V01, V02.

## Nov 10 backdrop round 5 (cleaned by us)

- B01 backdrop is now `09-specialty-steel/plans/plant-plan-clean5.jpg` (made from `plant-plan-clean2.jpg`, same 2225 x 2601 pixels, same box 8.614, 2.354, 14.984 x 17.517 in, 1/16" scale). Script: `09-specialty-steel/work/bg_round5_clean.py`. Cleaned by us: there is no plain plan from the owner, the source is the scanned evacuation map.
- Hidden, each cut tight to the mark and filled with the ground colour: the nine evacuation route arrows, the eight numbered exit boxes and the sixteen stars. Nothing was drawn or typed.
- Kept: every wall and partition, every room name, every machine block and machine number.
- Display put back as before: faded, opacity 100, contrast 20.
- Re-issued: 10 pages, 0 warnings, `job check` ok. 19 Devices unchanged, Cable Schedule 20 rows all the same as before.
- Still wrong: a small corner of the grey block left of the partition by block 43 is nicked where an arrow crossed it; a small hook is left at the top of the partition by 102; machine numbers on the black blocks (51, 52, 53, 50) are hard to read, as they are on the scan; a few short stray scan lines on the open floor are left.
- Pictures: `audit-nov9/bg-nov10/steel5-B01-before.png`, `steel5-B01-after.png`. Backup of the .plt from before this round: scratchpad `fixbak/bg5/Specialty Steel/`.
