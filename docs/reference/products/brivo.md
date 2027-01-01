# Brivo

Cloud access control (Brivo Access). EDC's home page lists Brivo among its technology partners, and Isaiah named it as a line EDC sells.

Unlike Verkada, Brivo uses a panel in a closet (ACS300, ACS6100) that talks to the cloud. Readers wire to the panel by Wiegand or OSDP (RS-485). The Door Station (video intercom) is PoE for video and OSDP to the panel for access.

Researched 2026-09-30. Brivo puts its full installation guides behind a viewer that blocks scripts, so the terminal lists below come from the quick reference sheets, which carry the wiring picture.

## Products

| Model | What it is | Size | Mounting | Power | I/O |
|---|---|---|---|---|---|
| ACS300 (B-ACS300-E) | 2-door panel, built-in BLE reader, Ethernet or Wi-Fi | Not published on the sheet | Drywall (four corner holes), or remove the board and mount the enclosure on a **4 in square junction box** | PoE+ 44–57 V, 25.5 W max; or 12 VDC 25 W. Not more than 100 ft from the transformer when not on PoE | 2 readers (Wiegand or OSDP), 2 door contacts, 2 REX, 4 aux inputs, 2 lock relays (wet 12 V 350 mA or dry 6 A @ 28 VDC), 4 aux dry relays (6 A @ 28 VDC). Indoor only |
| ACS6100R-E (regular) | Panel: main board + power supply + battery, room for 2 more boards | 15.63 W × 17.283 H × 4.0 D in | Wall, NEMA 1 cabinet, key lock, knockouts | 19 VDC 50 W transformer, 12 VDC 4.2 A supply, 12 V 14 Ah battery | Main board: 2 readers (RS-485 OSDP or Wiegand), 2 DPS, 2 REX, 4 aux in, 2 lock relays Form C 350 mA @ 12 VDC (wet), 4 aux Form C 6 A @ 28 VDC (dry) |
| ACS6100L-E (large) | Same, room for 6 more boards | 15.63 W × 27.283 H × 4.0 D in | Same | Two transformers, two 14 Ah batteries | Same main board |
| B-ACS6100-DB | 2-reader door board | Board 5.75 W × 3.5 H in | In ACS6100 cabinet | 12 VDC 500 mA peak | 2 readers, 2 DPS, 2 REX, 4 aux in, 2 lock relays Form C 3 A @ 28 VDC (**dry only**), 2 aux relays |
| B-ACS6100-IO | Input/output board | Board 5.75 W × 3.5 H in | In ACS6100 cabinet | 12 VDC 90 mA idle, 400 mA peak | 8 inputs, 8 Form C relays 3 A @ 28 VDC |
| Brivo Smart Reader, mullion (B-BSM(F), B-BSPM(F), V2 keypad models B-BSMK/B-BSPMK) | Reader: BLE + 13.56 MHz; "P" adds 125 kHz prox | 1.7 W × 5.7 H × 0.71 D in | Mullion wall plate | 5–24 VDC (V2 sheet). 95 mA at 12 V (mullion), 101 mA with keypad | Wiegand or OSDP |
| Brivo Smart Reader, single gang (B-BSSF, B-BSPSF, keypad B-BSKF, B-BSPKF) | Same, single gang | 3.25 W × 5.7 H × 0.8 D in | Single gang box | 100–190 mA @ 5–16 VDC (datasheet) | Wiegand or OSDP |
| Brivo Door Station (B-DS1-B) | Video intercom + face and mobile reader | 2.6 W × 7.1 H × 1.6 D in (179 × 66 × 39 mm). With hood: 3.0 × 7.4 × 2.3 in | Wall plate on drywall or a **single gang junction box**. Optional wedge tilts it up | PoE 802.3af, 48 V 200 mA | OSDP only (no Wiegand). Doorbell relay 30 VDC 1 A |

