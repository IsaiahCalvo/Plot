# Generated typicals vs Schneider SE-011

Plot builds a typical from data (`src/document/typical-gen/`): parts with mounting heights and terminals, cables that join terminals, and the door or ceiling around them. This page checks the output against the Rock Center pages it copies, one detail at a time.

## How it is checked now

Nothing is eyeballed any more. Schneider's PDF is vector, so:

- `scripts/typical-gen/extract-symbols.py` reads Schneider's exact paths with PyMuPDF `get_drawings()` (screw and pigtail terminals, splice dots, NO and NC contact plates, the lock coil, cable-code tags, hinge-strip pins, label box, key circle, hidden junction box, conduit taps, arrowheads, lever, outlet, surface box, cords) and writes them as normalized symbols in paper inches with anchor points: `src/document/typical-gen/symbols/schneider-symbols.ts`. The generator places these symbols; it no longer draws its own.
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
| A1 with a Wiegand reader (HID Signo terminals) | `a1w.png` | review set only |
| Camera Type N1 (SEC-O01, page 95) | `compare-n1.png` | `overlay/n1-*.png` |
| Strike door with end-of-line resistors (no Schneider page) | none | `a5.svg`, `a5.png` |

## Isaiah's list, item by item

1. **Key-number circles.** Before: 6 pt digits in a 0.042 in circle on the elevations and a smaller circle in the key list, digits sitting low. After: Schneider's 6.75 pt circle (0.5 pt line, white fill) everywhere, digits in Calibri 5.04 pt with the baseline 0.303 em under the centre (measured on both pages). `overlay/a1-key-list.png` is black all over: circles, digits, words and row spacing coincide. Row pitch is 7.875 pt plus 5.625 pt per extra line (A1) and 9.84 pt (N1), wrap width 78 pt so "Switch (by others)" breaks where Schneider's does.
2. **REX cable with four conductors.** Before: two conductors, white on common and green on NO. After: L2 is White, Green, Red, Black; white and green run through the hinge to the lock, red and black break out and stop 40.5 pt below the breakout inside the box, exactly as SEC-L01. Overlay: `overlay/a1-rex-breakout.png`, `overlay/a1-hinge-and-regroup.png` (before: `before/a1-rex-breakout-before.png`).
3. **Lock cable routing.** Before: lanes offset from the box per part, jogs, a separate stub from the jamb. After: out of the box's left side on its centre line, across to a lane 6.75 pt outside the hinge-side frame, straight down to the hinge circle, then through the leaf from hinge circle edge to lock circle edge; the contact leaves the box's right side 2.25 pt lower and drops straight down, as Schneider runs them. Also the junction box is Schneider's 9 pt square over the door centre and the home run rises 4.5 pt with its slash at the view edge. Overlay: `overlay/a1-elevations.png`.
4. **Card reader.** New `CARD_READER_OSDP` (A1's reader now): four screw terminals (now RS-485 A, RS-485 B, +12 VDC, GND, see the 2026-10-01 round), wired White, Green, Red, Black (Verkada AD34 colours). Any part now draws only the terminals the typical wires (pigtails stay, since the lead exists either way); `showAllTerminals` keeps the full block. `CARD_READER_WIEGAND` was Schneider's ten-terminal block; it is now HID Signo's real terminal strip (2026-10-01 round). Terminal names are Arial, as on the sheet.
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

## Round of 2026-10-01 (Isaiah's review of A1 and N1)

Review set: `review/` holds, per region, Schneider's crop (`<region>-schneider.png`, 200 dpi) and Plot's output at the same scale and framing (`<region>-plot.svg`, vector, and `<region>-plot.png`), lined up on one shared anchor; `review/manifest.json` says per region what changed and every difference that stays, with its reason. Made by `scripts/typical-gen/review.mjs` (regions and notes in `review-regions.mjs`).

0. **Understanding first.** `docs/reference/typicals/component-primer.md` explains every part of A1 and N1 (OSDP and Wiegand readers, door contact, built-in REX, fail-safe and fail-secure mortise lock, strike, power transfer hinge, junction box, panel inputs and outputs, lock power supply, composite cable L1–L4 per SE-011's own cable legend, Cat6 and PoE, outlet, patch cord), each terminal and what it carries, with the labels real products print and sources. The generator's labels come from it: the OSDP reader reads `RS-485 A`, `RS-485 B`, `+12 VDC`, `GND`; the Wiegand reader is HID Signo's terminal strip 1–10 on a six-conductor L1; A5's REX sensor terminals are named by function because Bosch's printed words were not found.
1. **Label boxes.** One height for every box on a typical: the longest label plus 8 pt each end, in 4.5 pt steps, at least 36 pt (gives SE-011's 40.5 pt on A1 and 36 pt on N1). Box top 4.5 pt under the home-run top; the junction box moves down only if a box would come closer than 4.5 pt. The REX box no longer touches the dashed line.
2. **Captions.** "Entry (Unsecured Side)" and "Exit (Secured Side)" on one line each; captions wrap only if wider than their view.
3. **Camera art.** `scripts/typical-gen/extract-axis.py` lifts Axis's own vector drawings (P3265-LV and TP3202 dimension drawings, axis.com) with PyMuPDF `get_drawings()` into `symbols/axis-symbols.ts`: line work only, no fill, no background, placed at Schneider's size and position. The SE-011 rasters are gone from the symbols and the `image` primitive is gone from the generator; a test fails if any typical's SVG has an `<image>` or a raster data URI.
4. **Door size.** Width and height are inputs (`withDoorSize`, from the door schedule or the architect); the default stays 3'-0" x 7'-0". Every door is drawn with SE-011's 72 pt leaf (7'-0" at 1:84, 8'-0" at 1:96); the wall shown makes the view as wide as the door is tall (SE-011's 42 x 96 door shows 24 in, a square view). At 42 x 96 under a 10'-0" ceiling the elevation lands on Schneider's (`review/a1-elevations-42x96-*`). **Justification for the default:** 36 x 84 is the most common commercial single door, so it is the right default until a job says otherwise; drawn at 1:84 it reads a little narrower than Schneider's 42 in door and the floor sits 2.6 pt lower under a 9'-0" ceiling. The wiring below no longer moves with it: the junction box top sits on SE-011's sheet line (338 pt under the column top) on both A1 and N1.
5. **Lock cable.** L4 comes down 2.25 pt left of its first hinge pin (SE-011: 249.75 pt, pins at 252 and 258.75 pt), so its conductors slant into the strip as Schneider's do; L2 still drops straight. Other differences found and fixed: under the hinge White is "W" (was "Wt"), the N1 outlet box is 58.5 x 72 pt (was 55.5 x 68.25), the slab hatch follows Schneider's pattern tile (45 deg, 6 pt pitch), the junction box on the elevation is 18" over the ceiling as SE-011, and "Card Reader" no longer wraps under the narrow OSDP box.
6. **Collision checker.** `src/document/typical-gen/collisions.ts` checks the whole generated typical: no text on text, no line through text (except words Schneider writes on a wire with a halo, and words on a white-filled shape), no label box within 1 pt of a dashed boundary or touching any wire but its own cable, no two cables' wires crossing or overlapping. `test/typical-gen-collisions.test.ts` runs it on A1, A1 Wiegand, A1 at 42 x 96, N1 and A5 (all clean) and proves it catches each kind on purpose-made cases.

### Differences that stay, and why

- **Line darkness on screen.** Schneider's CAD export stacks each line 3 to 5 times and each word 2 to 4 times (counted with PyMuPDF), so MuPDF's render looks heavier than Plot's. Widths are equal; printed, they are the same.
- **Door size and scale.** See item 4.
- **Frame face 2"** (Schneider 3"): the usual hollow-metal frame face; the job's frame schedule can set it.
- **Lock and hinge at 38"** (Schneider drew them level with the reader at 42"): the standard strike centreline of a hollow-metal frame prep (Black Mountain Door tech data).
- **OSDP reader box.** Four terminals, as SE-011's own cable legend calls the A1 reader OSDP (L1 = 22 AWG 1 pair + 18 AWG 2 C); the narrower box shifts L1, L3, the legend and the junction box.
- **"Card Reader" in Calibri.** Schneider's reader block (pasted, Arial terminal names) sets its name in Arial; Plot sets all device names in Calibri like Schneider's other three.
- **A1 title all Arial bold.** Schneider's mixes Calibri and Arial in one title, which also pushes it 4 pt off centre.
- **N1 wiring centred.** Schneider's junction box sits 17 pt right of the column centre and his cable 4.5 pt left of the box centre, with no rule behind either.
- **Surface camera larger than recessed** (about 1:10 vs 1:14): Schneider placed his two pictures at those sizes; Plot keeps his placement so the box, outlet and leaders meet the camera.
- **Surface camera band line** sits near the dome, where Axis's drawing has it; Schneider's blurred raster shows it near the base.
- **Strip 0.22 pt right.** Schneider's L2 conductors jog 0.225 pt onto their pins; Plot's drop exactly straight.

