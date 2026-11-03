# Shop-drawing symbols

Where Plot's Line symbols and corner letters come from (2026-11-03).

## EDC's own Visio shapes

Pulled read-only from copies of `Visio\Eastern DataComm Standard Visio Template.vsdm` and Isaiah's `My Shapes\Favorites.vssx`. `scripts/visio-to-svg.py` reads each master's XML (groups, pins, angles, lines, arcs, ellipses, text) and writes an SVG; the results are in `references/edc-visio/` with `contact-sheet.png`.

- Favorites: Camera Tag, Door Tag (the device bubble), Horn, Double Horn, WAP, DPS, Card Reader, Push Button, Wireless Lock, Intercom.
- Template: Camera, Door (the same bubble), WAP, Push Button, Card Reader, Wireless Lock, Door Contact, Telephone.

The Line set now draws these for the card reader (square cut in four), push button, wireless lock (square with a low dot), intercom (IC box) and door contact (two contacts in a ring).

## Schneider's legend (SE-011, SEC-A02)

`references/schneider/Rockefeller Center Hotel/SE-011 ...pdf`, page 2. EDC had no shape for these, so Plot redraws them after Schneider: motion detector (diamond with two lenses), wireless lock gateway (Wi-Fi in a ring), loudspeaker (driver box and cone), and the lettered head-end boxes (ACP, SW, NVR, RACK, UPS: the Block's code).

Schneider sets a letter at a symbol's corner: **T1 top right, T2 bottom right**.

| Symbol | T1 | T2 |
|---|---|---|
| Card reader | N online, F offline (wireless reader) | W wireless, M mullion, LR long range, K keypad |
| Push button | | P panic, R door release, X request to exit |
| Motion detector | | LR long range, X request to exit |
| Intercom | A audio, V video, E area of refuge | M master station, S substation |

Plot reads these from the words on the Block and its Typical (`cornerMarks` in `src/document/plan-symbols.ts`). A keypad, a REX and a panic button get their letter by kind. The letters draw in both sets, print on the PDF, and the Legend row spells them out ("Card reader, interior, online, mullion").

## The engineer's version (Manalapan-Englishtown PA + Clock bid)

Isaiah's April 2026 takeoff for Len (eight schools; E001 legend) uses the same idea on PA speakers: WP top left (weatherproof), R top right (recessed / reuse), H or S bottom right (hard or suspended ceiling). Plot's Line set already says outside by an open body, so it does not add WP.

## Not done

- Schneider's electronic lock (box with the mortise coil): Plot has no lock figure yet.
- Letters turn with a rotated symbol; Schneider keeps them upright.
