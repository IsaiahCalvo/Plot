# Review 3: Paging V1 (Algo 8301 to Bogen TPU60B), algo3 rebuild

Independent check. I copied the jobs root to /tmp/claude-0/rv3/jobs_copy and rendered V1 again: the SVG is byte for byte the same as algo3/render.svg. I rendered V10 from the library into a scratch job (/tmp/claude-0/rv3/scratch) as the style reference, rendered V1 at 4x to crop each region, and pulled every word's box from the SVG in headless Chromium to measure gaps. I compared against Algo's "8301 Recommended Wiring for Bogen TPU-35/60/100/250" (maker.png), the 8301 user guide wiring (maker-ug-wiring.png), algo.md, bogen.md, cable-codes.md, writing-rules.md, `typical show`, `device list` and `check`.

## Sizes (pt, on paper; SVG is 7.37 in wide)

- Title 10.0 pt bold; device names under the boxes 6.0 pt; every other word 5.0 pt. Same as V10, size for size.
- Elevation, at the rack's scale (12U rack = 21 in): 8301 is 7.1 in wide by 1.4 in tall, lying flat on the shelf (PS: 7.1 x 4.3 x 1.3 in). It sits 2.2 in under the amplifier (Bogen TPU p. 5 asks for 2 in open below). The 48 in and 18 in dimensions measure right against Finished Floor.
- Tightest gaps between a word and a line that is not its own: "Shorting Clip" to its leader 1.0 pt (attached by design); COM and GND to the shorting clip outline 0.6 and 0.4 pt (V10 is the same); RJ45 to its jack 1.7 pt; "Shorting Clip" to the power strip line 2.3 pt; "Audio Pair" to the mute pair wire about 35 pt. No word overlaps another word.

## Checked and right

- **Terminals.** 8301: RJ45, 3 4 LINE OUT, 7 8 RELAY OUT, in Algo's order. TPU60B: MUSIC MUTE (two unmarked screws, one strip label, as Bogen prints it), TEL BAL T R, then 70 V, COM, GND with the shorting clip. Nothing the typical uses is missing.
- **Landings.** LINE OUT 3, 4 to TEL BAL; RELAY OUT 7, 8 to MUSIC MUTE; 70 V and COM out on U1; GND to the ground bar; line cord to the power strip. The 8301 relay is normally open only, which is what the music mute needs (TPU p. 6). The screw swap against Algo's drawing is noted below.
- **Cables.** A1 is CAT 6 to the RJ45 (cable-codes.md, CAT 6 = A1). U1 is the 16/2 speaker line to the zone. Both have a code tag, a label box (PA-yy-zz, ZN-yy-zz) and home words. The pairs inside the rack carry no code, as on V10.
- **Drawing.** No wire crosses another wire, a device box or a word. The audio and mute pairs nest without crossing. Keys 1 to 8 are all on the elevation. The circuit checker passes (0 crossings, 0 overlaps, nothing undrawn).
- **Settings.** Default cable `A1,U1`, label rule `PA-yy-zz`, and device PA-1-01 carries cable `A1,U1` and Typical V1. The job's A1 row is "Ethernet, Data (CAT 6)", 23AWG 4P; U1 is 16AWG 2C speaker line. The notes print numbered 1 to 8. The parts list matches the keys.
- **Fidelity to V10.** The title, elevation, rack, shelf, kit, power strip, ground bar, receptacle, key list, notes block, label legend, dashed rack frame and amplifier box all match V10. Only the device (8301 in place of UTI1) and its two pairs differ.

## Findings

1. **Typical code: V1 takes the code of the library's V1 "Ceiling Speaker".** The library already has V1 to V10 (`plot library list`: lib-av-v1 is Ceiling Speaker). This typical is V1 only because "Algo Test" had no other typical. spec.json's own title says "Paging Type V11 Detail". If this is saved to the library as V1, `saveTypicalToLibrary` drops every library entry with the same code, and `mergeLibraries` lets the saved V1 hide the built-in Ceiling Speaker. In any job that also uses the Ceiling Speaker, two details would both read "Type V1". It should be V11, the next free V number: `plot typical code "Algo Test" V1 --family V --number 11`, then re-render (heading "Paging Type V11 Detail: IP Paging Adapter to Paging Amplifier"). Do this before `save-to-library`. Source: `plot library list`; src/document/typicals-library.ts (saveTypicalToLibrary, mergeLibraries); spec.json title.

2. **Notes, note 5: unclear wording (non-blocking).** "Keep the zone's speaker taps at 48 W or less (80% of 60 W)." can be read as "each tap at 48 W or less". It should say the total: "Add up the zone's speaker taps: keep the total at 48 W or less (80% of 60 W)." Source: writing-rules.md (state facts plainly; the answer first).

3. **Isaiah (non-blocking). Which screw each conductor lands on.** Algo's drawing lands 3 on TEL BAL R, 4 on T, 7 on the right MUSIC MUTE screw and 8 on the left. V1 lands 3 on T, 4 on R, 7 left, 8 right so no wires cross. Algo's guide says the line out is polarity independent, and the mute is a dry contact into two unmarked screws, so either works. algo.md and note 1 now say this. I recommend keeping V1 as drawn. Source: maker.png; algo.md (UG).

4. **Isaiah (non-blocking). Codes for the two in-rack pairs.** The audio pair and the mute pair print no code, as V10 does. The table has U4 "Page audio (tip, ring)" and U3 "Alert contact pair (dry contact)", which fit these two pairs. I recommend leaving them uncoded, to match V10, unless EDC wants every in-rack pair on the Cable Schedule. Source: cable-codes.md; V10.

5. **Advisory (no change on V1).** The output terminal prints "70 V"; Bogen prints "70V" (bogen.md, TPU p. 8). V10 prints it the same way, because the renderer adds the space, so fix it for both or neither.

VERDICT: FIX
