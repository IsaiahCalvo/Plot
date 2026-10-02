# Review 4: Paging V11 (Algo 8301 to Bogen TPU60B)

Independent check. I copied the jobs root to /tmp/claude-0/rv4/jobs and rendered V11 again: the SVG is byte for byte the same as algo3/render.svg. I made a scratch job, copied V10, V11 and V1 from the library into it, and rendered them. The V11 copy renders byte for byte the same as the job's V11, and `check` passes on the scratch job. I rendered V11 at 3x to crop each region and pulled every word's box in headless Chromium.

## Earlier blocking items

- Review 3, item 1 (code V1 clashes with the library's Ceiling Speaker): fixed. The typical is V11; heading "Paging Type V11 Detail: IP Paging Adapter to Paging Amplifier". `library list` shows V1 to V10 unchanged (V1 still "Ceiling Speaker", V10 "Universal Telephone Interface") plus V11 with its own id. Copying V1 from the library still gives "Paging Type V1 Detail: Ceiling Speaker". The jobs-root library file holds one typical (number 11, library version 1) and only A1, U1 and the algo-8301 part.
- Review 3, item 2 (note 5 wording): fixed. "Add up the zone's speaker taps: keep the total at 48 W or less (80% of 60 W)."
- Review 2, item 1 (default cable and label rule): still right. Default cable A1,U1; rule PA-yy-zz; PA-1-01 carries Typical V11 and cable A1,U1. The library entry keeps both, and so does a fresh copy.

## Sizes (pt)

- Title 10.0 pt; device names 6.0 pt; every other word 5.0 pt. Same counts of sizes as V10 (1 / 4 / rest).
- No two words overlap. The only pairs closer than 1.5 pt are the two lines of one label ("To PoE Switch / (By Others)", "Cable Label / yy / zz", the two-line device names, "Field Cables to / above finished ceiling") and side-by-side screw and color labels at 1.47 pt (3 4, 7 8, T R, 70 V COM, Blue Black, Red Black). V10 does the same.

## Region by region

- **Elevation.** Amplifier on the RPK82 kit at top; 8301 flat on the 2U shelf under it, with the open space Bogen asks for (2 in below, TPU p. 5); power strip, ground bar, rack, receptacle at 18 in, 48 in to the shelf top, Finished Floor. Keys 1 to 8 each point at their part. Matches V10 except the device.
- **Key list.** 1 to 8 match `typical show` and the library entry; "(by others)" on 3, 4, 6, 7, 8.
- **Notes.** 1 to 8, numbered as V10. Every fact matches algo.md and bogen.md: relay NO, 30 V 50 mA; PoE 802.3af Class 0, 4 W max; 0 dBm 600 Ω; DIP CC down, P/P middle (AIG); 32 to 104 °F, dry indoor; shorting clip COM to GND. No typos. Plain words.
- **Wiring, 8301.** RJ45 (A1, CAT 6, label PA-yy-zz, "To PoE Switch (By Others)"); LINE OUT 3 4 (Blue, Black) to TEL BAL T R; RELAY OUT 7 8 (Red, Black) to the two unmarked MUSIC MUTE screws. Terminal names and order as Algo prints them.
- **Wiring, TPU60B.** MUSIC MUTE, TEL BAL T R, 70 V, COM, GND with shorting clip; U1 (Red 70 V, Black COM, label ZN-yy-zz, "To Zone Speakers"); Green GND "To Ground Bar"; line cord "To Power Strip". Matches bogen.md (TPU p. 6, p. 8).
- **Crossings.** No wire crosses a wire, box or word. The two in-rack pairs nest. `check`: pass, 0 crossings, 0 overlaps, nothing undrawn.
- **Cables.** A1 = CAT 6 (cable-codes.md). U1 = 16AWG 2C speaker line. Both home runs have a code tag, label box and home words.

## Findings

1. **algo.md still names the old code (non-blocking, docs only).** docs/reference/products/algo.md lines 95 and 96 say "Plot's V1 lands 3 on T and 4 on R" and "V1 lands 7 left, 8 right". V1 is now the library's Ceiling Speaker. It should say V11. Source: `plot library list`; algo.md. This does not touch the typical or the drawing.
2. **Isaiah (non-blocking). Which screw each conductor lands on.** Algo draws 3 to R, 4 to T, 7 to the right MUSIC MUTE screw, 8 to the left. V11 swaps both so no wires cross. Algo says the line out is polarity independent and the relay is a dry contact into unmarked screws, so both work. I recommend keeping V11 as drawn. Source: maker.png; algo.md (UG).
3. **Isaiah (non-blocking). Codes for the two in-rack pairs.** The audio pair and mute pair carry no code, as on V10. U4 (page audio) and U3 (alert contact pair) would fit. I recommend leaving them uncoded to match V10. Source: cable-codes.md; V10.
4. **Advisory (no change here).** The renderer prints "70 V"; Bogen prints "70V". V10 does the same, so fix both or neither. Source: bogen.md (TPU p. 8).

Nothing blocking remains in the typical, its settings, notes, parts list, code or library entry.

VERDICT: PASS
