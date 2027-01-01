# Panel layouts: what goes inside an enclosure

A panel layout is a front view of the inside of one enclosure: boards, power supplies, batteries, terminal strips and wire trough. Schneider puts these in Section H. Decision 1 in `docs/spec/v2/wall-fields-and-racks-decisions.md` asks for three kinds: Verkada (simple), i-PRO (more parts) and EDC's LENS (more parts).

Researched 2026-10-01 from maker install guides and datasheets. "Not public" marks a gap.

## How Schneider draws a panel layout (RCH SE-011, SEC-H03 to H14)

![RCH SEC-H03, Panel Type A](../schneider/study/img/racks/rch-h03-panel-layout-type-a.jpg)

PDF pages 43 to 54. ANSI B, scale "None". One sheet per panel type.

- **Title:** "Panel Type A – Layout Details (ACP-C-01)". The letter is the type. The bracket names one real enclosure, or a placeholder like `ACP-YY-EL` with a note "YY represents 2 digit floor number" and a list of rooms it applies to.
- **Two views side by side:** the door (boards mounted on the door backplate) and the enclosure (main backplate). Both are plain outlines with labels. No product photos.
- **Parts drawn as labeled rectangles:** power supplies (`LPS1-C-01`, `DPS1-C-01`), distribution boards (`LPS1-C-01-PDB1`), sixteen gateways in lettered positions A to P, a tall double-level terminal block strip, wire troughs on the edges, a "Low Voltage" band, and a hatched "Space Reserve for Batteries" with a 4.00 in height dimension.
- **Balloons:** a number in a circle on each part points to a key list: `1 LifeSafety Power, Unified Enclosure w/door backplate, FPO150/250-2C83D8PE8M2`, then each sub-part (E8M2 enclosure, FPO150, FPO250, D8, C8, gateway, terminal blocks, wire trough 1.5 x 2 in, wire trough 2.5 x 2 in). Format is "Maker, Description, Model".
- **Termination schedule:** Position, Device Name (`GW-C-01`), power board it lands on (`LPS1-C-01-PDB1`), Port. Footnote: lock power goes to the dedicated distribution board.
- **Typical terminal blocks:** T1 reader RS-485, T2 reader power, T3 request-to-exit, T4 door contact, T5 lock power. Upper and lower level.
- **Typical terminal block wiring:** a small diagram from gateway to terminal to field device, with wire colors (Rd, Bk, Wt, Gn) and gauge (22 AWG, 18 AWG). Header says "Pre-wired in panel shop" on the left and "From field devices" on the right.
- **Notes:** cable sleeve across the door hinge; see SEC-I series for terminations.
- Simpler types (G, G1, G2 at RCH; AMAG at Columbia) drop the termination table and show only boxes, balloons and the key.

RCH enclosures are LifeSafety Power (LSP) FlexPower: E2M, E6M1, E8M2 enclosures; FPO75, FPO150, FPO250 supplies; D8 and C8 distribution boards. Boards are VingCard gateways (RS-485 V2) and Promag WEC200 Ethernet controllers.

## Verkada

Verkada controllers are sealed all-in-one boxes. The board, power supply and battery space come inside Verkada's own enclosure. There is no backplate to lay out. The panel layout is the box, its battery, and what EDC adds next to it.

| Model | Enclosure (H x W x D) | Inside | Battery | Power | Mounting |
|---|---|---|---|---|---|
| AC12 (1 door) | 6.9 x 6.9 x 2.2 in | One board. No battery | None. Runs on PoE, or 12 VDC from the ACC-WA-30W/12V plug-in supply | PoE, PoE+, PoE++ (15/28/60 W), or 12 VDC 2.5 A | Wall, ceiling or plenum |
| AC42 (4 doors) | 16.4 x 12.6 x 4.6 in | Board with door, AUX, FAI, Ethernet, USB, UPS and tamper ports; built-in power supply; cable organizer; "stenciled install diagram" | ACC-BAT-4AH, 12 V 4.5 Ah SLA, 3.9 x 3.5 x 2.8 in. Fits in the bottom; up to two, in parallel | 100–240 VAC, 1.5 A, 60 W max | Mount plate, 4 wood screws into plywood. 2 in clear on the left for the door |
| AC62 (16 doors) | 31 x 20 x 7 in (datasheet: 30.0 x 20.0 x 7.0) | Board with 16 door ports, 2 AUX reader ports, FAI; built-in power supply; cable loops | ACC-BAT-18AH, 24 V 18 Ah SLA, 7.3 x 6.7 x 5.7 in. One, at the bottom right | 100–240 VAC, 350 W max | Mount plate, 6 #12 x 1 in screws. 2 in clear on the left |

