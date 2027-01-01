# AV typicals: fixes for re-audit 2 (44 defects)

Date 2026-10-01. Input: [av-reaudit-2.md](av-reaudit-2.md), [av-reaudit-2-regions.md](av-reaudit-2-regions.md). Renders rebuilt with `scripts/typical-gen/review.mjs` (REVIEW_ONLY=av) and compared by eye with SE-011 page 95 (N1, N2) and page 89 (M3), Edwards 5530M sheet P/N 3100006 Figures 1, 4 and 6, and Bogen's MVP130BG guide and drawings.

## Global defects

| Defect | Change |
|---|---|
| W1 wall construction | New `av-wall-n2.ts` holds N2's construction lifted from the PDF (`scenes/rc-n2.ts`): 0.0625 in gray wall; the finished-ceiling board runs over the wall and caps it; the box goes through the wall (0.1184 x 0.4375 in) with its back in the cavity; the 3/4" conduit stands in the cavity on the box top and stops 0.167 in under the ceiling with N2's wavy break; the cable comes over the ceiling (N2's curve) and down the conduit. `av-wall.ts` draws V2, V3 interior, V5, V6, V8, V9 this way. The wall is broken where each box passes through it. Surface views (V3 exterior, V4) use N2's hatched "Concrete Surface Wall Mounted" view (`av-wall-surface.ts`): hatched 0.0625 in wall, no ceiling, "Wall" up its foot. |
| W2 outlet and patch cord | The Telecom Outlet is N2's rectangle in the box (0.0546 x 0.1211 in) and the patch cord is N2's curve from the outlet out to the device's back, with "Telecom Outlet" (arrow) and "CAT6 Patch Cord" (tap) on N2's leaders. V5, V6 (both boxes), V8. |
| W3 device size and bubble | Sections are no longer to scale: each device is drawn N2's size (largest side 0.58 in, at most 0.12 in per inch), devices stacked from N2's first position (1.09 in under the ceiling), the wall 1.16 in past the last one. The key bubble sits inside the device, clear of its lines (`av-wall-art.ts`): strobe on the back plate under the lens, horn and siren on the driver or signal box. |
| W4 crossing in the fan | Reversed to Schneider's rule. A device whose line loops in and out on its screws, or whose leads splice, now opens its cables inside its dashed box (`av-wiring-route.ts`): a small fork, each conductor square (down, across, down), levels chosen so the one unavoidable crossing is plain, on straight runs, inside the box (M3). Below the box every conductor drops straight onto its screw. V1, V2, V3, V9 (and V8, V10 have no loop). The test now fails any crossing outside a dashed box. |

## Region by region

**v1-sections** (3). 1: gypsum framing hanger wires go through the channel web (outer side), and the "Speaker Terminal Strip" callout is in the lay-in view only; in the gypsum view the rails and framing lie between any word column and the strip, so no leader can reach it without crossing (see open questions). No leader crosses framing, rails or hanger. 2: bubble 5 sits beside its support wire on a short leader. 3: "16/2 Speaker Cable thru J-hooks" is in the left column on a leader with a tap on the cable, as N1.

**v1-wiring** (2). 1: W4. 2: the dashed box is the speaker's **Back Can**, the can the sections show the cable entering through its Cable Connector to the terminal strip; it is labelled "Back Can" (`av-wiring-ends.ts`: the dashed box takes the name of what the sections show: "Junction Box" for a wall box, "Back Can", "Signal Box"). Same for V9's V1 speakers.

**v2-elevation** (2). W1 and W4 as above.

**v3-elevations** (3). 1: W1. 2: the exterior Weatherproof Box is gone; the TCSPT1 terminal cover is drawn on the horn's back against the wall and the conduit leaves it, matching note 2. 3: the conduit runs from the cover through the wall into the building and ends in N2's break.

**v3-wiring** (1). W4.

**v4-elevation** (3). 1: Edwards Figure 1: signal box screwed flat on the wall, horn on top of it, no recessed box. 2: two raceways into the 1/2" knockouts in the signal box bottom, one "18/2 Cable", one "120 VAC Power and Earth Ground". 3: N2's thin hatched wall, box and conduits on the room face.

**v4-wiring** (5). 1: citation fixed to **Figure 6, method 2** in `av-alerts.ts`, the review text and av-fixes-2.md (marked as a correction). 2: the 120 VAC (Black, White, Green) comes into the siren's **Signal Box** and is spliced there to the two BLACK leads and the GRN/YEL earth-ground lead, as Edwards' Wiring step 2 and Figure 4 say (Edwards splices power inside the signal box, tie-wrapped apart from the signal leads; note 3 says so). It is a separate run in its own raceway, not a separate box. 3: the N–GND jumper still crosses the +VS wire on the board (open question). 4: note 2 sets the tone trigger to **Tone Follow Contact (feature code 21)** (UTI1 manual, Tones and Feature Codes; default 23 is a 3 s burst). 5: the AUX relay is wired up to its N.C., COM and N.O. screws in the lanes between the names; "AUX CONTACT" now sits under the relay.

**v5-elevation**, **v6-elevation** (3 each). W1, W2, W3.

**v7-sections** (3). 1: hangers through the web, so the outlet and patch-cord leaders cross nothing. 2: bubble 5 beside its wire. 3: cable words on a leader with a tap.

**v8-wiring** (3). W1, W2 (speaker box outlet and patch cord), W3 (call switch drawn 0.50 in tall, bubble inside it).

**v9-wiring** (5). 1: W1. 2: W3 (attenuator 0.54 in, bubble inside). 3: every conductor in the attenuator's box carries its color (Red, Black, Black, Red) on its run to the splice. 4: W4. 5: Back Can (as v1-wiring 2).

**v10-wiring** (6). 1 and 2: V10 now draws the arrangement Bogen documents in `mvp130.pdf`, "Bogen paging example using FXS Pass Through feature" (page 3, Figure 1; page 6, step 3: FXS Loop Start and Pass Through; page 10, step 7: Auto Call to the other MultiVOIP; page 12, steps 9 and 10: the cords). Source rack: the telephone system's trunk or page port into the UTI1's TRUNK/PAGE PORT jack (UTI1 manual, Telephone System Connections, pages 7 to 9); UTI1 PAGE ONLY T and R onto the source MVP130BG's FXS/FXO cord, Blue on T and Green on R (Bogen's "UTI1 to MVP130BG"). Far-end rack: the other MVP130BG's FXS/FXO cord, Blue and Green, onto the TPU60B's TEL T and R (Bogen's "Typical Amplifier Wiring from MVP130BG"). "SIP Phone System" and "SIP Paging Interface" are gone (no Bogen document shows them); the MVP130BG is named "VoIP Gateway" (key text "Bogen, VoIP Gateway, MVP130BG"). The UTI1's tone now goes out on PAGE ONLY with the pages. Note 2 gives the MVP130BG settings. 3: TONES: Red on TN, Black on C. 4: AUX relay wired to its screws (as v4-wiring 5). 5: the clip is named "Shorting Clip" on its own leader; note 4 decides it: leave it in place, the 70 V line is grounded (Bogen's factory state). 6: both MVP130BGs show POWER, ETHERNET, COMMAND and FXS/FXO. The PAGE ONLY cord crosses the source MVP130BG's LAN cable once, plainly, inside the source rack: with Bogen's jack order (ETHERNET left of FXS/FXO) no route avoids it.

**v10-rack** (2). 1: small equipment is keyed from a column of bubbles left of the rack (the last unit on a shelf from the right), each on a leader; the amplifier keeps its bubble inside; the receptacle bubble no longer sits on the dimension's extension line. 2: the RPK82 is drawn as its two brackets carrying the TPU60B between the rails, keyed on a leader. There are now two elevations, source end and far end; shared parts keep one key number (`keyAs` for the far-end MVP130BG and rack).

## Other

- `docs/reference/typicals/component-primer.md`: the siren section describes the Edwards 5530M-24N5 as wired, and the head-end section describes the current V10 (MVP130BG pair, UTI1 at the source end, TPU60B at the far end, clip left in place). U4 is gone from the cable list.
- False citations removed: "Edwards Figure 5, method 1" (code comments, review text, av-fixes-2.md marked corrected); "gray board dying into the wall face (N2)" (av-fixes-2.md marked corrected; the walls now copy N2). The earlier crossing rule and the "UTI1 to MVP130BG is not the path" reading in av-fixes-2.md are marked superseded.
- Shared files touched, minimal: none of `wiring.ts`, `detail.ts`, `collisions.ts`. All changes are in AV files (`av-*.ts`, `presets/av-*.ts`), the AV test and the AV review list.
- A1 for CAT6 is unchanged, awaiting Isaiah's ruling.

## Open questions for Isaiah

1. **V4 jumper crossing.** Edwards' input board reads IN4, N, +VS, GND; Figure 6 jumpers N to GND and lands the contact on IN4 and +VS. With every wire coming from above, the N–GND jumper must cross the +VS wire at the board (Edwards draws a hop there). It is drawn as a plain crossing. Accept, or draw it another way?
2. **V4 power box.** Edwards splices the 120 VAC inside the siren's own signal box, so Plot shows no separate power junction box. The auditor asked for one. Keep Edwards' way?
3. **V10 two racks.** Bogen documents the MVP130BG only as a site-to-site pair, so V10 now shows a source rack (UTI1 + MVP130BG) and a far-end rack (MVP130BG + TPU60B). If the job has the phone system and the amplifier in one room, a pair makes no sense and a different product is needed. Which is the case?
4. **V10 shorting clip.** Note 4 keeps Bogen's factory clip (grounded 70 V line). Confirm, or should the line float?
5. **V1 gypsum view.** "Speaker Terminal Strip" is named only in the lay-in view, because in the gypsum view the rails and framing sit between any word column and the strip. OK?
6. **Wall sections not to scale.** They now copy N2's paper sizes rather than a true scale, with heights in the notes. OK?
