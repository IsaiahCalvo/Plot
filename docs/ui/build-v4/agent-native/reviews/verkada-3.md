# Review 3: Door Type A10 (Verkada TD63 as RS-485 reader, strike, REX), plus sibling A9

What I checked: I re-rendered a10.json at HEAD 1e84b05 (rv3.svg and rv3.png). I exported and rendered the shipped preset "Library lib-door-a9" (a9.json, a9v3.svg and a9v3.png). I took 3x Chromium headless-shell screenshots of both and cropped them by region (out/r3/). I also read maker p.22, the AC12 datasheet p.4 power table, verkada.md, verkada-access.md, bosch-ds160.md, cable-codes.md, writing-rules.md, SE-011 SEC-L07 G1 (r2/g1.png, PDF p.87), and the preset source door-verkada-intercom.ts.

## Items from review 2

1. L2 line: fixed. It now reads "L2: White REX1, Green GND (REX1). Red and Black power the sensor (see Motion Sensor Power)."
2. Minus signs: fixed. Every minus in the notes is "−" ("Black on −", "12V−", "Out + and −").
3. AC12 consequence on 802.3af: fixed. The answer comes first and names the AC12. Checked against AC12 datasheet p.4: on plain PoE, "DC power out: No" and the wet lock gets 500 mA at 12 V or 250 mA at 24 V.
4. A9 run-on notes: fixed. A9 now uses the same note set as A10, one line per cable and one per controller, and the active Ingress sentence.
5. A9 and A10 setup words: fixed. Both say "external badge reader".
6. Wet relay rating: fixed. It covers the AC12, AC42 and AC62, and matches verkada-access.md lines 15–18.
7. Relay groups: fixed. "Relay 1" and "Relay 2" captions sit under the two NC COM NO sets.
8 and 9. These are still Isaiah-only and non-blocking (see items 7 and 8 below).

Still correct: the L1 landings match maker p.22 (White A to RS-485 A-, Green B to RS-485 B+, Black − to GND, controller + not used, Red spare). The 12 terminals are in datasheet order. The A1 RJ45 is right. REX Red goes to (+), Black to (−), White to Relay 1 NO and Green to Relay 1 C. DIP 1, 3, 7 matches bosch-ds160.md. L3 runs C and NC to DPI. L4 is a wet fail-secure landing (Red NO, Black COM, verkada-access.md line 20). Cables: A1 is CAT 6. L1 has 4 conductors, L2 has 4, L3 has 2 and L4 has 2. Every home run has a label box and home words. The intercom top is at about 47.95 in, inside ADA reach (A9 is at 48.0 in). Nothing crosses in the elevation. No words overlap. Chromium draws both titles with the space. The elevation matches G1 (reader drawn as a tag, dashed JB on the entry side, one conduit leader per side).

## Findings

1. **A10 and A9 Notes, Red spare line (unclear place).** "cut back L1 Red and tape it in the junction box, at both ends." "In the junction box" and "at both ends" name different places. The JB band shows one Red tail ending inside the box. Write: "The intercom runs on PoE, so L1 Red is spare. Cut it back and tape it in the junction box." If it also needs taping at the controller, say "at the controller and in the junction box." Source: writing-rules.md §2; rv3 JB band (Red tail).

2. **A10 and A9 Notes, L1 line (awkward word order).** "Black on − of the reader port" reads badly. Write: "L1: White A, Green B, Black −, all on the reader port. Red is spare." This matches the style of the L3 and L4 lines. Source: writing-rules.md §4.

3. **A10 and A9 Notes, intercom setup (word order).** "Set the intercom up as an external badge reader" should be "Set up the intercom as an external badge reader on this door". Source: writing-rules.md §4.

4. **A10 and A9 Notes, Wet Relay Rating (a clause that does no work).** "an AC12 on plain 802.3af PoE gives 500 mA or 250 mA" covers a setup that a later note rules out, because the motion sensor gets no power on plain 802.3af. That clause also leaves out "at 12 V / at 24 V". Cut the clause: "Wet Relay Rating: AC12 and AC42 give 700 mA at 12 V or 350 mA at 24 V. AC62 gives 1 A at 12 V or 0.5 A at 24 V. Check the strike's current against your controller." Source: writing-rules.md §2; AC12 datasheet p.4.

5. **A10 and A9 Notes, AC12 PoE citation (does not match the facts file).** The note cites "AC12 guide p.5". verkada-access.md line 16 gives the source as the AC12 datasheet p.2 and its power table on p.4, and I confirmed that table. The AC12 install guide is not in the downloaded set, so I could not check p.5. Either cite "AC12 datasheet p.4", or add the guide page to the facts file. Source: verkada-access.md line 16; AC12 datasheet p.4.

6. **A9 Notes, Video Intercom line (does not match A10).** A9 ends with a fragment: "Flush on a double-gang back box, or on the surface box included with it." A10 says "Mount it flush on a double-gang back box, or on the surface box that ships with it (install guide pp.9-16)." Give A9 the same sentence and cite TD53 pages. A9 also says "Top of the intercom no higher than 48"" where A10 says "Keep the top of the intercom no higher than 48"". Use A10's wording. Source: writing-rules.md §1; the A10 note.

7. **Isaiah: notes length (non-blocking).** G1 has 3 operation lines. A10 has 19 paragraphs. "I recommend keeping the long Verkada notes, since the installer needs the controller settings."

8. **Isaiah: REX on REX1 only (non-blocking).** verkada-access.md line 23 says "For safety, wire the REX in parallel with a strike." "I recommend leaving the REX on REX1 only, because the lever gives free egress on its own."

9. **Isaiah: where the L1 drain lands (non-blocking).** "Ground the drain at one end only, near the intercom" follows Verkada (verkada-access.md line 37). The TD63 has no drain or shield terminal, though; its only ground is GND (verkada.md line 30). "I recommend the note tell the installer which screw the drain goes on at the intercom end, or ground it at the controller instead."

VERDICT: FIX
