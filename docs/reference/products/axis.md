# Axis cameras in Plot

Facts behind the Axis camera Typicals (library only; a job makes its Block with the `block add` line `block find` gives) (`src/document/typical-gen/presets/camera-axis.ts`, KAL-612 blind test set 6,
fixes 91), and the head-end parts beside them. Each line names its source. Read 2026-11-26.

## Cameras

| Model | Facts Plot uses | Source |
| --- | --- | --- |
| P3245-LV | Indoor fixed dome, Ø 149 mm x 103 mm. 802.3af Class 3, 6.4 W typical, 10.7 W max. 100° to 36° varifocal, 1920 x 1080. The bracket in the box takes a ceiling or a junction box; the recessed mount is the TP3201. Pendant kit: T94K01D. | Axis datasheet ds_p3245lv_t10130286_en_2111 |
| T91B50 | Telescopic ceiling mount, pipe 1 m to 2 m (39 in to 79 in), for ceilings with lighting or ventilation pipes, so cameras hang beneath them. Listed by the T94K01D. | axis.com T91B50 product page |
| P3245-LVE, P3247-LVE | Outdoor domes, already in Plot's catalog; hung on Rock Center's Q2 wall detail. | Plot catalog (`camera-catalog.ts`), Schneider Rock Center Q2 |
| M3045-V | Indoor mini dome, already in Plot's catalog; on Columbia's N2. | Plot catalog, Schneider Columbia N2 |
| M3057-PLVE Mk II | 360° fisheye, Ø 149 mm x 66 mm, IP66. 802.3af Class 3, 8.0 W typical, 11.9 W max. 183°, 2016 x 2016 overview. Bracket in the box. | Axis datasheet 470380 |
| P1445-LE | Outdoor bullet, already in Plot's catalog; on Rock Center's Q2 wall detail. | Plot catalog, Schneider Rock Center Q2 |
| P9106-V | Elevator corner camera, 92 x 146 x 122 mm. 802.3af Class 1, 2.8 W typical, 3.2 W max. 130°, 2016 x 1512. The datasheet lists Axis PoE-over-coax converters for it. | Axis P9106-V datasheet |

## Mounts Plot picks

- N50 recessed: TP3201, the maker's mount. Schneider's Galaxy core and shell N1 keys a TP3202 for the same camera. The
  maker's sheet wins; the split is an owner's call in `docs/research/rule-evidence-audit.md`.
- N51 pendant: T91B50 telescopic mount plus T94K01D kit. An extension pipe is listed at qty 0, only for a drop past
  2 m. Galaxy's studios hang 26 P3245-LV pendants from the light grid (job 02, SEC-N01 notes 2 and 3).

## Elevator coax kit

- NVT Phybridge NV-ECLK-PLS-XKIT: one EC-Base in the machine room, one EC-Link+ in the cab, a 55 V 60 W supply. The
  EC-Link+ gives the camera up to 30 W PoE+ over RG59, RG6 or RG11, up to 4,000 ft. Source: NV-ECLK-PLS spec sheet.
  The MTA garage estimate buys "NVT Phybridge / NV-ECLK-PLS-XKIT 1-Port EC Extender Kit" for its two elevator cameras
  (job 01, estimate item 2, lines 1 to 6). O5 keys it once, on the machine room end.

## Head end

| Part | Facts | Source |
| --- | --- | --- |
| Cisco IE-4000-8GT8GP4G-E (`IE4000`) | 8 GE copper, 8 GE PoE/PoE+ (240 W budget), 4 GE combo uplinks, DIN rail, 155.4 x 155.4 x 129.2 mm. End of sale announced; IE3300 and IE3400 follow it. | Cisco IE 4000 data sheet c78-733058; job 01 drawings PDF p12 and p13 |
| Genetec Streamvault SV-4020EX-R4 (`NVRSV`) | 1U, 17.1 W x 29.83 D x 1.68 H in, 300 cameras at 465 Mbps, dual 550 W supplies. Drives per Genetec's quote. | Streamvault SV-4000E data sheet; job 01 estimate VSS lines 4 and 5 |
| Genetec GSC-Om-E, GSC-Om-E-1C | Omnicast Enterprise base package, and one camera license each. | job 01 estimate VSS line 1 ("Omnicast Enterprise - license"); Genetec price list part names |

## Left open

- Axis F41 main unit with FA54 pinhole sensors (550 Madison lobby desk), Q8414-LVS Block, Axis T8061 surge protector.
- Hanwha PNM-9080VQ and PNM-7000VD.
