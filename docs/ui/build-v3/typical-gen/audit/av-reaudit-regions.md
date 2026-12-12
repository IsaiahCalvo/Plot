# Re-audit: V1–V10 region by region

Global items R1–R6 are explained in [av-reaudit.md](av-reaudit.md). Pairs are in [av-reaudit/](av-reaudit/). Each region was read on the whole typical at 300 dpi, so a region's list also covers that typical's key, notes and wiring where the review crop does not reach.

## v1-sections: FAIL (4)
1. R5: leaders cross. In the lay-in view the "Speaker Terminal Strip" leader crosses the "Cable Connector" leader and passes through its arrowhead. In the gypsum view both leaders cut across the can and the speaker cone. `v1-leaders-cross.png`.
2. Gypsum view: the "Ceiling Framing (by others)" arrowhead stops about 0.1 in short of the framing member and points at empty space.
3. Both views: two dashed verticals run from the slab to the can's edges with no label. If they are support wires, name them. If they are hidden lines, they should not be there.
4. Note 3, "Support the back can from structure, independent of the ceiling", contradicts the gypsum view, where the rails sit on the ceiling framing (part of the ceiling). The lay-in view draws no support from structure at all, even though the RE84 has attachment tabs for exactly this (Bogen NQ guide). Draw the support to structure, or change the note.

## v1-wiring: FAIL (4)
1. R1: a hop inside each of the three back cans.
2. R6: splice dot plus pigtail, while note 2 says to loop on the terminals.
3. R2: each speaker sits inside a dashed "Back Can". Schneider's dashed box is a Junction Box, with the device outside it.
4. The last cable ("To Next Speaker") has no label box. The other speaker-to-speaker cables do.

## v1-transformer: FAIL (3)
1. **Wrong screw count.** Plot draws 10 screws (COM and nine taps). The only Bogen picture of the BR strip (S86/S810 spec sheet, Rear View, "Screw Terminal Strip - (BR suffix)") shows 8. `v1-strip-count.png`.
2. The screw names ("70V 4W, 25V 1/2W", and so on) come from the T725 lead-color table, not from anything printed on the strip. The fix log admits the strip's printing is illegible. Under the protocol these names are still unverified.
3. The primary's leads stop below the terminal text and never reach the COM screw or the tap screw, so the coil is not shown wired to the strip.

## v2-elevation: FAIL (5) (whole V2)
1. R3 / R4: an unhatched wall drawn floor to ceiling, with "Wall" rotated inside it.
2. Wiring, R1: hop inside the box.
3. Wiring, R2: the wall baffle is drawn inside a dashed "Single Gang Box". The baffle mounts on the box face (as the elevation itself shows), not inside it. `v2-baffle-in-box.png`.
4. Wiring, R6: splice and pigtail against note 2 ("Loop ... on the speaker's terminals").
5. The WBS8T725BR is given the same 10-screw T725 strip as V1, with no source for this product.

## v3-elevations: FAIL (1)
1. R4: the interior wall is two plain lines with "Wall" inside. The exterior view is right: hatched "Exterior Wall", wet-location conduit, TCSPT1 named.

## v3-wiring: FAIL (3)
1. R1: a hop between the in and out conductors.
2. R2: the horn sits inside a dashed "4" Square Box". In M3 the horn/strobe hangs below the junction box.
3. The two splice dots sit 0.1 in apart, with "Red" and "Black" crowded between them. Spread them as Schneider spaces his.

## v4-elevation: FAIL (3)
1. Key 1 reads "Siren, 24 VDC (by others)", with no maker or model. Every Schneider key item names both ("Wheelock, ELHSW, Wall Mounted Horn Strobe"). It also leaves the siren's current unknown (see v4-wiring 6). `v4-key-no-maker.png`.
2. R4: the wall is not hatched. M3, the detail this view copies, hatches it and writes "Wall" in italic below it. `g4-wall-not-hatched.png`.
3. R3: the siren is drawn about 0.13 in tall on a 9 ft wall. M3 draws the device large and puts the height in the note, which V4 already copies.

