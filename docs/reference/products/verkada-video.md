# Verkada: cameras, sensors, horn speaker

All of these are PoE only. One Cat6 drop each. No controller, no low-voltage terminals. Verkada cameras need a standard IEEE 802.3 PoE port; UPOE and other non-standard PoE will not negotiate. Outdoor models need PoE+ for the heater below 16 °F.

Researched 2026-09-30. Current models only; older ones (CD42, CD52, CB52, CM41) are still in the field and appear in the power table linked below.

## Cameras

| Model | Form factor | Size | Mounting | PoE (with IR / extended temp) | Audio | Rating |
|---|---|---|---|---|---|---|
| CD43 / CD43-E | Fixed dome, 5 MP | Ø 6.10 in, H 4.29 in with mount plate | Ceiling or wall (mount plate); pendant, arm, corner, pole via ACC-MNT kits | 802.3af 16.8 W / at 20.2 W (-E) | Mic | IK08 (indoor); -E IK10, IP66/67 |
| CD53 / CD53-E | Varifocal (zoom) dome, 5 MP | Ø 6.10 in, H 4.29 in with plate | Same | 802.3af 16.8 W / at 20.2 W | Mic | Same as CD43 |
| CD63 / CD63-E | Varifocal dome, 4K | Ø 6.10 in, H 4.39 in with plate | Same | 802.3at 20.4 W / 25.5 W | Mic | -E IK10, IP66/67 |
| CM42 | Mini dome, 5 MP | Not read (see install guide) | Ceiling or wall | 802.3af 6.12 W | Not read | Indoor |
| CM42-S | Split mini (sensor head on cable) | Sensor 1.43 × 1.87 × 1.58 in; main unit 3.50 × 1.00 × 5.98 in | Sensor in ceiling tile or ATM-style; main unit above ceiling | 802.3af 7.25 W | Mic | Indoor |
| CB53-E / CB53-TE | Bullet, 5 MP (TE = telephoto) | L 11.85 in, Ø 3.94 in | Wall or pole; ACC-MNT kits | 802.3at 15.0 W / 17.8 W | None | IK10, IP66/67 |
| CB63-E / CB63-TE | Bullet, 4K | Not read | Wall or pole | 802.3at 23.0 W / 25.5 W | None | IK10, IP66/67 |
| CF81-E | Fisheye 180°, 12 MP | Ø 6.10 in, H 2.82 in with plate | Ceiling or flat overhang | 802.3at 17.6 W / 24.1 W | No | IK10, IP67 |
| CF83-E | Fisheye | Ø 6.10 in, H 3.00 in with plate | Ceiling | 802.3at 19.5 W / 24.8 W | Mic | IK10, IP66/67 |
| CY53-E / CY63-E | Dual-sensor multisensor | 9.96 × 5.63 in, H 4.53 in with plate | Wall or ceiling | 802.3at 25.5 W | Mic | IK10 |
| CH52-E | 4-head multisensor, 4 × 5 MP | Ø 10.82 in, H 4.65 in with plate | Ceiling or wall; pendant cap, arm, corner, pole | 802.3bt 27.7 W / 38.7 W | No | IK10, IP66 |
| CH53-E / CH63-E | 4-head multisensor | Ø 10.32 in, H 4.61 in with plate | Same as CH52-E | 802.3bt 35 W / 51 W | Mic | IK10 |
| CP52-E | PTZ, 5 MP, 28× zoom | Ø 10.08 in, H 15.98 in with pendant cap | Pendant cap included; corner, pole, large arm | 802.3bt 42.3 W / 44.0 W | No | IK10, IP66 |
| CP63-E | PTZ, 4K, 32× zoom (current) | Ø 10.08 in, H 15.98 in with pendant cap, 13.23 in without | Pendant cap included; ACC-MNT-XLARM-1 large arm, ACC-MNT-CORNER-1, ACC-MNT-POLE-1 | 802.3bt Type 3, 48 W with IR, 51 W extended temp | No | IK10, IP66 |
| CB63-TE | Telephoto bullet, 4K, 15–50 mm; Verkada's LPR camera (with CB53-TE) | L 11.85 in, Ø 3.94 in | Wall or pole (plate on ACC-MNT-POLE-1), junction box adapter included | 802.3at, 23 W | None | IK10, IP66/67 |

Older parts on old orders (read 2026-11-10): **ACC-MNT-8**, "Pendant Cap Mounting Adapter Kit", the pendant cap before ACC-MNT-PEND-1: Ø 155 × 35 mm, 300 g, aluminum, 3/4 in female and 1.5 in male NPT; Verkada's sheet lists the dome and fisheye series (Kent Place's order also hangs its five CH52-E on it). Library Typicals N24 and R15. **LIC-CH52-xY** was the CH52-E's own license; Verkada's CH52-E datasheet now lists LIC-CAM-MLT4-xY-CAP, which is what Plot prints.

