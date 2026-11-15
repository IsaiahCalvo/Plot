# Job 70: Covenant House, Atlantic City: i-PRO cameras and Aiphone intercom doors (ClickUp 86aby40h4)

- ClickUp: read only. Two designs from System Surveyor (two Pages each: floor 1, floors 2 and 3): "FL 01, 02, and 03 - Cameras" and "FINAL - Intercoms, Doors, Gates", plus the i-PRO Sourcewell camera calculator 3.3 and the access control calculator. Scope of work .docx/.pdf, the wiring PDF and the customer bid were not downloaded.
- Job: jobs/Covenant House/ ("Covenant House, Video Surveillance and Intercom.plt", "Covenant House Video and Intercom.pdf"). Built Nov 14 on 853a7a12. Files: 70-covenant-house/ (originals/, work/).
- 21 Pages on 11x17. `job check` passes 11/11. 38 Devices: 29 i-PRO cameras (16 WV-S22500-F3L, 6 WV-S22500-V3L, 3 WV-S25500-V3LN, 1 WV-S25700-V2LN, 1 WV-S4576LA, 1 WV-S8563L, 1 WV-S85702-F3L), 2 Aiphone door stations on rim strikes, 3 recessed-strike doors released from the front desk, 2 gate contacts, 2 gate horns.

## How it was built
- Plans: the System Surveyor PDFs flatten the markers, cones and callouts into one big picture. Colors and the gray tag boxes were cleaned out (70-covenant-house/work/clean70.py, unlabel.py); black architect plan kept. Markers found by color (blobs70.py), tags read off the tag boxes, headings from each marker's own cone (heads.py, checked by eye).
- Scales: floor 1 from a 3 ft door swing (about 150 ft across), 1/16" = 1'-0"; floors 2 and 3 from the same architect scale on the second Page, 3/32" = 1'-0". Field verify.
- The intercom design was lined up on the camera design by FFT matching (reg.py: scale 0.86), so door and gate spots come from the same plan.
- Typicals: i-PRO library camera details copied per model (spec from + typical new), rows patched to the calculator's mounts and PoE injectors. Doors and gate are new specs: A1 IX-DV + HES 9500, A2 IX-SS-2G + HES 9500, A3 HES 8500-630 released by the desk DTMO-2, D1 GI-4400A gate contact, V1 Federal Signal 450-024 horn in WB-NM.
- One MDF (floor 1, Elec. Closet 151) with two JL684B switches, two patch panels, the NVR and the AL400ULACM. The RFP's second switch "in Front" is a question for the owner (design note), so both sit in the MDF. Plot's ACP, board supply, paging head end and UPS hidden (not in the bid).
- Floor 2 and 3 cable lengths typed (riser at Stair 2 assumed). Locations typed from the plan's room names.

## Plot vs the design and calculators
- Cameras, mounts, injectors, switches, patch panels, workstations, monitors, HDMI cables: same counts as the calculator.
- NVR: the design legend says NVR-RL-2-160TB, the calculator NVR-RL-2-192TB-V5; followed the calculator. Plot printed no NVR line from the closet box, so it is a BOM row.
- Calculator has 2 master stations, 2 DTMO-2, PA-200, 8 shims, 1 battery, 1/2" EMT: Plot has these as BOM rows; Plot adds 2 Altronix BT126 batteries on its own, 3 shim kits (one per recessed strike), junction boxes and a rack PDU.
- Video walls (VWAL x2) are on the design but not in the calculator: BOM row "owner to confirm".

## Plot gaps and faults
1. No Aiphone IX system: no door station, master station or relay parts, no intercom-release door Typical with no access panel. Built by hand from the TD33 spec; the door elevation draws no door station.
2. With no access control panel in the job, lock and trigger cables (E1, L4) and gate contact cables (L3) have no far end: Issue warns 9 times. Plot only lands lock power through an ACP. There is no way to land them on the AL400ULACM.
3. Plot adds an ACP, a board power supply and a paging head end (UTI1, TPU60B) because of the door and horn Typicals; each had to be hidden. A 24 VDC gate horn counts as paging: it needs a Zone and an amplifier, and the riser draws an AMP.
4. The circuit checker rightly flags the door station's own release relay as exposed. The bid has no secure-side relay (Aiphone RY-IP44); noted on A1 and A2.
5. Models Plot does not know (WV-S4576LA, WV-S8563L, WV-S85702-F3L) draw as the library's model; the multi-sensors take one heading only (`--heads` says "one lens").
6. `typical new --wiring` with a changed camera productId keeps the old model in the key rows; rows needed patching (same as job 68).
7. `gear add` takes only catalog ids: a second JL684B went in as SW24 and was retyped.
8. An NVR set by `gear set` prints on the riser but not on the BOM.
9. No floor-to-floor route without a home run drawn on each Page: lengths typed by hand.
10. Flattened System Surveyor PDFs (markers burned into the picture) cannot use `device import --system-surveyor`; the vector reader only works on vector exports.

## Fixed in Plot (Nov 14, PR #390, commit 6a3dc557)
- Gap 1: library A23 (Aiphone IX-DV) and A24 (IX-SS-2G): output 1 NO1/COM1 on E1 to the lock power supply's trigger IN/GND, L4 from the supply to a fail-secure strike, A1 PoE. A25 is a strike released from a desk button or the master station. Swap parts aiphone-ix-dv and aiphone-ix-ss-2g. Facts with sources: docs/reference/products/aiphone.md. The RY-IP44 stays a note (the bid has none).
- Gap 2: a door with no reader whose cables all end at the lock power supply lands there: no stand-in ACP, only the lock supply box, and the Issue no longer warns.
- Gap 3: a 24 VDC horn or strobe on a relay (no speaker, no amp, no 70/25 V words) is Access Control on the BOM and riser: no Zone, no amplifier, no UTI/AMP. The riser draws it on "Lock Power Supply (24 VDC)".
- Gap 7: `gear add <job> <closet> <kind> --model <part> [--maker --description]` sets the model in the same step.
- Gap 8: a closet NVR with a model now buys on the BOM (System Video). The hand NVR BOM row on this job can come out.
- On a copy with A23-A25 set: job check passes, the Issue shows only the Typical numbering note.
- Gap 6 (Nov 14, commit 44682b75, PR #394): `typical new --wiring` and `typical wiring` follow a changed camera productId. A catalog model takes its own words, art and size; a model Plot does not know (WV-S8563L) replaces the old model in the key text, so the rows buy it. Order codes (CR63-512E-HW for the CR63-E) stay as written.
- Gap 5 (Nov 14, PR #394): WV-S4576LA, WV-S8563L, WV-S85702-F3L (and F3L1, black) are in the catalog with power, size and lens from i-PRO's data sheets, so `typical swap-part <job> <code> CAM --part <model>` draws and buys them. The S85702 has no drawing of its own and takes the S25500 dome drawing.
- Left: 9, 10.

## Re-check Nov 15 on lead 0aaea6f1 (rebuild thread)
Re-issued: 20 Pages, check passes, no warnings.
- 1 FIXED in the library: A23 Aiphone IX-DV and A24 IX-SS-2G, with the strike on a lock power supply and no access panel.
- 2 FIXED by the same Typicals; this job has no warnings now.
- 7 FIXED: gear add takes typed parts (9be630f3).
- 8 FIXED: NVR-1 (i-PRO NVR-RL-2-192TB-V5) is on the BOM.
- 5, 6, 9, 10 not re-tested.
