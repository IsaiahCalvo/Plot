# Job 58: Onsight Healthcare, Hospital Plaza LPR cameras (ClickUp 17tn9e9tnxh)

- ClickUp: read only. Original in 58-onsight-lpr/originals/design-option1.pdf (Isaiah's own one-sheet Visio design, Nov 1 2026, REV A: oblique Google aerial, two CR63-E cones, hardware list, install notes). Not downloaded: Option 2 PDF, both .vsdm, calculators, SOWs, LJS pole proposal, site photos.
- Job: jobs/Onsight Hospital Plaza/ ("Onsight Healthcare, Hospital Plaza LPR Cameras.plt", "Onsight Hospital Plaza LPR Cameras.pdf"). Built Nov 14 on 0f45956b.
- 7 pages on 11x17. `job check` passes 11/11. 2 Devices, no cable rows (built-in LTE).
- The design (Option 1, the one drawn): 2 CR63-E. C-1-01 on the existing light pole at the main entrance, aimed at entering cars before the right turn, powered by ACC-ADAP-54V-NA in an AM-AMP864F enclosure. C-1-02 on one new aluminum pole (LJS subcontract) up the medical office building drive, with a 100 W panel, ACC-MNT-SOLP-1 and one 430 Wh battery. 5-year camera and cellular plans. Option 2 is the same layout with solar at both poles.

## How it was built
1. Plan: the design's aerial (stored flipped in the PDF, transform d < 0; flipped upright before placing), placed --fit. It is an oblique view: working scale 2 px/ft (my guess), printed NTS.
2. Camera spots and aims from the design's vector icons: C-1-01 213°, C-1-02 324°. Both `--closet none --reach cell --cable none`.
3. Typicals: Q2 = library Q9 (CR63-E solar pole), pole row reworded to the LJS aluminum pole, notes rewritten to the design's. Q1 = library Q3 (LPR pole) with the camera swapped to the CR63-E drawing and rows retyped: pole mount, ACC-ADAP-54V-NA, AM-AMP864F; notes rewritten (confirm the pole feed's controls so the camera has power at all hours).
4. BOM rows: 5-year LTE plan x2, LJS pole supply and install x1. Licenses 5 years.

## Plot vs the design
- Cameras, adapter, enclosure, panel, mount, battery, licenses: same.
- Plot's Q2 still buys an ACCX-TAP-DC100-E power tap on the solar pole; the design has none (a solar-only pole wants the tap row off; patch can't drop a row).
- Plot adds a Verkada pole mount on C-1-01; the design lists none (my pick, kept from Q3).
- Beyond the design: camera schedule with heights and aims, two pole details, BOM. The design shows the panel and battery only in a list.

## Plot gaps and faults
Broken
1. Q1 (from Q3) still draws the PoE network path: "To PoE Network Switch", surge protector, junction box and patch cable, and the Camera Schedule's Home column reads "PoE Network Switch" for an LTE camera. Swapping the camera to the CR63-E drawing does not change the path.
2. A second copy of a library Typical is refused even with --force ("Edit Q9 instead"), so an AC-powered CR63-E pole had to borrow Q3 (job 55 note).

Missing
3. No CR63-E on an existing light pole with an AC adapter (only Q9 solar, with a pole tap); no ACC-ADAP-54V-NA or enclosure part.
4. No way to remove a Typical row (`--patch` replaces rows but can't drop the pole tap from Q9).
5. A remote LTE camera is on no riser or system diagram; the riser page is blank of Devices.
6. No cellular plan item: the 5-year LTE plan is a free-text BOM row.

## Open (EDC's picks, logged, never asked)
- Built Option 1 (the drawn one); Option 2 differs only at C-1-01 power.
- Scale guessed on an oblique aerial (NTS).
- Not judged in a separate look pass yet.
