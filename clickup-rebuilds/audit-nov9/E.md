# Audit group E (Nov 9): South Amboy, Saint James, YMCA Camp Mason, CPC High Point, Hazlet

Build: w33 (aa7e707a). Note: w33 has uncommitted local edits (`src/document/land-all.ts` modified, `test/ac12-land-all.test.ts` untracked) that are not mine, so "current build" = aa7e707a plus those edits.
Evidence: audit.pdf (page numbers are PDF pages), results/*.issue.json, device/panel/typical CLI output. Fixes marked "tested" were tried on my own copies under scratchpad/E/jobs, not on the audit copies.

---

## South Amboy: BETTER 4 / MATCH 4 / SHORT 11
Verdict: device scope matches the survey exactly, but the head-end BOM and panel pages are wrong for this job as issued. Most of it is job data left over from before PR #144/#145. Three Plot bugs keep it from matching the calc.

**Scope (MATCH):** 79 NDEB (C1), 11 AD-400 (C2), 32 GWE, 4 PIM400-1501, 24 door-ajar points (17 MS/HS + 7 ES), 5 take-over readers, 2 servers. This matches the gap log's 79/80 and the ES legend (NODE 7). Parts that match the calc: NDEB part number, AD-400, TrimCo 5022 x79, MC-GWE x32, MC-PIM400-1501-LC x4, MC-MTB15 x5, IPMC-UL x80, cards x200, AA packs x16.

SHORT:
1. **Head-end BOM wrong (high; job data plus Plot schedules/BOM and panel layouts).** G06 (p17) buys Trove2M2 x4, LP1502 x4, MR52 x15, AL600ULACM x4, AL400ULPD8 x6, BT126 x20. The calc (ms-hs-ac-calc + es-sensors-calc) buys MC-MP1502 x5, MC-MR52 x2, MC-MR16IN x2, MC-LP1501 x4+1, MC-T1MK1F4SQMC x3 and MC-T2MK7F8MC x1. On H03 (p20), all 16 GWE land on board A Reader 1, yet 7 MR52 are still drawn. The issue keeps the boards the doors went out on before (build.ts "heldHere", bughunt 38), so the gateway-chain fix from PR #145 never shrinks the panel.
   - Job-side: `panel set "South Amboy" ACP-1-02 --model "MonitorCast MP1502"`, the same for ACP-1-03 and ACP-1-01, and `panel set "South Amboy" ACP-P1-01 --model MC-LP1501`. Tested: the MP1502 panels become a Trove1 kit with one MC-MP1502.
   - Plot code (panel layouts): (a) held boards should drop once a chain frees their ports. (b) There is no way to put two MP1502s, each with its own 8-GWE chain, in one Trove1 as the calc does. Plot says "Too many gateways (16 on Reader 1)" and "Too many boards: needs 4, kit holds 2", so 32 GWE need 4 panels and 4 kits where the calc has 2. (c) The kit part prints MC-T1MK1F4SMC; the calc and the ES legend say MC-T1MK1F4SQMC. (d) An i-PRO (MonitorCast) panel flags library Mercury Typicals A1/E1 as "Two systems". MC- boards are Mercury hardware.
2. **79 "No gateway: D-1-xx ... no GWE (Type M10)" warnings (medium; Plot code, library/parts in wireless.ts).** Job M1's key text "Wired Wireless Gateway, RS-485 (PIM400 mode)" matches `/PIM400/` before `/GWE/` in GATEWAYS. The GWE is read as an AD-line PIM400-485, so no NDEB pairs with it. Job-side (tested, clears all 79): `device set "South Amboy" GWE-1-01 … GWE-1-32 --typical M10`. Cable tags then become GW-xx-yy, with relabel warnings.
3. **Door-ajar points still on intrusion I1 (medium; job-side).** The issue fails with "Intrusion alarm (must fix): No free zone: DPC-1-01…24". S01/S02 intrusion sheets print, and the points do not land on an MR16IN. Tested fix, after which `check` passes and S01/S02 drop: `device set "South Amboy" DPC-1-01 … DPC-1-24 --typical E1` then `device block "South Amboy" DPC-1-01,…,DPC-1-24 --block DC`. Afterwards, B01 note 7 points at {sheet:typical:I1} and prints plain text (shared gap 9), so edit it with `sheet notes "South Amboy" B01 --edit 7 --text "…"`.
4. **Not landed: PIM-1-01..04 and SVR-1-01/SVR-P1-01 network cables (low; job-side).** Tested fix: `closet land-all "South Amboy"`.
5. **Door contacts GA-4460A (medium; Plot schedules/BOM).** Plot buys 103: one on each of the 79 C1 NDEB doors plus one per monitor point (24). The calc buys 50+20 = 70, and the ES legend says "DPS GA-4460A 18" for 7 points. Plot cannot say one point = N contacts in series (42 MS/HS doors, 18 ES doors). Whether the NDEB doors get a GA-4460A is a design call: the calc buys none for them.
6. **No-Typical Devices print no part on the BOM (low-medium; Plot schedules/BOM).** SVR has Model NVR-SFL-1-4TB-V5, but G06 prints "Access Control, no Typical yet" with a blank maker and part. Loose items: `bom set "South Amboy" --ref EV3 --part 8943`; the AA packs have no maker/part (Duracell PC1500); the 993R rim AD-400 is only in words, not on its own row.
7. **Cable lengths missing on B02/B03/B04 (medium; shared gap 6, still OPEN).** 31, 12 and 7 cables print no length.
8. **`{sheet:riser}` resolves to the first riser (low-medium; Plot notes, floor plan).** On B04/B05 (Elementary), note 3 prints "See C01", but C01 is the MS/HS riser; the Elementary riser is C02. Hazlet has the same bug.
9. **Take-over doors still buy L cable (low; gap 13 still OPEN).** G06: "L … 5 runs".
10. **Cover wrap (low; gap 16 still OPEN).** p1 splits "Elementary / School" and "South / Amboy, NJ" over lines.
11. **Small print issues (low; front and panel layouts).** On the Drawing List (p3), G05 and S01 have no X at Rev 0 though they print in the set. On H03, the "PDB1: P…L" words in the DPS1/DPS2 boxes sit under key bubble 8. L01 warns that A1's fire-alarm words say fail secure while the Typical is Fail Safe; fix with `typical edit "South Amboy" A1 --fireAlarm "…"`.

BETTER: the full set (2 risers, 4 panel details, Board/Point schedules, door details, wall layouts, Cable Schedule), where the original is two survey layouts; old tags kept; reach checks (CR-1-14/15 vs GWE 30 ft, CR-1-44 255 ft); MonitorCast licenses and cards on the BOM.
Gap-log re-check: the Nov 3 walk bug (B04/B05 Notes under the north arrow) is FIXED: Notes now print top right (p7, p8). Gap 1 is only half fixed (see SHORT 1).

---

## Saint James: BETTER 5 / MATCH 2 / SHORT 2
Verdict: sendable. It is better than the 3-page school plan, with one open library gap.

MATCH: 5 cameras at Doors 5, 4, 3, 1 and 10 (B01, p4); CH52-E on the Camera Schedule (p10) and BOM (p9).
SHORT:
1. **CH52-E vs CH53-E on the same set (medium; library/parts, gap 1 still OPEN).** Legend (p2): "360° camera, exterior (CH53-E)". BOM row: "R1 Verkada CH53-E Multisensor" with part CH52-E. O01 (p11) title and key item 1: "Verkada, Multisensor Camera, CH53-E".
2. **Riser added since Rev 0 shows unissued (low; cover/front).** C01 (p5) is new on this build (the Nov 3 PDF had 10 pages and no riser). The Drawing List (p3) has no X for it, though it prints in the set.

BETTER: riser, Cable Schedule with lengths and a 1000 ft box order, BOM with LIC-CAM-MLT4-3Y-CAP x5, Camera Schedule, details and wall layout, field-verify notes. The one "TO MDF" label at the closet end works (PR #143).

---

## YMCA Camp Mason: BETTER 4 / MATCH 2 / SHORT 5
Verdict: scope and parts match the survey one for one. The open items are drawn-part mismatches and the outdoor-cable and campus gaps.

MATCH: 4 cameras where the survey puts them, with headings (B01 p4 vs layout.pdf). Every elements.pdf part is on G04 (p10): CH53-E + XLARM + CORNER-1 + POE-60W + PEND-1; CB62-E + SJBOX; CY53-E + YJBOX; CD43-E + LBRAC + SJBOX.
SHORT:
1. **Two issue warnings: drawn part ≠ key row (medium; library/parts).** R2 lists ACC-MNT-PEND-1 but draws HPEND-1. Q1 lists CB62-E but draws CB53-E. These are real job-data gaps. R2 can take a library part on the desk ("Use a library part"). Q1 cannot: there is no CB62-E part in the library (gap 1 OPEN). The CLI way, `typical terminal … --edit '{"op":"replacePart","part":…,"with":{whole PartSpec}}'`, needs the whole part JSON and cannot look up a library part.
2. **TBD row on the BOM (low; job-side).** "Junction Box (See Note 2), TBD/TBD x2" for R1 and R2, though R1 already has a YJBOX. Remove the row with `typical edit "YMCA Camp Mason" R1 --patch '{parts:[…]}'` and the same for R2. N2 fiber also prints part TBD.
3. **Barn run on indoor cable (low-medium; gap 3 OPEN).** A1 prints "Plenum, Indoor" for the outdoor run to C-1-02.
4. **Both closets on one "1st Floor" band on the riser (low; gap 4 OPEN).** C01 p5.
5. **Notes over the aerial (low; floor plan).** The Notes block prints top right as a white box over the photo (lake edge). No devices are covered.

BETTER: riser with fiber backbone, Cable and Camera schedules, licenses (LIC-CAM-3Y-CAP x2, MLT2, MLT4; the survey lists none), surge protector on Q1, details.

---

## CPC High Point: BETTER 4 / MATCH 3 / SHORT 7
Verdict: device scope matches the quote, but the Cable Schedule lands strobes on cabinets in other buildings. You could not send it as is.

MATCH: 13 RECT-37 strobes (4 interior + 9 exterior = quote LENSRECT37B x13); 3 EXP (quote LENSEXP-2 x3); 3 Algo 8180 (quote 8180-IC x3); stopper station LDS at the MDF; UPS 1500 VA x3 on a wall shelf (quote LENSUPS1500 + shelf x3).
SHORT:
1. **Strobe landings ignore buildings (high; Plot code, LENS lens-power.ts lensLandings).** Cable Schedule p18:
   - ST-E-1-05..08 (Health Services, cable "To IDF HS") land on EXP-1-01, which is in the MDF in Admin.
   - ST-E-1-09 (Girls Residence) lands on EXP-1-02 (Health Services).
   - ST-I-1-03 (Health Services) and ST-I-1-04 (Girls Residence) land on EXP-1-01.
   - EXP-1-03 (IDF GR) gets nothing.

   lens-design.pdf puts Exp-1 at IDF Health Services and Exp-2 at IDF GR. The Nov 3 PDF has the same error, and it is not in the gap log. Job-side, tested (landings come out right): `device set "CPC High Point" ST-E-1-05 ST-E-1-06 ST-E-1-07 ST-E-1-08 ST-I-1-03 --panel EXP-1-02` and `device set "CPC High Point" ST-E-1-09 ST-I-1-04 --panel EXP-1-03`.
2. **Quote items missing or unpriced on the BOM (medium; schedules/BOM plus job-side).** G06 p19: EXP prints "LENS, no Typical yet" with no part (quote LENSEXP-2). IP Speaker prints "no Typical yet" with no part, though Model is Algo 8180-IC. Absent: LENSWARNSIGN1 x13, IPTA-IFS, SSF-1YR-USR-TIER 2, SS-CPF-2, LENSINTPAG2, LENSINTTEL2, LENSCC1. Job-side, for example: `bom add "CPC High Point" --item Sign --part LENSWARNSIGN1 --qty 13 --system LENS --description "Emergency When Flashing sign"`, and the same for the others. Plot: no-Typical Devices should print their Model; there is still no IP speaker Typical (gap 1 OPEN).
3. **Two controller cabinets (medium, verify).** G06 buys X5 "LENS IP Head End Cabinet" and X6 "LENS-2 Controller Cabinet" (for the PA tie-in). The quote has one LENSBASE2 (noted "LENS2->LENSIP") plus the LENSINTPAG2 bundle.
4. **X2 drawn part mismatch (low-medium; job-side).** X2 lists STI LENSLD1 but draws SS2400LD-EN. Swap with a library part.
5. **IPS-1-01..03: no back box, voltage or label (low; gap 1 OPEN).**
6. **No building names on the aerial (low; floor plan).** B01 (p4) is a bare aerial with no building names; the original marks each building. The CLI has no text-shape command, so add labels on the desk.
7. **B01 NTS warning on a site photo by intent (low; gap 2 OPEN).**

BETTER: plans on the architect's vectors per building, campus and building risers, LENS Device and Zone schedules, X1–X6 details with power checks, Cable Schedule with outputs, wall layouts.

---

## Hazlet Schools: BETTER 4 / MATCH 3 / SHORT 7
Verdict: counts and parts match every legend exactly. The remaining items are small labelling issues.

MATCH: Beers Street 3 CSD2X2VRU + 2 SPT15A; Middle Road 17 MB8TSLVR + 3 SPT15A; Cove Road 1 CSD2X2VRU (G06 p17 vs the four layout legends); red notes carried over, including the phones note.
SHORT:
1. **`{sheet:riser}` prints "See C01" on every school (low-medium; Plot notes, same as South Amboy).** B02, B03 and B04 should point at C02, C03 and C04.
2. **Existing PA not marked Existing on the riser (low; riser).** On C01–C04 (e.g. p9), PA-1-0x is a plain box. The rest of gap 1 now works on this build: the Zone schedule shows "Fed By PA-1-01/02/03, Ch 1" and there is no made-up AMP box.
3. **B02 note 4 refers to marks that are gone (low; job-side).** It says "Circled rooms (on the plan)", but the circles were cleaned off. Fix: `sheet notes "Hazlet Schools" B02 --edit 4 --text "Rooms with a V3 speaker: …"`.
4. **Zone schedule columns blank (low; schedules).** K02 (p19): the Zone column is blank (codes print under Name), and Channel W, Load % and Longest Run are blank.
5. **No scale, so no cable lengths (low; gap 8 NOTE).** All four plans print NTS. Plot could allow NTS on purpose.
6. **Open shared gaps (low).** Gap 3: tags number across schools. Gap 5: Systems Description is per Sheet. Gap 7: no MB8TSLVR in the library.
7. **Plan title clipped (low; floor plan).** B01 (p4): the plan's own title "Grades 5 & 6 Floor Plan" is cut at the right viewport edge. The Nov 3 walk issue (Notes over the title) is gone: Notes now print bottom right.

BETTER: per-school paging risers, AV/Paging schedule with taps, Zone and Amplifier schedules, V1–V3 details, BOM.
