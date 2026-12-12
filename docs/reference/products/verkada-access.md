# Verkada: access control and intercom

EDC is a Verkada Diamond Partner. Verkada is cloud managed. Every Verkada device needs a network drop to reach Verkada Command. Readers are the exception: they talk to a controller or an intercom over RS-485, not to the network.

Researched 2026-09-30. Sources are listed under each table. "Not published" means the datasheet, install guide and help center did not say it.

## How a Verkada door is wired

- Controller door port has three plug-in blocks (AC42 install guide, p.16, read off the port drawing):
  - **Wiegand block:** `D0`, `D1`, `RLED`, `GLED`.
  - **RS-485 block:** `+`, `-`, `A`, `B`. Verkada readers use A/B. Wiegand readers take power from this `+`/`-`.
  - **Lock relay block:** `NC`, `COM`, `NO` (Form C).
  - **Input block:** `REX1`, `REX2`, `DPI`, each with its own return next to it. The guide says "short each input to its adjacent GND port".
- Voltage switch per door: `12VDC` / `None` / `24VDC`. `None` = dry relay (outside power supply). 12 or 24 = wet (controller powers the lock).
- Wet relay ratings (researched 2026-10-02), each with that voltage switch:
  - AC12: 12 VDC 700 mA or 24 VDC 350 mA; on plain 802.3af PoE only 12 VDC 500 mA or 24 VDC 250 mA (AC12 datasheet p.2 and the power table on p.4; the "Voltage selection switch" is on the p.3 board drawing).
  - AC42: 12 VDC 700 mA or 24 VDC 350 mA (AC42 datasheet p.2; AC42 install guide p.13-14, "Set it to 12VDC ... 24VDC").
  - AC62: 12 VDC 1 A or 24 VDC 0.5 A (AC62 datasheet p.1-2).
  - Dry relay on all three: 24 VDC at 2 A pass-through, resistive load.
- Fail secure lock (wet): LOCK (+) to `NO`, LOCK (-) to `COM`. Fail safe lock (wet): LOCK (+) to `NC`, LOCK (-) to `COM`.
- A crash bar must use an outside power supply (dry). Maglocks should.
- DPI is expected normally closed. REX is expected normally open.
- For safety, wire the REX in parallel with a strike. With a maglock, wire the REX straight to the maglock.
- Reader port gives 12 V at up to 250 mA per reader. Fused at 750 mA.
- Fire alarm interface (AC42, AC62): `FAI+`, `FAI-`, `FAI_P`, and a latching pair `L`/`L`. A normally closed FACP contact goes across `FAI-` and `FAI_P`, with a jumper across `FAI+` and `FAI_P`. A normally open contact goes across `FAI+` and `FAI-`. When active, all wet relays lose power.

### Wire colors

| Reader | + | - | A / D0 | B / D1 | Other |
|---|---|---|---|---|---|
| AD31 | Red | Black | Purple (A) | Blue (B) | |
| AD32, AD33, AD34 | Red | Black | White (A) | Green (B) | Silver = drain (AD34) |
| Typical Wiegand reader | Red | Black | Green (D0) | White or gray (D1) | Brown = red LED, orange = green LED |

### Cable (Verkada "Recommended Wires for Access Controllers")

All cable must be stranded pure copper and **shielded**. Ground the drain at one end only, ideally near the reader.

| Signal | AWG | Twisted pair | Max length |
|---|---|---|---|
| Reader, option 1 | 22 | yes | 250 ft |
| Reader, option 2 | 20 | yes | 300 ft |
| Reader, option 3 | 18 | yes | 500 ft |
| Power | 22 | no | 600 ft |
| Power | 18 | no | 1,500 ft |
| REX | 22 or 18 | no | 1,500 ft |
| Door contact | 22 | no | 1,500 ft |

Use one twisted pair for + and -, and one for data (A/B or D0/D1). Composite cable is fine if each cable inside is shielded.

### End-of-line resistors

- Supervision is optional, set per input in Command (DPI, REX1, REX2).
- Single EOL or double EOL. **Resistors must be 1000 Ω** (1 kΩ). Double EOL reads 1 kΩ and 2 kΩ states.
- Place resistors at the device end, as close to the sensor as possible, never at the panel.
- Not available on the AC41.

### Man trap (two doors, one shut before the other opens)

