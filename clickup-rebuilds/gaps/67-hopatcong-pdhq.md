# Job 67: Hopatcong PD Headquarters camera upgrade (ClickUp 86aam6fnk, fifth site)

- Same task: design page 8 (the building sketch over an aerial: rooms, MDF, PD IDF, old CCTV closet; no camera marks), the camera list "Cameras 09122025.xlsx" (27 to stay on the Command Connector, 20 to convert, 2 new CH52) and pdhq-calculator.xlsm. Originals in 63-hopatcong-pd/originals/ (cameras-list.xlsx, pdhq-calculator.xlsm), work in 63-hopatcong-pd/work/pdhq/.
- Job: jobs/Hopatcong PD Headquarters/ ("Hopatcong PD Headquarters, Video Surveillance Upgrade.plt", "Hopatcong PD Headquarters Cameras.pdf"). Built Nov 14 on df9aae89.
- 12 pages on 11x17. `job check` passes 11/11. 22 Devices: 10 CM42, 8 CD53-E, CF83-E, CP52-E, 2 CH52-E on the aux/storage building.

## How it was built
- Plan: design page 8 rendered whole (its rooms are vector boxes, so no strip), scale from the parking stalls (9 ft), 1" = 30'.
- Spots are my guesses from the camera names (the sources give no camera spots): PD rooms by the sketch's labels, exterior cameras on the walls the names point to (River Styx, Sharp Ave, Chincopee, Hopatchung, Memorial Park). Every converted camera carries its old name as oldTag and "Replaces existing <model> (<name>)" as its description. Field verify every spot at the existing camera.
- Typicals: N1 CM42, N2 CD53-E with L-bracket (row patched), P1 CF83-E, S1 CP52-E (library CP63-E PTZ, rows patched to CP52-E plus corner mount), R1 CH52-E corner + arm + pendant.
- Closets: MDF (Borough Hall) and PD IDF, both existing with owner network and rack; Command Connector CC500-16TB-HW added in the MDF. BOM rows: 27 existing-camera configs, 27 licenses for them. Licenses 5 years.

## Plot vs the calculator
- Cameras 22, LBRAC 8, corner 3, arms 3, pendants 2, CC500, 47 single licenses (20 + 27), 2 four-sensor licenses, 27 configs: same.
- Plot adds 2 indoor PoE++ injectors for the CH52-E (calculator none; the CH52-E needs 802.3bt with IR on). Outdoor model would be the better pick.

## Plot gaps and faults
1. No "replace" status: a new camera at an existing camera's spot (reuse the cable or not) has only new/existing/relocate/remove.
2. No library CP52-E PTZ Typical or part; CP63-E rows patched, drawing still shows CP63-E (Issue warns). Same for the CD53-E L-bracket (drawing shows CJBOX).
3. Existing cameras kept on a Command Connector (27 channels) have no Device form; they are only BOM rows, so the System Diagram and storage table leave them out.
4. Gear description is capped at 60 characters; the reply says so clearly.

## Fixed in Plot (Nov 14, PR #386)
- Gap 1: Device status Replace (`device status <job> <devices> replace`, also on the Device card). A new Device where an existing one comes off: counted as EDC's work like New, marked RP on the plan and in the Legend, "(Replaces Existing)" on its schedules, and its old unit is listed on the Demolition List ("Remove the existing unit at this spot...").
- Gap 3, as things stand: kept cameras can be Devices with no plan spot (`device add <job> --block C --floor 1` with no --sheet, then `device status ... existing`). They stay off cable and the BOM. Left: they don't show on the System Diagram or in the storage table.
- Left: 2 (CP52-E PTZ part: I won't guess its datasheet figures; CD53-E L-bracket part), 4.

## Fixed in Plot (Nov 14, PR #390)
- Gap 2: CP52-E from Verkada's CP52-E-F datasheet (5MP, 28x, 5.2-148.15 mm, 55° to 2°, 802.3bt 42.3 W with IR / 44 W extended temp, the CP63-E's housing and mounts): catalog, lens, storage rate, Block, library S3 (wall arm) and part verkada-cp52-e. CD53-E on the L-bracket: library N25 and part verkada-lbrac. On this job: `typical new --from-library S3` / `N25`, or `typical swap-part`.
- Gap 3 checked: a kept camera added with no plan spot and status existing already shows on the System Diagram as "Security Camera (Existing)" with its count. Verkada cameras record to the cloud, so the storage table is not theirs.
- Left: 4.

## Re-check Nov 15 on lead 0aaea6f1 (rebuild thread)
Re-issued: 12 Pages, check passes.
- 1 FIXED: `device status ... replace` exists.
- 2 FIXED: N2 swapped to the library ACC-MNT-LBRAC-1 and S1 to CP52-E, so the warnings are gone.
- 3 still: no Device form for an existing Command Connector.

FIXED 67-3 (Polish thread, Nov 15): existing cameras kept on a Command Connector can be Devices: `device add --block C ...` then `device status <tags> existing` and `device set <tags> --model "Existing camera on Command Connector CC500"` (words naming "Command Connector" or a CC model in Model, Description or Location). Each such Device buys one camera license (term follows the job's); existing Devices already print on the System Diagram, and the Storage table counts one once its data rate is typed (`--recordKbps`). The camera config rows stay typed. This job's 27 typed license rows would double if Devices are added: drop those rows then.
