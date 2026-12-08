# Axis cameras in Plot

Facts behind the Axis camera Typicals (library only; a job makes its Block with the `block add` line `block find` gives) (`src/document/typical-gen/presets/camera-axis.ts`, KAL-612 blind test set 6,
fixes 91), and the head-end parts beside them. Each line names its source. Read 2026-11-26.

## Cameras

| Model | Facts Plot uses | Source |
| --- | --- | --- |
| P3245-LV | Indoor fixed dome, Ø 149 mm x 103 mm. 802.3af Class 3, 6.4 W typical, 10.7 W max. 100° to 36° varifocal, 1920 x 1080. The bracket in the box takes a ceiling or a junction box; the recessed mount is the TP3201. Pendant kit: T94K01D. | Axis datasheet ds_p3245lv_t10130286_en_2111 |
| T91B50 | Telescopic ceiling mount, pipe 1 m to 2 m (39 in to 79 in), for ceilings with lighting or ventilation pipes, so cameras hang beneath them. Listed by the T94K01D. | axis.com T91B50 product page |
| P3245-LVE, P3247-LVE | Outdoor domes, already in Plot's catalog; hung on Rock Center's Q2 wall detail. | Plot catalog (`camera-catalog.ts`), Schneider Rock Center Q2 |
| P3267-LVE (N47, fixes 145) | Outdoor 5 MP dome with IR, 3-8 mm, F1.3, 104° to 40°, 2592 x 1944. 802.3af/at Type 1 Class 3, 6.4 W typical, 12.1 W max. IP66, NEMA 4X, IK10, -40 to 50 °C. Ø 149 x 107 mm without the weathershield (the P3247-LVE housing). Bracket in the box takes a wall, a ceiling or a junction box; options: TP3201-E recessed, TP3103-E pendant. On Rock Center's Q2 wall detail, as N53. | Axis datasheet 487409 (read 2026-12-02); Fox Lane MS drawings p.3 key note 6 and p.4 |
| M3045-V | Indoor mini dome, already in Plot's catalog; on Columbia's N2. | Plot catalog, Schneider Columbia N2 |
| M3057-PLVE Mk II | 360° fisheye, Ø 149 mm x 66 mm, IP66. 802.3af Class 3, 8.0 W typical, 11.9 W max. 183°, 2016 x 2016 overview. Bracket in the box. | Axis datasheet 470380 |
| P1445-LE | Outdoor bullet, already in Plot's catalog; on Rock Center's Q2 wall detail. | Plot catalog, Schneider Rock Center Q2 |
| P9106-V | Elevator corner camera, 92 x 146 x 122 mm. 802.3af Class 1, 2.8 W typical, 3.2 W max. 130°, 2016 x 1512. The datasheet lists Axis PoE-over-coax converters for it. | Axis P9106-V datasheet |
| M4216-LV (N46, fixes 140) | Varifocal 4 MP dome with IR, 3-6 mm, F1.9-2.7, 100° to 45°, 2304 x 1728. 802.3af/at Type 1 Class 3, 5 W typical, 9.7 W max. IP42, IK08, 0 to 45 °C. Ø 121 x 71 mm, 375 g. Options: T94C01M J-box plate, TM3207 and T94C01L recessed, T94C01U universal, TM3101 pendant wall mount. Hung on Columbia's N2 ceiling detail. | Axis datasheet T10170907/EN/M36.2/202609 |
| P3737-PLE (R50, fixes 130) | Four varifocal 5 MP heads, 3.2-8.1 mm, 99° to 37° a head (70° to 28° up and down), 2592 x 1944 each. Each head moves and turns on its own: 360° on a ceiling, 270° on a corner. 802.3at Type 2 Class 4, 13.25 W typical, 23.30 W max with IR. IP66, IP67, NEMA 4X, IK09, 2 kg. Bracket in the box takes a double-gang, single-gang, 4 in square or 4 in octagon box. Pendant TP3105-E or T94N01D, recessed TP3204-E, wall TP3004-E. Size: a drawing only (**not published** as text); Plot draws it at the P3727-PLE's size. | Axis datasheet T10191133/EN/M17.2/202609; axis.com product page |
| P4705-PLVE (R51, fixes 130) | Two varifocal 2 MP heads, 3.3-8.1 mm, 107° to 39° each (55° to 22° up and down), 1920 x 1080. Each head pans ±110°, tilts ±75° and turns ±170° on its own: two views, not one stitched picture. 802.3at Type 2 Class 4, 8.3 W typical, 17.5 W max (Class 3 on 802.3af, 12.95 W max). H 88 x W 133 x L 208 mm, 975 g, IP66, IP67, IK10. Bracket in the box takes the same boxes as the P3737-PLE; pendant kit T94N02. | Axis datasheet T10178523/EN/M25.2/202609 |
| District cameras (fixes 173) | M3086-V mini dome (N56): 2.4 mm, 130°, 2688 x 1512, Class 2, 4.2 W max, IP42. P3277-LV (N57) and P3287-LVE (N58): 3-8.5 mm, 104° to 34°, 2592 x 1944, Class 3, 12.6 W max; the LVE hangs on the T94K01D pendant kit and T91E61 wall mount. P4707-PLVE two-lens (R54): 98° to 36° a head, 17.5 W max. P3748-PLVE four-lens (R55): 103° to 41° a head, 3840 px, 360° on a ceiling, 270° on a corner, 23.6 W max; pendant TP3108-E. Q1808-LE bullet (Q24): 12-48 mm, 90° to 21°, 3712 px, 25.5 W max. Q4809-PVE (P22): four 12 MP sensors, 180°, 10240 x 2560, 19.1 W max, TQ3903-E bracket in the box. P3818-PVE (P23): three 5 MP sensors, 180°, 5120 x 2560, 18 W max, no IR. Corner: T91H61 wall mount (16 in arm, lists TP3108-E and T94N01D pendants) on the T91A64 corner kit. | Axis datasheets T10180096, T10214441, T10214434, T10178522, T10209475, T10193975, T10197090, T10162909; T91H61 and T91E61 product pages |
| T90D20 PoE IR-LED (Q25, fixes 173) | IR illuminator, 850 nm, 10° lens with 35°, 60° and 80° options, 144 m at 10°. 802.3at Class 4, 20 W max. IP66, IK09, 100 x 135 x 66 mm, 950 g. Bracket on the unit; the T90 wall and pole mount (01219-001) is optional. | Axis datasheet T10116709 |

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
| Cisco IE-4010-4S24P (`IE4010`, fixes 95) | 1RU rack industrial switch, 24 GE PoE+ copper, 4 GE SFP, 1.75 x 17.5 x 15.18 in. Cisco makes no 48-port IE 4000 or IE 4010, so the garage's "48-port IE-4000" is two of these (owner's call). | Cisco IE 4010 data sheet; job 01 drawings PDF p11 and p12 |
| Tripp Lite SR45UBMD (`--rack 45`) | 45U floor cabinet, 36 in deep, 90.3 x 23.63 x 36 in. | Tripp Lite SR45UBMD spec sheet; job 01 drawings PDF p11 and p12 |
| Tripp Lite B022-U08 (`KVM8`), B021-000-19 (`LCD19`) | 8-port 1U rack KVM switch (size not published); 19 in 1U rack console, 1.71 x 17.69 x 28.44 in. | Tripp Lite spec sheets; job 01 drawings PDF p11 and p12 (the KVM) |
| Genetec Streamvault SVW-300E (`WSSV`) | Security Center workstation, tower, 13.8 x 6.1 x 10.8 in; build per Genetec's quote. | Streamvault SVW-300E data sheet; job 01 gaps.md round 2 gap 7 (no VMS workstation line) |
| Typed GSC-Om lines (fixes 95) | A typed add-on (GSC-Om-FED) adds to Plot's lines. A typed base (GSC-Om-S, -P, -E) stands for Plot's base only; a typed camera license (GSC-Om-E-1C) for its camera lines only. | Job 01 round 2 bug 2: typing GSC-Om-FED wiped out the base and 125 camera licenses |

