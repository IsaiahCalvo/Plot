# Job 175 Dover Public Schools Sixth Grade Annex, wireless clocks (ClickUp 86afyha2q, KAL-790): DONE Nov 17

- Job: "Dover Annex/Dover 6th Grade Annex Clocks.plt", 8 Pages, 33 Devices: MC-1-01 (Sapling SMA 3000 master, Z1) in the IT Area of the Mechanical Room, and 32 Sapling 16 in wireless clocks CW-1-01 to CW-1-32 (Z2), each with EDC's GEN tag as Old Tag. Built into a scratch jobs root (not committed), not the shared jobs folder. Gap file: ../gaps/175-dover-clocks.md. README entry added.
- Originals: /mnt/project-files/clickup-rebuilds/175-dover-clocks/originals/ (EDC's preliminary wireless clock layout, 3/9/2026; the phones layout of the same task, not built). Copy the clock layout to <scratch>/orig/layout.pdf.
- Rebuild: `PLOT_JOBS_ROOT=<empty dir>/ work/build.sh <scratch dir holding orig/>` (about 10 s; runs job 163's ssblob.py, then work/spots.py), then `ic.sh [out dir]` for the typical check, job check, Issue, page PNGs and the BOM (`work/look.py`). Needs PyMuPDF, numpy, scipy.
- Typical check and job check pass. Issue lists notes only (two multipurpose room clocks, the bells note, the wall not surveyed).
- BOM matches EDC's legend: 32 SAL-4BS-16R-0, 1 controller (SMA-3S0-1004-1). Plot adds the master's CAT 6 patch run and its outlet (by others).
- Fixed in Plot: a multipurpose room clock with no guard is a note, not a must fix (gap 1); a school-system note no longer fails job check (gap 2). Tests: test/rebuild-gaps-175.test.ts.
- HAND lines left in build.sh: bells (3, the master runs them per EDC, but no relay run is drawn), raster icons and tags read by script and by eye (4).
