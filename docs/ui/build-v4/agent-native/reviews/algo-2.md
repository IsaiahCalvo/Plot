# Review 2: Paging Type V1 (Algo 8301 to Bogen TPU60B), rebuilt

Independent check. I copied the jobs root to /tmp/claude-0/rv2/jobs_copy, re-rendered V1 (the SVG is byte-identical to algo2/render.svg), rendered V10 from the library into a scratch job, and cropped both at 4x to 5x. I compared against Algo's "8301 Recommended Wiring for Bogen TPU-35/60/100/250" (maker.png, cropped at full resolution), the 8301 user guide wiring (maker-ug-wiring.png), algo.md, bogen.md and `plot typical show`.

Scale: the detail is 7.37 in wide (150 px per in in the SVG). Title 10.0 pt, device names 6.0 pt, every other word 5.0 pt. Same as V10, size for size.

## Previous findings: all fixed

1. Label box reads `PA-yy-zz`, matching the legend (yy, zz) and V10's `SIR-yy-zz` / `ZN-yy-zz`. Fixed.
2. MUSIC MUTE screws print nothing (two empty text items); only the strip label `MUSIC MUTE` shows, centred under the two screws, as Bogen prints it. Fixed.
3. "Audio Pair" now sits left of its leader and ends about 11 pt clear of the U1 conductor. Fixed.
4. Notes print numbered 1 to 8, as V10 does. Fixed.
5. The 8301 lies flat on the shelf: 0.297 in by 0.055 in on paper, which at the rack's scale (20.4 in rack) is 7.1 in by 1.3 in, the PS size. It sits on the shelf, about 2.2 in below the amplifier (Bogen asks for 2 in open below). Key 1 leader lands on it, key 4 on the shelf, key 6 on the power strip, as V10. Fixed.
6. Note words: note 5 reads "Keep the zone's speaker taps at 48 W or less (80% of 60 W)."; note 2 wraps after "normally" so "30 V, 50 mA" stays whole; note 8 reads "32 to 104 °F"; note 3 reads "0 dBm, 600 Ω". Fixed.

Also checked and right: terminal names and order (RJ45; 3 4 LINE OUT; 7 8 RELAY OUT; MUSIC MUTE; TEL BAL T R; 70 V COM GND with the shorting clip); A1 is CAT 6 with a code tag, label box and home words; U1 has the same; no wire crosses a box, a word or another wire; every key 1 to 8 is on the elevation; the elevation, key list, wiring frame and words match V10 everywhere except the device itself.

## New findings

1. **Typical fields (Schedule, not the picture): default cable is `TBD` and the cable label rule is empty.** `plot typical show` gives `"defaultCable": "TBD"`, `"cableLabelRule": ""`, and the device PA-1-01 lists cable `TBD`. V10 has `"U1,U3"` and `"ZN-yy-zz"`. It should be default cable `A1,U1` (the two home runs this drawing codes) and label rule `PA-yy-zz` (the drawing's own label box). Source: V10; the V1 drawing; cable-codes.md (CAT 6 = A1).

2. **Isaiah (non-blocking). Wiring, which screw each conductor lands on.** Algo's drawing lands 8301 terminal 3 on TEL BAL R and 4 on T, and lands 7 on the right MUSIC MUTE screw and 8 on the left (nested loops). V1 lands 3 on T, 4 on R, 7 on the left screw, 8 on the right. Algo's user guide says the line out pair is polarity independent, and the relay is a dry contact into two unmarked screws, so it works either way and note 1 already says so. I recommend keeping V1 as drawn (no crossed wires), and correcting the AIG row in algo.md to say what Algo draws. Source: maker.png; algo.md (UG: "polarity independent").

3. **Advisory. Note 3's menu path.** "Basic Settings, Features" is not in algo.md, which only names the setting "Line Out Analog Output Level". Add the path and its source to algo.md, or drop it from the note. Source: algo.md.

VERDICT: FIX
