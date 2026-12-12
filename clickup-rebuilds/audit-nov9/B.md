# Audit group B (Nov 9): Avon, Noor-Ul-Iman, Noor-Ul-Iman Add-on, Somerset, Kent Place, Specialty Steel

Build: PR #33 head aa7e707a (scratch w33). Sets read: `scratchpad/audit/jobs/<Job>/audit.pdf`, results JSON beside them. Originals under `clickup-rebuilds/NN-name/originals/`. Read-only: experiments ran on private copies under `scratchpad/auditB/jobs/`, never on the real jobs.

## Across all six jobs (read these first)

- **X1. HIGH, Plot code (schedules/BOM), a regression.** The BOM no longer buys the Model typed on paging Devices (speakers, horns, volume controls, amplifiers). `bom.ts modelRow()` now returns a typed-model row only for camera and intercom parts (a Somerset fix). So the `typedPart()` path written for Kent gap 7 never runs for amps or speakers. Kent Place is hit hardest (see K-S1). Specialty Steel's baffle cannot take its quoted model for the same reason.
- **X2. Low, job-side, plus a Plot warning gap.** This build adds a riser C01 to one-closet jobs (good: closes Noor gap 8, Somerset gap 13 and Specialty Steel gap 2). But C01 is left out of the recorded revision in 5 of 6 sets (`front show` drawingList shows C01 `issued: []`), so the Drawing List prints no X, and Issue gives no warning (same as Kent gap 12). Fix for each job: `plot front revision "<job>" --edit <rev> --put-in C01` (Avon and Specialty Steel use rev A; Noor, Add-on and Somerset use rev 0).
- **X3. Low, job-side.** Cable Types with no maker or part number on the BOM: Avon L6, and Kent and Specialty Steel U1 (the Manufacturer column prints "18/2" or a description). Fix: `plot cable edit "<job>" U1 --maker <maker> --partNumber <pn>`.
- Company phone on the title block is not the same across jobs: Avon, Noor and Add-on print 201-457-3311; Somerset prints 888-902-4091, which is EDC's number on all the originals (Avon gap 15 is still unanswered).

---

## Avon: BETTER 6 / MATCH 2 / SHORT 7
Verdict: the scope and the calculator parts line up exactly, but a new AC12-at-door rule takes the 3 AC12s off the MDF wall layout. The same rule (plus a schedule bug) sends 2 gateway cables to the wrong board. Fix both before this set goes out.

**SHORT**
1. **AC12 "at its door" rule catches closet AC12s.** Plot code (wall/panel layouts + issue checks, commit 96044fa5, `panel-at-door.ts`). Medium.
   - Issue gives 3 warnings, "ACP-3-0N is an AC12 at its door, but no cable takes it home". The ACPs are placed on B03 at the MDF with Location "MDF (201A)".
   - G02 (p10) no longer draws ACP-3-01..03. Its key lists only the rack and AL600, and the gap log's Nov 3 set had 3 AC12s on the wall.
   - G03 (p11): GW-03-01 and PIM-03-01 read "Estimate: to the controller at the door".
   - Tested workaround on a copy: delete the 3 ACPs, then re-add each unplaced with `plot device add Avon --block ACP --floor 3 --tag ACP-3-0N --model AC12 --location "MDF (201A)"`. The AC12s come back on G02 and the H01 terminations stay correct, but the set then warns "3 Devices are Unplaced".
   - Plot fix: `panelAtDoor` should skip an AC12 whose Location or home closet names a closet.
2. **The Cable Schedule ignores the Panel field.** Plot code (schedules). Medium.
   - G03 p11 terminates PIM-03-01 (GW-3-02, Panel ACP-3-03) and GW-03-01 (Panel ACP-3-02) both on "ACP-3-01, board A".
   - H01/H02 (p13-14) put them correctly on ACP-3-03 and ACP-3-02.
   - On paper this puts an AD PIM on an ENGAGE controller. The original's note says "Do not mix Engage (GWE) and AD (PIM) gateways on a single controller". Floor 1-2 rows print a generic "Access Control Panel" with no board.
