# Re-audit 2: V1–V10 region by region

Global items W1–W4 and the V10 and V4 rulings are in [av-reaudit-2.md](av-reaudit-2.md). Pairs are in [av-reaudit-2/](av-reaudit-2/), Plot on the left. Each region was read on the whole typical at 300 dpi.

## Were the 58 defects from av-reaudit fixed?

| Earlier region (count) | Fixed | Still open |
|---|---|---|
| v1-sections (4) | framing arrow, support wires keyed, note 3 matches drawing, lay-in leaders | gypsum "Speaker Terminal Strip" leader now crosses the framing (v1-sections 1) |
| v1-wiring (4) | no hop, loop on screws, device below box, last cable labeled | crossing moved into the fan (W4) |
| v1-transformer (3) | all: two screws shown, names from Bogen's BR A&E text, coil wired | none |
| v2-elevation (5) | hop, baffle below box, loop, sourced strip | wall form (W1) |
| v3-elevations (1) | gray wall drawn | wall form (W1) |
| v3-wiring (3) | all | crossing in fan (W4) |
| v4-elevation (3) | maker/model, hatched wall, larger siren | wall form (W1); siren mounting new (v4-elevation 1) |
| v4-wiring (6) | hop, box, rack tick, caption, one-siren note, documented events | figure cited wrong; tone type; 120 VAC (v4-wiring) |
| v5-elevation (4) | leaders spaced, "Junction Box", per-product lens span (`spanIn` 4.8 on the 8128) | wall (W1); outlet/cord not drawn (W2) |
| v6-elevation (2) | leaders spaced | wall (W1) |
| v6-wiring (1) | yes | none |
| v7-sections (3) | note, model T1 (Bogen guide 740-00156D confirms) | leaders now cross the hanger wire (v7-sections 1) |
| v8-wiring (5) | all five (E7020 manual: "GND, CL, CH, 5V") | elevation W1–W3 |
| v9-wiring (4) | hops, tag, boxes | elevation still 0.3 in device (W3) |
| v10-wiring (8) | strip names, UTI1 cord, clip drawn, no hops, patch panel, U4 gone; port mode replaced by Bogen's MVP→TPU link | head-end function (v10-wiring 1–2), clip decision (5) |
| v10-rack (2) | power strip, patch panel, ground bar | none (new items below) |

