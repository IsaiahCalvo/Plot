# Audit: AV / paging typicals, region by region (S1–S5)

Global defects G1–G8 are explained in [av.md](av.md). Here they are listed by code only. S6–S10 are in [av-regions-2.md](av-regions-2.md).

## s1-sections: FAIL

1. **Hard lid support (structure).** Hard-Lid view, right of the can. Plot rests "support rails" on two blocks that sit on the gypsum board, and draws no framing. The key says "across the framing", so the rails should span ceiling framing members, which must be drawn above the board. As drawn, the speaker load bears on the drywall. Draw the framing and set the rails on it. Pair: `av/s1-hardlid-callouts.png`.
2. **Callouts are ambiguous.** Hard-Lid view. Key circle 1 sits on the end of the gypsum line, so the line runs into the circle. The leaders to 1 and 2 run along the gypsum line and the rail's top line, so it is not clear what they point at. Schneider's leaders leave at an angle and end on the part. Pair: `av/s1-hardlid-callouts.png`.
3. G6: "9'-0" AFF" and "Gypsum Board" are extra.
4. Key item 4 reads "Speaker support rails across the framing (hard lid) (by others)". There are two parentheticals, and it has no maker or model, unlike items 1–3. Schneider form: "Support Rails (by others)".
5. G2 / G1: the cable goes into the top of the back can with no connector or box. Schneider's sections show where the cable terminates.

## s1-wiring: FAIL

1. **Splices in free air.** Plot draws P1 as a bus with solder dots between speakers, and each drop leaves from a dot. Bogen's parallel drawing loops the + and − in and out at each speaker's terminals, so there is no splice between speakers. The manifest says this was done to avoid crossing lines. Electrically it is parallel, but it shows splices outside any enclosure, and each speaker gets one cable in and none out. Draw the line in and out on each speaker's strip (COM and the tap), inside the back can (G1). Pair: `av/s1-parallel-bus.png`.
2. The P1 tick is on the drops to speakers 2 and 3, but there is none where the cable reaches speaker 1.
3. G1: no enclosure. G4: notes. G8: P1 code.

## s1-transformer: FAIL

1. **25 V / 70 V is not drawable from this strip (technical).** Bogen's spec sheet gives the taps as "4, 2, 1, 1/2, 1/4, 1/8 @ 25 & 70V". The same watt labels at two line voltages need two sets of primary taps, because Z = V²/P: 1 W is about 5,000 Ω at 70.7 V and about 625 Ω at 25 V. Plot's strip has only COM plus six watt taps, and note 2 says "The same taps serve a 25 V line". Either the BR strip has a 25 V / 70 V choice that Plot leaves out, or the note is wrong. Read the strip on the product (the spec-sheet photo shows about eight screws), draw what is printed, and say "Tap: 1 W @ 70 V". Pair: `av/s1-transformer-strip.png`.
2. **Terminal names are made up.** The manifest admits that "the strip's printed words were not found". Bogen's only T725 drawing (Speaker with Recessed Volume Control) prints the line side as **70 V** and **COM**. Under the protocol, invented terminal words are a defect until they are checked.
3. The coils are drawn with no lines to the terminals. Bogen draws line, primary, secondary, speaker. Minor.

## s2-elevation: FAIL

1. **Dimension.** Plot shows 7'-1 1/4" to the bottom of the baffle. The reference it cites (Elyon RCH p.14, A8, Terrace Speaker Height) dimensions the speaker at **7'-6"** to the mounting line, and Plot's own center is 90 in = 7'-6". Dimension 7'-6" to center (G3). Pair: `av/s2-dimension.png`.
2. G3a: the dimension line runs through the text.
3. G5: there is no wall, and the box is keyed instead of named on a leader.
4. G4: the notes carry layout guidance ("Aim every baffle in a hall the same way; about one every 20 ft (Bogen)"), which belongs on the plan or in the spec.
5. Wiring (full typical): G1. The single-gang box from the key is not in the diagram.

## s3-elevations: FAIL

1. G3: 7'-3 1/2" is to the bottom of the horn, and the line runs through the text. Dimension to center (92 in = 7'-8").
2. G5: no wall. The outdoor view has no wall either, so "Exterior Wall" is only a caption.
3. Outdoor view: the 16/2 cable runs in conduit on an exterior wall with no wet-location rating called out, and nothing shows the conduit fitting landing on the TCSPT1. The note says to land it there.
4. Notes, 25 V values: Plot prints "0.46 W"; Bogen's tap sheet prints **.48**.

## s3-wiring: FAIL

1. **Terminal names.** Plot uses "+" and "−". Bogen's SPT15A drawing prints the horn's two screws as **1** and **2**. Pair: `av/s3-terminals-taps.png`.
2. **Tap shown by watts only (technical, can damage the horn).** "Tap: 7.5 W" fits two selector positions: #4 (7.5 W at 70 V) and #6 (7.5 W at 25 V). Bogen marks #6 with an asterisk at 70 V, which means "must not be used ... may cause damage". Print the position: "Tap: Position 4 (7.5 W @ 70 V)".
3. The box art is a cone speaker with a transformer. The SPT15A is a re-entrant horn with a rotary selector, so draw that.
4. G1: the 4 in square box or weatherproof box is missing.

## s4-wiring: FAIL

1. **The relay and supply are not drawn.** The home label says "To 24 VDC Supply thru Paging Relay", and only the notes say how it is wired. Schneider draws the switching module with its terminals inside the box (SEC-M01 M3: Altronix 6062, TRG GND 12V NO C NC). Draw the relay contact with Bogen's printed words (UTI1 AUX CONTACT: **N.C., COM, N.O.**) and the supply's + and −. Pair: `av/s4-relay-not-drawn.png`.
2. **No source in the system.** The cited drawing, UTI1_to_MVP130BG, wires the UTI1's PAGE ONLY T/R to the MVP130BG. It has no AUX contact wiring and no siren. S10, the head-end, has no UTI1 at all (MVP130BG into TPU60B), so the relay S4 depends on does not exist in the S set.
3. **Height.** Plot puts the siren at 8'-0" to center. Schneider's own rule for local alarm devices (SEC-M01 M3 note) is "18" below finished ceiling, or 7'-0" AFF to center of device", which is 7'-6" under the 9'-0" ceiling drawn. Pair: `av/s4-height-rule.png`.
4. **No Operation block.** Schneider's alerting typicals have one ("Local Alarm Operation / Activation: ..."). S4 has none.
5. G1, G3a, G5, G8 (P3).

## s5-elevation: FAIL

1. **The NFPA 72 check tests the lens center, not the whole lens.** `heights.ts` `adaProblem` compares `aff` (center) with 80–96 in. NFPA 72 requires the whole lens between 80 and 96 in AFF, so a 4.8 in device must have its center between about 82.4 and 93.6 in. 86 in passes, but the rule would accept 80 in. The note's wording "Lens 80 in to 96 in" sits next to a dimension taken to center.
2. No Operation block (as S4.4). The paragraph that says it "does not replace a fire alarm strobe" is a good disclaimer, but it is not in Schneider's form.
3. G2: no telecom outlet, box or patch cord. G3a. G5: no wall; the double-gang box is keyed. Pairs: `av/g2-poe-no-telecom-outlet.png`, `av/g5-wall-view.png`.
