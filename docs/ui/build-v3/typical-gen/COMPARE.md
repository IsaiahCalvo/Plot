# Generated typicals vs Schneider SE-011

Plot builds a typical from data (`src/document/typical-gen/`): parts with mounting heights and terminals, cables that join terminals, and the door or ceiling around them. This page checks the output against the Rock Center pages it copies, one detail at a time.

## How it is checked now

Nothing is eyeballed any more. Schneider's PDF is vector, so:

- `scripts/typical-gen/extract-symbols.py` reads Schneider's exact paths with PyMuPDF `get_drawings()` (screw and pigtail terminals, splice dots, NO and NC contact plates, the lock coil, cable-code tags, hinge-strip pins, label box, key circle, hidden junction box, conduit taps, arrowheads, lever, outlet, surface box, cords, and the Axis camera art in both mounting views) and writes them as normalized symbols in paper inches with anchor points: `src/document/typical-gen/symbols/schneider-symbols.ts`. The generator places these symbols; it no longer draws its own.
- Every spacing (pin pitch, box sizes, band heights, text offsets) was measured the same way and lives in `src/document/typical-gen/se011.ts` with the point values in comments.
- Text is measured with real font metrics (`scripts/typical-gen/font-metrics.py` → `fonts/metrics.ts`). PyMuPDF's font list shows SE-011 page 81 mixes Calibri and Arial and page 95 is all Arial, so Plot ships Carlito (Calibri's metric twin, OFL, `fonts/`) and uses Liberation Sans for Arial, per text the way Schneider does.
- `scripts/typical-gen/render.mjs` renders Plot's typicals, and with `SCHNEIDER_PDF` set, `scripts/typical-gen/overlay.py` makes one sheet per detail in `overlay/`: Schneider | Plot | 50% overlay | red/blue overlay (red = Schneider only, blue = Plot only, black = both) | difference. Both sides are 200 dpi, lined up on one shared anchor (a box corner or circle centre, listed in `scripts/typical-gen/regions.mjs`).

```
SCHNEIDER_PDF=".../SE-011 Security Shop Drawing Rev2 - 05.06.25 - 99 pages.pdf" \
  node --experimental-strip-types scripts/typical-gen/render.mjs
```

`overlay/before/` holds the same overlays made from the generator as it was before this pass, so each item has a before and an after.

| Typical | Side by side | Overlays |
|---|---|---|
| Door Type A1 (SEC-L01, page 81) | `compare-a1.png` | `overlay/a1-*.png` |
| A1 with the full-terminal reader SE-011 draws | `a1w.png` | `overlay/a1w-*.png` |
| Camera Type N1 (SEC-O01, page 95) | `compare-n1.png` | `overlay/n1-*.png` |
| Strike door with end-of-line resistors (no Schneider page) | none | `a5.svg`, `a5.png` |

## Isaiah's list, item by item