- Wet locks: AC42 12 V 700 mA or 24 V 350 mA per door. AC62 12 V 1 A or 24 V 0.5 A. Bigger loads (maglocks, crash bars) go dry, to an outside lock power supply.
- So a real Verkada wall often has a second box: a lock power supply (Altronix or LifeSafety Power) with relays or a fire alarm release. Not drawn inside the Verkada box.
- The AC42 AUX inputs can start a lockdown; its two AUX relays can fire a strobe or dialer during one. This is the likely handoff point with LENS.

Sources: [AC42 install guide](https://docs.verkada.com/docs/access-control-ac42-quick-start-guide.pdf) pp. 8, 18, 22; [AC42 datasheet](https://docs.verkada.com/docs/door-controller-ac42-datasheet.pdf); [AC62 install guide](https://docs.verkada.com/docs/access-control-ac62-quick-start-guide.pdf); [AC62 datasheet](https://docs.verkada.com/docs/door-controller-ac62-datasheet.pdf); [AC12 datasheet](https://docs.verkada.com/docs/ac12-one-door-controller-datasheet.pdf). See also `verkada-access.md`.

## i-PRO (MonitorCast access control)

i-PRO sells access control under the MonitorCast name. The hardware is Mercury boards (MC-LP1502 controller, MC-MR52 sub-panels) in LifeSafety Power FlexPower enclosures. That is the same family Schneider uses at RCH, so Schneider's Section H is a close model for i-PRO panels.

Order codes (EDC's South Amboy calculators, ms-hs-ac-calc and es-sensors-calc, sheet "Hardware+ BOM", read 2026-11-10): the Series 3 boards are bought as `MC-MR52-S3B` ("with 2 Door Licenses included") and `MC-MR16IN-S3` ("No Door Licenses included"); the 8-door Trove2 kit as `MC-T2MK7F8MC`; the 4-door Trove1 kit as `MC-T1MK1F4SQMC`. `MC-MP1502` and `MC-LP1501` are bought by those names. The drawings keep the short board names (MC-MR52, MC-MR16IN); the Bill of Materials and the Board Schedule's Part Number print the order codes.

| i-PRO part | LSP part it maps to | Enclosure (H x W x D) | Inside |
|---|---|---|---|
| MC-250/250-3C85D-1 (24 doors) | FPO250/250-3C85D8PE12M-T24 | E12, 48 x 36 x 8 in | Two 250 W supplies (12 V 20 A or 24 V 10 A); 24 fused relay lock outputs (3 A); 40 aux outputs (2.5 A); Mercury backplate prewired for LP1502 and MR52 |
| MC-1502502D8P28MN (16 doors) | FPO150/250-2D8P2M8NL4E4M1 | E8, 36 x 30 x 6.5 in, about 71.5 lb | FPO150 + FPO250 (400 W, 12 and 24 V buses); 16 managed outputs (M8 x 2); 24 aux outputs (D8P); NetLink NL4 network monitor; Mercury backplate |
| MC-150/250-3D8P2-1, -2 (16 doors) | FPO150/250-3D8P2M8NL4E6M1 / E8M2 | E6 or E8 | Same idea, door backplate variants |

LSP E8M backplate, from the datasheet's mounting guide:

- Zones: AC input with on/off breaker at top left, NetLink, power supply 1, power supply 2, control (lock) outputs, auxiliary outputs, a wire channel, then the Mercury board area and the battery space at the bottom.
- Board footprints: MR52 or LP15xx 6 x 8 in (six slots), MR16in/out 6 x 8 in, LP2500 or MUX8 6 x 5 in, LP1501 or MR51e 5.5 x 3.6 in, MR50 4.25 x 2.75 in.
- Batteries: 12 V 7 or 12 Ah, set in the bottom; 6.5 in depth fits 12 Ah.
- Removable backplate, so the shop builds it and the field hangs it.

LSP part number decode (from the listings): FPO = FlexPower supply and its watts; D8 or D8P = 8-output distribution; C8 = 8 lock (control) outputs; M8 = 8 managed outputs; NL4 = NetLink network card; E2, E4, E6, E8, E12 = enclosure size; trailing M = Mercury backplate, M1 or M2 = door backplate variant.

Small one-door spots use an Altronix TM250 (11 x 10.25 x 3.5 in): one Altronix supply, up to two Mercury MR51e or EP1501, one 12 V 4 Ah battery.

i-PRO recorders (WJ-NX series) are rack or desktop units, not panels; they belong on a rack elevation.

Sources: [MC-250/250-3C85D-1 listing](https://www.avendor.com/products/powersupply-fpo250-250-3c85d8pe12m-t24-a-250w-power-supply-20a-12v-or-10a-24v); [MC-1502502D8P28MN listing](https://www.avendor.com/products/powersupply-fpo150-250-2d8p2m8nl4e4m1-mercury-unified-power-dv-managed-12a-12v); [LSP E8M datasheet](https://www.lifesafetypower.com/docs/ds_e8m.pdf); [Altronix TM250 guide](https://www.altronix.com/library/pdf/installation_instructions/TM250.pdf); [i-PRO MonitorCast](https://i-pro.com/products_and_solutions/eu-de/node/11406). Which i-PRO panels EDC actually builds is not public.

## LENS

Not public. See `lens.md`. Likely contents: LENS controller board, DC supply with battery, relays for strobe circuits, audio out to the paging head-end, UHF transmitter (LENS III), network, terminal strips. Needs a photo or BOM from EDC.

## What this means for Plot

- One drawing model fits all three: an enclosure outline, one or two backplates (main and door), parts as labeled rectangles at real size, a hatched battery zone, wire trough, a key list "Maker, Description, Model", and an optional termination table.
- Verkada is mostly a single box plus a battery; the layout can be generated with no input.
- i-PRO and Schneider-style LSP panels follow the backplate zones and slot sizes above, so Plot can place boards by rule.
- Part sizes must come from the equipment list (decision 7). Boards without published sizes are a gap.

## Questions for Isaiah

1. ❓ For a Verkada panel, should Plot draw the inside of the AC42 or AC62, or just the closed box with its battery and the lock power box next to it?
   ➡️ Recommended: the closed box plus battery and any lock power supply. Verkada's inside is fixed and installers do not build it.
2. ❓ Do EDC's i-PRO panels use the LifeSafety Power and Mercury packages above, or does EDC build its own backplate with other parts?
   ➡️ Recommended: start from the LSP E8M zones and slot sizes; change them once you send one real EDC build.
3. ❓ Can you send one photo, BOM or submittal of a LENS panel (controller, power, relays, radio)?
   ➡️ Recommended: yes, one photo of an open LENS cabinet is enough to build the first type.
4. ❓ Should panel layouts show a door view and a backplate view, as Schneider does at RCH?
   ➡️ Recommended: show the door view only when parts are mounted on the door; otherwise one backplate view.
5. ❓ Should each panel layout carry a termination table (position, device, power board, port)?
   ➡️ Recommended: yes for i-PRO and LENS, filled from the Devices; skip it for Verkada.
6. ❓ Should one panel type cover many enclosures with a "typical for" room list, as Schneider does?
   ➡️ Recommended: yes. Plot groups enclosures with the same parts into one type and lists the rooms.
7. ❓ Should the typical terminal block wiring diagram (gateway to terminal to field device) be on the panel sheet?
   ➡️ Recommended: yes, one small diagram per panel type, drawn from the same terminal names as the typicals.