3. **The riser calls the PIMs GWE.** Plot code (risers). Low.
   - C01 (p7) prints "To Schlage GWE Gateways (Typ. of 3): GW-2-01 thru GW-2-03" and "(Typ. of 2): GW-3-01, GW-3-02". GW-2-03 and GW-3-02 are PIM400s.
   - Floors print 1st/2nd/3rd while the plans say Ground/First/Second.
4. **Gateway coverage.** Plot code (floor plan) plus job-side. Low-medium.
   - The original draws one reach circle per gateway: green for ENGAGE, red for AD.
   - Plot's Coverage layer is hidden on B01-B03. Job-side: `plot sheet layer Avon B01 Coverage --show`, then the same for B02 and B03.
   - Once shown, it also draws a circle on every C1 lock (render of B03 on a copy: circles centred on WL-3-01..05), all in one color. The cause is `radio-range.ts partRole`: C1's title "Wireless Mortise Lock on its ENGAGE Gateway" misses LOCK_WORDS (/wireless lock/) and hits GATEWAY_WORDS ("Gateway").
   - The Legend still has a single "Gateway" symbol.
5. **C01 left out of rev A** (X2): `plot front revision Avon --edit A --put-in C01`. Low.
6. **BOM vs ac-calc.xlsm Parts List.** Low.
   - Other Items is now empty, so these calculator lines are missing: 3 EDCPC6-30-WH patch cords and 5 PC1500BKD AA 24-packs. Instead Plot buys a 1000 ft CAT6 box for 75 ft of AC12 patching.
   - Plot prints AL600ULACM; the calculator sells AL600ULACMCB.
   - The Von Duprin part is cut short ("9827-EO-F-US26D-3'-LBR-499F + RX-LC" against the calculator's "…499F-LBS-PBT=US32D-SNB-WD-HMF" plus a separate "Switch Kit-RX-LC-CON").
   - L6 has no maker or part number (X3).
   - Job-side: `plot bom add Avon --description "Cat6 patch cord" --part EDCPC6-30-WH --qty 3 --system "Access Control"` and `plot bom add Avon --description "AA battery 24-pack" --part PC1500BKD --qty 5 --system "Access Control"`.
7. **Leftover gap-log items, still open.** Low.
   - Legend abbreviations still list IP, MD, NC and VLAN, which the set never uses (gap 12).
   - The C3 pair drawing on L01 shows the push bar but no vertical rods (gap 3).

**BETTER:** door Typicals C1/C2/C3 and gateway Typicals M1/M2 (the original had none); BOM; cable schedule; wall layout; H sheets; cover, legend and drawing list; L6 shielded twisted pair, which is better than the original's 18/4.
**MATCH:** 26 locks (23 LEBMS + 1 LEBMD + 2 AD-400) and 8 gateways (6 GWE + 2 PIM) per floor, the same as design.pdf p1-3. The calculator's GWE 6, PIM 2, AC12 3, LIC-AC-5Y-CAP 26, LEBMS 23, LEBMD 1 and AD-400 2 all match.
**Gap log:** 13 (System blank) and 14 (no back box) are fixed. 12 is partly fixed (Legend now says "Wireless lock, interior"). 3, 8-11 still open (8-11 not re-tested).

## Noor-Ul-Iman: BETTER 6 / MATCH 2 / SHORT 3
Verdict: a full match on scope, and better on every sheet. Only small cleanups are left.

**SHORT**
1. **C01 left out of rev 0** (X2): `plot front revision Noor-Ul-Iman --edit 0 --put-in C01`. Low.
2. **Ditek surge text with no surge part.** Plot code (typicals/details). Low.
   - O01 (p11) N2/N3 still read "To Ditek Surge Protector in IT Room", and there is no surge protector on G01 or G03. Gap 10 says FIXED in PR #143, but this set still shows it.
   - It cannot be fixed from the command line: `plot typical terminal Noor-Ul-Iman N2 --edit '{"op":"setHome","cable":"A1",...}'` refuses with "A1 is not a lock cable".
3. **BOM "Junction Box (See Note 2)" has maker and part TBD (x2).** Library N16 family. Low.

**BETTER:** view cones; home runs on J-hooks with lengths (17-92 ft); camera schedule (heading, purpose, reach); 3 Typicals; wall layout and rack; riser C01 now present (gap 8 resolved).
**MATCH:** 8 cameras (1 CD43-E, 1 CD63-E, 6 CM42) at the survey's spots (design.pdf p1 legend against BOM p9).
NOTE: the site address is still blank on the cover (open fact for Isaiah).

## Noor-Ul-Iman Add-on: BETTER 5 / MATCH 1 / SHORT 4
Verdict: the camera count and BOM match the survey exactly and the set is far fuller, but the cleaned aerial still shows smudges.

**SHORT**
1. **The aerial was cleaned outside Plot and the roof shows blurred patches** (B01 zoom around the MDF). Plot now has `plot shape wipeout`, so gap 1 has an in-Plot tool. Job-side: re-place the original aerial, then `plot shape wipeout "Noor-Ul-Iman Add-on" B01 --box x,y,w,h --color plan` over each callout. Low.
2. **C01 left out of rev 0** (X2): `plot front revision "Noor-Ul-Iman Add-on" --edit 0 --put-in C01`. Low.
3. **BOM in an existing IT room.** Low.
   - G03 buys a new PP-1 patch panel and an NM2 cable manager, which are not marked by others.
   - The switch, UPS and PDU print as invented models marked "by others" (JL677A, SMX2000LVUS). The gap log calls this room network by others.
   - Job-side: `plot gear set "Noor-Ul-Iman Add-on" MDF PP-1 --by others` and the same for hcm0. Or keep PP-1 if EDC really supplies it.
4. **The Notes list prints top right over part of the aerial and Issue does not warn.** The gap log's desk-vs-issue difference is still there. Low.

**BETTER:** professional symbols in place of the survey marks; cones; 1" = 40' scale; cable schedule (61-92 ft); camera schedule; 4 Typicals.
**MATCH:** 6 cameras (2 CD43-E, 1 CD63-E, 1 CM42, 2 CD43), the same as layout.pdf's legend, BOM p9 and camera schedule p10.

## Somerset County ES: BETTER 6 / MATCH 2 / SHORT 6
Verdict: the Phase 1 hardware matches the quote item for item. Licenses, two loose items and cable buying still differ, and all are job-side fixes now.

**SHORT**
1. **Licenses are 3-year; the quote sells 5-year** (LIC-AC-5Y-CAP x3, LIC-TD-5Y-CAP x1). G04 p10 prints LIC-AC-3Y-CAP and LIC-TD-3Y-CAP. Job-side: `plot schedule licenses "Somerset County ES" 5`. Medium.
2. **Two quote items are missing: ACC-AD-BP and ACC-EV3-1.** Job-side:
   - `plot bom add "Somerset County ES" --description "AD34 backplate, black" --maker Verkada --part ACC-AD-BP --qty 1 --system "Access Control"`
   - `plot bom add "Somerset County ES" --description "DESFire EV3 cards, pack of 100" --maker Verkada --part ACC-EV3-1 --qty 1 --system "Access Control"`
   - Low-medium.
3. **Issue warning: "Typical A2 key 4 lists XMS2, but its wiring drawing still draws Bosch DS160".** This is a real data mismatch: the BOM buys the quoted XMS2 while the drawing shows a DS160. There is no XMS2 part in the library, so the only CLI fix is `typical terminal … replacePart` with a full part spec. Plot library (parts). Low.
4. **Cable buying.** G04 orders 1000 ft boxes of A1, E1, E2, L1, L2 (a 10 ft run), L3 (a 10 ft run) and L4, plus one 500 ft reel of the composite L. The quote buys 1 banana roll and two 1000 ft reels. The composite now prints as one line (gap 16 partly fixed); short leftovers still buy whole boxes. Plot code (schedules/BOM). Low.
5. **C01 left out of rev 0** (X2): `plot front revision "Somerset County ES" --edit 0 --put-in C01`. Low.
6. **The original's photos are missing, and Phase 2 is plain gray text boxes.** The original carried door photos. Plot can now place them (`plot shape picture`, `plot front cover-picture`) and has a Future status (`plot device status … future`), but the job uses neither. Job-side. Low.

**BETTER:** H01/H02 and termination schedule; I01; K01 (now prints Verkada TD53; gap 8 fixed); wall layout ("Existing Rack (by others)" once; gap 17 fixed); riser C01; 24 VDC advice for the 195 ft maglock run.
**MATCH:** Phase 1 scope (AC-1 TD53 + M450 + PIR + push button + FA release, AC-5 HES 9500 + AD34, 2 time clocks, AC42-1), the same as design.pdf. Quote hardware (TD53, 3 AD34, AC42, ACC-BAT-4AH, M450, 2 GRI 4460A, AL600ULACM, XMS2, 623RD EX, 9500-630) all on G04.

## Kent Place: BETTER 6 / MATCH 3 / SHORT 8
Verdict: the scope is complete and the set is far beyond the 4-page original. But this build's BOM buys the wrong paging parts (a regression), so the set cannot go out until X1 is fixed.

**SHORT**
1. **The BOM ignores typed paging models (X1).** HIGH, Plot code (schedules/BOM).
   - G10/G11 (p23-24) buy:
     - 58 S86T725PG8WBR, plus RE84 and TB8 for each (the job types 52 CSD2X2VRU + 6 SEC4T)
     - 9 WBS8T725BR (typed MB8TSLVR)
     - 28 SPT15A (typed 24 SPT15A + 4 BDT30A)
     - 11 AT35A (typed AT10A)
     - 8 NQ-A4060-G2 (typed 4 NQ-GA40P3, 2 NQ-GA20P2, 1 NQ-A2120)
   - The job's own earlier issued set (`jobs/Kent Place/Kent Place Set.pdf`) bought CSD2X2VRU 52, SEC4T 6, AT10A 11 and BDT30A 4.
   - K01 (p32) also prints NQ-A4060-G2 for all 7 amps. So gap 7 is fixed only on the wall layouts.
2. **3 Paging must-fix warnings.** These are real job data: Plot now reads the typed amps' watts.
   - AMP-1-07 carries 55 W on 40 W; AMP-1-03 22.5 W on 20 W; AMP-1-02 45 W on 40 W.
   - The designer picks the fix, for example `plot device set "Kent Place" AMP-1-03 --model NQ-GA40P3`, or move speakers with `plot device set "Kent Place" <SPK tags> --zone "<zone>"`.
   - Medium. Issue checks watts from the typed models while the BOM buys 2 x 120 W amps, so the two disagree until X1 is fixed.
3. **35 "cable carries the old label from revision 0" warnings.** Plot code (schedules), low-medium.
   - No one edited the job; the build re-tagged the cables: HRN-01-xx became SPK-01-xx on 28 horns, and AMP-01-07..13 became AMP-01-01..07.
   - The new tags are the right ones (the old set tagged AMP-1-01's cable AMP-01-07).
   - Job-side: nothing was installed, so issue a revision 1: `plot front revision "Kent Place" --description "Reissued: cable tags corrected"`.
4. **"Not landed: PA-1-01's cable PA-01-01" (gap 5, still open).** Plot bug: `device set --switch` refuses because PA-1-01 is not an IP Device. Low.
5. **Wall-arm mounts (gap 8).** The BOM buys 21 ACC-MNT-LBRAC-1, while EDC orders arm mounts. Library N20 "Verkada CD52-E Outdoor Dome – Wall Arm" now exists. Tested on a copy: `plot device set "Kent Place" C-1-31 C-1-32 C-1-33 C-1-34 C-1-35 C-1-36 C-1-37 C-1-38 C-1-39 C-1-40 C-1-41 C-1-42 C-1-43 C-1-44 C-1-45 C-1-46 C-1-47 C-2-19 C-2-20 C-2-21 C-2-22 --typical N20` gives ACC-MNT-ARM-1 x21 + ACC-MNT-PEND-1 x21. Job-side. Low-medium.
6. **Licenses are 3-year; EDC quoted 5-year (gap 9).** `plot schedule licenses "Kent Place" 5`. Medium.
7. **The riser and BOM still count the speaker line as home runs.** C01 (p8) draws "(106) U1" home runs and the BOM says "106 runs", while the cable schedule now chains the 70 V loops. U1 has no maker or part number (X3). Plot code (risers/BOM). Low.
8. **26 ACC-MNT-8 pendant caps are not modelled (gap 10).** There is no CM42 pendant Typical. Low.

**Issue warnings that are real design findings Plot caught (the original missed them):**
- 5 cameras are 320-405 ft from the MDF and CR-1-06/07 are 285-290 ft (F1).
- Fix: `plot closet add "Kent Place" --floor 1 --name "IDF FH" --room <room>`, then `plot device set "Kent Place" C-1-21 C-1-22 C-1-38 C-1-39 C-1-60 CR-1-06 CR-1-07 --closet "IDF FH"`. The designer has to pick the room.

**BETTER:** 44-page set (riser, patching, wall layouts, panels, schedules, typicals); the F1-F3 findings; the 70 V loops now chain (U1 5,205 ft and 6 boxes, against 14,835 ft and 15 boxes in the earlier set); wall layouts key the typed amp models; the SW-2 PoE warning (gap 4) is gone; per-floor stacked plans.
**MATCH:** 63 CM42, 21 CD52-E and 5 CH52-E, the same as design.pdf p4 totals (the 13 against 12 fisheyes is finding F3); 19 reader doors + 8 intercoms = 27 card readers on p4; first-floor paging counts from the Bogen plan (52+6+9+24+4+11 = 106).

## Specialty Steel: BETTER 5 / MATCH 2 / SHORT 5
Verdict: PR #153's paging fixes are live on this build (TPU600-G2, loop cabling, riser), and the BOM matches the quote. One real design question is surfaced but not warned.

**SHORT**
1. **The loop is far past its length limit and Issue says nothing.** Plot code (schedules/paging checks). Medium.
   - K02 (p11) prints "Longest Run 1330 ft" against "Max Allowed 104 ft" on 18 AWG at 391 W.
   - 18/2 for a 1,330 ft, 391 W loop is a real sizing problem (the quote priced about 800 ft). Either the check needs a loop rule or the cable needs upsizing; Plot should say which.
2. **C01 left out of rev A, and the riser draws home runs.** `plot front revision "Specialty Steel" --edit A --put-in C01`. C01 (p5) draws "(18) U1" home runs while G02 chains the loop. Low.
3. **The wall baffle is the wrong model.** G03 buys WBS8T725BR; the quote sells LENSSPKR8, an angled metal wall speaker with volume. A typed Model would not reach the BOM (X1). Low.
4. **V4 strobe prints maker and part TBD (x4) (gap 9).** The quote has no strobe either. K02 counts 14 speakers and leaves the 4 strobes out (gap 8 still open). Low.
5. **The original's pictures are missing and the map's marks remain.** pa-design.pdf carries closet and mounting-spot photos, product photos and the aerial; B01 still shows the evacuation map's arrows and stars. Job-side: `plot shape wipeout "Specialty Steel" B01 --box …` and `plot shape picture "Specialty Steel" B01 --file … --box …`. Low.

**BETTER:** Amplifier Schedule TPU600-G2, 600 W, 65% (gap 1 fixed); 70 V loop chained, 1,330 ft and 2 boxes (it was 3,450 ft and 4 boxes; gap 3 fixed); paging riser (gap 2 fixed); Max Allowed now prints as a whole number (gap 7 fixed); BDT30A Typical V3; 14-page set against 1 page.
**MATCH:** 13 BDT30A, 1 baffle (SKR-14), 4 VAR, the amp and the 8301, the same as pa-design.pdf; 8301, TPU600-G2 and BDT30A x13 the same as the quote's ESCNJ sheet.

## Not re-tested (would need the desk or more set-up)
- Desk-only items: Avon gap 8 and the desk Notes moves.
- Avon gaps 9-11, Noor gap 2, Somerset gaps 3, 5, 6, 7, 9, 10, Kent gaps 1-3 and 6, Specialty Steel gaps 4 and 6.
