# Job 82: St. Philip & St. James Church: church, rectory and Mercy Hall, 31 Verkada cameras and 2 TD52 intercoms (ClickUp 86ahac4kq)

- Job: jobs/St Philip and St James/ ("St Philip and St James Video Surveillance and Intercom.pdf"). Built Nov 14 on bf4c8522. 18 Pages, job check passes.
- Originals: 82-st-philips/originals/ (church-layout.pdf / mercy-layout.pdf: System Surveyor "Revised w/ Intercom" June 3 2026, vector marks; church-calc.xlsm / mercy-calc.xlsm: Verkada calculator 3.8, 5-year terms; church-plan.pdf / mercy-plan.pdf: the parish's own vector floor plans with Ink-annotation dots for the current Hikvision cameras). Not downloaded: SOW .docx, 15 MB street view.
- Work: clean.py (deletes the plan's 35 annotations: the colored dots and the legend), spots.py (icons, tags and cone apexes off the layout, mapped to the parish plan: the layout picture is that page at 6.3 px/pt), devs.json.
- Built, Church B01: 8 CM42 (N6), 3 CD63 (N1), 3 CD43-E (N2), CH53-E corner (R1), CF83-E (P1), TD52 (A1). Mercy Hall B02: 5 CD53 (N4), CD53-E (N5), CD63-E (N3), 2 CM42, CD43-E, 4 CH53-E corner (R1), CF83-E (P1), TD52 (A1). Every dome on the circle junction box as both calcs buy (14 + 10), CH53-E with corner, large arm, pendant cap and square junction box. Plot added the 1 + 4 ACC-POE-90W injectors the calcs buy. Closets "Church Office" (Sacristy) and "Mercy Hall Office" (Storage Closet), both guessed, existing, network by others. BOM lines: 2 iPad desk stations + stands + LIC-TX-5Y, AL175ULX, ANGLE mount. 5-year licenses. Both plans NTS (church dims 46' nave, Mercy Hall's printed 1/24" does not match its 81'3" dims), weight 0.5.

1. OPEN No intercom-only Typical for a TD52 at a door whose hardware stays: A22 (TD63 into an existing panel) patched; no TD52 drawn part, so Issue warns the detail still draws the TD63. A14 is a full TD52 door with reader, strike and REX.
2. OPEN No desk station (iPad ACCX-TBL-1) Block or Typical: Mercy Hall's two ICMS marks are not on the plan, BOM lines only.
3. OPEN Two buildings on one job can't hold two versions of one Typical easily: R1 (CH53-E) carries the square junction box Mercy Hall buys, so the church's one CH53-E buys an SJBOX its calc does not.
4. NOTE `device view --heads` needs all 4 heads for a CH53-E; the survey drew 3 cones on Mercy Hall's four (copied, same headings). Used 84,176,261,357 on all.
5. NOTE (design finding) Church calc buys 1 iPad desk station, Mercy Hall calc 1, but Mercy Hall's layout shows 2 ICMS. Built 2 (one per building).
6. NOTE (design finding) Mercy Hall calc buys an AL175ULX 12/24 V supply with no strike or lock on the layout; kept as a BOM line.
7. NOTE Plot's library CJBOX swap (verkada-cjbox) fixed the four mount warnings in one command each.

## Re-check Nov 15 on lead 0aaea6f1 (rebuild thread)
Re-issued: 18 Pages, check passes.
- 1 still: A1 TD52 still draws the TD63 (warning).
- 2 PARTLY: a DS (Desk stations) Block exists, with no default Typical.
- 3 not re-tested.

## Lead thread, Nov 15 (e58806cd)
- 1 FIXED: library part verkada-td52. `typical swap-part <job> A1 <intercom key> --part verkada-td52` draws the TD52 on A22's existing-hardware wiring; check passes.


## Re-check Nov 15 on lead 554349f4 (rebuild thread)
- 1 FIXED and applied: A1 key 2 swapped to verkada-td52; the note still saying TD63 rewritten to TD52 on ACC-INT-SURF. 18 Pages, check passes. NEW small: after the swap the BOM device row prints part TD52, was TD52-HW (EDC orders -HW).
