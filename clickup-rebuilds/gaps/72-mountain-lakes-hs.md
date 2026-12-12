# Job 72: Mountain Lakes BOE, Mountain Lakes High School: i-PRO cameras and Mercury access control (ClickUp 17tn9e9uy8x, page 1 of design.pdf)

- Job: jobs/Mountain Lakes High School/ ("Mountain Lakes High School, Video Surveillance and Access Control.plt", "Mountain Lakes HS Video and Access Control.pdf"). Built Nov 14 on 853a7a12. 22 Pages, job check passes.
- Originals: 71-mountain-lakes/originals/ (design.pdf page 1, bom.xlsx sheet "MLHS"). Work: 71-mountain-lakes/work/ (hs-clean.pdf: the architect's plan picture alone, flipped upright; pairhs.py, assignhs.py, devshs2.json, rowshs.json).
- Built: 63 cameras (47 WV-S22500-F3L, 8 WV-S8544L corner arm, 6 WV-S4576L fisheye, 2 WV-S25500-F3L), 9 card reader doors (HID MT15), 19 door contacts, 2 Aiphone IX-DV, MDF (DATA 300) + IDF 1 (Office 112) + IDF 2 (Elec 510), all field verify. Panel LP1502 + 4 MR52 (matches the calc) + 2 MR16IN. No NVR (the district's one NVR is Lake Drive's, see job 71 gap 11).
- Same Typical gaps as job 71 (gaps 1-3, 6, 7, 9 there): rows typed by --patch, fisheye cones by --angle 360, hidden NVRs.

1. NOTE Label quirks in the original: INT-15 has only a small "tied to AC-INT-2" note, and its camera is not drawn (47 domes, which the calc's 47 confirms). "DPI-15" is printed twice: once in the AC-EXT-6 box (dropped as a typo) and once at its own door. DPI-1 & 2 and 5 & 6 are pairs under one label each. The calc buys 3 WV-S25500-F3L; the plan draws 2 (EXT-1, EXT-2). Built what the plan draws.
2. OPEN The calc says 2 panel closet locations, but it buys one LP1502 with 4 MR52 subpanels and 2 Troves, so the MR52s sit in a second closet on the controller's RS-485. Plot keeps every board of an ACP in one enclosure in one closet; a second ACP would be a second LP1502. WORKAROUND: one ACP in the MDF with all boards (cables measured to the MDF).
3. NOTE The plan names no closet. DECISION: MDF in the DATA room (300 sf, next to the cafeteria), IDF 1 in Office 112 (east classroom wing) and IDF 2 in Elec 510 (gym wing), so no camera run passes 295 ft.
4. NOTE The plan picture in the PDF is stored upside down (image matrix d < 0); flipped it before placing, as the earlier memory note says.
5. NOTE Scale: the architect's plan says 1" = 30' on a 36" sheet; the picture is drawn 39.6" wide on EDC's page, so the page scale is 1" = 27.3'. `sheet plan --printed "1\" = 27.29'"` took it and printed the Page at 1" = 60'.

## Nov 14
- Gap 2 (one panel's boards split across two closets) changes how Section H builds panels, so it went to the panel layouts thread.

## Re-check Nov 15 on lead 0aaea6f1 (rebuild thread)
Re-issued: 22 Pages, check passes.
- The same i-PRO swaps as 71 cleared five warnings.
- 2 FIXED: `panel set --controller` makes MR52 subpanel enclosures in another closet (PR #392).
- Still warns: two spot overlaps, three reader runs over 250 ft, and the IDF 2 to MDF copper backbone at 325 ft (design facts).
