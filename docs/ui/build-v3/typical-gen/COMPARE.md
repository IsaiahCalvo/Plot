# Generated typicals vs Schneider SE-011

Plot now builds a typical from data (`src/document/typical-gen/`): parts with mounting heights and terminals, cables that join terminals, and the door or ceiling around them. Nothing here is drawn by hand. This page compares the output with the Rock Center pages it copies.

Regenerate:

```
SCHNEIDER_PDF=".../SE-011 Security Shop Drawing Rev2 - 05.06.25 - 99 pages.pdf" \
  node --experimental-strip-types scripts/typical-gen/render.mjs
```

Without `SCHNEIDER_PDF` the script reuses the crops already here. Both sides are at the same paper scale (150 px per inch), so sizes compare directly.

| Typical | Side by side | Generated alone |
|---|---|---|
| Door Type A1 (SEC-L01, page 81) | `compare-a1.png` | `a1.svg`, `a1.png` |
| Camera Type N1 (SEC-O01, page 95) | `compare-n1.png` | `n1.svg`, `n1.png` |
| Strike door with end-of-line resistors (no Schneider page) | none | `a5.svg`, `a5.png` |

`report.json` holds each typical's moves, conflicts and crossing count. All three are clean: nothing moved, no conflicts, zero wire crossings.

## Door Type A1

![A1](compare-a1.png)

What matches:

- The same column order: title, entry and exit elevations with the keyed list on the right, Door Operation, then the wiring diagram.
- Elevations: ceiling line with the italic "Ceiling" label, door and frame double line, circled key numbers at real heights, the 42" reader dimension, junction box above the ceiling (dashed on the entry side, solid on the exit side with the home run "To Access Control Panel"), square conduits to the contact, the reader and around the hinge jamb, the hinge-to-lock run through the leaf, and one "3/4" Conduit" callout per view with open circles on the conduits.
- Wiring: four home runs in Schneider's order (L1, L3, L4, L2) with sideways "To ..." words, label boxes (`CR-D-xx-yy` and the rest), the "Cable Label" legend, code ticks at the junction box, a dashed Junction Box, the L4 and L2 breakout to the power transfer hinge strip, conductor colours written on the wires, the Rd/Bk/Wt/Gn short names under the strip, the regroup ticks (L4 left, L2 right), the fans, the splice dots to device pigtails with lead colours, the spare white contact lead, and the three device boxes with screw terminals, contact and coil pictures, and names with "(by others)".
- Line weights (1 pt cables, 0.5 pt boxes, 0.25 pt wires) and text sizes (5 pt body, 6 pt names, 10 pt title) are Schneider's, measured from the PDF.

What looks worse:

- Plot's text is Arial-like in the browser; Schneider mixes Calibri and Arial. Calibri is narrower, so Schneider fits more on a line and its terminal boxes are shorter.
- Device boxes sit higher and the junction box is shorter than Schneider's. Schneider leaves long empty runs; Plot packs tighter. It reads fine but the proportions differ.
- The card reader box is taller than Schneider's, because the terminal words are estimated with a generic width table.
- The door contact's sideways note runs almost the full box height; Schneider's box is shorter with smaller spacing.
- Key list circles in Plot are a hair smaller and the list starts a little lower.

## Camera Type N1

![N1](compare-n1.png)

What matches:

- Title, the "Recessed Ceiling Mounted – Interior" section with hatched slab, finished ceiling, dome through the tile, recessed mount kit with its rod, the telecom outlet above the ceiling, patch cord curve, CAT6 cable "thru J-hooks or 3/4" conduit", and the callouts.
- Keyed list with part numbers ("Axis, Fixed Camera, P3265-LV"), the Note.
- Wiring: "To PoE Switch (By Others)", label box `C-yy-zz`, the "Cable Label" legend, A1 tick, dashed Junction Box, Telecom Outlet box with jack, RJ45 plug, CAT6 Patch Cord tick, plug, IP Camera box, all in one column.

What looks worse:

- Only one mounting view. Schneider shows a second one (Surface Ceiling Mounted) beside it. The context takes one ceiling today.
- The dome and mount kit are simple outlines; Schneider's are more detailed product art.
- The junction box is shorter than Schneider's and the camera box sits closer to it.

## The strike door (A5)

Not a Schneider page. It proves the parts Schneider's A1 does not have: an electric strike in the latch jamb (conduit drops outside the frame, not through the leaf), a REX motion sensor over the door, and a supervised door contact with a 1kΩ series resistor in the red conductor and a 1kΩ resistor across the contact, both drawn at the device.

## Iterations

1. First pass: layout right, but device pins evenly spaced (lock coil crushed, captions overlapping), colour words beside the wires, home-run words off-centre, N1 patch cord in a different column from the home run, key list over the exit view.
2. Grouped pins (coil at double pitch, gap between lock and REX), colour words on the wires with a white halo, centred home-run words, patch cord chained to the outlet column, key list after the last view, column width 3.9" like Schneider's, taller box for sideways notes, hinge-strip label clear of the strip, wider pins where a resistor spans two terminals.
3. Bigger cable ticks, L2's tick label on the right of the pair as Schneider does, tighter device gaps, narrower text estimate, a Schneider-sized camera and mount kit with the rod, callouts placed above the cable like Schneider's.

## Next three fixes

1. Measure text with the real font. Ship Carlito (metric-compatible with Calibri, OFL) and measure with it, so boxes, wraps and label boxes size like Schneider's.
2. More than one mounting view per typical (recessed and surface for N1, both door faces already work), each from the same parts list, and a surface-mount junction box drawn under the slab.
3. Take real terminals from `docs/reference/products/` once the product research lands, and add a `docs/reference/products` loader that turns an install sheet's terminal list into `PartSpec.terminals` (names, pins, pigtail colours, which pairs form a contact or coil).
