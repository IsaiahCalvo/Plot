# Hanwha Vision (Wisenet)

EDC lists Hanwha Vision as a partner (security cameras). Standard IP cameras: one Cat6 drop, recorded by an NVR or a VMS such as Milestone.

Researched 2026-09-30. Hanwha's US site now redirects its camera catalog, so only one current model was read in full. Hanwha datasheets are useful for Plot because they print **which electrical boxes the camera fits**.

## Products

| Model | What it is | Size | Mounting and back box | Power | I/O | Rating |
|---|---|---|---|---|---|---|
| XND-C6083RV | Indoor AI IR dome, 2 MP, varifocal (Wisenet X) | Ø 160 × 118 mm (Ø 6.30 × 4.65 in), 2.98 lb | Ceiling or wall. **Fits 1/2 in (M20) conduit hole and single gang, double gang, 4 in octagon, and 4 in square boxes.** Hanging (pendant) mount SBP-167HMW | PoE 802.3af **Class 3**, 12.95 W max. Or 12 VDC, 12.5 W max | 2 configurable alarm I/O ports. Audio in (mic or line, 2 kΩ), audio out (line, 1 Vrms). RJ45 | IP52, IK08 |
| PNM-9080VQ | Outdoor multisensor dome, 4 x 2 MP, four 2.8 to 12 mm motorized varifocal lenses | Ø 314 × 152 mm | Ceiling; pendant cap SBP-329HM with wall mount SBP-300WM, corner mount SBP-300KM (Schneider 550 Madison SEC-O05 to O07) | PoE+ 802.3at, 25.5 W max. Or 12 VDC, 21.6 W | RJ45 | IP66, IK10 |
| PNM-7000VD | Indoor two-sensor dome, 2 x 2 MP, SLA-2M lens modules | Ø 161 × 73 mm | Ceiling (Plot's R4); pendant SBP-300HM6 with wall or column mount SBP-300WM1 (Schneider 550 Madison SEC-O04, P2) | PoE 802.3af Class 3, 12.95 W max | RJ45 | Indoor |

Terminal labels on the I/O block: **not published** in the datasheet text (only "2 configurable I/O ports"). The pinout is in the camera's installation manual, not read.

Mounting height: **not published**.

Other Hanwha form factors (bullets XNO, outdoor domes XNV, PTZ XNP, multi-sensor PNM) follow the same pattern. Read each model's datasheet for its box list when it goes in the library.

The PNM-9080VQ and PNM-7000VD rows come from Hanwha's PNM-9080VQ and PNM-7000VD datasheets, read 2026-11-26 (KAL-612 set 6 fixes 95, library Typicals Q21 to Q23 and P21).

Sources: [XND-C6083RV datasheet (Hanwha, via Panacompu)](https://cdn.panacompu.com/doc/pd/data-sheet-hanwha-techwin-wisenet-x-xnd-c6083rv.pdf), [Hanwha Vision US products](https://www.hanwhavision.com/us/products/analog-camera).
