# Job 126: Demarest School District, Verkada cameras on 2 small buses (ClickUp 86aj22k5w)

- Job: jobs/Demarest School Buses/. Built Nov 14 on 3f22cebe from EDC's 2-page bus layout PDF (camera symbols + a top view of a small bus with Cam A-D and install notes) and the calculator. SOW docx not pulled. 9 Pages, job check passes.
- Built: plan = the bus top view with the red camera marks whitened (work/plan.pdf, 200 dpi). B01 "Small Bus 1": SOL-1-01 Gridless vehicle kit on library M11 cut by `--replace-parts` to CSB-900-4 + GS-LIC-3Y; C-1-01..04 CM41-E on N23 aimed per the notes, patched to SOL-1-01 PoE 1-4 with `--closet none`; typed lengths. `sheet duplicate --floor 2` made B02 "Small Bus 2". A1 retyped to stranded vehicle CAT6. Scale from a 25 ft bus (guess). 5-year licenses.
- Calculator compare: CM41-E 8, LIC-CAM-5Y-CAP 8, CSB-900-4 2, GS-LIC-3Y 2 match; cable 134 ft (200 ft cut) vs EDC's 1000 ft box of stranded.

1. GAP No vehicle install: a bus is not a floor. Bus 2 is "Floor 2" and tags read C-2-xx; schedules say "Floor 1: 4, Floor 2: 4". A Sheet kind for vehicles (Bus 1, Bus 2) with its own tag prefix would print right.
2. FIXED (Nov 14: `sheet duplicate --keep-patch --keep-location` keeps each copy's switch port, moved to the copied switch, and its Location) GAP `sheet duplicate` drops each Device's Patching fields (switch / port) and Location; cameras on Bus 2 came back homed to no switch and blank. Had to retype them.
3. WARNING FIXED (d635e3f9: `typical swap-part <job> <code> <key> --as "<maker> <part>"` keeps the drawn part's art and terminals under the typed name, so the row and drawing agree and Issue stops warning; the warning now names this fix.) No Gridless vehicle kit Typical yet. GAP No Gridless vehicle kit part; library M11 is the solar pole. Cut by replace-parts, which leaves the drawing showing GS2-LTE-3 and GSX-001 (Issue warns). A "Gridless vehicle Sentry kit" Typical (no solar, roof antenna, ignition power) would match.
4. GAP Mobile cameras on a vehicle have no "dash mount / ceiling of bus" context; N23 draws a surface ceiling detail.
5. NOTE Cable order: Plot orders 200 ft cut for 134 ft; EDC buys a 1000 ft box of stranded (cheaper by the box, used on both buses).

## Re-check Nov 15 on lead ece55dc1
Job re-issued and `job check` passes (9 Pages). Open items tested again:
- 1 still (BOM counts Floor 1: 4, Floor 2: 4).
- 3 still: issue still warns M1 draws GS2-LTE-3 and GSX-001.
- 4 still.