## Hardware round (2026-10-01): separate hardware, door contexts, presets

Review set: `review/` now also holds these regions (crops from three Schneider jobs; `review/manifest.json` gives each one's source page, what is new, and every difference that stays):

| Preset | Plot | Schneider counterpart | Regions |
|---|---|---|---|
| B4: maglock with door switch, REX motion, pneumatic push button, cage door | `DOOR_MAGLOCK` | SE-011 SEC-L03 B4, page 83 | `b4-whole`, `b4-elevations`, `b4-motion`, `b4-push-maglock` |
| G1: storefront glass door, strike, REX motion | `DOOR_STRIKE_MOTION` | SE-011 SEC-L07 G1, page 87 | `g1-whole`, `g1-elevations`, `g1-wiring` |
| B3: pair under an astragal, exit devices (QEL + RX), two transfers | `DOOR_PAIR_EXIT` | Galaxy SEC-L03 B3, page 127 | `b3-whole`, `b3-elevations` |
| D2: overhead roll-up door, floor contact, operator input, push button | `DOOR_OVERHEAD` | Galaxy SEC-L05 D2, page 129 | `d2-whole`, `d2-wiring` |
| T1: turnstile lane, entry and exit readers, controller I/O | `TURNSTILE` | 550 Madison SEC-T04 Gunnebo cards, page 76 | `t1-turnstile-io`, `t1-whole` |
| D5: cage gate, strike, push button | `DOOR_CAGE` | none (cage door drawn as SE-011 B4's) | `d5-whole` |
| G5: automatic sliding glass door, glass break | `DOOR_SLIDER` | none in the four jobs | `g5-whole` |

```
SCHNEIDER_DIR=".../references/schneider" node --experimental-strip-types scripts/typical-gen/review.mjs
```

(or `SCHNEIDER_PDF`, `GALAXY_PDF`, `MADISON_PDF`, `COLUMBIA_PDF` one by one; a region whose PDF is missing keeps its Plot side and warns.)

What changed in the generator:

1. **Boxes grow and the diagram reflows.** A device box is as wide as its terminals need (6.75 pt pitch, SE-011's padding); a terminal added in the terminal editor widens it and moves every column and box to its right. The hinge strip grows past its wires instead of dropping a conductor; a wide bundle converges more steeply so the cable tag stays clear; a second transfer strip and its name keep clear of the first; a diagram wider than the column widens the column instead of falling off its left edge. `test/typical-gen-growth.test.ts` adds terminals one at a time up to 10 on every device of A1 and A5, shown and wired, and checks the box only widens and nothing collides.
2. **Parts library** (`presets/hardware-*.ts`), each from the maker's sheet, in the primer: Securitron M62 maglock (plain, door switch, bond sensor), Von Duprin exit device (RX-LC, QEL), Bosch DS160 (its whole printed strip, in Schneider's two blocks), pneumatic form Z and form C push buttons, ADA actuator, Honeywell FG-1625T glass break, overhead contact, door operator input, turnstile I/O, PS914 900-2RS, power transfers (QC8, EPT-2, EPT-10), and the existing mortise lock with REX, strike, door contact.
3. **Door contexts** (`DoorContext.opening`): `pair` (astragal, a lever per leaf, parts on the inactive leaf mirrored with `leaf: "inactive"`, push bars on the exit face), `slider` (bi-parting glass panels, operator header), `gate` (cage mesh, sixteen rows), `overhead` (sixteen sections, contact in the floor), `turnstile` (two pedestal cabinets, glass wings, readers on the cabinets); `glass` puts a storefront lite with Schneider's hatch strokes in any leaf. Heights, ADA reach and protrusion and the conduit rules apply unchanged; the two leaves of a pair never share a lane.
4. **Links at the devices.** Jumpers run 4.5 pt over the splice row and drop onto each terminal, with the splice dot and lead colour on a pigtail (SE-011 SEC-L02 B1's pair contacts). B4's lock power runs L4 Red → DS160 relay 2 → button NC → maglock Red this way; `deviceOrder` puts the devices side by side.
5. **Printed terminal blocks** (`terminalBlocks`, `blockStart`): the DS160 strip as SE-011 draws it, words in Calibri, box 90 pt (Schneider's 90.56 pt).

### Differences that stay, and why

- **B4 lock loop at the devices, not in the box.** Schneider splices L4, E1 and D1 inside the junction box; with every device on its own cable that loop has to cross a wire somewhere, so Plot links the devices instead. Same circuit.
- **B4 push button NO left spare.** Schneider ties it into the REX cable. Any such tie crosses the lock loop on paper; the motion sensor's relay 1 gives the REX signal and the button drops the lock directly (IBC 1010.2.11).
- **B3 two REX inputs.** Galaxy joins both leaves' REX switches into one L2 in the box; Plot gives each bar its own panel input.
- **B3 active leaf QEL** instead of Galaxy's electrified trim (EDC's choice for a pair with exit devices); inactive leaf on an EPT-2.
- **D2 junction box.** Galaxy's D2 diagram has none; Plot keeps the box every other Schneider door has.
- **Maglock lead colours** are Securitron's (Blue/Yellow/Brown door switch), not the White/Black/Red in Schneider's unnamed lock.
- **Turnstile** compares terminal words only: 550 Madison draws turnstiles as termination sheets, not typicals.

## The strike door (A5)

Not a Schneider page. It proves the parts Schneider's A1 does not have: an electric strike in the latch jamb, a REX motion sensor over the door, and a supervised door contact with a 1 kΩ series resistor and a 1 kΩ resistor across the contact, all drawn with the same Schneider symbols and spacing.

## Tests

`test/typical-gen-schneider.test.ts`: the OSDP reader has four terminals, unused terminals are omitted (and kept with `showAllTerminals`), spare pigtails stay, the REX cable has four conductors with the spares cut in the box, NO on white and common on black, the contact note sits outside its box, every tag ellipse has its cable running through it and is not filled, N1 has both mounting views with a camera each, key digits are 5.04 pt.

## Camera library (2026-10-01)

Every camera typical in Schneider's four jobs is now a preset, generated from data and compared in the review set (`review/cam-<job>-<code>-*`, `scripts/typical-gen/review-cameras.mjs`): Rock Center N1–N3, P1–P5, Q1–Q2, O1, R1 (12); 550 Madison N1–N7, O1–O4, P1–P2, Q1–Q3, R1, S1, E1–E2 (20); Columbia N1–N3, O1–O2 (5); Galaxy N1–N14, N16, N17, O1 (17). The EDC library (`presets/camera-library.ts`) adds what those jobs do not show, on EDC's lines: Verkada, i-PRO and Hanwha domes, mini dome, fisheye, bullets, multi-sensor and dual-sensor, on recessed, surface, pendant, wall, wall arm, corner, pole and elevator mounts, interior and exterior.

How it is built:

- **Art.** `scripts/typical-gen/extract-camera-art.py` lifts 43 views from Axis's public dimension-drawing PDFs with PyMuPDF `get_drawings()` (line work only, kept per path item inside each view's window, so dimension lines that leave the view drop out) at real size from the drawing's printed scale, into `symbols/camera-art.ts`. Verkada, i-PRO and Hanwha publish no vector drawing we can lift, so `camera-shapes.ts` draws their line art from the published size (`camera-shape-set.ts` says where each size comes from). No raster anywhere; the tests check the SVG.
- **Views.** `camera-view*.ts`: recessed, surface, pendant, recessed wall, surface wall, wall arm, corner, pole, soffit (window wall head), elevator cab, elevator corner, door top, pinhole. Each draws the building, places the maker's art at one scale per view, then key bubbles, then callouts placed collision-free (`camera-callouts.ts`: words beside the drawing, slid until they cross no line and no words, leaders that cross no words). N1's two views keep Schneider's exact placement (`ceiling-view.ts`) when the camera has no art of its own.
- **Wiring.** `camera-wiring.ts` draws Schneider's chain: home run (words, label box, code tag), then each part the cable passes through in a column (outlet, surge protector with OUT/IN and its ground lug, media converter, main unit), patch cords with a plug at each end, dashed enclosures, side branches for a ground wire, a power supply and a sensor.
- **Heights.** Wall, arm and corner cameras at 8'-0" AFF to center under a 9'-0" ceiling, poles 12'-0" or more; `camera-heights.ts` checks the 80 in headroom (ADA 307.4), the 4 in protrusion rule (307.2) and that a wall camera stays under the ceiling.
- **Primer.** Camera kinds, their ports and power, the in-line parts and the mount accessories: `docs/reference/typicals/component-primer.md`.

Differences that stay (in every camera region's `justified` list): the art is Axis's vector drawing, not Schneider's raster crop; callouts sit where the placer finds room, near but not on Schneider's spots; the wiring column uses SE-011's N1 boxes for all four jobs (550 Madison's "8-pin Modular Jack / RJ45 Connector" arrows are not drawn); Schneider's heavier screen render. Schneider's own slips are not copied: Rock Center P4 keys 1, 2, 4 (no 3), Plot keys 1, 2, 3; Columbia O2 puts a 2 on the surge protector though 2 is the pendant kit.

## AV and paging library (family V, 2026-10-01; reworked after the independent audit)

Ten generated typicals in Schneider's typical style, from `presets/av-*.ts`, titled the Rock Center way ("Paging Type V1 Detail"). Family letter **V** (voice and paging): no Schneider set uses V (they use A–I, K, L, M, N–R, S; 550 Madison already has a Camera Type S1) and neither does Elyon's Rock Center AV set (its "Speaker S7"). Field cable codes **U1** speaker line (16/2), **U2** CAN bus (Cat5e), **U3** 24 VDC (18/2), **U4** page audio pair (T, R), plus A1 CAT6: the letter U appears in no cable legend and no typical family of the four Schneider jobs or Elyon's set. Every part, terminal and source is in `docs/reference/typicals/component-primer.md` ("AV and paging"). Each audit defect and its fix: `audit/av-fixes.md`.

| Code | Typical | Products | Views |
|---|---|---|---|
| V1 | Ceiling speaker, 70 V | Bogen S86T725PG8WBR, RE84 back can, TB8 tile bridge / support rails on the ceiling framing | lay-in tile and gypsum board sections |
| V2 | Wall baffle speaker, 70 V | Bogen WBS8T725BR | wall section |
| V3 | Horn, interior and exterior | Bogen SPT15A, HSES10 strap, TCSPT1 cover | two wall sections |
| V4 | Siren, 24 VDC | siren (placeholder), the head-end UTI1's AUX contact and 24 VDC | wall section, SEC-M01 M3 height |
| V5 | Strobe | Algo 8128 (PoE) | wall section, NFPA 72: whole lens 80–96 in |
| V6 | Horn and strobe | Algo 8186 over Algo 8128 (PoE) | wall section |
| V7 | IP ceiling speaker | Bogen Nyquist NQ-S1810CT-G3 (PoE) | lay-in tile and gypsum board sections |
| V8 | Call switch | Bogen NQ-E7020 on an NQ-S1810WT-G3's CAN bus | wall section |
| V9 | Volume control | Bogen AT35A attenuator | wall section |
| V10 | Head-end | Bogen MVP130BG, UTI1 and TPU60B in a wall-mount rack | rack elevation |

**How it is built.** `av-view.ts` sets the views side by side: `av-section.ts` draws ceiling sections at 1:16 after SE-011's N1 (slab, plenum, tile and grid, or framing hung from the slab with the board under it and the support rails on the framing; key bubbles on the parts; cable connector and terminal strip, or telecom outlet and patch cord, named on leaders); `av-wall.ts` draws wall sections at 1:40 after SEC-M01 M2/M3 and SEC-O01 N2 (wall in section, box in the wall, conduit to above the finished ceiling, device standing off the wall, bubble on the device, words on leaders, floor-to-centre dimensions with the height beside the line); `av-rack.ts` draws the head-end rack after Elyon's rack elevations. `av-wiring.ts` draws `avLines` as chains: every device sits in its dashed box (back can, wall box, equipment rack), every cable enters through the box top with its code tag inside, a speaker line loops in and out on each speaker's own screws (Bogen's parallel drawing), flying leads are spliced inside the box, a PoE home run lands on a Telecom Outlet with a CAT6 patch cord to the device (N1), and cords plug into jacks (RJ45, RJ11 modular, barrel). Where the loop-in and loop-out conductors must pass each other, the later one hops the earlier (`av-hop.ts`).

**Heights.** Dimensions go to the device centre (SEC-L01, M3's note); ADA 307.2 protrusion and 308 reach are checked by `heights.ts`, not drawn. Strobes carry a `codeBand` with the lens height, so the whole lens stays inside NFPA 72's 80–96 in; an override outside is a conflict. `test/typical-gen-av.test.ts` checks all ten for zero collisions and crossings, legal heights, a dashed box round every device and every splice, numbered notes, codes, Bogen's terminal words, and the review set.

**Review set.** `review/v*-plot.{svg,png}` beside `review/v*-reference.png`; the references are Bogen's connectivity drawings (`BOGEN_DIR`), Elyon's RCH AV set (`RCH_AV_PDF`) and SE-011 pages 89 and 95, listed in `scripts/typical-gen/review-av-regions.mjs`. `REVIEW_ONLY=av` redoes the AV regions alone.

```
SCHNEIDER_DIR=.../references/schneider BOGEN_DIR=.../bogen/connectivity-drawings REVIEW_ONLY=av \
  node --experimental-strip-types scripts/typical-gen/review.mjs
```

**In the library.** `typicals-builtin-av.ts` ships V1–V10 as kind `av`, section V. Valcom is not used (its terminals are not published).
**Not done here.** The S typicals are generator presets; they are not yet in the built-in Typicals library (`typicals-builtin.ts` has no AV kind). Valcom is not used (its terminals are not published).

## Scene lift (2026-10-01): Schneider's camera columns by construction

The audits found the camera typicals drawn from a few stock scenes. Rock Center (cam-rc-*, and N1) and Columbia (cam-col-*) are now **Schneider's own columns, lifted from the PDF**, with only the device art crisp and the revision marks left off. Fix record: `audit/cameras-rc-col-fixes.md` (with 300 dpi check sheets in `audit/cameras-rc-col-fixes/`).

### Pipeline (general: any job, any column)
1. **Regions**: `scripts/typical-gen/scene-regions/<job>.json`, one entry per typical: `pdf` (job key), `page`, `rect` (the column, points as the page *displays*; rotated sheets are mapped through `page.rotation_matrix`), optional `own` (a wider rect for what belongs to it: a last column on a page owns the margin to its right; a word or path belongs to the column holding its middle), `clouds: true` (drop revision clouds: chains of 16+ arcs), `drop` (rects whose paths and words are left off, e.g. the delta and its digit), and `art`.
2. **Lift**: `SCHNEIDER_DIR=<references/schneider> python3 scripts/typical-gen/lift-scene.py [region ...]` writes `src/document/typical-gen/scenes/<region>.ts`: every path (PyMuPDF `get_drawings`, stacked copies dropped, page paint order from MuPDF's bbox log), every word run (`rawdict`: text, face, size, origin, turn, PDF advance), and every **pattern hatch**: Schneider's CAD export fills slabs and walls with a tiling pattern whose cell is a 16 px raster (`scene_lift_hatch.py` turns each cell's ink into vector slashes or stipple squares and repeats it over the outline at his pitch and phase).
3. **Art** (`art` entries): `{ "img": k, "part": "CAM", "rot": 90, "hug": "right" }` maps image k (the lift lists unmapped images) to a part. The box is the ink bounds of his raster; an opaque white mask stands where his picture was; the part's catalog art (Axis dimension-drawing line work, `symbols/camera-art.ts`) is turned by `rot` (clockwise from its stored pose: cameras hang from their base, recessed mounts stand flange down) and fitted to the box. `"use": "<art id>"` picks another drawing of the same product in Schneider's pose (Q2: Axis's side view with the weathershield). `"trace": true, "inner": false` traces his picture's silhouette when the maker publishes no vector drawing (TQ5001-E). A vector device of his (Columbia cameras, RC O1 sensor) gets `{ "part", "rect" }` instead: his line work is kept and tagged, and is only replaced when a library typical swaps that device.
4. **Binds**: `node --experimental-strip-types scripts/typical-gen/scene-binds.mjs` finds, for every preset with `scene`, the runs that say its title, key lines, box labels, terminal names, cable label / home / tag words and notes, and writes `scene-regions/binds.json`; run the lift again to mark them. A value it cannot find is printed: make the preset say what Schneider wrote.
5. **Preset**: give the TypicalSpec `scene: "<region>"` (cameraTypical's `scene` input). `generateTypical` then draws `scene-typical.ts`: the scene, art in the boxes, bound words from data (his lines while the data agrees, set again in his face and size when it does not), and keeps the semantic wiring model for the terminal editor and schedules. Import the new scene files in `scenes/index.ts`.
6. **Check**: `SCHNEIDER_DIR=... node --experimental-strip-types scripts/typical-gen/scene-check.mjs <out> [region ...]` renders both at 300 dpi and writes `-side`, `-overlay`, `-diff` PNGs and a mismatch figure per region. Then regenerate the review set (`review.mjs`) and add the region to `test/typical-gen-scenes.test.ts`'s list.

### EDC library
`presets/camera-library.ts` builds every EDC typical with `swapDevices(<closest Schneider preset>, code, title, { CAM: "<catalog key>", MK1: ... })`: same scene, same construction, notes and wiring; the swapped parts' art fills Schneider's boxes (kept in proportion against the mounting face), their key words and terminals change, and `sceneSwap` names them so his vector device line work for those parts is left out.

### Fonts
Calibri → Carlito and Arial → Liberation Sans (approved, metric-identical). **550 Madison sets its details in Verdana** (for the 550 fixer): the lift writes face `verdana`; Plot draws it in **DejaVu Sans** (the free descendant of Bitstream Vera, Verdana's closest metric relative), and every lifted Verdana run carries the advance Schneider's Verdana set (`len`), applied as SVG `textLength` with `lengthAdjust="spacingAndGlyphs"`, a per-run width scale, so each string is exactly as wide as his. **This substitution needs Isaiah's approval.** The PDF print path sets Verdana runs in Liberation Sans for now.

### Collisions
A lifted drawing carries `lifted` (the count of scene prims, art included). `findCollisions` checks only what Plot sets afterwards (re-set words) against everything; the scene against itself is Schneider's sheet and may touch.

### Left off, for Isaiah
Columbia's revision clouds and delta 4 (job revision marks).