## Split cameras (fixes 95)

Schneider's 550 Madison details, renumbered in Plot's library (`src/document/typical-gen/presets/camera-550-library.ts`).

| Part | Facts Plot uses | Source |
| --- | --- | --- |
| FA54 main unit (R28) | Takes up to four FA sensor units on RJ12. 12 V DC, 14 W typical, 30 W max; the 12 V supply and its circuit come by others (Schneider's note 2). Plot buys one FA54 a sensor. | Axis FA54 datasheet T10089063; 550 Madison SEC-O06, R1 |
| FA1105 sensor (R28) | Pinhole sensor unit for the FA54, the lobby desk's hidden cameras. | 550 Madison SEC-O06, R1 |
| F41 main unit (O6) | Takes one F sensor unit on RJ12. PoE Class 3 (7.7 W max) or 8 to 28 V DC. | Axis F41 datasheet T10061904 |
| F1035-E sensor (O6) | 194°, 30 x 62 mm, 3 m or 12 m cable, in the elevator cab's access door; over the travel cable (by others) with an Altronix eBridge100TM. EDC's A1 runs to a converter at the elevator panel in the EMR, drawn but not keyed. | Axis F1035-E datasheet T10061990; 550 Madison SEC-O07, E1 |

## Left open

- Q8414-LVS Block, Axis T8061 surge protector.
- R28 buys one FA54 for each FA1105; sharing one main unit among up to four sensors is not built.
- The F1035-E lens field on the Camera Schedule is blank.
