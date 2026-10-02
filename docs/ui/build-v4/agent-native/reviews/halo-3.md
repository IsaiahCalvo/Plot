# Review 3: HALO 3C typical (Miscellaneous Type M1 Detail)

What I checked: a fresh render after the merge (rv3.svg / rv3.png, re-rasterized at 3x for crops), `typical show`, `check` (passes: 0 crossings, 0 overlaps, nothing undrawn), maker.png (IG p.31), guide.txt (IG p.18, p.26), halo.md, spec.json, and Schneider SE-011 p.95 (Camera Type N1 Detail) rendered at 400 dpi. The only pixel change from render-3 is the title line (see item 3).

Type sizes match SE-011 p.95: body, callouts, captions, key and terminal words 5.04 pt (SE-011 5.04 pt); device name 6.00 pt (SE-011 "IP Camera" 6.0 pt); title 9.96 pt (SE-011 9.96 pt). Terminal words in Calibri and the rest in Arial follows the SE-011 typeface rule in geometry.ts.

## Review 2 items, checked

- Item 1 (Hole leader crossing the Ceiling leader and running through the tile): fixed. The "3/4" Hole in Tile" callout now sits on the left; its leader ends at the hole edge and crosses no leader or tile.
- Item 2 (jack order): fixed. The sensor box reads OUT, IN, then the 8-screw block, as on the back of the unit (IG p.18, p.31). The patch cord lands on IN.
- Item 3 (box height): fixed. At the drawing's scale (sensor 5.8 in), the grid-view box bottom sits about 7 to 8 in above the tile; plenum about 24 in. Mounting plate draws about 5.2 in (published 5.17 in).
- Item 4 (STP vs A1): still open, Isaiah's call; note 5 says so.
- Item 5 (spec M8 vs job M1): fixed; spec.json now says M1.

## Findings

1. **Hard lid view: the "Telecom Outlet in 4" Square Box" leader crosses the left Ceiling Framing bracket.** The leader runs from (6.89, 2.46) in to the box at (8.25, 2.66) in and passes the bracket's vertical line (x = 7.42 in, y 2.44 to 2.75 in) at y = 2.54 in. It crosses no word and no device box, and SE-011 p.95's own surface view runs its Telecom Outlet leader through the junction box, so this does not block. Clean-up: raise the two-line label above the bracket top (about 2.40 in) so the leader clears it, or end the bracket short of the leader. The built-in M5 renders the same crossing (its leader 6.80,2.46 to 8.16,2.66 against its bracket at x = 7.33), so this belongs in the shared sensor hard-lid layout, not in M1. The checker's new leader-crossing test only compares leaders with leaders, so it does not see this. Non-blocking. Source: brief ("no wire crosses a device box or a word"), SE-011 p.95.

2. **Cable: shielded CAT6 (STP) or A1. Isaiah.** The maker asks for STP grounded through the shield (IG p.8). Note 5 says so and the drawing keeps A1 until EDC picks a code. If EDC pulls STP, it gets its own A code under the cable-codes rule. Non-blocking. Source: IG p.8, cable-codes.md.

3. **Title: the merge now prints the subtitle.** The heading reads "Miscellaneous Type M1 Detail: Vape and Air Quality Sensor, Ceiling (Grid and Hard Lid)". This is the app's new 550 Madison style (typicalHeading in src/document/typicals.ts), copied with M5's subtitle; it fits on one line at 9.96 pt and is accurate. Optional: HALO also detects THC, sound and keywords, so "Multi-Sensor (Vape, Air Quality, Sound)" would describe it better. Non-blocking.

Checked and fine:
- **Terminals:** OUT, IN, then GROUND, +5VDC OUT, INPUT (B), INPUT (A), RELAY (B), RELAY (A), RS-485 (B), RS-485 (A), named and ordered as printed (IG p.31). None wired, as note 4 says, so polarity and relay sets are not in play.
- **Wiring diagram:** matches the N1 layout piece for piece: label box VS-yy-zz with the yy/zz legend, "To PoE Switch (By Others)", A1 tick, dashed Junction Box, Telecom Outlet with jack, plug, "CAT6 Patch Cord" tick, plug at the device.
- **Cable:** one A1 home run with label box and home words (cable-codes.md, "CAT6 is always A1").
- **Drawing:** no words overlap; nothing crosses a word or device box; the one keyed part (1) appears in both views. The sensor is not an operable part, so ADA reach does not apply.
- **Facts in the notes:** 8'-0" AFF, 12 ft vape radius, vent and fan spacing (IG p.21); 3 to 19 mm ceiling written 1/8" to 3/4" and the 3/4" hole, anchors in pattern A or B (IG p.26); IN jack, green LED after 10 to 15 s, counterclockwise lock, security screw (IG p.26); OUT supplies 802.3af PoE (IG p.18); PoE Class 3, 11 W (DS p.2); 500 mA relay (IG p.32); back box (DS p.3).
- **Words:** no typos; active voice; follows writing-rules.md.

VERDICT: PASS
