# Job 80: Lake Parsippany FD (District 3 firehouse): 27 Hanwha cameras replacing a dead system, 3 plans, XRN NVR (ClickUp 86ad5xvf9)

- Job: jobs/Lake Parsippany FD/ ("District 3 Lake Parsippany Firehouse", "Lake Parsippany FD Video Surveillance.pdf"). Built Nov 14 on bf4c8522. 14 Pages, job check passes.
- Originals: 80-lake-parsippany-fd/originals/ (three System Surveyor layouts Dec 2 2025: apparatus-fl1.pdf, fl2.pdf, outside.pdf, markers flattened into phone photos of the architect plans / an aerial; quote.pdf: distributor quote with the Hanwha parts; calc.xlsm: Verkada calculator 3.7 used for labor only, 20 indoor + 7 outdoor cameras, 3 new Cat6 runs, UPS 1500 + wall shelf). Not downloaded: the three System Surveyor BOM .xlsx and the SOW template.
- Work: blobs.py (marker circles by legend color: red QNV-8020R, orange QNV-6082R1, purple QNF-8010), heads.py (cone heading from the cone blob), clean.py (cones un-blended at 48 % alpha, markers and tag boxes filled from neighbors), *-clean.pdf.
- Built (quote models, not the survey's older names): 17 QNV-C8011R (10 inside on N2, 7 outside on N1 with SBV-140BW back box), 9 QNV-6082R1 (N3), 1 QNF-C9010 fisheye (P1). One MDF "Closet 101" (spot guessed, field verify), existing wall and rack, HV-IGS950/28PS-910 + HV-IGS950/10PS-910 + XRN-3220B2-20TB + UPS 1500 by EDC. Riser on B02, MDF tag on the site plan. 24 cables on new type A2 "existing, reused" (BOM buys none); 3 new A1 runs (the design's green circles). Licenses off (not Verkada).

1. OPEN (as job 47) No Hanwha Block: all 27 are generic Block C with a typed model. No lens figures for QNV-C8011R, QNV-6082R1 or QNF-C9010, so cones use the 90° stand-in and the Camera Schedule prints "No lens figures".
2. OPEN No Hanwha QNV/QNF drawn parts in the library: `typical swap-part ... --part QNV-C8011R` fails; Issue warns 4 times that the details draw XND-C6083RV / i-PRO shapes under Hanwha rows.
3. OPEN `schedule licenses <job> 1` on a Hanwha-only job buys Verkada LIC-CAM licenses without a word; used `none`. Plot should know there are no Verkada cameras.
4. OPEN `closet wall --rack none` then a second switch: "has no rack, nowhere to go"; the HV-IGS950 switches are desktop/wall units. Set rack existing instead.
5. NOTE Plot counts the 28PS-910 as 28 copper ports (24 + 4 SFP) and homes all 27 cameras plus the NVR to it; the 8-port switch the quote buys is left with nothing. Field: SFP ports take no camera.
6. NOTE (design finding) Survey names QNV-8020R / QNF-8010; the quote buys their successors QNV-C8011R / QNF-C9010. Built the quote's.
7. NOTE (design finding) Calculator is Verkada 3.7 with no parts (labor only, Verkada lines "No Results"); the hardware came from the distributor quote. 3 new runs = the 3 green-circled new spots; the other 24 reuse old cable.
8. NOTE Scales guessed: FL2 off its overall dimension (read as 132'-4", blurry), FL1 from grid bubble spacing, aerial from the building length. All printed at Plot's fit, field verify lengths.
9. NOTE Fisheye C-2-05 needed `device view --heading 0` before job check would pass the cones test (a fisheye has no aim).

## Fixed in Plot (Nov 14, PR #395)
- Gaps 1 and 2: Hanwha Blocks and Typicals N27 (QNV-C8011R), N28 (QNV-C9011R), N29 (QNV-6082R1), N30 (QNV-C8083R), P6 (QNF-C9010), with lens figures; `typical swap-part ... --part QNV-C8011R` works and clears the drawn-part warnings (checked on a copy).
- Gap 3: `schedule licenses` now says what it buys ("buys": each license line with its Typicals, or "no license: no Device the job buys takes one").
- Gap 4: with `closet wall --rack none`, `gear add` puts a second switch on the plywood (checked on a copy: SW-2 on the wall, on the G pages and BOM).
- Gap 9: with the QNF-C9010's fisheye lens known, the cone draws round with no `device view` flags.
- Left: 5 (SFP ports counted as copper), 6, 7, 8 (notes).

## Re-check Nov 15 on lead 0aaea6f1 (rebuild thread)
Re-issued: 14 Pages, check passes.
- 1 FIXED: Hanwha Blocks (QNV-C8011R, QNV-6082R1, QNF-C9010 and more).
- 2 FIXED: Hanwha drawn parts swap (N1, N2, N3, P1), so the four warnings are gone.
- 3, 4 not re-tested.
