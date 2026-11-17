# Job 174: Northern Valley Regional HS at Demarest, public safety ERCES (ClickUp 17tn9e9jn1p, KAL-778)

- Job: "Northern Valley Demarest ERCES/Northern Valley Regional HS at Demarest ERCES.plt". Built Nov 17 on branch kal-778-174 with `174-nv-erces/work/build.sh <scratch dir>`, issued with `174-nv-erces/ic.sh`. 14 Pages, 36 Devices (1 BDA, 29 antennas, 6 splitters and taps). Typical check passes. Job check fails only on the two blurry plan pictures (gap 12).
- New kind: an emergency responder radio coverage system (ERCES, NFPA 1221 / IFC 510) for the fire code, on Bergen County's P25 700 MHz system. It has one Wilson Public Safety BDA (770001, Class A 1 W license 770052) with a 24-hour battery kit (772002) and a remote annunciator (780001) in the 2nd-floor JC, a roof donor on a sled, and a passive coax DAS on floor 1 with 29 omni antennas, 5 two-way splitters, 22 antenna taps and one spur tap. Jobs 106 and 169 were commercial WilsonPro cellular boosters. None of jobs 1 to 173 had a public safety BDA, a battery kit, an annunciator, or splitters that branch a trunk.
- Originals (/mnt/project-files/clickup-rebuilds/174-nv-erces/originals/, also in rev-g1.zip):
  - References/NVRHS_Demarest_Wilson_PS_ERCES_RoMBoM_102626.pdf: Wilson's design and rough-order BOM, Oct 26. Its plans are on pp. 8-9, the schematic and SOW breakdown on pp. 10-11, and the ERCES wall footprint on p. 23.
  - Internal/Northern_Valley_Demarest_ERCES_Wilson_Pro_1.3_Rev_G1.xlsx: EDC's labor and parts calculator, with the Bill of Materials tab from Gabe's Nov 10 BOM, Rev G1.
  - Internal/Gabe_ERCES_BOM.pdf, Customer/Northern_Valley_ERCES_EDC_Scope_Rev_G.pdf, and Internal/Northern_Valley_ERCES_Brief_for_Len_Rev_G.pdf. The Old Tappan files are the sister school and were not rebuilt.
  - Copy them to `<scratch>/orig/` as wilson.pdf (the Demarest RoMBoM), calc.xlsx (the Demarest calculator) and scope.pdf.
- EDC issued no shop drawing for this job: the design is Wilson's. So the counts are checked against Wilson's RoMBoM (the drawn design) and EDC's Nov 10 BOM (what EDC prices).

Reading the sources (no hand fixes):
- Spots: Wilson's numbered antenna circles, S1 to S5 splitter diamonds, R riser, BDA box and roof donor, read from the slide PDF with PyMuPDF and mapped through each plan picture's box (`work/spots.py`). The plans are Wilson's slide pictures (xref 575 and 926, `work/plans.py`).
- Scale: Wilson's plans have no scale. The main gym court is taken as 84 ft (a high school court), and the plan is snapped to 1" = 50'. Floor 2 sits on the same slide scale.
- Taps: the value for each antenna comes from Wilson's schematic (pp. 10-11). One Typical per value (M2 to M9), the end-of-run antenna (M10), the 2-way splitter (M11) and the spur tap (M12, value TBD) come from `work/make-specs.py`. M1, the head end, follows Wilson's footprint (p. 23): the BDA ports, the battery kit, the annunciator on RS-485, the donor through the 850050 arrestor, the alarm relay to the FACP (by others), and the ground.

