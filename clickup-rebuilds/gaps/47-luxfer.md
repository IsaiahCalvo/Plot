# Job 47: Luxfer Technologies, Mel Chemical plant, Hanwha cameras (ClickUp 17tn9e9nr2h)

- ClickUp: read only. Originals in 47-luxfer/originals/: layout.pdf (System Surveyor "Cameras - Luxfer/Mel Chemical", John Melluso, Nov 9 update) and calculator.xlsm (Nov 9). Not downloaded: the Oct 22 layout (older copy) and 19 site photos.
- Job: jobs/Luxfer Mel Chemical/ ("Luxfer Technologies, Mel Chemical Plant, Cameras.plt", "Luxfer Mel Chemical Cameras.pdf"). Built Nov 14 on 0f45956b.
- 12 pages on 11x17. `job check` passes 11/11. 14 cable rows, estimates (NTS).
- 14 Hanwha cameras as the calculator buys them: 6 QNV-C8083R domes (SBP-140WMW), 3 XNF-8010RV fisheyes (SBV-140TMV), 4 PNM-7082RVD two-lens (3 on SBP-350WMW, 1 on SBP-315HMW hanging adapter), 1 PNM-C16083RVQ four-lens.

## How it was built
1. Plan: a scanned site plan (JPEG in the export) with green (existing cameras) and blue (new spots) hand marks and pencil notes. Color marks and notes cut out by script, the holes filled with the local gray (work/clean in the job notes), cropped to the plant. Working scale 1" = 50' on the scan (my guess, 588 px = 100 ft), printed NTS.
2. Spots, models and aims by script (work/spots.py). The survey names only QNF-8010 / QNV-8020R / "Multi-Lens"; the calculator's later models were used. MCAM-003 has four cones, so it is the four-lens.
3. Floors: the survey draws 2nd and 3rd floor boxes on the one site plan. All on B01 (floor 1); the floor is in the location text (FCAM-007, 009, MCAM-005 2nd, FCAM-008 3rd).
4. Typicals from the library's i-PRO and Verkada cameras (N9, P2, R10, R1, R3) with the rows retyped to Hanwha parts and mounts.
5. One closet, "Server Room, Bldg 3 (field verify)", existing wall and owner network (survey shows none; EDC pick). Patch panel bought by EDC.
6. BOM row added: 100 x 10 ft PVC Sch 40 conduit (calculator). The calculator's 5 conduit installs are labor, not drawn.

## Survey vs calculator
- Survey 14 cameras; calculator labor counts 15 outdoor cameras and 15 runs. Built 14 (no 15th on the plan).
- Survey models QNF-8010 (indoor fisheye) and QNV-8020R; calculator XNF-8010RV (outdoor) and QNV-C8083R. Built the calculator's.
- 13 mounts for 14 cameras: the four-lens has none. Its mount is shown by others, field verify.

## Plot gaps and faults
Broken
1. Hanwha camera Typicals N11 (XND-C6083RV) and R4 (PNM-7000VD) exist in the circuit checker set but not in the Typical library (`library list` has no Hanwha at all), so `typical new --from-library N11` and `swap-part --from R4` fail. Every Hanwha drawing here still draws i-PRO or Verkada product shapes under Hanwha rows (Issue warns 7 times).
2. Generic camera Block "C" with a typed model draws no coverage cone: the 14 aims are set but the plan shows none ("No lens figures" in the Camera Schedule).
3. A retyped fisheye keeps the library's mount words: Camera Schedule says "Ceiling, Recessed" for a tilted wall mount.
4. A library row's "(included with camera)" part is bought with part TBD unless marked existing.

Missing
5. No Hanwha parts library (cameras, SBP/SBV mounts); no outdoor fisheye wall Typical; no two-lens/four-lens Typicals.
6. One site plan carrying several floors: no way to say a Device on B01 is on floor 2 without a second Sheet of the same picture.
7. No cleaning for a scan with marker blobs on shaded buildings (hand script again, as job 41 gap 5).
8. Conduit as a free BOM row (as job 41 gap 8).

## Open (EDC's picks, logged, never asked)
- Working scale, closet spot, location names (read from the scan as best I could).
- Mount per camera where the calculator has fewer mounts than cameras.
- Not judged in a separate look pass yet.

## Fixed in Plot (lead thread, Nov 14, branch claude/project-thread-bud67g, PR #383)
- Gap 1: Hanwha N11 (XND-C6083RV dome) and R4 (PNM-7000VD) are in the library (lib-camera-hw-n11, -r4), with Hanwha's own shapes.
- Gap 2: an aimed camera of a model Plot has no lens figures for draws its cone on a 90° stand-in lens, labelled "(90° lens assumed)". The Camera Schedule still prints no lens figures for it.
- Left: 3, 4, 5 (Hanwha QNV/XNF/PNM-7082 parts and SBP mounts), 6 to 8.
- Gap 3 (lens part, Nov 14 later): lens figures for QNV-C8083R, XNF-8010RV/R (fisheye), PNM-7082RVD (2 heads) and PNM-C16083RVQ (4 heads). A typed Model with figures wins over the Typical's camera, so the Camera Schedule prints them and cones use them. Parts and SBP mounts still left.