## v4-wiring: FAIL (6)
1. R1: the + to COM jumper hops over the N.O. lead.
2. R2: the siren sits inside a dashed "4" Square Box".
3. U3 enters the rack's dashed box with no code tick. Its only tick is at the siren end, while every other Plot cable has a tick inside each box it enters.
4. The UTI1 caption runs four lines and carries instructions ("AUX CONTACT; 24 VDC on PAGE & MUSIC + and −"). Schneider captions a module by name and model ("Multi-Purpose Timer Module (Altronix 6062)").
5. One siren is drawn, with no loop-out. V10 says "To Sirens (Type V4)" and note 3 says "1 A total". The way to add a second siren is not shown (compare V1's "To Next Speaker").
6. **Head-end use not in Bogen's documents** (see av-reaudit.md). The circuit is within the contact rating (2 A @ 30 VDC) and the supply (1 A), but Bogen describes the + and − only for amplified speakers. With no siren model the 1 A budget cannot be checked. "Sound while a page is active" puts a siren over every voice page. State a siren model and its current, and an AUX event (for example tone or override) that does not mask pages, or get Isaiah's sign-off.

## v5-elevation: FAIL (4) (whole V5)
1. R3: the "Double Gang Box", "Telecom Outlet" and "CAT6 Patch Cord" arrowheads all land on one spot about 0.05 in across. None of them can be read.
2. R4: the wall is two plain lines. N2 draws a narrow gray wall.
3. Wiring: the dashed box is labeled "Double Gang Box". Schneider labels it "Junction Box" (N1 and N2, both views).
4. The NFPA check uses one constant lens span (4.8 in, `NFPA_STROBE`) for every strobe, not the lens of the product in the key (Algo 8128). The check is right in form. Its input is not the product's.

## v6-elevation: FAIL (2)
1. R3: eight leaders on 1 in of wall; three labels repeated. `g3-elevation-scale.png`.
2. R4: the wall is two plain lines.

## v6-wiring: FAIL (1)
1. Both dashed boxes are labeled "Double Gang Box". Use "Junction Box". Otherwise this matches N1: outlet in the box, patch cord tick, device outside the box.

## v7-sections: FAIL (3)
1. R5: in the gypsum view the "Telecom Outlet" and "CAT6 Patch Cord" leaders cross the can and the speaker.
2. Note 2 ("independent of the ceiling") against rails on the ceiling framing, as in v1-sections 4.
3. Key 1 is "NQ-S1810CT-G3". Bogen's install guide is for the NQ-S1810CT-T1, and the fix cites that guide. Confirm that the G3 model exists and has the same module.

## v8-wiring: FAIL (5) (whole V8)
1. R2: the wall baffle sits inside a dashed "4" Square Box", and the call switch inside a "Single Gang Box".
2. **Call switch terminal names have no source.** "GND CL CH 5V" are not in Bogen's guide, which shows only the speaker module's strip (5V CANH CANL GND NC COM NO). Find the NQ-E7020's own printing. `v8-switch-terminals.png`.
3. U2 has no code tick where it enters the speaker's box.
4. The caption "Call Switch / Termination ON (last switch on the bus)" puts a setting in the caption. Note 2 already says it.
5. Elevation, R3 / R4: the speaker box carries three labels on one point, and the wall is plain.

## v9-wiring: FAIL (4) (whole V9)
1. R1: a hop inside each speaker's back can.
2. The cable out of the volume control has its label box but no U1 tick inside the attenuator's box.
3. R2: the attenuator and the speakers sit inside dashed boxes.
4. Elevation, R3 / R4: the device is about 0.1 in tall, and the wall is plain.

## v10-wiring: FAIL (8)
1. **Port mode is wrong (electrical).** FXS into TRUNK/PAGE PORT in page port mode. Bogen pairs FXS with the STATION PORT, or FXO with a loop start trunk. Page port mode takes a dry contact or dry audio, not loop battery and ring. `v10-switch-modes.png`.
2. **Not Bogen's drawing.** `UTI1_to_MVP130BG` lands the MVP's FXS/FXO cord on PAGE ONLY T/R, not on a jack. Plot cites no Bogen source for its hookup. `v10-mvp-uti1-port.png`.
3. **UTI1 strip.** Plot prints "N.C. COM N.O. [jack] + − T R" as one strip. Bogen's UTI1 has AUX CONTACT with four screws (N.C., COM, N.O., GND STRT), and two separate strips, PAGE & MUSIC and PAGE ONLY, each "T R + −". Plot's order exists on neither strip, the strip names are missing, and so it does not show which output feeds the TPU. `v10-uti1-strip-order.png`.
4. **UTI1 has no power.** The spec sheet says 120 VAC, 0.5 A, with a 3-wire grounding plug, and the manual says "DO NOT use extension cords". Plot draws no cord for the UTI1.
5. **The COM–GND shorting clip** on the TPU is not shown or removed, so the speaker line stays grounded despite note 2. `v10-tpu-com-gnd.png`.
6. R1: two hops (modular cord and U3). `g1-hops.png`.
7. The LAN home run lands on a "Telecom Outlet" inside an equipment rack. Elyon's RCH racks (p.15) land it on a 24-port patch panel, and a rack has no wall outlet. `v10-rack-patch-panel.png`.
8. U4, a jumper inside the rack, carries a field cable code with no label. The MVP's plug-in supply is drawn as a run leaving the rack top like a home run.

## v10-rack: FAIL (2)
1. Only the TPU60B's line cord is drawn. The UTI1 (3-wire plug) and the MVP's plug-in supply also need outlets: three plugs and one duplex receptacle.
2. No patch panel and no ground bar. The wiring sends "To Equipment Ground" and a LAN home run into the rack, and the elevation shows neither landing.

## Count per region

| Region | Defects | Worst |
|---|---|---|
| v1-sections | 4 | leaders cross the can; support contradicts note 3 |
| v1-wiring | 4 | hops; splice drawn, loop written |
| v1-transformer | 3 | 10 screws vs Bogen's 8 |
| v2-elevation | 5 | baffle drawn inside its box |
| v3-elevations | 1 | plain interior wall |
| v3-wiring | 3 | hop |
| v4-elevation | 3 | siren has no maker or model |
| v4-wiring | 6 | head-end use not in Bogen's documents, siren over pages |
| v5-elevation | 4 | three leaders on one point |
| v6-elevation | 2 | eight leaders on 1 in |
| v6-wiring | 1 | box not called Junction Box |
| v7-sections | 3 | leaders cross the can |
| v8-wiring | 5 | call switch terminal names unsourced |
| v9-wiring | 4 | hops |
| v10-wiring | 8 | FXS into page port mode |
| v10-rack | 2 | UTI1 and MVP need outlets |
| **Total** | **58** | **0 PASS** |
