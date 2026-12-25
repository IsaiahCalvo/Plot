# Job 83: Bunge, Kearny facility: 22 Verkada exterior cameras, 6 BZ11 voice-down horns, TD33 gate intercom (ClickUp 86ae8jcgn)

- Job: jobs/Bunge Kearny/ ("Bunge Kearny Exterior Video, Voice-Down and Intercom.pdf"). Built Nov 14 on bf4c8522. 16 Pages, job check passes.
- Originals: 83-bunge/originals/ (layout.png: Verkada Command Site Planner screenshot, 1528x812, icons and blue cones over the aerial; export.csv: Site Planner export, SKUs and device IDs, no coordinates; plan.pdf: Command "Bill of Materials" page, not a drawing; calc.xlsm: Verkada calculator 3.7, Video-Alarms-Intercom).
- Work: marks.json (29 icon spots read by eye off the screenshot; the "2" cluster bubble is the CD63-E + CD43-E the calc buys beyond the visible icons), clean.py (cone tint un-blended per pixel as (0,39,53) per layer at 0.8 opacity; icons and labels filled by diffusion), clean.pdf.
- Built: 12 CY63-E (R1, wall arm + pendant cap), 4 CD63-E (N2, L-bracket), 2 CD43-E (N1), CH63-E corner (R2, Plot adds a 90 W injector), CB62-E (Q1), CB62-TE (Q2 = library Q4 swapped to the CB62-E drawing, code patched), CF83-E (P1), TD33 at the gate (A1 = library A11 patched: strike row is the gate operator relay by others), 6 BZ11 horns (V1 = library V6 with parts replaced, zone "Voice-Down"). Closets MDF, IDF North, IDF South, all existing (network by others), spots guessed so every run is under 295 ft. 5-year licenses, BOM lines for the Advanced Video Alarms license and 8 x 100 ft conduit. Plan NTS (scale guessed off 53 ft trailers, ~1.5 px/ft).

1. OPEN No Site Planner import: the Verkada Command export (CSV) carries SKUs and device IDs but no spots, and the screenshot is the only layout. A `device import --verkada-site-planner` that took the CSV + a screenshot (or Command's JSON) would save the hand reading.
2. OPEN No Verkada BZ11 horn Typical: V6 is the Algo 8186 + strobe; replaced the parts. A horn that is not paging still has to take a Zone or Issue warns "hears no page".
3. OPEN No TD33-at-a-gate Typical (relay to a gate operator, no strike); Plot then adds an AL600ULACM lock supply for the patched strike row.
4. OPEN (as job 79) No CB62-TE drawn part; swapped Q4 to verkada-cb62-e and patched the code.
5. NOTE (design finding) Calc and layout buy 6 BZ11 horns; the Command BOM page (plan.pdf) prices 3. Built 6.
6. NOTE (design finding) The Command mount list (6 pole, 6 YJBOX, 5 YPEND, 5 SJBOX, 4 corner, 4 XLARM, 5 LBRAC, 3 arm) does not say which camera gets which; every CY63-E drawn on the wall arm + pendant cap. Six pole mounts mean some cameras are on poles: field verify.
7. NOTE (design finding) No closet or switch on the layout; the customer's 25-30 existing cameras are being replaced, so their existing network closets are assumed (three guessed spots).

## Re-check Nov 15 on lead 0aaea6f1 (rebuild thread)
Re-issued: 16 Pages, check passes, no warnings.
- 1 still: no Site Planner import.
- 2 still: no BZ11 Typical (stencil only).
- 3 still: no TD33 gate Typical.
- 4 likely FIXED: the library has CB62-TE (Q7).

## Lead thread, Nov 15 (8b3d11de): BZ11 FIXED
- Library V31, Verkada BZ11 network horn (PoE+ 802.3at 25.5 W, IP66, 7.8 x 10.8 x 11.3 in, BZ11 datasheet), outdoor CAT6 home run labelled HN-xx-yy from a weatherproof box through the gland. `block typical <job> HN V31` (or `device set <job> <horns> --typical V31`) clears the no back box / voltage / label warnings and the BOM row takes maker Verkada.


## Re-check Nov 15 on lead 554349f4 (rebuild thread)
- 2 FIXED and applied: 6 horns (and Block HRN) on library V31; patched V1 deleted, renumbered; zone Voice-Down kept. 17 Pages, check passes.
- 3 still: no TD33-at-a-gate Typical.
- 3 FIXED (e02415f0): library D3 is the TD33 at a vehicle gate (D2's drawing and notes, relay NO/COM to the operator's EXIT/COM, no strike, no lock supply). `device set <job> <gate> --typical D3`.
