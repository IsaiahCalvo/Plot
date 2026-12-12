# Review 1: Door Type A10 (Verkada TD63 as RS-485 reader, strike, REX)

Checked: render.png, plus a 4x Chromium render of rv.svg cropped by region; maker p.22 (and p.21); verkada.md and verkada-access.md; bosch-ds160.md; cable-codes.md; writing-rules.md. The reference is SE-011 SEC-L07, Door Type G1 (card reader, strike, DS160 REX), PDF page 87, rendered at 300 and 400 dpi.

Correct as drawn: the L1 landings match maker p.22 (White to A-, Green to B+, Black to GND; home A, B, -; controller + not used, so Red is a spare). Cables: A1 is CAT 6, L1 has 4 conductors, L2 has 4, L3 has 2, L4 has 2. Every home run has a label box and home words. The REX lands on relay 1 C and NO with DIP 1, 3, 7 ON, which is right for a C and NO landing (bosch-ds160.md), and Verkada expects a normally open REX. The door contact is closed loop to DPI, and Verkada expects DPI to be normally closed. The intercom center sits at 42 3/4 in, so its top is at about 47.95 in, inside ADA reach. Type sizes match SE-011: title 10 pt, notes and labels 5 pt, key and box names 6 pt. The large, mostly empty junction-box band matches G1.

## Findings

1. **Notes, lock wiring (missing step).** L4 lands on the controller's lock relay NO and COM, with Red as source+, so the relay must be wet (the controller powers the strike). No note tells the installer to set that door's lock voltage switch to 12 VDC or 24 VDC to match the strike. Left at `None`, the relay is dry and the strike never gets power. Add a line such as: "Lock Power: set this door's voltage switch to 12 VDC or 24 VDC to match the strike. The AC62 wet relay gives 1 A at 12 V or 0.5 A at 24 V, so check the strike's current." Source: verkada-access.md lines 14–15 (AC42 guide p.16) and line 59 (AC62).

2. **Wiring diagram, Video Intercom box (fidelity and maker order).** The box shows only GND | RS-485 B+ RS-485 A-, split into two blocks. The maker prints one 12-way plug: Relay 1 NC COM NO, Relay 2 NC COM NO, IN3 IN2 IN1 GND, RS-485 B+ RS-485 A- (datasheet p.4; guide p.18 shows IN3 IN2 IN1 GND B A on the same plug). SE-011 G1 draws every terminal of the reader, used or not, and A10 already draws every terminal of the REX. Show the whole block in maker order, with GND on the same block as B+ and A-, and leave the relays and IN1–3 empty. That also lets the drawing show what the note claims: "no relay wire leaves the intercom." Source: TD63 datasheet p.4; SEC-L07 G1 card reader box.

3. **Notes, Reader Cable Shield (conflicts with the facts file).** The note says to land the shield "on the controller's drain screw only (AC12 guide p.25, AC42 guide p.15)". verkada-access.md line 32 (Verkada "Recommended Wires") says "Ground the drain at one end only, ideally near the reader." Check the two cited pages and settle on one answer. If the controller end is right, update the facts file. Either way, keep "one end only" in the note. Source: verkada-access.md line 32.

4. **Notes, Fire Alarm Condition (writing rules: passive voice).** "free egress is kept" is passive. Write: "Fire Alarm Condition: The fail-secure strike stays locked from the entry side. You can still exit freely." Source: writing-rules.md §1.

5. **Notes, Egress (grammar).** "sends request to exit to the controller's REX1 input" is missing words. Write: "The REX motion sensor sends a request-to-exit signal to the controller's REX1 input." Source: writing-rules.md §4 (natural English).

6. **Notes, Intercom Reader Wiring (wording).** "leave L1 Red cut in the box" conflicts with "Red spare" in the terminations note, and "the box" could mean the back box. Write: "The intercom runs on PoE, so cut back L1 Red and tape it in the junction box, at both ends." Source: writing-rules.md §2; the JB band shows the Red tail ending there.

7. **Notes, Verkada Controller Terminations and Motion Sensor Power (structure).** Each is one dense run-on with several ideas. The Motion Sensor Power note covers AC42 and AC62 landings, AC12 landings, the PoE limit and a power choice. Split them into short lines per cable (L1, L2, L3, L4) and per controller model. Source: writing-rules.md §3 (bullets, one idea per paragraph).

8. **Elevation, exit side (lines crossing).** The fanned "3/4” Conduit" leaders to the REX (3) and door contact (1) conduits cross the strike's (4) conduit at about x = 1271 px in the 4x render. SE-011 G1 uses one leader per side with no crossings. Either point one leader at the conduit bundle, or route the strike conduit so the leaders do not cross it. Source: SEC-L07 G1 elevation; visual-check brief ("no wire crosses ... a word"; keep the drawing clean).

9. **Title (minor, depends on the renderer).** "Door Type A10" (Carlito bold) and "Layout and Wiring" (Arial bold) are two text runs, and the second one has a fixed x. Plot's own PNG shows the space, but Chromium, which runs the app, draws "A10Layout" with no gap. Anchor the second run to the end of the first, or put both in one text element with tspans. This likely affects every typical, not just A10. Source: SE-011 title "Door Type G1 Layout and Wiring" has a visible space.

VERDICT: FIX
