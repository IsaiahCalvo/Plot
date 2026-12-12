# Verkada: TD63 video intercom with keypad

The rest of Verkada (controllers, readers, the other intercoms, wire rules, EOL resistors) is in `verkada-access.md` and `verkada-video.md`. This file holds the TD63 facts the A10 typical is built from.

Researched 2026-10-02 from the two maker PDFs below. "Not published" means neither PDF says it.

## TD63

| Model | What it is | W × H × D | Mounting | Power | Terminals | Rating |
|---|---|---|---|---|---|---|
| TD63 (order code TD63-HW) | Video intercom with keypad, built-in card reader, 5 MP camera | 4.7 × 10.4 × 1.3 in (118 × 263 × 33 mm). Datasheet p.2, guide p.3 | Sub flush on a 2-gang junction box (mount plate holes B) or straight to the wall (holes A); or surface on the included surface mount box. Guide pp.9–16 | PoE only: 802.3af, 11.5 W; 802.3at (PoE+), 25.5 W for the extended temperature range. Guide p.3, datasheet p.2 | RJ45 PoE in; one 12-way plug-in I/O block (below) | IK08, IP66, UL 294 Listed outdoor. Datasheet p.2 |

- Weight 2.8 lb (1.3 kg). Datasheet p.2.
- I/O: 3 dry inputs, 2 dry relays rated 30 VDC at 1 A resistive, 1 RS-485 port. Datasheet p.2, guide p.3. The relays are dry: they switch, they do not power a lock.
- Included: flush mount plate, surface mount box, T10 screwdriver, hardware kit, grommet punch. Extra: conduit mount box ACC-INT-COND-3, angle mount ACC-INT-ANGLE-3, trim plate ACC-INT-TRIM-1, rain hood ACC-INT-HOOD-1, PoE over 2-wire ACC-POE-2WIRE, security relay ACC-IOX-RELAY. Datasheet p.5.
- Cable bay: left grommet for the PoE cable, right grommet for low voltage, center for either. Guide p.17.
- Datasheet power consumption "37-57V, 0.62-0.40A" (p.2) works out to about 23 W, inside the PoE+ 25.5 W figure. The part gives it as `poe: { "class": 4, "watts": 25.5 }`, not `drawMa`.
- Mounting height: **not published** (checked datasheet and install guide). Keep operable parts within ADA reach (48 in max, `ada-and-heights.md`).

### Terminal block, as printed

Datasheet p.4 table, top row then bottom row:

| Group | Terminals |
|---|---|
| Relay 1 | `NC` `COM` `NO` |
| Relay 2 | `NC` `COM` `NO` |
| 3 Inputs | `IN3` `IN2` `IN1` |
| (shared) | `GND` |
| 1 RS-485 | `RS-485 B+` `RS-485 A-` |

The install guide p.18 prints the same block as `IN 3` `IN 2` `IN 1` `GND` `B` `A`, with `GND` shared by inputs 1–3 and RS-485. Guide p.7 names them "RS-485 A", "RS-485 B", "Ground", "Input 1–3", "Normally Closed / Common / Normally Open".

### Wiring the maker shows

| Option | What lands where | Source |
|---|---|---|
| External badge reader on a Verkada controller | Controller Reader 1 `A` to TD63 `A`; `B` to `B`; `-` to `GND`. Controller `+` not used. | Guide p.22 |
| TD63 as the door's own controller, fail secure | TD63 Relay 1 `NO` to Access Power Controller input `IN`; Relay 1 `COM` to its `GND`. APC output `NO` to Lock `+`, `COM` to Lock `-`. | Guide p.21 |
| TD63 as the door's own controller, fail safe | Same input; APC output `NC` to Lock `+`, `COM` to Lock `-`. | Guide p.21 |
| Door contact and REX on the TD63 | DPI must connect to `IN 1`; REX must connect to `IN 2`; both returns to `GND`. | Guide p.21 |

- ULC 60839-11-1 jobs: release time no less than 3 s. Guide p.21.
- Dry relay contacts need a UL listed Class 2 power source. Guide p.24.
- Jumper or DIP settings: **not published** (none on the unit).

## Stencil

Lifted from datasheet p.2 "Dimensions" into `$PLOT_VENDOR_ART/verkada.json`, look `verkada/td63` (front and side). Not in the repo. The side view is scaled by the 10.4 in height; its drawn 1.3 in depth line covers the body only, not the camera bump and rear box (about 1.9 in overall).

Sources: [TD63 datasheet](https://docs.verkada.com/docs/td63-video-intercom-datasheet.pdf) (0424), [TD63 install guide](https://docs.verkada.com/docs/td63-video-intercom-install-guide.pdf) (V1.2, 2026-09-15). `td63-video-intercom-quick-start-guide.pdf` returns HTTP 403.