Source: [Set Up Access Control for a Man Trap](https://help.verkada.com/access-control/installation/wire-a-door-to-a-verkada-access-controller/set-up-access-control-for-a-man-trap), read 2026-10-07. The page has one wiring picture and one warning; this is what they show.

- Controller: **AC42** ("This article shows how to install and configure the Verkada AC42 for a man trap"). The page's subtitle says AC41; its body and picture use the AC42.
- Both doors' voltage switches are drawn at **None** (dry relay).
- The interior door's relay: **NO** to the lock power supply's trigger input, printed **IN / PUSH**. **COM** runs out to a contact on the **exterior** door, and that contact's other lead returns to the trigger's **GND**.
- The supply's output **NO** and **COM** power the interior door's lock (red and black).
- The interior door's own contact stays on its **DPI** and the GND beside it.
- The exterior door carries two switches at its head: the one in the interlock loop, and another not wired in the picture.
- Warning, as printed: "Connecting the interior door's lock in series with the exterior door's contact switch does not allow the interior door to open until the exterior door is closed."
- The picture shows one direction only (interior through exterior). The reverse is not drawn. Plot wires both ways (Type A10, ruling 2026-10-07).
- The power controller is labelled "APC" with no model: **not published**.

## Products

| Model | What it is | W × H × D | Mounting | Power | Terminals | Rating |
|---|---|---|---|---|---|---|
| AC12 | 1-door controller, 2 reader ports, PoE passthrough | Printed as L 6.9 in, W 2.2 in, H 6.9 in (175.5 × 55.3 × 175.4 mm) | Wall, ceiling or plenum | PoE 802.3af/at/bt (15/28/60 W), or 12 VDC 2.5 A | 2 × RS-485 reader, 2 × Wiegand reader, 1 wet/dry lock relay, 2 REX, 1 DPI, 1 AUX in, 1 dry AUX relay, 12 VDC 100 mA out, USB, PoE out | IK06, indoor, UL 2043 |
| AC42 | 4-door controller | 12.6 × 16.4 × 4.6 in (321 × 417 × 116 mm) | Wall, mount plate and 4 screws. Leave 2 in clear on the left for the door | 100–240 VAC, 60 W max. Backup battery ACC-BAT-4AH (12 V 4.5 Ah) | Per door: Wiegand, RS-485, lock relay, REX1, REX2, DPI. Shared: 2 AUX in, 2 AUX Form C relays, 12 V AUX 250 mA, FAI, Ethernet, USB, UPS signal, door tamper | Indoor |
| AC62 | 16-door controller | 20.0 × 30.0 × 7.0 in (499 × 773 × 186 mm) | Wall, mount plate and 6 #12 screws | 100–240 VAC, 350 W max. Battery ACC-BAT-18AH (24 V) | Per door same as AC42 (1 RS-485 + 1 Wiegand). Wet relay 12 V 1 A or 24 V 0.5 A. 2 AUX reader ports, 2 AUX relays, FAI | Indoor |
| AD34 | Door reader, LF + HF + NFC + BLE | Mullion: 1.6 × 5.2 × 0.7 in. Single gang: 3.1 × 5.7 × 0.8 in | Single gang box or mullion (both plates in box) | 12 V, 250 mA max, from controller | Pigtail: `+12V` red, `GND` black, `RS485-A` white, `RS485-B` green, `Drain` silver | IP65, IK08 |
| AF64 | Access Station Pro (face unlock reader, can act as its own controller) | Not published in the pages read | Wall, junction box, or mullion (ACC-AF-MUL-1) | Not published in the pages read | See AF64 install guide (PDF, not read) | Not read |

Mounting heights:

- AD34 and other Verkada readers: **not published** (checked AD34 datasheet, AC42 install guide, help center "ask").
- AF64: about **60 in AFF** for face unlock. If mounted at 44–48 in, use the up-angle mount ACC-AF-UP-1.

Sources: [AC42 datasheet](https://docs.verkada.com/docs/door-controller-ac42-datasheet.pdf), [AC42 install guide](https://docs.verkada.com/docs/access-control-ac42-quick-start-guide.pdf), [AC12 datasheet](https://docs.verkada.com/docs/ac12-one-door-controller-datasheet.pdf), [AC62 datasheet](https://docs.verkada.com/docs/door-controller-ac62-datasheet.pdf), [AD34 datasheet](https://docs.verkada.com/docs/ad34-door-reader-datasheet.pdf), [Wire a door](https://help.verkada.com/access-control/installation/wire-a-door-to-a-verkada-access-controller.md), [Recommended wires](https://help.verkada.com/access-control/installation/wire-a-door-to-a-verkada-access-controller/recommended-wires-for-access-controllers.md), [Supervised wiring](https://help.verkada.com/access-control/installation/wire-a-door-to-a-verkada-access-controller/supervised-wiring-for-access-control.md), [AF64 install](https://help.verkada.com/access-control/installation/access-station-pro-installation-and-mounting.md).

## Intercoms

All are PoE: 11.5 W on 802.3af, 25.5 W on 802.3at for the extended temperature range. Each has a built-in 1-door controller. A Verkada reader can hang off its RS-485 port.

| Model | What it is | W × H × D | Mounting | I/O | Rating |
|---|---|---|---|---|---|
| TD33 | Mullion video intercom + reader | 1.7 × 9.0 × 1.1 in | Mullion; surface box ACC-INT-SMB-4, angle ACC-INT-ANGLE-4 | 2 dry in, 1 dry relay, 1 RS-485 | IK07, IP65 |
| TD52 | Video intercom, **no reader of its own** (older model; powers one Verkada reader on its RS-485 port) | 9.4 × 5 × 1.7 in | Flush mount plate in the box; surface box ACC-INT-SURF, angle box, trim plate, rain hood extra | 2 dry in, 1 dry relay (30 VDC 1 A), 1 RS-485 (12 V, 250 mA) | IK08, IP66 |
| TD53 | Video intercom + reader | 4.7 × 9.0 × 1.3 in | Flush on a **double-gang box**; surface box in the box; conduit, angle, trim plate, rain hood extra | 3 dry in, 2 dry relays (30 VDC 1 A), 1 RS-485 | IK08, IP66 |
| TD63 | Video intercom + reader + keypad | 4.7 × 10.4 × 1.3 in | Flush on a double-gang box; same accessory family | Same as TD53 | IK08, IP66 |
| TS12 (-N, -N-RB, -N-R2B) | Square audio intercom (RB = red emergency button) | 5.0 × 5.0 × 2.2 in (2.4 in for RB models) | Surface box, emergency adapter plate, conduit mount | 2 dry in, 1 dry relay (30 VDC 1 A), RS-485, 12 V 250 mA out, audio line out or amp out (16 W into 4 Ω) | IK10, IP69 |
| TK74 | Touchscreen intercom | 4.8 × 13.5 × 1.34 in | Side angle and conduit mounts | 3 dry in, 2 dry relays, 1 RS-485 | IK08, IP66 |
| TD52 | Older video intercom (still in field) | 5.0 × 9.4 × 1.7 in (12.8 × 23.8 × 4.4 cm) | Flush, surface, angle | 3 I/O ports | Not read |

TD53 / TD63 terminal block, exactly as printed on the datasheet: Relay 1 `NC` `COM` `NO`, Relay 2 `NC` `COM` `NO`, `IN3` `IN2` `IN1` `GND`, `RS-485 B+` `RS-485 A-`. Inputs 1–3 share the one `GND`.

TS12 terminals named in the wiring guide: `IN1`, `IN2` with a shared ground, output `NO`/`COM`/`NC`, `Audio+`/`Audio-`. The printed block labels are only in pictures; confirm from the unit.

Mounting height for intercoms: **not published** by Verkada (asked the help center directly).

TD52 I/O block as printed in its install guide (V2.0, 20231010, p.11), pins 1 to 10: Output `NO` `COM` `NC`, RS-485 `GND` `B` `A` `12V`, Input `GND` `IN 1` `IN 2`. Reader leads (p.15): Red 12V, Black ground, White A, Green B; the 12 V output is for the reader only. As a one-door controller the DPI goes on IN 1 and the REX on IN 2 (p.15); the relay switches an access power controller, fail secure on NO (p.16). 11.5 W on 802.3af, 25.5 W on 802.3at; PoE+ is needed for the RS-485 port (pp.3, 4). Mounting height: **not published**. Sizes of ACC-INT-SURF and the angle box: **not published** in the documents read. Library Typical A14. Source: [TD52 install guide](https://docs.verkada.com/docs/verkada-td52-video-intercom-install-guide.pdf), read 2026-11-10.

Sources: [Intercom overview](https://docs.verkada.com/docs/video-intercom-overview.pdf), [TD53 datasheet](https://docs.verkada.com/docs/td53-video-intercom-datasheet.pdf), [TD63 datasheet](https://docs.verkada.com/docs/td63-video-intercom-datasheet.pdf), [TS12 datasheet](https://docs.verkada.com/docs/ts12-square-audio-intercom-datasheet.pdf), [Wire a video intercom](https://help.verkada.com/intercom/configuration/wire-a-video-intercom.md).
