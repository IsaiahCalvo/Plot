# Door hardware (common parts, brand not set by EDC)

EDC's access control page lists "keypads & card readers, proximity readers, crash bars, electric locks & door strikes" but names **no door hardware brand**. The first proof typical (A1: single door, reader, contact, REX, strike) still needs these Blocks. These are the common industry parts, picked so the A1 door can be built. Swap them for what EDC actually buys once Isaiah names it.

Researched 2026-09-30. Several numbers come from reseller pages; those are marked.

## Products

| Model | What it is | Size / mounting | Power | Wires / terminals | Notes |
|---|---|---|---|---|---|
| HES 9600 | Surface electric strike for rim exit devices (9400/9500/9600 family) | In the frame at the latch centerline; two 1/4-20 × 1 in screws. Aluminum frame with blade stop needs HES 9000-ASB | 12 VDC 500 mA or 24 VDC 250 mA, continuous duty (24 Ω / 96 Ω solenoid) | Two plug-in pigtails, one marked "12 VDC" and one "24 VDC". Options: LBM latchbolt monitor, LBSM latchbolt strike monitor (extra switch leads) | Ships fail secure. Moving both selector stop pins makes it fail safe |
| Securitron M62 | Magnalock, 1,200 lb | Surface, header of the door | 12 or 24 VDC auto: 250 mA at 12 V, 150 mA at 24 V (reseller) | 10 ft jacketed cable. Options: BondSTAT bond sensor, built-in door position switch (reseller) | Needs REX wired straight to the lock circuit (see Verkada notes) and fire alarm release |
| Bosch DS160 | PIR request-to-exit detector | 45 H × 171 W × 44 D mm. Surface, wall or ceiling, above the door on the secure side | 12–30 VAC/VDC. 8 mA standby, 39 mA at 12 VDC in alarm | **Two Form C relays**, 1 A @ 30 V: `NO`, `C`, `NC` each (labels as usually printed; Bosch page says "NC/NO"). One relay goes to the controller REX input; the other can cut maglock power | Coverage 8 × 10 ft. Mounting height: not published on the pages read |
| Interlogix/GE 1078 series (e.g. 1078CW-M) | Recessed steel-door contact | 3/4 in dia, recessed in the frame head. 3/4 in to 1 in gap | None (passive reed) | 2 wire leads. Closed loop = closed when door shut (reseller) | Matches Verkada DPI (expects NC) and Brivo CONTACT input |

## End-of-line resistors at the door

The resistor value comes from the **controller**, not the device:

| Controller | EOL value | Where |
|---|---|---|
| Verkada AC42 / AC62 / AC12 | 1 kΩ single, or 1 kΩ + 1 kΩ double | At the device end of the REX and DPI cables |
| Brivo ACS6100 | 2 kΩ (16 ship with each panel), 4-state supervision optional | At the device |
| Algo relay inputs | 1 kΩ typical | At the button |

So a Plot Typical should place the resistor Block on the device side of the cable, with its value taken from the controller Block.

## Cable at the door (common practice)

- Strike or maglock: 18/2 (HES table: 18 AWG up to 200 ft round trip at 12 VDC; 16 AWG to 400 ft. 24 VDC runs can go down to 22–20 AWG).
- Door contact: 22/2.
- REX PIR: 22/4 (power pair plus one relay pair), or 22/6 when the second relay drives the lock.
- Verkada requires shielded cable on every input and lock. Many jobs use a composite door cable (reader + lock + contact + REX in one jacket).

Sources: [HES 9400/9500/9600 installation instructions (copy on Cisco-Eagle)](https://www.cisco-eagle.com/uploads/WireCrafters-Specs/Electric-Strike.pdf), [Bosch DS160 product page](https://commerce.boschsecurity.com/ca/en/DS160-Series-High-Performance-Request-to-exit-Detectors/p/F.01U.364.869), [Securitron M62 (reseller)](https://qualitydoor.com/products/securitron-m62-magnalock), [1078CW-M (reseller)](https://greenwaveelectronics.com/products/utc-interlogix-formerly-ge-security-sentrol-1078cw-m-recessed-steel-door-contact-wire-leads-3-4-diameter-3-4-wide-gap-closed-loop-brown).
