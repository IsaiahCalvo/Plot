# Product reference (lines EDC sells)

Research for the Block library. Plot will **generate** typical details instead of drawing them (see `docs/spec/v2/typicals-decisions.md`):

- **Elevations** need each Block's size, mounting (wall, ceiling, mullion, box), back box, and default height with its reference (floor, door frame, ceiling).
- **Wiring diagrams** need each Block's terminals, named as printed on the product, plus the cable between them and any end-of-line resistor.
- **Collision moves** need each Block's depth and operable-part band, so Plot stays inside ADA limits.

These files hold that data per manufacturer, with a source link on every table. Researched 2026-09-30. Where a value was not found, the file says **not published** and names what was checked. Nothing is guessed. A few values come from resellers or search excerpts because the maker's PDF was blocked; those are marked.

## What EDC sells

From easterndatacomm.com (home page partner list and the solutions pages):

| Area | Lines | File |
|---|---|---|
| Video surveillance and access control | **Verkada** (Diamond Partner) | `verkada-access.md`, `verkada-video.md` |
| Video surveillance | **i-PRO** (Sakura Elite Partner), **Hanwha Vision**, Milestone (VMS software) | `i-pro.md`, `hanwha-vision.md` |
| Access control | **Brivo** | `brivo.md` |
| Paging, intercom, bells | **Bogen**, **Algo**, **Valcom** | `bogen.md`, `algo.md`, `valcom.md` |
| Clocks | **Sapling**, **American Time** | `sapling.md`, `american-time.md` |
| VoIP phones | **Mitel** (Gold Partner), **Zoom** (Up Silver Partner) | `mitel-zoom.md` |
| Wireless and networks | **Cisco / Meraki**, **HPE Aruba**, HPE | `cisco-meraki.md`, `hpe-aruba.md` |
| Environmental sensors | **HALO**, Verkada sensors | `halo.md`, `verkada-video.md` |
| Intrusion alarm | **Verkada** BP52 panel, BE32, BK22, BR11, BZ32; GRI contacts | `verkada-alarms.md` |
| Intrusion alarm, when the spec names DSC | **DSC** PowerSeries Neo HS2128, HSM2108, HS2LCD; Bosch TriTech motion | `dsc.md` |
| Intrusion alarm, when the spec names Bosch | **Bosch** B9512G, B208, B942; Potter HUSD-15BL panic button; GRI TS-20 tamper switch | `bosch-intrusion.md` |
| Intrusion alarm, when the spec names NAPCO | **NAPCO** Gemini C-Series GEMC-BURG256KT, GEMC-BSLC-1PT, GEMC-BK1, GEMC-EZM8 | `napco-intrusion.md` |
| Cellular boosters | **Wilson Connectivity** | `wilson.md` |
| Cabling | Siemon, Panduit | not researched (jacks and panels, no mounting data needed yet) |
| Firewalls, security | Sophos, Fortinet | not researched (rack gear, not on floor plans) |
| School safety | ZeroNow (platform), EDC's own LENS and OPTICS | software, no devices |
| Door hardware | EDC names no brand | `door-hardware-common.md` (HES, Securitron, Bosch, Interlogix picks for the A1 door) |
| REX motion sensor | Bosch DS160 (SE-011, Galaxy) | `bosch-ds160.md` (every DIP switch, setting per wiring) |
| Vehicle gate operator | By others (LiftMaster CSL24UL read as the example) | `liftmaster.md` (the access control input D2 lands on) |

Cross-cutting: `ada-and-heights.md` (ADA 307/308/309 limits, NFPA 72 strobes, default heights per device).

## Product counts

| File | Products with a table row |
|---|---|
| verkada-access.md | 5 (3 controllers, AD34 reader, AF64), 6 intercoms |
| verkada-video.md | 13 cameras, 4 sensors, horn, panic button |
| verkada-alarms.md | BP52, BE32, BK22, BR11, BZ32, GRI 4460A (Types I1 to I6) |
| dsc.md | HS2128, PTD1640U, HSM2108, HS2LCD, Bosch ISC-PDL1-W18G, SD-15W (Types I18 to I23) |
| bosch-intrusion.md | B9512G, D1640, D126, B208, B942, B308, Potter HUSD-15BL, GRI TS-20 (Types I26 to I32, I53, E5) |
| napco-intrusion.md | GEMC-BURG256KT, GEMC-NL-MOD, GEMC-BSLC, GEMC-BSLC-1PT, GEMC-BK1, GEMC-EZM8, GEMC-F8ZCPIM, GEMC-RM3008 (Types I43 to I52, I54) |
| i-pro.md | 7 cameras |
| hanwha-vision.md | 1 camera |
| pelco.md | Optera 270 (in-ceiling, pendant) and its mounts (Types R52, R53) |
| brivo.md | 8 (panels, boards, readers, door station) |
| bogen.md | 7 |
| algo.md | 5 |
| valcom.md | 3 |
| american-time.md | 3 |
| sapling.md | 3 (thin) |
| mitel-zoom.md | 3 phones |
| cisco-meraki.md | 2 |
| hpe-aruba.md | 2 |
| halo.md | 1 |
| wilson.md | 1 (thin) |
| door-hardware-common.md | 4 |

## Things a Block schema will need (seen across these lines)

- **Terminal groups, not just terminals.** Controllers repeat a block per door (Verkada: Wiegand `D0 D1 RLED GLED`, RS-485 `+ - A B`, relay `NC COM NO`, inputs `REX1 REX2 DPI`). Brivo ACS300 shares `COM` between `REX` and `CONTACT`.
- **Pigtails with colors** for readers and door stations (Verkada AD34, Brivo readers, Brivo Door Station). A terminal needs a color field.
- **Connectors that are not screw terminals:** RJ45 PoE, 3.5 mm audio jacks, CAN bus plugs, strike pigtails.
- **Power as a terminal property:** PoE class (0, 3, 4, 5, 6) and watts; 12/24 V wet vs dry relay.
- **EOL resistor rules live on the controller** (Verkada 1 kΩ, Brivo 2 kΩ, Algo 1 kΩ) and the resistor is placed at the device end.
- **Termination switches** (Bogen call switch bus, Brivo RS-485) act like an end-of-line device.
- **Back box as a list:** Hanwha prints single gang, double gang, 4 in octagon, 4 in square; American Time takes 4 in square, single or double gang.
- **Cloud vs panel:** Verkada, Meraki, Aruba, HALO, Algo, Bogen Nyquist and clocks are PoE-only endpoints: one network drop, no low-voltage terminals. Verkada readers wire to a Verkada controller or intercom over RS-485. Brivo readers wire to a Brivo panel over Wiegand or OSDP.

## Biggest gaps

- Mounting heights are almost never published by the makers. Only Verkada (AF64 60 in, sensors), HALO (8 ft ceiling) and Aiphone (intercom camera 57–59 in) give numbers. The rest come from ADA limits and owner standards.
- Brivo ACS6100 and HPE Aruba install guides are behind viewers that block automated download. Terminal names for the ACS6100 boards are still missing.
- i-PRO and Hanwha camera I/O pin labels are only in install manuals not read (i-PRO's online one is Japanese).
- Sapling, Valcom and Wilson are thin.
- EDC names no door hardware brand. Ask Isaiah which strike, maglock, REX and contact EDC buys.