1. **Key-number circles.** Before: 6 pt digits in a 0.042 in circle on the elevations and a smaller circle in the key list, digits sitting low. After: Schneider's 6.75 pt circle (0.5 pt line, white fill) everywhere, digits in Calibri 5.04 pt with the baseline 0.303 em under the centre (measured on both pages). `overlay/a1-key-list.png` is black all over: circles, digits, words and row spacing coincide. Row pitch is 7.875 pt plus 5.625 pt per extra line (A1) and 9.84 pt (N1), wrap width 78 pt so "Switch (by others)" breaks where Schneider's does.
2. **REX cable with four conductors.** Before: two conductors, white on common and green on NO. After: L2 is White, Green, Red, Black; white and green run through the hinge to the lock, red and black break out and stop 40.5 pt below the breakout inside the box, exactly as SEC-L01. Overlay: `overlay/a1-rex-breakout.png`, `overlay/a1-hinge-and-regroup.png` (before: `before/a1-rex-breakout-before.png`).
3. **Lock cable routing.** Before: lanes offset from the box per part, jogs, a separate stub from the jamb. After: out of the box's left side on its centre line, across to a lane 6.75 pt outside the hinge-side frame, straight down to the hinge circle, then through the leaf from hinge circle edge to lock circle edge; the contact leaves the box's right side 2.25 pt lower and drops straight down, as Schneider runs them. Also the junction box is Schneider's 9 pt square over the door centre and the home run rises 4.5 pt with its slash at the view edge. Overlay: `overlay/a1-elevations.png`.
4. **Card reader.** New `CARD_READER_OSDP` (A1's reader now): four screw terminals A/485+, B/485-, +12V, GND, wired White, Green, Red, Black (Verkada AD34 colours). Any part now draws only the terminals the typical wires (pigtails stay, since the lead exists either way); `showAllTerminals` keeps the full block. `CARD_READER_WIEGAND` is Schneider's ten-terminal reader with that flag; `overlay/a1w-card-reader-full-terminals.png` shows it matching SE-011 terminal for terminal (Schneider's own typos "RS:485: B" and "+24DV" are not copied). Terminal names are Arial, as on the sheet.
5. **"When the door is open".** Before: inside the box. After: outside, reading upward with its baseline 2.47 pt left of the box and ending 1.9 pt above its bottom. Overlay: `overlay/a1-door-contact.png`.
6. **REX contacts.** Before: common on the left (white), the NO plates under the middle lead. After: the built-in REX is form C, as SE-011 wires it: white = NO (plain plates), black = common (middle, straight to the bus), red = NC (plates with Schneider's slash); the panel takes NO + C. Plates, slash, bus and coil are Schneider's own paths; contacts beside a coil use the lock box's compact heights, the door contact uses its taller ones. Overlay: `overlay/a1-lock-rex.png` (before: `before/a1-lock-rex-before.png`).
7. **Cable-code tags.** Before: the ellipse was filled white, so the cable stopped at it. After: the ellipse is open and the cable runs through it; the tag and leader are Schneider's path, the code sits at Schneider's text anchor, and after the hinge the tag sits on a 0.72 pt regroup stub at the middle of the cable's pins. Overlay: `overlay/a1-home-runs-and-tags.png`, `overlay/a1-hinge-and-regroup.png`, `overlay/n1-wiring.png`.
8. **N1 mounting views.** Before: one recessed view. After: "Recessed Ceiling Mounted - Interior" and "Surface Ceiling Mounted - Interior" side by side, from the same parts list (`CeilingContext.views`): slab with Schneider's hatch spacing, tile gap, camera and mount kit, cord and outlet, surface box, leaders with taps and arrowheads, key circles. Overlays: `overlay/n1-recessed.png`, `overlay/n1-surface.png`.
9. **Everything else found by the overlays.**
   - Fonts: Carlito for Calibri text, Liberation Sans for Arial text, chosen per element (door paragraphs, terminal names, conduit callout, cable-label legend in Arial; the camera sheet all Arial). The ceiling label is Calibri italic (was bold italic), home-run words, view captions and tag codes are regular (were bold).
   - Line weights: frame and opening 0.25 pt (was 0.5), no third leaf outline, floor and ceiling lines only across each view, hinge strip and regroup stub 0.72 pt, conduits and bubbles 0.5 pt, cables 1 pt.
   - Arrowheads: Schneider's filled dimension and callout arrows. The 42" dimension now sits on its line on a white knockout with Schneider's extension lengths.
   - Junction box: 180 pt tall, 11.25 pt past the outermost device or strip (225 pt minimum), label 6 pt Calibri on A1, 5 pt Arial on N1.
   - Spacing: pin pitch 6.75 pt, device boxes 54 pt tall, box padding 6.75 pt (pigtails) or 4.5 pt (screws), device gaps 19.14 pt or 31.72 pt between two pigtail devices, every band from home-run top to device top at Schneider's offsets, label boxes 40.5 pt (36 pt for the shorter camera label), plugs 13.5 × 18 pt with 8 teeth, outlet box 58.5 × 72 pt.
   - Wrapping: home words at 34 pt ("To Access / Control Panel"), device names at the box width ("Door / Contact"), captions "REX / Switch", notes at 245 pt so each line breaks on Schneider's word.
   - The hinge strip sits so the last cable drops straight onto its pins and the one to its left jogs over, as on SEC-L01.

`overlay/a1w-wiring.png` is the whole A1 wiring diagram with Schneider's reader: nearly everything is black. What is left:

- L4's column sits about 3 pt right of Schneider's; Schneider did not centre it on the lock pins, Plot does.
- Text strokes look lighter in Plot's PNG than in MuPDF's render of the PDF (Schneider's CAD export draws most shapes three times over). Positions and widths match.
- The elevations use the real 36 × 84 in door at 1:84 (the leaf height matches). Schneider's door is drawn 42 × 96 at 1:96, so the door is a little narrower and the floor 2.6 pt lower in Plot.

## The strike door (A5)

Not a Schneider page. It proves the parts Schneider's A1 does not have: an electric strike in the latch jamb, a REX motion sensor over the door, and a supervised door contact with a 1 kΩ series resistor and a 1 kΩ resistor across the contact, all drawn with the same Schneider symbols and spacing.

## Tests

`test/typical-gen-schneider.test.ts`: the OSDP reader has four terminals, unused terminals are omitted (and kept with `showAllTerminals`), spare pigtails stay, the REX cable has four conductors with the spares cut in the box, NO on white and common on black, the contact note sits outside its box, every tag ellipse has its cable running through it and is not filled, N1 has both mounting views with a camera each, key digits are 5.04 pt.
