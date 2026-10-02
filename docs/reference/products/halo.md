# HALO Smart Sensor (IPVideo, now Motorola Solutions / Avigilon)

EDC lists HALO on its partner page and its environmental sensors page. HALO detects vape, smoke, THC, air quality, loud sounds and aggression words, and has a panic keyword. Common in school bathrooms and locker rooms where cameras are not allowed.

Researched 2026-09-30. Install guide read and terminals added 2026-10-02.

## Product

| Model | What it is | Size | Mounting | Power | I/O |
|---|---|---|---|---|---|
| HALO 3C (HALO-V3.00C) and 3C-PC (HALO-V3.00C-PC, adds people counting and panic) | Multi-sensor, ceiling mount | Outline drawing: 5.80 in (147.3 mm) dia × 2.07 in (52.6 mm); mounting plate 5.17 in (131.3 mm) dia (DS p. 3). Spec table says 5.5 × 2 in (140 × 51 mm), 0.8 lb (DS p. 2) | Ceiling, on its mounting plate: 3/4 in (19 mm) cable hole, plate screwed into anchors through 4 holes in pattern A or B (IG p. 26). Ceiling 3–19 mm thick (IG p. 26) | PoE 802.3af **Class 3**, 11 W (DS p. 2). IN jack takes 802.3at or 802.3af; OUT jack supplies 802.3af PoE to one more unit (IG p. 18) | 8-screw terminal block, 1 solid-state relay, RJ45 IN and OUT. USB 2.0 |

DS = [HALO 3C datasheet (Avigilon), rev12 Sep 2024](https://assets.avigilon.com/documents/halo-iot-sensor-3c-datasheet-en.pdf). IG = [Halo Smart Sensor Installation and Placement Guide, PDF-HALO-INSTALL-A rev 2, 2025-11-06](https://halodetect.com/wp-content/uploads/HALO-Installation-and-Placement-Guide-en-v2.pdf).

## Connections (as printed on the unit, IG p. 18, 31–32)

Jacks on the back, as printed: **IN** (input network, needs PoE) and **OUT** (downstream network, supplies PoE).

Terminal block "External connector terminal block", top to bottom as printed (pin numbers from IG p. 32 Example 1):

| Pin | Printed | What it does | Plot role |
|---|---|---|---|
| 8 | GROUND | Return for +5VDC OUT and for the input | source- |
| 7 | +5VDC OUT | 5 V out to wet a switch on the input | source+ |
| 6 | INPUT (B) | External input. 5–25 VDC across A and B, not polarized, max 24 V between them, triggers an event | signal |
| 5 | INPUT (A) | External input (see above) | signal |
| 4 | RELAY (B) | Solid-state relay, closed at rest, opens on an event | relayNC, contact "Relay" |
| 3 | RELAY (A) | Same relay, other side | relayC, contact "Relay" |
| 2 | RS-485 (B) | RS-485 bus | signal |
| 1 | RS-485 (A) | RS-485 bus | signal |

- Relay rating: IG p. 32 says **500 mA max**; DS p. 2 says **48 VDC at 1 A**. They disagree; use 500 mA.
- Which relay side is "common" is **not published**; the relay is a two-wire loop, so Plot calls A the common and B the closed side.
- No NO/NC jumper on the 3C (the jumpers on IG p. 30 are for the 2.0 and 2C).
- Input wiring, IG p. 32: Example 1, a switch from GROUND to INPUT (A) and a jumper from +5VDC OUT to INPUT (B). Example 2, 5–25 VDC on INPUT (A) with its common on INPUT (B).
- Current draw in mA on a DC supply: none; PoE only.

## Placement

- Ceiling at **8 ft (240 cm)** AFF (IG p. 21). Vape coverage 12 ft (366 cm) radius at that height (IG p. 21). Pendant mount available for high ceilings.
- At least one 2 × 2 ft ceiling tile from any air vent or HVAC unit; away from fans and from the door between two rooms (IG p. 21).
- Wall mount only for the 3C used for air quality, 8–9 ft AFF (IG p. 23).
- Occupancy (3C-PC): speaker faces the main entry (IG p. 22).
- Cable: shielded network cable (STP) (IG p. 8); 100 m (300 ft) max, 802.3af PoE (IG p. 20).
- Back box HALO-V3.00C-BACKBOX is required whenever surface raceway or conduit meets the sensor (DS p. 3).

## Stencil

No vector drawing published: the datasheet outline (DS p. 3) and the guide's views (IG p. 18–19) are raster images. No Visio stencil found. Plot draws the part from its published size.

Sources: DS and IG above, [HALO placement guide](https://halodetect.com/wp-content/uploads/HALO-PlacementGuide.pdf) (blocked by a captcha on 2026-10-02).