Counts (Wilson RoMBoM Oct 26 / EDC Nov 10 BOM / Plot):
| Item | Wilson | EDC BOM | Plot |
| --- | --- | --- | --- |
| Public Safety BDA 770001 + license 770052 | 1 + 1 | 1 + 1 | 1 + 1 (M1) |
| 24-hour battery kit 772002 | 1 | 1 | 1 (M1) |
| Remote annunciator 780001 | 1 | 1 | 1 (M1) |
| Donor 311245, arrestor 850050, sled W606-0001 | 1 each | 1 each | 1 each (M1) |
| Roof mats W606-0002 | 2 | 2 | 2 (M1) |
| Omni antennas 310005 | 29 | 28 | 29 |
| 2-way splitters 781001 | 5 | 8 | 5 (M11) |
| 4-way splitters 781003 | 0 | 2 | 0 |
| Taps | 23 (22 at antennas + 1 spur) | 14 (7 x 7 dB 781004, 7 x 10 dB 781005) | 22 by value + 1 TBD |
| Indoor coax J2 | trunk drawn | 10 spools 952003 (5,000 ft) | 35 runs, 3,470 ft, 7 spools of 500 ft |
| Donor coax J3 | 1 run | 1 spool 952006 | 1 run, 130 ft, 1 spool of 500 ft |
| Connectors, jumpers, transitions, tool | listed | 13 ten-packs, 28 jumpers, 2 transitions, 1 tool | HAND lines (gap 7) |
| EPO, annunciator cable | none | 1 each | HAND lines (gap 8) |
| Roof: ballast, NEMA 4 box, sleepers, conduit | none | 1, 1, 35, 60 ft | HAND lines (gap 9) |
| Grounding and consumables | ground bar | bar kit, coax ground kit, 2 C-taps, 25 ft #6, 150 ft #2, consumables | bar kit in M1, rest HAND (gap 10) |
| Pages | 23-page RoMBoM | none | 14: A01 to A03, B01 to B02, C01, G01 to G03, M01 to M05 |

Design differences (built as Wilson drew it, noted here):
1. Wilson's RoMBoM (Oct 26) and Gabe's Nov 10 BOM are two designs. The BOM has 28 antennas, 8 two-way and 2 four-way splitters, and 14 taps in only two values, 7 and 10 dB. No drawing of the Nov 10 design is in ClickUp, so the set follows Wilson's.
2. Wilson's tap values of 3, 5, 6, 8, 13, 15 and 20 dB are third-party parts with no part number. Only Wilson's 10 dB coupler (781005) has one. They print "Part TBD".
3. Wilson marks one spur tap on the west trunk, but gives no value (M12, value TBD).
4. The calc's installed coax estimate is 2,500 ft, and its purchase is 5,000 ft (10 spools). Plot measures 3,470 ft along nearest-first legs on a scale read off a gym court.

