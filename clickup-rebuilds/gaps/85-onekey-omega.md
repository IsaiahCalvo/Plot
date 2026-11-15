# Job 85: OneKey LLC, 27 Unit Building, 19-21 Omega Drive, Vernon: i-PRO video, Mercury doors, Aiphone intercom, UniFi Wi-Fi (ClickUp 86adewpdb)

- Job: jobs/OneKey Omega/ ("OneKey Omega 27 Unit Building Low Voltage.pdf"). Built Nov 14 on bf4c8522. 27 Pages, job check passes.
- Originals: 85-onekey-27unit/originals/ (camera-locations.pdf: "2026.01.14 LV - Camera locations OMEGA", site plan + 5 architect floor plans with Bluebeam markups and a count table; calc-ipro.xlsm: i-PRO Sourcewell calculator 3.3; calc-ac.xlsx: EDC access control labor + hardware; sow.xlsx: owner's low-voltage SOW). Not downloaded: RFP, architectural set (19 MB), the older Verkada calc.
- Work: clean.py (reads every markup into marks.json in shown-page coordinates, deletes the markups, keeps the page rotation), devs.py (legend colours: orange arrow camera at its tail, aimed at its head; two arrows from one tail = one multi-sensor; blue arrow PTZ; magenta door; green intercom; red WAP; cyan LPR; one apartment station per "APT." label), devs.json, views.json.
- Built: 2 WV-U2540LA (N1), 17+5 WV-U31401-F2L (N2), 4 WV-U85402-V2L at the garage corners (R1), 3 WV-U65301-Z1 PTZ (S1), WV-S1536LA LPR (Q1), 6 doors (A1: Schlage MT11, GA-4400A DPS, owner's lock), IXG-DM7-HIDA joined to door D-1-04 (A2), IX-SSA at the package room (K2), 27 IX-RS-W at each apartment (K1), 8 U7-LR (W1). ACP MP1502 + 2 MR52 (matches the AC calc), IDF in the Elect. Rm., 12U rack, 2 x USW-Pro-48-PoE, UX7, Video Insight NVR-RL-1-48TB-V8, UPS; riser tags on floors 2-5 by the stair. Site plan scaled off the 125.00' lot line. Door, PTZ, LPR, WAP and intercom Typicals copied from job 37 (OneKey Mt Vernon) and their key rows patched.

1. OPEN No drawn parts for this job's products: i-PRO WV-U31401-F2L, WV-U2540LA, WV-U85402-V2L, WV-U65301-Z1, WV-S1536LA; Aiphone IX-RS-W, IX-SSA; Schlage MT11; GRI GA-4400A; UniFi U7-LR. Key rows are right, the drawings show the old parts and Issue lists 14 "still draws" warnings.
2. OPEN The library has no i-PRO PTZ, LPR or WAP Typical, and no i-PRO 2-sensor multi-sensor: R11 wants 3 heads, so the WV-U85402's two heads went in as h1, middle, h2.
3. OPEN `device set IC-1-01 --door D-1-04` (the door name the set prints) does not join the intercom; only the reader's tag (`--door CR-1-04`) does. With D-1-04 the panel kept a second D-1-04 on its own port and a third MR52.
4. OPEN `gear add` takes only catalog ids; a second typed UPS and the Aiphone IXGW-TGW could not go on the wall (went on the BOM).
5. OPEN No Bluebeam markup import: the owner's plans carry the layout as PDF annotations (arrows, ellipses, squares) keyed by a count table. devs.py reads them; Plot could (`device import --markups`, legend colour = Block, arrow = heading).
6. NOTE (design finding) Counts disagree: the plan table shows 32 "8 MP" arrows (28 cameras once paired arrows are one multi-sensor), the i-PRO calc buys 28 fixed (5 outdoor dome, 4 multi, 19 indoor), the labor tab says 25 indoor + 13 outdoor, the SOW asks for Hikvision and 36 DW Spectrum licenses. Built the markups: only the 2 site cameras are outdoor domes, the 5 ground floor core cameras are indoor.
7. NOTE (design finding) Two first floor arrows share one corridor spot facing opposite ways (C-2-07, C-2-08): kept as two cameras.
8. NOTE Architect title block and partition types stay on the plan pictures (no crop).

## Fixed in Plot (Nov 14, PR #395)
- Gap 1 (cameras): WV-U31401-F2L, WV-U2540LA, WV-U85402-V2L, WV-U65301-Z1 and WV-S1536LA are in the catalog with lens figures (i-PRO datasheets), so `typical swap-part <job> <code> CAM --part WV-U2540LA` draws them. Aiphone IX-RS-W, IX-SSA, Schlage MT11, GRI GA-4400A, U7-LR: not yet.
- Gap 3: `device set IC-1-01 --door D-1-04` now joins the door the pages print as D-1-04 (it stores the lead tag, CR-1-04).
- Gap 2: Typicals N31 (WV-U31401 dome, ceiling), N32 (WV-U2540LA, exterior wall), R19 (WV-U85402-V2L two-sensor, two heads), Q8 (WV-S1536LA LPR bullet) and S4 (WV-U65301-Z1 PTZ on the WV-QWL506-W wall bracket). Each i-PRO Block takes its own by default. Still no i-PRO WAP Typical.
- Left: Aiphone/MT11/GA-4400A/U7-LR drawn parts, 4, 5 (queued).

## Re-check Nov 15 on lead 0aaea6f1 (rebuild thread)
Re-issued: 27 Pages, check passes.
- 1 mostly FIXED: swapped to library parts WV-U31401-F2L, WV-U2540LA, WV-U85402-V2L, WV-U65301-Z1, WV-QWL501-W, WV-S1536LA, GRI 4400A, Schlage MT11, U7-LR, IX-RS-W and IX-SSA. Still missing: WV-QSR501-W and SBX-IDVF.
- A1 key 3 "Owner furnished" still warns that the drawing draws the HES 1006CS: an owner-furnished row should not warn.
- 2 PARTLY: Blocks exist for the i-PRO PTZ (WV-U65301-Z1) and LPR (WV-S1536LA).
- 4 FIXED (typed parts in gear add).
- 3, 5 not re-tested.

## Lead thread, Nov 15 (1156abe9)
- 1: SBX-IDVF is now library part aiphone-sbx-idvf (stainless, 10-7/16 x 5-15/16 x 3-5/16 in, EDC buys). The IX-SSA door draws no box to swap, so add it by `typical wiring` with the part in the file. WV-QSR501-W was added earlier (fd506156).


## Re-check Nov 15 on lead 554349f4 (rebuild thread)
- K2 key 2 swapped to aiphone-sbx-idvf, S1 key 2 to WV-QSR501-W; both warnings gone. 27 Pages, check passes.
- Still: A1 key 3 owner-furnished lock warns the drawing draws HES 1006CS-630; C-2-07/C-2-08 share one spot on B03.
