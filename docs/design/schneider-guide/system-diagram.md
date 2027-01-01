# System diagram (SEC-D01)

One sheet that shows how the systems talk: servers and workstations above a network bar, field gear below, product pictures, and a line-type legend. SE-011 p35, `Security Systems Diagram`, drawn in Visio. 550 Madison's D01 is a network table instead (see `docs/reference/schneider/study/schedules.md`).

![Schneider SEC-D01 above Plot's system diagram at 11 x 17](img/system-diagram.png)

Measured on SE-011 p35 with PyMuPDF strokes and spans. Plot's page: the Sample School with `plot sheet diagram` added (sheet C02), issued at 11 x 17.

## Layout [M p35]

- Visio template, 1.2 pt frame, Drawing Scale `None`.
- **Legend box** top left: (86.4, 53.1) to (266.4, 161.1), 180 x 108 pt, 0.5 pt outline, heading `Legend` Arial Bold 8.04 pt above it at y 41.5.
- **Network bar** across the middle: (288, 462.6) to (885.6, 480.6), 598 x 18 pt, a rounded bar with a 1.5 pt black outline and a 0.75 pt blue inner line (#373773), a light blue fill [I, from the render], label `Local Area Network (LAN) (By Others)`.
- **Head-end row** above the bar (y 240 to 390): workstation, servers, elevator dispatch servers, each a product picture about 35 to 45 pt tall with a bold name above it. Drops from each picture to the bar.
- **Field row** below the bar (y 520 to 630): access gateway, cameras, intercom master, substations, wireless access point, wireless lock, each a picture with a bold name and regular sub-lines under it.
- **Outside the LAN:** a cloud `Wide Area Network (WAN)` at the bar's left end, a firewall picture between them, both `(By Others)`.
- 51 raster product pictures on the page; everything else is vector.

## Line types (legend) [M p35]

| Legend words | Weight | Dash (on / off pt) |
|---|---|---|
| Physical Network Connection | 3.0 | solid |
| Physical Other Cable Connection | 0.25 | solid |
| Software Integration Connection | 1.0 | 8 / 4 |
| Integration Data Flow Direction | 1.0 | 8 / 4 with arrowheads both ends |
| Wireless Connection | 2.0 | 2 / 8 (dots) |
| Server Fault Tolerance/Failover Connection | 1.0 | 4 / 2 |
| Virtual Connection | 1.0 | 8 / 4 / 1 / 4 (dash-dot) |

Sample lines are 63 pt long at x 95.4 to 158.4, rows 13.5 pt apart; the words start at x 162.4, Calibri 6 pt.

## Type [M p35]

| Role | Face | Size | Weight | Example |
|---|---|---|---|---|
| Legend heading | Arial | 8.04 | bold | Legend |
| Legend words | Calibri | 6.0 | regular | Physical Network Connection |
| Equipment names | Arial | 6.0 | bold | Security Cameras, Access Control System Server (By Others) |
| Sub-lines | Arial | 6.0 | regular | Genetec Security Center, Access Controlled Doors |
| Integration call-out | Arial | 6.0 | bold | Elevator Destination Dispatch Integration |

## Plot today vs Schneider

Plot's `plot sheet diagram` page, 11 x 17.

1. **No pictures.** Plot draws empty boxes with a product name and count (`ACP (1)`, `Interior Fixed Mini-Dome (23)`); Schneider shows each product as a picture with its name over it.
2. **No line-type legend,** and every drop is one 0.49 pt navy line. Schneider's seven line types tell network, cable, software and wireless links apart.
3. **Network bar is a 3.96 pt navy line** from x 106 to 1024 with a small `Network` tag; Schneider's is an 18 pt rounded bar with the LAN named on it, 598 pt long.
4. **Words are 4.5 pt bold** (`SYSTEM DIAGRAM` title at y 36); Schneider's names are 6 pt bold Arial and sub-lines 6 pt regular.
5. **Drawing Scale prints `NTS`** on this sheet; every other Plot non-plan sheet and every Schneider sheet prints `None` (fidelity round 1 fixed the others).
6. **Color:** Plot's lines and boxes are navy (#162F4F); Schneider's lines are black and only the pictures and the bar carry color.
