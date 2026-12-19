# Review 2: Door Type A10 (Verkada TD63 as RS-485 reader, strike, REX), plus sibling A9

Checked: render-2.png; a fresh `plot spec render` of a10.json (rv2.svg) shot at 4x in Chromium headless shell and cropped by region (out/r2/); maker p.22 and p.21; verkada.md, verkada-access.md, bosch-ds160.md; cable-codes.md; writing-rules.md; SE-011 SEC-L07 (PDF page 87) at 400 dpi; A9 (supply/a9.png).

## Review 1 items

1. Lock voltage note: fixed ("Lock Power" note).
2. Partial terminal block: fixed. All 12 plug terminals in maker order (NC COM NO NC COM NO IN3 IN2 IN1 GND RS-485 B+ RS-485 A-) on one block, plus the RJ45 jack.
3. Shield note: fixed. It now matches verkada-access.md line 32 ("one end only, near the reader/intercom").
4. Fire alarm wording: fixed.
5. Egress wording: fixed.
6. Red spare wording: fixed. The JB band shows the Red tail ending in the box, which matches the note.
7. Run-on notes: mostly fixed in A10 (one line per cable, one per controller). See item 1 below for the remaining problem. Not fixed in A9 (item 4).
8. Crossing conduit leaders: fixed. Each side has one leader, and nothing crosses.
9. "A10Layout": fixed. The Chromium render shows "Door Type A10 Layout and Wiring" with the space.

Still correct: L1 landings match p.22 (A to White, B to Green, GND to Black, controller + not used). L4 Red goes to NO and + on the strike, and Black goes to COM and −, which is the wet fail-secure landing (verkada-access.md line 15). REX C+NO with DIP 1, 3, 7 matches what Verkada expects (an NO REX). L3 C+NC is closed loop to DPI. Cables: A1 CAT 6; L1 has 4 conductors, L2 4, L3 2, L4 2. Every home run has a label box and home words. The intercom top sits at about 47.95 in, inside the 48 in ADA limit. No words overlap and no wire crosses a box.

## Findings

1. **A10 Notes, L2 termination line (wrap, repeated words).** "L2: White REX1, Green GND (REX1), Red 12V+ (AUX; AC12: 12V Out +), Black 12V- (AUX; AC12: 12V Out -)." wraps so that "-)." sits alone on the second line. It also repeats what the two "Motion Sensor Power" notes say. It should read: "L2: White REX1, Green GND (REX1). Red and Black power the sensor (see Motion Sensor Power)." Source: writing-rules.md §2 ("cut every word that does no work"); render, notes region.

2. **A10 Notes, minus signs (consistency).** A10 prints an ASCII hyphen for minus ("Black - on the reader port", "12V-", "Out + and -"). A9 prints a true minus (−). "Black - on" also reads like a dash. It should use "−" throughout, as A9 does, and say "Black on −". Source: A9 render; writing-rules.md §4.

3. **A10 Notes, Motion Sensor Power on an AC12 (dropped consequence).** A9 says what happens on plain 802.3af PoE: "With no power, the sensor reads as motion all the time, so REX1 stays on and the REX stops working." A10 dropped that sentence. Without it, the installer gets no reason for the PoE+ rule. It should put the answer first: "On plain 802.3af PoE the AC12's 12V Out is off, so the motion sensor has no power and REX1 reads open all the time. Power the AC12 from PoE+ (802.3at), PoE++ or a 12 VDC supply (AC12 guide p.5)." It should also name the guide ("AC12 guide p.5", not "guide p.5"). Source: bosch-ds160.md line 25 (switch 3 ON: C-NO closes with no power); writing-rules.md §3.

4. **A9 Notes (still the run-ons review 1 fixed in A10).** A9 still has (a) a broken Ingress sentence: "Valid card read on the intercom's built-in reader, or someone answering the call ... and unlocking the door, energizes the controller's door relay ..."; (b) one "Verkada Controller Terminations" paragraph that holds L1 to L4; (c) one "Motion Sensor Power" paragraph covering AC42/AC62, AC12 and the PoE limit; (d) "Intercom Reader Wiring" and the Red spare in one paragraph. It should get the same split as A10: one line per cable, one per controller model, and an active Ingress sentence ("Read a card on the intercom's built-in reader, or answer the call in Command or the Verkada app. The controller's door relay then releases the strike."). Source: writing-rules.md §1 and §3; A10 notes as the model.

5. **A9 versus A10, intercom setup words (consistency).** A9 says "Set the intercom's door mode to Paired to a Verkada door". A10 says "Set the intercom as an external badge reader on this door". The same wiring needs the same words. Use the maker's term from the guide heading, "external badge reader". Source: TD63 install guide p.22, "Option 2: Connect as an external badge reader".

6. **A10 Notes, Lock Power rating (AC62 only).** The note gives the wet relay rating for the AC62 only (1 A at 12 V, 0.5 A at 24 V), but the typical says AC12, AC42 or AC62. The facts file has no wet rating for the AC42 or AC12, and does not show that the AC12 has the same 12/None/24 switch. Either add the AC42 and AC12 ratings from their guides, or say "Check the strike's current against your controller's wet relay rating (AC62: 1 A at 12 V, 0.5 A at 24 V)." Source: verkada-access.md lines 14, 57–59.

7. **A10 Wiring, Video Intercom box (minor fidelity).** The two relay sets print as a bare "NC COM NO NC COM NO" with no Relay 1 / Relay 2 group mark. The datasheet groups them under "Relay 1" and "Relay 2". Optional: a small group caption, or a gap between the sets the way the REX box splits its blocks. Source: TD63 datasheet p.4; verkada.md lines 22–30.

8. **Isaiah: notes length.** SE-011 G1 has three operation lines. A10 now has 18 paragraphs. They are correct and needed for a Verkada door, but the block is much longer than the reference. One sentence for Isaiah: "I recommend keeping the long Verkada notes on the typical, since the installer needs the controller settings." (Non-blocking.)

9. **Isaiah: REX parallel to the strike.** verkada-access.md line 18 says "For safety, wire the REX in parallel with a strike." A10 and A9 wire the REX to REX1 only, the way G1 does, with mechanical free egress. One sentence for Isaiah: "I recommend leaving the REX on REX1 only, because the lever gives free egress on its own." (Non-blocking.)

VERDICT: FIX