Gaps (cost, then the HAND command left in build.sh, then evidence):
1. NOTE (cost: medium) Plot's library has no public safety BDA, 24-hour battery kit, annunciator, splitter, or public safety tap. The job's own Typicals (`work/make-specs.py`, from job 169's cellular chain) carry them. Every part and size comes from Wilson's RoMBoM (pp. 7, 15-17, 23). M1 passes `spec check`. A library ERCES head end would help the next ERCES job.
2. FIXED (cost: medium) The BOM bought coax in 1,000 ft boxes, and a short run as a cut length ("130 ft; order 200 ft, cut length"). EDC buys Wilson's 952003 and 952006 only by the 500 ft spool ("[500 ft spool]", Nov 10 BOM), one spool for the 130 ft donor run. Rule now: a Cable Type whose words name its spool ("500 ft spool") is bought in whole spools, never cut. `set-schedules/bom.ts` (boxesText). Test: rebuild-gaps-174 "gap 2". The job sets J2 to 952003 and J3 to 952006 with `cable edit`, as EDC would pick its parts. Plot's library J3 is Wilson-400 952301, a 1,000 ft spool.
3. FIXED (cost: medium) The Legend called the Public Safety BDA "Cell signal amplifier", and the SPL Block "Clock Repeater" in Symbols, Abbreviations and Block Labeling (it fell back to its repeater figure). Now a BDA whose Typical says public safety, ERCES, UL 2524 or NFPA 1221 reads "Public safety bi-directional amplifier" (Wilson: "Public Safety BDA"). A Cellular Block whose Typical leads with a splitter part, with no amplifier or antenna, reads "Coax splitter" (or "Coax tap"). `systems/cellular.ts` (cellularBlockWord), `front-data.ts` (the Symbols row). Test: rebuild-gaps-174 "gap 3".
4. FIXED (cost: high) The trunk treated Wilson's splitters as tap antennas. Every leg ran from the BDA's one INSIDE port: 7 legs, 6 of them "INSIDE, needs a splitter", and 4,015 ft of J2. Rule now, from Wilson's schematic (pp. 10-11):
   - A splitter Device has a splitter part, no antenna, and two or more coax outputs.
   - The head end feeds the splitter nearest its closet.
   - Each next splitter, nearest the head end first, is fed by the nearest placed splitter that has an output free.
   - Each leg (an end-of-run antenna and its taps) takes the nearest free output, nearest pair first, and runs tap to tap out to its end.
   - The Cable Schedule's To cell names the output, "SPL-1-01 OUTPUT 2". Past the last output it says "OUTPUT, needs a bigger splitter (2 outputs)".
   - Demarest now matches Wilson's tree: BDA to S1; S1 to the spur tap and S3; the spur tap to S2; S3 to S4 and S5. J2 is 3,470 ft.
   - Files: `set-schedules/coax-legs.ts` (isSplitter, coaxLinks), `device-chain.ts`, `cable.ts`. Test: rebuild-gaps-174 "gap 4".
5. FIXED (cost: low) Issue said "No back box: SPL-1-01 ... and 1 more". A coax splitter or tap hangs in-line above the ceiling on its own flange tabs, as job 169's tap antennas do with no box. A splitter part now counts as housed, like an antenna. `spec-facts.ts`. Test: rebuild-gaps-174 "gap 5".
6. FIXED (cost: low) General note 1 said "Home run each cable to the closet..." on floor 1, whose coax is all one trunk. Job 169 rewrote it by hand on every plan (its gap 2). On a plan whose cabled Devices all ride a coax trunk (at least one antenna or splitter), note 1 now prints "The coax runs from the head end as a trunk: through each splitter, then tap to tap, ending on the last antenna of each run...". B02, the head end's own plan, keeps the home run note. `note-refs.ts`. Test: rebuild-gaps-174 "gap 6".
7. OPEN (cost: medium) `bom add` for 13 ten-packs of N-male connectors 970014-10, 28 jumpers W603-0016, 2 BDA transitions (4.3-10 male to N female) and the 992208 flare tool. Plot buys no coax connectors or jumpers. The rule needs Wilson's count per cable end (the calc suggests 2 per antenna plus the amp) and a jumper per antenna. Job 169 hand-added its jumpers too.
8. OPEN (cost: low) `bom add` for the annunciator cable and the EPO station. The BDA-to-annunciator CAT6 lands inside M1's own parts, so no field run buys it. EDC prices it as an allowance, "Annunciator and local EPO / interface cable". No Typical has an EPO station part.
9. OPEN (cost: low) `bom add` for ballast, the NEMA 4 box, 35 sleepers and 60 ft of rooftop conduit. Plot has no roof pathway rule. These are EDC's allowance lines (ER-*), not maker parts.
10. OPEN (cost: low) `bom add` for the coax ground kit, 2 C-taps, 25 ft of #6, 150 ft of #2, and consumables. M1 buys EDC's ground bar kit and backboard (EDC buys them here, so they are not by others). Both print maker and part TBD, as EDC's lines are allowances.
11. OPEN (cost: medium) `cable edit J2/J3 --application "Coax, ERCES ..."`. Plot's cable words and the riser title still read "Cellular Booster" ("Cellular Booster Riser" on C01). Plot has one cellular system kind for boosters and ERCES. The riser title comes from RISER_SYSTEM_LABELS with no Device in reach. A separate ERCES system, or a title that reads the head end's Typical, would fix both. The job's Systems Description, typed at `job new`, is right.
12. NOTE Job check fails on blurry plans: Wilson's slide pictures are about 94 pixels to the inch on 11x17. They are the only plans in ClickUp.
13. NOTE One Typical per tap value (M2 to M9) makes 5 detail pages for one antenna drawing. The tap value could instead be a Device field read by one Typical, which job 169 also lacked.
14. NOTE Taps join the leg of the nearest end-of-run antenna (job 169's rule). Wilson's spur tap feeds antennas 10 and 16 (schematic p. 10), but Plot runs ANT-1-10 on from ANT-1-09 and ANT-1-16 on from ANT-1-19, and the spur tap's outputs go to S2 and ANT-1-12's leg. The tags are Wilson's numbers. The splitter tree is right, but which leg a tap rides can differ from Wilson's.
15. NOTE C01 draws the trunk as "J2 (Trunk) To Antennas (Typ. of 29)" and leaves out the 6 splitters and taps. The Cable Schedule lists every splitter run.
16. NOTE The 310005 omni prints "Low-profile dome antenna" in the Legend: Wilson calls it a "Low Profile Omni Ceiling Antenna", so the low-profile word is right.
