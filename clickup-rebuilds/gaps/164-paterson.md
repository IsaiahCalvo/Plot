# Job 164: Community Charter School of Paterson, 75 Spruce St (ClickUp 86acc34h6)

- Job: jobs/Paterson Charter/. Built Nov 15 on 8afaaded from EDC's design PDF (REV B, 10-21-2025: one page, two scanned plans, tags as vector text) and the Verkada calculator 3.7. 16 Pages, `job check` passes.
- Built: B01 First and Second Floor Plan (one scan holds both), B02 Third Floor Plan. IDF on floor 3 by room 316 (EDC: new 48-port PoE++ switch, all CAT6 home there); riser mark on B01 where EDC's red route leaves the main office.
- Devices, matching the design legend and the calculator: 19 CM42, 4 CY63-E, 2 CH63-E, 1 CF83-E (INT-1 to INT-20, EXT-1 to EXT-6 kept as oldTag), TD53 at the main entrance outside, two TD33 inside facing doors (main vestibule, stair 102) with DPI contacts, iPad base station at Security.
- Scale: none printed. Guessed from classroom 104 = 28 ft wide on B01 (5.5 pt/ft) and the second scan's size ratio for B02 (6.2 pt/ft); snapped to 1" = 30' and 1" = 20'. EXT-4 runs about 310 ft on that guess, so it has `--extender yes`.

1. GAP Two Sheets that crop the same PDF page share one Drawing Scale (see 163 item 9). Here the page holds two scans at different sizes; setting B02 turned B01 into 1" = 26'-7 1/2" with no warning. Worked round with a copy of the page (work/third-floor.pdf).
2. GAP No intercom that only watches a door. EDC's two TD33s have no lock: they show the camera and alert on a DPI contact (calculator: 3 GA4460A + "Intercom DPI / Latch Adaption"). Plot's A2 (TD33) is a door with a strike. Hardware "(owner)" drops the strike, but each TD33 still buys an ACC-IOX-RELAY and lands on an AL600ULACM with two batteries that EDC's calculator doesn't have.
3. GAP Intercom licence term: the calculator buys LIC-TD-5Y with 3-year camera licences. Plot buys LIC-TD-3Y; `schedule licenses` sets one term for the whole job.
4. GAP Verkada mounts differ from EDC's: CY63-E buys ARM-1 + YPEND + a field box (EDC: ACC-MNT-YJBOX-1 on three, CORNER + XLARM + YPEND on EXT-3); CH63-E pendant buys no mount at all (EDC: CORNER + XLARM + HPEND); TD53 buys a rain hood (EDC: ACC-INT-COND-2 surface conduit mount); TD33 gets no ACC-INT-ANGLE (EDC: 2). CF83 is drawn surface ceiling though EDC says wall mounted panoramic (ACC-MNT-ANGLE-1). CM42 buys 19 MJBOX (EDC: 10 SJBOX + 10 MJBOX).
5. GAP Head end: EDC buys an Aruba Instant On JL809A (48-port, 600 W, 802.3bt) and a LENS 1500 VA UPS + shelf; Plot buys a CX 6100 JL675A (370 W) plus two 60 W injectors for the CH63s, a 12U wall rack, two patch panels, PDU and SMX2000 UPS.
6. NOTE Cameras take the default heading; EDC's triangles show where each looks, not read here.

## FIXED (lead engineer thread, branch claude/project-thread-bud67g, PR #398)

1. Fixed in 13c9a186 (see 163 item 9).
2. Fixed in dc1dcd63: Hardware "No lock", "Monitor only", "DPI only" or "None" marks a door with no lock. It buys no strike, transfer or ACC-IOX-RELAY, takes no AL600 output and pulls no lock power run. Re-run on a copy of this job: one ACC-IOX-RELAY (the TD53) and the AL600 for the TD53's strike only.

## FIXED (KAL-606 thread, Nov 16)

4. Fixed (KAL-606): CY63-E on YJBOX-1 (R22) and the corner set (R23); TD33 buys ACC-INT-ANGLE-4. Still open: TD53 COND-2 conduit mount, CF83 wall angle, CH63-E corner pendant.

## FIXED (KAL-606 hand-fix thread, Nov 16)

4. TD53 conduit mount fixed in ee45dbda: a TD53 whose Surface, Wall Type or Location says conduit buys ACC-INT-COND-2 (test/rebuild-gaps-164-conduit.test.ts). The rain hood rule is unchanged (EDC bought both on Berje 136).
4. CF83 wall angle fixed in 64b8d1a7: library P8, the CF83-E on a wall, keys and buys ACC-MNT-ANGLE-1 (test/rebuild-gaps-164-cf83.test.ts). The drawing shows the camera on the wall over its box; the wedge itself is a key row, not drawn.
4. CH63-E corner pendant: already in the library as R14 (CORNER-1, XLARM-1, HPEND-1); pick it with `--typical R14`. Pinned in test/rebuild-gaps-166-pole.test.ts. Item 4 is now closed except the CM42 box split (10 SJBOX + 10 MJBOX), a design call.

## FIXED (KAL-606 hand-fix thread, round 2)

1. The two-scans case is now covered too (see 163 item 9, round 2): B01 placed or measured at its own scale keeps it when B02 is scaled, and the sheet scale reply names any other Sheet of the same page it did change. Test: test/rebuild-gaps-163-scale.test.ts.

## FIXED (KAL-606 hand-fix thread, round 3)

3. Intercom licence term fixed: the intercoms (and the iPad desk station that answers them) can buy their own term. `plot schedule licenses <job> 3 --intercom 5` buys LIC-CAM-3Y-CAP for the cameras and LIC-TD-5Y-CAP and LIC-TX-5Y-CAP for the intercom side, as Paterson's calculator does. `--door 3` does the same for the door licences (LIC-AC), which Precision Textiles (job 91 gap 6) needed. `same` puts a system back on the job's term. A job with no own term follows the job's term, so old jobs buy what they did. The desk has the same two picks under the job's term, on the BOM page card and in the Project window. Why: Verkada sells every licence in 1, 3, 5 and 10-year terms with its own SKU for each kind (LIC-TD-1Y to LIC-TD-10Y; help.verkada.com, Manage your licenses), and the org's licences then share one end date, a weighted average, so a mixed order is normal. Test: test/rebuild-gaps-164-term.test.ts.