Mount kits named on the datasheets: ACC-MNT-ARM-1 (arm), ACC-MNT-CORNER-1 (corner), ACC-MNT-PEND-1 (pendant cap), ACC-MNT-POLE-1 (pole), ACC-MNT-XLARM-1 (large arm). PoE++ injector ACC-POE-90W-NA. The help center has a "Camera Mount Matrix" page that maps each camera to its mounts.

Back box: **not published** as a requirement. The mount plate screws to the surface.

Mounting height: **not published** by Verkada for most cameras. The CP52-E install guide (p.3) says 8 to 10 ft on a wall arm; the LPR help page says 8 to 10 ft for CB53 and CB63 bullets. Pole, PTZ and LPR typicals and their sources: `docs/ui/build-v3/typical-gen/pole-ptz-lpr.md`.

Sources: [Camera power requirements](https://help.verkada.com/verkada-cameras/installation/camera-power-requirements.md), [CD43](https://docs.verkada.com/docs/video-security-cd43-datasheet.pdf), [CD53](https://docs.verkada.com/docs/video-security-cd53-datasheet.pdf), [CD63-E](https://docs.verkada.com/docs/video-security-cd63-e-datasheet.pdf), [CM42-S](https://docs.verkada.com/docs/video-security-cm42-s-datasheet.pdf), [CB53-E](https://docs.verkada.com/docs/video-security-cb53-e-datasheet.pdf), [CF83-E](https://docs.verkada.com/docs/video-security-cf83-e-datasheet.pdf), [CY53-E](https://docs.verkada.com/docs/video-security-cy53-e-datasheet.pdf), [CH53-E](https://docs.verkada.com/docs/video-security-ch53-e-datasheet.pdf), [Fisheye overview](https://docs.verkada.com/docs/video-security-fisheye-series-overview.pdf), [Multisensor overview](https://docs.verkada.com/docs/video-security-multisensor-series-overview.pdf), [PTZ overview](https://docs.verkada.com/docs/video-security-ptz-series-overview.pdf), [Mount matrix](https://help.verkada.com/verkada-cameras/installation/camera-deployment/camera-mount-matrix.md).

CR63-E lens (video-security-cr63-e-datasheet.pdf p. 2, read 2026-11-10): 1/1.2 in sensor, 4K (3840 x 2160), varifocal 5.9 to 13.3 mm, F1.5 to F2.9, 2.25x optical zoom. Field of view, horizontal 109° to 49° (102° to 47° after LDC), vertical 58° to 28°, diagonal 113° to 55°. IR range 66 ft / 20 m.

## Wall, corner and junction box mounts (Typicals N16, R7, R8, R9)

Read 2026-11-02 for the Davion plant job. Page numbers are the PDF's own.

| Part | What Verkada calls it | Size | How it joins | Source |
|---|---|---|---|---|
| ACC-MNT-LBRAC-1 | L-Bracket Mount | 128 × 128 × 190.5 mm (5.0 × 5.0 × 7.5 in) | Plate on the wall (or on SJBOX-1, POLE-1, CORNER-1 by its adapter plate); a dome hangs under the arm by its thumbscrews, **without** the camera's mount plate | Accessories catalog p.20; LBRAC-1 install guide p.5-9 |
| ACC-MNT-YJBOX-1 | Two-Camera Multisensor Junction Box Mount | 254 × 142 × 66 mm (10.0 × 5.6 × 2.6 in); camera face 1.8 in off the wall, the 2.6 in takes in the stand-up | On the wall with its long side level (built-in level); the CY53-E slides onto its thumbscrews; five 3/4 in NPT plugs. Mounts: CORNER-1, POLE-1 | Catalog p.22; YJBOX-1 install guide p.4-8 |
| ACC-MNT-YPEND-1 | Two-Camera Multisensor Pendant Cap Mount | 254 × 140 × 66 mm | Male 1.5 in NPT onto ARM-1 or XLARM-1 | Catalog p.23 |
| ACC-MNT-HPEND-1 | Four-Camera Multisensor Pendant Cap Mount | Ø 262 × 53 mm (Ø 10.3 × 2.1 in) | Male 1.5 in NPT onto ARM-1 or XLARM-1; the CH53-E keeps its own mount plate | Catalog p.24; HPEND-1 install guide p.6, p.8 |
| ACC-MNT-XLARM-1 | Large Arm Mount | 215.8 × 183.4 × 134 mm | Wall plate; 1.5 in NPT hub for a cap | Catalog p.13 |
| ACC-MNT-ARM-1 | Arm Mount | 128 × 128 × 235 mm | Wall or CORNER-1; 1.5 in NPT for a cap | Catalog p.6 |
| ACC-MNT-CORNER-1 | Corner Mount | 272 × 201 × 190 mm | Outside corner; takes ARM-1, XLARM-1, SJBOX-1 | Catalog p.14 |

- **CD43-E**: Ø 6.10 in; H 4.39 in with mount plate, 4.11 in without (datasheet p.3). 802.3af without IR, 802.3at with IR and in extended temperature, 20.2 W (p.2). IK10, IP66/IP67 (p.3). The CD43 (indoor) is H 4.29 in, IK08, no IP rating (CD43 datasheet p.3). Mounts listed: ARM-1, CJBOX-1, CLIP-1, CORNER-1, LBRAC-1, PEND-1, POLE-1, UPEND-1 (CD43-E datasheet p.6).
- **CY53-E**: L 9.96 × W 5.63 in; H 4.53 in with mount plate, 4.33 in without (datasheet p.3). Accessories: ARM-1, CORNER-1, POLE-1, XLARM-1, YJBOX-1, YPEND-1 (p.6).
- **CH53-E**: Ø 10.32 in; H 4.61 in with mount plate (datasheet p.3). 802.3bt Type 3: 35 W with IR, 51 W extended temperature (p.2).
- Mounting height for these mounts: **not published**.
- Art: YJBOX-1's end view is lifted from catalog p.22 (`scripts/typical-gen/extract-verkada-mounts.py`); HPEND-1 from catalog p.24; LBRAC-1 and CORNER-1 from Verkada's A&E drawings; the CY53-E's end view from its A&E drawing, turned onto the wall.

Sources: [Accessories catalog](https://docs.verkada.com/docs/accessories-overview.pdf), [LBRAC-1 install guide](https://docs.verkada.com/docs/Verkada-ACC-MNT-LBRAC-1-Install-Guide.pdf), [YJBOX-1 install guide](https://docs.verkada.com/docs/Verkada-ACC-MNT-YJBOX-1-Install-Guide.pdf), [HPEND-1 install guide](https://docs.verkada.com/docs/Verkada-ACC-MNT-HPEND-1-Install-Guide.pdf), [CD43-E datasheet](https://docs.verkada.com/docs/video-security-cd43-e-datasheet.pdf), [CY53-E datasheet](https://docs.verkada.com/docs/video-security-cy53-e-datasheet.pdf), [CH53-E datasheet](https://docs.verkada.com/docs/video-security-ch53-e-datasheet.pdf).

## Environmental sensors (vape, air quality)

EDC's environmental sensors page names Verkada sensors and the HALO Smart Sensor.

| Model | What it is | Mounting | Height | Power |
|---|---|---|---|---|
| SV21 | Air quality sensor (IT closets, cold storage) | Wall or ceiling | CO₂ use: wall, 3–6 ft AFF, 5 ft from doors and operable windows | 802.3af, 3 W typical, 4 W max |
| SV23 | Air quality + vape | Ceiling for vape | Vape use: ceiling no higher than 8–9 ft. One sensor per two stalls. 3 ft from vents and walls | Same |
| SV25 | Air quality + vape + sound/aggression | Ceiling | Same as SV23 | Same |
| SV11 | Older air quality sensor | Ceiling | 8 ft AFF recommended; wall mount lowers accuracy | 802.3af, 4 W |

Dimensions: not read (the overview PDF gives prices and features only).

Sources: [Installation guidelines for sensors](https://help.verkada.com/air-quality/hardware-installation/installation-guidelines-for-sensors.md), [Air quality sensors overview](https://docs.verkada.com/docs/air-quality-sensors-overview.pdf).

## Horn speaker and panic button

| Model | What it is | Size | Mounting | Power | Rating |
|---|---|---|---|---|---|
| BZ11 | Network horn speaker, talk-down, 115 dB max SPL | 10.8 W × 7.8 H × 11.3 L in | Wall bracket (in box); also Verkada camera mounts | PoE+ 802.3at, 25.5 W | IP66 |
| BR33 | Wireless panic button (Verkada alarms) | Not read | Under desk | Battery, wireless | Not read |

Sources: [BZ11 datasheet](https://docs.verkada.com/docs/horn-speaker-bz11-datasheet.pdf), [BR33 setup](https://help.verkada.com/new-alarms/configuration/br33-panic-button-configuration.md).
