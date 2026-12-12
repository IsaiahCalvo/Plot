# Re-audit: AV / paging typicals V1–V10

Auditor: independent (did not build, fix, or write the first audit). Date 2026-10-01. Method: `PROTOCOL.md`, plus "Rulings for the audits" in `docs/spec/v2/typicals-decisions.md`.

Region-by-region results are in [av-reaudit-regions.md](av-reaudit-regions.md). The check of every earlier defect is in [av-reaudit-verify.md](av-reaudit-verify.md). Crop pairs are in [av-reaudit/](av-reaudit/), Plot on the left.

**Result: 0 of 16 regions PASS, 58 defects.**

## How I looked

- Regenerated all ten typicals whole (title to the bottom of the wiring) from `presets/av-index.ts` at 300 dpi with Playwright (`/opt/pw-browsers/chromium`). The review crops were not used, because they stop above the key lists and notes.
- Schneider: SE-011 rendered at 300 dpi from the PDF, page 81 (door), page 89 (SEC-M01, M1–M4, horn strobes and the Altronix 6062 module), page 95 (SEC-O01, N1 and N2).
- Bogen: the connectivity drawings `UTI1_to_MVP130BG`, `UTI1_PBX_Switch_Settings`, `MVP130BG_to_TPU_Series_and_M-Class_Series_Amplifier`, `UTI312_to_TPU_Amplifiers`, `Speaker_Line_Attenuator`, `Series_Parallel_Speaker_Wiring`; the UTI1 manual and spec sheet; the UTI312 manual and the TPU35B/60B/100B/250 manual (downloaded from bogen.com today); the S86/S810 spec sheet 54-7777-08A; the NQ-S1810CT-T1 install guide. **The MVP130BG manual is not on bogen.com any more** (product page 404); its behavior is taken from Bogen's two MVP130BG drawings only.
- Elyon RCH AV set, pages 14–16.
- Token scan of all 20 PDFs in the Schneider reference folder for U1, U2, U3, U4: no hits. The U codes obey the ruling.

## What is now right (verified, not taken from the fix log)

- Family letter V; titles "Paging Type Vn Detail"; one family word.
- Dimension text beside the line; every height to the device center. Heights: V2 7'-6" (Elyon terrace speaker), V3 7'-8", V4 7'-6" (M3 rule, 18" under a 9'-0" ceiling, measured on the drawing), V5 7'-2", V6 8'-2" and 7'-0", V8 7'-6" and 44", V9 48" (Elyon), V10 48".
- NFPA 72 whole lens: `adaProblem` now tests center ± half the lens span against 80–96 in. V5 (86 in) and V6 (84 in) pass with a 4.8 in span.
- Notes are numbered, short, no citations. Operation blocks on V4–V6.
- PoE pattern on V5, V6, V7: home run, A1 tick, Telecom Outlet in the dashed box, CAT6 Patch Cord, device below and outside the box. This matches SEC-O01 N1.
- V3 horn screws 1 and 2, "Tap: Position 4 (7.5 W @ 70 V)", positions 6 and 7 barred on 70 V.
- V8 speaker CAN block "5V CANH CANL GND" matches the NQ module's printed strip (guide Figure 3, read at 900 dpi).
- V9 attenuator: leads "70V RED", "COM BLACK", "GREEN" and one COM splice (in COM, out COM, BLACK), as Bogen's attenuator drawing.

## The fixer's V4 / V10 head-end change, checked against Bogen

