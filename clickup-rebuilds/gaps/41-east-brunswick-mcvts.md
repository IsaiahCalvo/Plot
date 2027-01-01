# Job 41: Middlesex County Magnet Schools, East Brunswick campus, additional cameras (ClickUp 86aajttxc)

- ClickUp: read only. Original in 41-east-brunswick-mcvts/originals/layout-additional-cameras.pdf (one A4 System Surveyor export, Oct 15 2024: a 14921 x 10466 JPEG of the old school plan with the survey's markers, cones, labels and notes flattened into it, plus a vector legend).
- Job: jobs/East Brunswick MCVTS/ ("Middlesex County Magnet Schools, East Brunswick Campus, Additional Cameras.plt" and .pdf). Built Nov 14 on the integration branch head 70c56c53 (has PR #368's fixes).
- 13 pages on 11x17. `job check` passes 11/11. 9 cable rows: 7 estimated (no route drawn, NTS), 2 existing cable reused.
- Survey: 4 Verkada CH52-E (EMS-001..004), 3 CD62-E (EDC-001, 002 moved existing domes; EDC-004 new), 1 CD52-E (EDC-003), 1 CM42 (IDC-001), 1 existing camera left, 2 IDFs, 2 Tripp Lite N062-024-KJ-SH patch panels, 3 conduit runs.

## How it was built
1. Plan: the flattened JPEG cleaned by script (work/clean41.py, work/blobs.py): colored pixels whitened; flat gray cones and gray label boxes found by size and whitened; the dark arrows and a few labels whitened by hand-set boxes. Cropped to the shop wing, 2300 x 2500 px at half size, placed --fit. Some wall bits under the old markers were lost (Mech Rm / Garage corner).
2. Scale: no scale on the plan. Working scale from Auto Mech S-307 taken as 60 ft wide (my guess), printed NTS.
3. Cameras at the survey's icon centers (found by color), tags kept (EMS-, EDC-, IDC-). CH52-E on R12 (large arm); EDC-001 N24 (arm and cap, per note), EDC-002 N18 (L-bracket, per note), EDC-003/004 N20, IDC-001 N22. CD62-E has no Block: CD63-E Block with model CD62-E.
4. EDC-001 and EDC-002 are the two existing domes moved: placed at their old spots (where EMS-002/003 go) and set to relocate --to the new spots, so the plan shows old spot dashed and the new one. The camera left in place is CAM-E-01, status existing.
5. EMS-002/003 reuse the old domes' cable: Cable Type A1X, existing.
6. IDF 1 (Receiving side) and IDF 2 (Mech Rm), existing walls, owner's network and rack, patch panel typed Tripp Lite N062-024-KJ-SH by EDC. Homing by nearest IDF (my pick). Conduit as one BOM row, qty 3 runs.

## Plot gaps and faults
Broken
1. Cable tags still ignore a Device tag of another shape: EMS-001's cable is C-01-01, EDC-004's C-01-08 (PR #368 fixed tags shaped like C-CH-01 only).
2. BOM counts the camera twice for N2: once under Devices (CD52-E 1, CD62-E 1) and again under Parts as "Outdoor Dome Camera" CD52-E 1 and CD62-E 1. R1's CH52-E is not repeated.
3. A retyped model keeps the Typical's name: the BOM row reads "N2 Verkada CD52-E Outdoor Dome" with part CD62-E.
4. Existing reused cable (A1X) shows To "Ditek Surge Protector in IT Room", a word from somewhere else, not the IDF switch.

Missing
5. No way to strip a survey export's markers off a picture plan: `sheet clean-scan` only evens the ground and specks. Here a 60-line script did it (colors out, flat gray cones and label boxes out by size) and still needed hand boxes; it should be a command (or Plot should take the System Surveyor plan before markers).
6. No CD62-E Block or Typical (older Verkada model still on site).
7. A relocated camera buys nothing, but the survey moves each with a new mount (EDC-001 arm and cap, EDC-002 L-bracket) and new cable. Cable is drawn; the mounts are not on the BOM.
8. No conduit item: conduit is a free-text BOM row.
9. System Surveyor import: positions, tags and models are in the export as vector data in the legend only; the icons are flattened. A `device import --system-surveyor` from their JSON/CSV would remove the color hunt.

## Open (EDC's picks, logged, never asked)
- Working scale (Auto Mech 60 ft), lengths are ± estimates.
- Which IDF each camera homes to; the survey names two IDFs but no homing.
- Mounts for EDC-003/004 (wall arm) and IDC-001 (junction box) where the survey says nothing.
- Not judged in a separate look pass yet.

- Nov 14 (lead thread, PR #383): gap 2 fixed, the BOM buys a camera once, on its Devices row.
