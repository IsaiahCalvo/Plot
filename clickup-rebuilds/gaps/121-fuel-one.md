# Job 121: Fuel One Edison gas station cameras, budgetary (ClickUp 86ajv70pk)

- Job: jobs/Fuel One Edison/ ("Fuel One Edison Cameras.pdf"). Built Nov 14 on 3f22cebe from the System Surveyor layout (one page over a site aerial: 3 CH63-E on the canopy, 2 CB52-TE, 1 CY63-E, 5 CM42 in the store) and the Verkada calculator ($47,772). A second "Hanwha Cameras" calculator copy, 6 site photos and the "and Alarms" in the task title were not built (no alarm design on the task). 11 Pages, job check passes.
- Built: plan = the layout's aerial alone on a same-size page (work/plan.pdf), `device import --system-surveyor --map "CB52-TE=Verkada CB52-E"` placed all 11. Head end guessed in the store office (no closet on the layout), network by others. C-1-09 (canopy corner) on library R14 (corner + large arm); the other two CH63-E pendant from the canopy. Q6 -> SJBOX, N7 + MJBOX, R6 cut to CY63-E + YPEND. Scale guessed from 12 ft road lanes. 1-year licenses. 200 ft conduit by `bom add`.
- Calculator compare: CH63-E 3, CM42 5, CB52 2, LIC-CAM-1Y 7, MLT4 3, MLT2 1, SJBOX 2, MJBOX 5, CORNER 1, XLARM 1, YPEND 1 match. Plot adds HPEND 1 and a field-supplied J-box on R14. Injectors: calc 4 x ACC-POE-90W-NA + 2 x ACC-POE-60W, Plot 3 x 90 W.

1. GAP Injector count: Plot gives a 90 W injector only to the three CH63-E. EDC also injects the CY (60 W) and the bullets / a spare (90 W, 60 W). Plot should give each Verkada multisensor and long-run exterior camera its injector by model (CY63-E/CY53-E needs 802.3bt) and say why.
2. GAP Camera model mismatch caught nowhere: the layout says CY63-E, the calculator buys CY53-E. Plot followed the layout. An import from a layout plus a calculator could flag model disagreements.
3. GAP Patch panel still bought on a by-others network with rack none (PP-1 on the BOM); same as 116 gap and the lead's partial fix (not on 3f22cebe).
4. FIXED IN PART (Nov 14: library Q1, Q4 to Q7 wall bullets key ACC-MNT-SJBOX-1 and print the drawn Ditek as "(not used)" so it is not bought; N16, N18, N25 L-bracket domes add an SJBOX; N7 CM42 adds its MJBOX; a stock junction box beside a Verkada JBOX mount is not bought. Still open: the bullet drawings are traced Schneider details that still draw the surge, N19's soffit caption, a CM42 wall Typical, R6 pendant-only, R14 HPEND) GAP Library camera Typicals again: CB52-E (Q6) ships a Ditek surge instead of SJBOX; CM42 (N7) has no mount (EDC buys MJBOX); CY63-E (R6) is "Wall Arm" with ARM + J-box where EDC buys a pendant cap only; R14 adds HPEND that EDC's corner mount here does not buy. Same as 119 gap 1 / 120 gap 4.
5. FIXED (218a4540: `device import` places a model with no Block on its nearest one, typed as itself: CB52-TE on CB52-E, CD62-E on CD63-E, CD42-E-F on CD43-E; no --map needed. Cones come from the stand-in Block's Typical, since there are no published lens figures for these older models.) GAP The import's CB52-TE category needs --map (Plot's Block is CB52-E): the TE telephoto variant should map to its Block without a map.
6. NOTE No closet on the layout; the head end, injectors and conduit route were guessed (store office, 200 ft conduit store to canopy as priced).
7. NOTE Budgetary job; no budgetary marking on the set (117, 120).

## Re-check Nov 15 on lead ece55dc1
Job re-issued and `job check` passes (11 Pages). Open items tested again:
- 1 still: the 3 CH63-E now take ACC-POE-60WHS-NA; the CY and the bullets still get no injector.
- 2 still (no layout-vs-calc model check).
- 3 FIXED: no patch panel on the BOM now.
- 5 still (no CB52-TE Block; needs --map).

## Lead thread, Nov 15
- 1 CHECKED, no code change: Verkada's own documents give the CY53-E as 802.3at Type 2, 25.5 W (datasheet), and the CY63-E install guide asks for an 802.3at switch or injector. So Plot's rule (an injector only for an 802.3bt camera) is right by the datasheets. EDC's extra injectors for the CY and the bullets are a choice for this job (long runs, or no PoE+ switch): `bom add` them, or key the injector on that camera's Typical.
