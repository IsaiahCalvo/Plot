# Job 65: Hopatcong PD, Skate Park and Hockey Rink camera (ClickUp 86aam6fnk, third site)

- Same task and design (page 6, "Town Skate Park / Hockey Rink") with skate-calculator.xlsm. Work files in 63-hopatcong-pd/work/skate/.
- Job: jobs/Hopatcong Skate Park/ ("Hopatcong Skate Park and Hockey Rink, Video Surveillance.plt", "Hopatcong Skate Park Camera.pdf"). Built Nov 14 on df9aae89.
- 8 pages on 11x17. `job check` passes 11/11. One Device: CB62-E bullet on an exterior pole at the PD/DPW shop, 20 ft+, aimed 300° across the rink to the skate park, fed from the PD camera switch (owner network).

## How it was built
- Aerial with marks stripped, scale guessed from the hockey rink (about 200 ft), snapped to 1" = 50'. Closet "PD-DPW Shop": existing wall, network and rack by others. Typical Q1 (library Q5, CB62-E wall) given a pole mount row and a "Pole Mount" title. View: purpose observe, stop at 380 ft. License 5 years.

## Plot vs the design and calculator
- Calculator: CB62-E, pole mount, 5-year license: same. The design text says "Telephoto 4K CB62 TE"; the calculator buys CB62-E (zoom). I followed the calculator.
- Plot adds a DTK-MRJPOES surge protector (Q5's row); the calculator has none.

## Plot gaps and faults
1. `device view --purpose detect` on the CB62-E printed a cone too faint to see (reach 640 ft, angle 43°); observe with --reach 380 printed a good cone.
2. A pole-mounted bullet has no library Typical: the wall Typical's drawing still shows a wall mount after the pole row is added.
3. The design's question "confirm data/internet is present at this shop" has no home in Plot (an RFI line would fit; the RFI page is empty by default).

## Re-check Nov 15 on lead 0aaea6f1 (rebuild thread)
Re-issued: 8 Pages, check passes, no warnings.
- 2 likely FIXED: the library has the ACC-CAM-MNT-CBPOLE-1 pole mount (used on Haledon ALPR); not re-built here.
- 1, 3 not re-tested.
