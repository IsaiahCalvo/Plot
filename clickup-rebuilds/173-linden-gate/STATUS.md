# Job 173 City of Linden Municipal Garage, exterior gate add-on (ClickUp 86agrbzw3, KAL-742): DONE Nov 17

- Job: "City of Linden/Municipal Garage Gate.plt", 9 Pages, 3 Devices: CR-1-01 at the gate (library A38), ACP-1-01 the existing Trove (LP1502, kept), ACP-1-02 the new i-PRO Trove1 with one MR52 on ACP-1-01's RS-485. Built into a scratch jobs root (not committed), not the shared jobs folder. Gap file: ../gaps/173-linden-gate.md. README entry added.
- Originals: /mnt/project-files/clickup-rebuilds/173-linden-gate/originals/ (EDC's gate add-on PDF, REV A 4-30-2026; the labor calculator with BOM and scope; EDC's 2025 garage door design). Copy them to <scratch>/orig/ as design.pdf, calc.xlsx and design-2025.pdf.
- Rebuild: `PLOT_JOBS_ROOT=<empty dir>/ work/build.sh <scratch dir holding orig/>` (about 10 s), then `ic.sh [out dir]` to run the typical check and job check, issue, render each page at 60 dpi and print the BOM and cable totals (`work/look.py`). `work/photos.py` lifts EDC's two site photos off the page.
- Typical check and job check pass. Issue has no warnings.
- Fixed in Plot: a subpanel on an Existing controller (gap 1), library A38, a gate on a dry-relay panel (gap 2), the subpanel's own RS-485 run in place of a network drop (gap 3).
- HAND lines left in build.sh: the RS-485 length, which EDC never gives (4), and the calc's 50 ft of conduit (5).