Smart reader rating: IP55, -35 to 66 °C, indoor or outdoor. Door Station: outdoor use not allowed when face authentication is on (ACS6100 datasheet footnote).

## Terminals

### ACS300 (quick reference sheet wiring picture)

- **RS-485 (OSDP reader):** `RXD +`, `RXD -`, `GND`, `TXD +`, `TXD -`, `12VDC`. Switches: RS485 termination (enabled/disabled), RS485 mode (half/full duplex).
- **Door 1 Wiegand / Door 2 Wiegand:** `DATA0`, `DATA 1`, `GND`, `BUZZ`, `12 VDC`, `GRN LED`, `RED LED`.
- **Door block (one per door):**
  - `REX`, `COM`, `CONTACT` (REX and door contact share COM)
  - Door lock relay: `NO`, `COM`, `NC`
  - Aux 1 relay: `NO`, `COM`, `NC`
  - Aux inputs: `IN 1`, `COM`, `IN 2`
  - Aux 2 relay: `NO`, `COM`, `NC`
- Wet/dry switch per door.
- **Power:** `GND`, `12VDC` (external 12 V). Ports: `LAN/PoE`, `Admin`.
- Output limits: wet relays 11.4–12 VDC 350 mA each. Wiegand readers 350 mA each. RS-485 350 mA.

### ACS6100

- Terminal labels: **not published** in the datasheet. The ACS6100 install guide is behind Brivo's viewer.
- Board-to-board bus: CAN, Cat5 or better UTP, up to 1,500 ft.
- **End-of-line resistors:** optional 4-state supervision on inputs. Each panel ships with **sixteen 2 kΩ EOL resistors** and two MOV surge suppressors.
- Aux 12 VDC 250 mA output must not power locks.

### Brivo Smart Reader, mullion (V2 install guide, 2026-09)

| Pin | Color | Function |
|---|---|---|
| 1 | Red | 5–24 VDC |
| 2 | Black | Ground |
| 3 | Green | Wiegand D0 / OSDP RS485A |
| 4 | White | Wiegand D1 / OSDP RS485B |
| 5 | Orange | Red LED control |
| 6 | Brown | Tamper out |
| 7 | Yellow | Buzzer control |
| 8 | Blue | Green LED control |

Cable: Wiegand 500 ft with 18 AWG. OSDP (12 VDC) 1,000 ft with 22 AWG twisted pair.

### Brivo Door Station pigtail

- PoE on an RJ45 (8P8C) jack.
- `RS485A` (RXD+ or D0) orange/white. `RS485B` (RXD- or D1) green/white. `GND` black (two black wires, connect both).
- Doorbell relay, optional: normally open orange/red (2 wires), common brown/red (2 wires), normally closed blue/yellow (2 wires). Use both wires of each pair for 1 A.
- On an ACS6000 panel, set the RS485 switch ON.

## Mounting height

- Brivo does not give inch values. The Door Station guide says: when mounted at ADA height, use the supplied wedge for better face recognition.
- Readers and panels: **not published**.

Sources: [ACS300 quick reference sheet](https://resources.brivo.com/wp-content/uploads/securepdfs/2024/08/brivo-acs300-control-panel-quick-start-guide.pdf), [ACS6100 data sheet](https://resources.brivo.com/resources/acs6100-data-sheet), [Brivo Smart Readers data sheet](https://resources.brivo.com/data-sheets/brivo-smart-readers), [Mullion Smart Reader install guide](https://resources.brivo.com/quick-start-guides/brivo-smart-reader-mullion-install-guide), [Door Station install guide](https://resources.brivo.com/wp-content/uploads/securepdfs/2024/08/brivo-door-station-installation-guide.pdf), [Door Station data sheet](https://alas-la.org/wp-content/uploads/2024/06/brivo-door-station-intercom-datasheet.pdf), [Brivo installation manuals index](https://resources.brivo.com/category/technical-documentation/installation-manuals/).
