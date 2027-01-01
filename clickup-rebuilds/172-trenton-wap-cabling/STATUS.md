# Job 172 Trenton McKnight ES, Wi-Fi structured cabling (ClickUp 17tn9ea1ht5, KAL-725): DONE Nov 17

- Job: "Trenton McKnight/Darlene C. McKnight Elementary School.plt", 14 Pages, 58 WAP Devices (23 on B01, 35 on B02), MDF on floor 1 and IDF 1, IDF 2 on floor 2. Built into a scratch jobs root (not committed), not the shared jobs folder. Gap file: ../gaps/172-trenton-wap-cabling.md. README entry added.
- Originals: /mnt/project-files/clickup-rebuilds/172-trenton-wap-cabling/originals/ (design.pdf, design.vsdm, scope.docx, calc.xlsx, wap-counts.xlsx). Copy them to <scratch>/orig/.
- Rebuild: `PLOT_JOBS_ROOT=<empty dir>/ work/build.sh <scratch dir holding orig/>` (about 40 s), then `ic.sh [out dir]` to run the typical check and job check, issue, render each page at 60 dpi and print the BOM and cable totals (`work/look.py`).
- Typical check and job check pass. Issue warns only that the three closets are existing walls with no layout (TPS's racks; right).
- Fixed in Plot: `--edc-visio` reads EDC's ringed WAP stencil and names the kind from its legend (gap 1); library typical W5, the owner's AP on a CAT6A jack in a Leviton surface box (gap 2).
- HAND lines left in build.sh: N3 cable code (3), new patch panels in the owner's racks (4), a guessed scale (5), eight loose BOM lines (6), the unused W1 (7) and backbone lengths across two Sheets (8). Gap 9 (the riser's "PP (C6A)" words) is fixed in Plot.
