# Job 103: Woodbury West End Memorial ES, WilsonPro 1300 cellular addon (ClickUp 86akgaxea)

- Job: jobs/Woodbury West End/ ("Woodbury West End Memorial ES - Cellular Addon.pdf"). Built Nov 14 on bf4c8522 from the WilsonPro calculator (West_End_Addon_Wilson_Pro_Calculator_2026_V4.xlsm: sell $22,219.78, labor $11,400) and the task text. The Visio layout lives only on the PC, so the job is plan-less. SOW docx not downloaded. 6 Pages; job check fails on text height only (gap 1).
- Built: Typical M1 from library M7, rewired in work/make-spec.py to the design: split mode with 3 donors (700 / 850 / 1700-1900) on OUTSIDE 1-3, each through its own 850050 surge, one pole (901117 on NP-60-200); a chain of three -7 dB taps 859120 feeding domes INT-ANT-9, 10, 11 and the last THRU to INT-ANT-12; reflectors 904407. Block BDA (new, category Cellular), WP-3 unplaced in closet "New IDF" (S159.1), reach cell, 500 ft typed. Parts rows given quantities by `typical edit --patch` (qty 3/3/3/4/4). J2 retyped as CommScope AL4RPV-50 heliax. Other Items: 7x 952302, 3x 952350, 16 L4TMN-PSA, UPS + shelf. The 2024 system (WP-1, WP-2, INT-ANT-1 to 8) left off.
- Against the calculator: every Wilson part and count matches the design totals; the calculator buys 2 donors / 3 domes / 2 surges extra because the kit holds one of each, which Plot cannot show (gap 4).

1. OPEN A wiring row of 18 parts does not wrap: the M01 page shrinks every word to 2.5 pt (140 words under 4.5 pt) with half the page empty below. Library M7 as shipped already prints at 4.26 pt (93 words under). Wrapping the part row onto a second line would fix both.
2. FIXED (lead thread, Nov 14: the 1300 has OUTSIDE 1 to 3; library part wilsonpro-859120 is the -7 dB tap) Library M7's amplifier part has only OUTSIDE 1, though its own note 6 sells split mode on OUTSIDE 1-3. Added OUT2/OUT3 by hand in the spec. Its splitter is -3 dB 2-way; EDC's addon designs use -7 dB tap chains (859120), not in the library.
3. FIXED (lead thread, Nov 14: M7 leads with the amplifier) Library M7 has no leadPart: the BOM took the donor (key 1) as the Device row and bought the 460149 kit twice (Devices row and Parts row) with no donor at all. Fixed here with `"leadPart": "AMP"` in the spec; the library should carry it.
4. OPEN No kit credit: a part that ships in the kit (1 dome, 1 donor, 1 surge, 2 ft jumper) is still bought on the Parts rows. Typed "(1 in the kit)" in the descriptions. The calculator's BUY QTY logic would be the model.
5. FIXED (lead thread, Nov 14: a keyed part buys one for itself and one for each part keyed as it, unless it gives its own qty; M7's dome row buys 3; pair doors' second contact and maglock count too) A computed parts list never prints a quantity for parts sharing one key (keyAs): 3 donors print as one row with no "(Qty 3)" and the BOM buys 1. Had to patch qty on each row.
6. OPEN A booster's 3 donor runs and 7 indoor runs collapse into one cable row DN-01-01 with no far end (Issue warns "Not landed"). No way to list a Typical's internal coax runs on the Cable Schedule or land them on the donor/dome parts.
7. NOTE No booster Block in a new job (block find "cellular booster" finds nothing); made BDA with `block add --figure equipment`.
8. NOTE Cable Type's application and description print joined on the BOM ("Coax, Cellular Booster (...), Coax, 1/2 in ...") until the description is retyped.

## Re-check Nov 15 on lead 0aaea6f1 (rebuild thread)
Re-issued: 7 Pages, check passes.
- 1 likely FIXED: wide wiring rows wrap since PR #396 (not looked at on this page).
- 4 still: no kit credit.
- 6 still: DN-01-01 "Not landed".
- 6 re-checked Nov 15 on a copy of the job (tip 3867c067): no Not landed on DN-01-01 any more (the coax chain work, 106/117). 4 (kit credit) still open.

FIXED 103-4 (Polish thread, Nov 15): a Typical part row whose words say "N in the kit" (as this job's rows already do: "1 in the kit") buys its count less N per Device, and buys nothing when the kit covers it. On a copy of this job the BOM now buys 2 donors, 3 domes and 2 surges, as the WilsonPro calculator does. No new field: the words on the row are the switch, so the detail's key still reads the full count.