**Siren on the UTI1 (V4).** UTI1 manual p.12: "a dual form contact rated at 2A @ 30V DC" and "+ and − terminals provide 24V DC for powering the amplified speakers. The UTI1 can supply a total of 1A @ 24V DC." Plot jumpers PAGE & MUSIC + to AUX COM, takes N.O. to siren +, and returns siren − to the UTI1 −. As a circuit this works: a dry contact switching the UTI1's own 24 VDC, inside both ratings. But Bogen never documents it: the 24 VDC is described only for amplified speakers, and none of Bogen's drawings drives a siren or strobe from the UTI1 (the manual's AUX examples are strobes on night ring and attenuator bypass, with no wiring shown). The siren has no maker or model, so its current against the 1 A cannot be checked, and with the AUX contact on "pages" the siren sounds over every voice page. See v4-wiring.

**MVP130BG → UTI1 by RJ11 (V10).** Wrong as drawn. Note 1 says "Set the MVP130BG port to FXS and the UTI1 to page port mode", and the cord goes into TRUNK/PAGE PORT. Bogen's switch sheet pairs **FXS with the STATION PORT** (slide switch STATION) and **loop start trunk with an FXO** device on TRUNK/PAGE PORT. Page port mode expects a dry contact or dry audio (manual p.8–9). An FXS port puts loop battery and ring voltage on that input. Bogen's only drawing of this pair (`UTI1_to_MVP130BG`) shows yet another hookup: the FXS/FXO cord lands on PAGE ONLY T and R. So Plot follows neither of Bogen's documents. The fix log's citation ("Bogen's UTI312 to TPU drawing") covers only the TPU side. Pairs: `v10-mvp-uti1-port.png`, `v10-switch-modes.png`.

**UTI1 T/R → TPU60B TEL (V10).** Electrically fine. The UTI1 outputs are "transformer-isolated ... compatible with amplifier inputs"; the TPU TEL input is "600-ohm, dry-loop, balanced". This is how Bogen wires UTI312 zones to TPU TEL (Blue and Green). Two drafting points: the TPU manual names these screws T and R (the drawing prints "TEL" over them, so "TEL TEL" is acceptable), and Plot's UTI1 strip does not say which output (PAGE ONLY) is used. See v10-wiring 3.

**TPU COM / GND (V10).** The fix says "COM floats". It does not. The TPU manual p.8: "The COM and GND terminals ... are connected using a shorting clip", and Bogen's MVP-to-TPU drawing shows the clip. Plot wires GND to equipment ground, draws no clip and gives no instruction to remove it. As drawn, the installer leaves the clip in and grounds the speaker line that note 2 says not to ground. Pair: `v10-tpu-com-gnd.png`.

## New defects that apply to many regions

Each is counted once under every region it affects in av-reaudit-regions.md.

**R1. Wires that hop.** V1, V2, V3 and V9 cross the in and out conductors inside every speaker box with a half-circle hop. V10 has two hops (the modular cord over U3, the U3 Black over the modular cord). V4 hops the + to COM jumper over the N.O. lead. Schneider never draws a hop. Where his conductors cross, as in SEC-M01 M3 where the 6062 TRG lead crosses the 12V and GND leads, he draws a plain crossing with no dot, and a dot means a splice. Route the wires so they do not cross (put the in and out conductors of one color side by side), or use a plain crossing. Pair: `g1-hops.png`.

**R2. Device drawn inside its own dashed box.** In SE-011 the dashed box is always the **Junction Box**: it holds splices, outlets and modules (the 6062, the Telecom Outlet). The device hangs below it on its own cable with its own tick (M3 horn/strobe and door contacts, N1 and N2 IP camera). V5, V6 and V7 do this right. V1, V2, V3, V4, V8 and V9 put the speaker, horn, siren, call switch or attenuator inside a dashed box named after its back box. For V2 and V8 (baffles) this is also physically wrong: the baffle mounts on the box, not in it. Every Schneider dashed enclosure is labeled "Junction Box". Plot writes "Double Gang Box", "4" Square Box", "Single Gang Box" or "Back Can". Pairs: `g2-device-in-dashed-box.png`, `v2-baffle-in-box.png`.

**R3. Wall sections drawn floor to ceiling at tiny scale.** Schneider's wall sections (M2, M3, N2) are drawn large, show no floor, and give the height in a note (M3) or not at all (N2). Plot puts the M3 / N2 section on a full 9 ft wall with a floor dimension, so each device is 0.1–0.2 in tall and its leaders bunch up. In V5 three arrowheads land on one 0.05 in spot. In V6 eight leaders sit on 1 in of wall, and "Telecom Outlet", "CAT6 Patch Cord" and "Double Gang Box" each appear twice. Pair: `g3-elevation-scale.png`.

**R4. Wall drawing.** M3 hatches the wall cut and writes "Wall" in italic under it. N2 draws a narrow gray wall with "Wall" in bold italic at its foot. Plot's interior walls are two plain lines, about 0.12 in apart, with bold italic "Wall" rotated inside. The exterior wall in V3 is hatched, which is correct. Pair: `g4-wall-not-hatched.png`.

**R5. Leaders cross parts and each other.** V1 (both views) and V7 (gypsum view): the "Speaker Terminal Strip" and "Cable Connector" leaders, and V7's "Telecom Outlet" and "CAT6 Patch Cord" leaders, cut diagonally across the back can and the speaker art. In V1's lay-in view they also cross each other. Schneider's leaders (N1, M3) leave at an angle and do not cross the part they don't point at. Pair: `v1-leaders-cross.png`.

**R6. Splice drawn while the note says loop.** V1 and V2 note 2: "Loop the speaker line in and out on each speaker's terminals." The wiring shows two conductors meeting at a filled splice dot, then one pigtail to the screw. That is a wire-nut splice, not Bogen's parallel loop on the terminals. The fix log claims "loops in and out on each speaker's own screws". The drawing does not show that. Pair: `v1-splice-not-loop.png`.