Fix-log claims that are false: "Edwards Figure 5, method 1" (it is Figure 6, method 2); "gray board dying into the wall face (N2)" (N2's board caps the wall).

## v1-sections: FAIL (3)
1. Gypsum view: the "Speaker Terminal Strip" leader runs through the left ceiling-framing member to reach the strip. Leave the column above the framing or end the leader from above. `v1-v7-leaders.png`.
2. Both views: the support wire runs straight through bubble 5. Put the bubble beside the wire on a short leader, as Schneider keys parts.
3. "16/2 Speaker Cable thru J-hooks" sits under the cable with no leader. N1 puts a leader from the words to the cable.

## v1-wiring: FAIL (2)
1. W4: the in and out conductors cross in the fan just above the 1W and COM screws, in all three speakers.
2. Each speaker hangs below a dashed "Junction Box", but neither section has a box: the cable enters the RE84 through its Cable Connector. Either show and name the box in the sections, or treat the back can's terminal compartment as the enclosure and say so. `v1-junction-box.png`.

## v1-transformer: PASS
Only the two screws in use are drawn (1W, COM). The names follow Bogen's BR text ("labeled for 4, 2, 1, 1/2, 1/4, and 1/8 watt"). The tap lead and COM run to the primary, the secondary to the cone, and the caption reads "Tap: 1 W @ 70 V".

## v2-elevation: FAIL (2) (whole V2)
1. W1: a solid wall band runs above the ceiling, and the single gang box pokes out of the back face. `w1-wall-construction.png`.
2. Wiring, W4: crossing in the fan.

## v3-elevations: FAIL (3)
1. W1: interior wall.
2. Exterior: the conduit lands in a "Weatherproof Box", but note 2 says it lands in the TCSPT1 terminal cover. The TCSPT1 is drawn as a loose block under the horn, joined to nothing. Bogen's TCSPT1 is the horn's own conduit entry, so draw the conduit into it and drop the extra box, or change the note. `v3-tcspt1.png`.
3. Exterior: the conduit's elbow "into the building" stops in blank space past the wall's inside face. Show where it lands inside, or cut it with a break line.

## v3-wiring: FAIL (1)
1. W4: crossing in the fan above screws 1 and 2.

## v4-elevation: FAIL (3)
1. **The siren is not mounted the way Edwards shows it.** Figure 1: the signal box is screwed flat to the wall (#10 x 3" screws), the horn sits on top of the box, and the raceway enters a 1/2" knockout in the box's bottom ("Install wires through a knockout hole in the bottom of the box from a raceway"). Plot draws the flare coming out of a small body that sits on a recessed 4" square box, fed from behind. `v4-siren-mount.png`.
2. **No power raceway.** The 5530M-24N5 needs its own 120 VAC and earth ground, kept apart from the signal leads (Figure 4, Wiring 2a/2c). The section shows only the 18/2 cable. Draw a second raceway into the other knockout.
3. W1: the box and conduit sit inside a thick hatched band. M3 draws a thin hatched wall with both on the cavity side.

## v4-wiring: FAIL (5)
1. **The wiring is Edwards Figure 6 (method 2), not the Figure 5 (method 1) the code and fix log cite.** It works. Fix the citation, or redraw as Figure 5 (IN4–+VS strap, contact on N–GND). `v4-figure5-vs-6.png`.
2. The 120 VAC circuit goes to the siren outside any Junction Box, with no conductors named (Edwards: two black leads plus a green/yellow earth ground). Draw it through its own box, kept apart from U3.
3. W4: the N–GND jumper crosses the +VS lead just above the screws.
4. Note 2 does not set the tone type. The operation line ("while the alert contact closes") is only true with a follow-contact tone ("Tone Follow Contact" or "Slow Whoop Follow Contact", UTI1 manual, Tones). Add it to note 2.
5. The UTI1's AUX blade symbol floats under "AUX CONTACT" and is not connected to the N.C., COM or N.O. screws.

## v5-elevation: FAIL (3) (whole V5)
1. W1. 2. W2: outlet drawn as a tick, patch cord not drawn. 3. W3: the strobe is about 0.3 in under 3 in of bare conduit, and bubble 1 sits on its outline.

## v6-elevation: FAIL (3)
1. W1. 2. W2 (both boxes). `w2-outlet-patch-cord.png`. 3. W3: bubble 2 is drawn over the strobe's plate and lens.

## v6-wiring: PASS
Two N1 chains, each with its own Junction Box: home run, A1 tick, Telecom Outlet, CAT6 Patch Cord, device below. Labels HRN-xx-yy and STB-xx-yy, with one legend.

## v7-sections: FAIL (3)
1. Gypsum view: the "Telecom Outlet" and "CAT6 Patch Cord" leaders cross the left hanger wire. `v1-v7-leaders.png`.
2. Both views: bubble 5 sits on its support wire (as v1-sections 2).
3. "CAT6 Cable thru J-hooks or 3/4" conduit" has no leader (N1 has one).

## v8-wiring: FAIL (3) (whole V8)
1. W1. 2. W2: the speaker box's outlet and patch cord are not drawn. 3. W3: the call switch is about 0.25 in, and bubble 2 covers it.
The wiring itself is right: U2 colors agree at both ends, the E7020 screws read GND CL CH 5V, and the notes copy the E7020 manual.

## v9-wiring: FAIL (5) (whole V9)
1. W1. 2. W3: the volume control is about 0.3 in at the foot of a 4.5 in section, with bubble 1 on it. `w3-scale-bubble.png`.
3. In the attenuator's Junction Box, the six conductors of the two U1 cables carry no color. You cannot read which out conductor goes to GREEN and which to the COM splice. Schneider names every conductor in a fan. `v9-no-colors.png`.
4. W4: the crossing in each speaker's fan.
5. The V1 speakers hang below Junction Boxes that do not exist (as v1-wiring 2).

## v10-wiring: FAIL (6)
1. **Head-end has no defined source.** One MVP130BG labeled "SIP Paging Interface", "To LAN (SIP Phone System)". Bogen's MVP130BG guide documents only a pair of MultiVOIPs on an always-on pass-through link, fed at the source end by a zone output such as UTI1 PAGE ONLY (Bogen's `UTI1_to_MVP130BG`). Bogen also does not call it a "SIP Paging Interface". See the ruling in av-reaudit-2.md. `v10-head-end.png`.
2. **The UTI1 has no audio role.** Its PAGE outputs are not wired, so its tone trigger plays to nothing, and it only repeats the alert contact to the siren. Give it its documented place (phone system → UTI1 → PAGE ONLY → source MVP130BG) or remove it and let the alert contact drive the 5530M directly.
3. TONES: Red lands on C (system ground) and Black on TN (+5 V). Swap them so Red is on TN. `v10-uti1-tpu.png`.
4. The AUX blade floats, not tied to the N.C., COM or N.O. screws (as v4-wiring 5).
5. The shorting clip is drawn in place, while note 3 only says to remove it "for an ungrounded line". It does not say which this design wants. Also "COM–GND Shorting Clip (see Note 3)" is a third caption line under the amplifier's name. Put it on a leader to the clip, and state the decision in the note.
6. The MVP130BG has a COMMAND jack in both Bogen drawings (POWER, ETHERNET, COMMAND, FXS/FXO). Plot leaves it out.

## v10-rack: FAIL (2)
1. Bubbles 1, 3, 5 and 8 are drawn over the equipment outlines (5 on the patch panel ports, 8 on the power strip end). `v10-rack-bubbles.png`.
2. Key 7 (Bogen RPK82 rack kit) has a leader ending in blank space beside the TPU60B, and the kit is not drawn.

## Count per region

| Region | Defects | Worst |
|---|---|---|
| v1-sections | 3 | leader through framing |
| v1-wiring | 2 | Junction Box with no physical box |
| v1-transformer | 0 | PASS |
| v2-elevation | 2 | wall construction (W1) |
| v3-elevations | 3 | conduit into box, note says TCSPT1 |
| v3-wiring | 1 | fan crossing |
| v4-elevation | 3 | siren mounting not Edwards' |
| v4-wiring | 5 | figure cited wrong; tone type unset |
| v5-elevation | 3 | outlet / patch cord not drawn |
| v6-elevation | 3 | outlet / patch cord not drawn |
| v6-wiring | 0 | PASS |
| v7-sections | 3 | leaders cross hanger |
| v8-wiring | 3 | wall section (W1–W3) |
| v9-wiring | 5 | conductors unnamed in box |
| v10-wiring | 6 | head-end has no defined source |
| v10-rack | 2 | bubbles on outlines |
| **Total** | **44** | **2 PASS of 16** |
