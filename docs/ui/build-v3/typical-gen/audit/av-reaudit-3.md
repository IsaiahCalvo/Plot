# Re-audit 3: AV / paging typicals V1–V10

Auditor: independent (did not build, fix, or write any earlier AV audit). Date 2026-10-01. Commit c57af1e. Method: `PROTOCOL.md`, "Fidelity rule" and "Rulings for the audits" in `docs/spec/v2/typicals-decisions.md`. Crop pairs in [av-reaudit-3/](av-reaudit-3/), Plot on the left.

**Result: 6 of 16 regions PASS, 12 defects in regions, plus 1 in V2's wiring (no review region covers it). 13 in all.** The A1 code for CAT6 is left uncounted (open ruling).

## How I looked

- Ran `scripts/typical-gen/review.mjs` with `REVIEW_ONLY=av`, `SCHNEIDER_DIR` as given, `BOGEN_DIR=<scratchpad>/stencil-downloads/stencils/bogen/connectivity-drawings`; `RCH_AV_PDF` resolves from `SCHNEIDER_DIR`. The fresh review files are byte-identical to the committed ones (`git status` clean).
- Rendered each typical whole (views, key, notes and wiring) at 400 dpi with Playwright (`/opt/pw-browsers/chromium`), and read them in tiles.
- Sources rendered with PyMuPDF at 400 dpi: SE-011 page 95 (N1, N2) and page 89 (M1–M4). Also read: Edwards 5530M sheet P/N 3100006 rev 4 (Figures 1, 4, 5, 6; Tables 2, 3), the UTI1 manual (feature-code table, Telephone System Connections, AUX), Bogen `mvp130.pdf` (Bogen03), `UTI1_to_MVP130BG`, `MVP130BG_to_TPU...`, `Speaker_Line_Attenuator`, `SPT15A_&_5A_Tap_Settings`, `Horn_Speaker_Mounting_Strap`, the TPU35B–250 manual, the S86/S810 and WB8 sheets, the NQ-S1810WT-G3 and NQ-E7020 guides, and RCH AV pages 14–15.

## Citations in av-fixes-3.md, checked

| Claim | Source says | Verdict |
|---|---|---|
| V4 contact is Edwards Figure 6, method 2 | Fig. 6: contact on IN4 and +VS, N jumpered to GND | Correct |
| Power spliced in the signal box (Wiring step 2, Fig. 4) | Step 2c: butt-splice to the leads; Fig. 4: power and signal leads tie-wrapped apart in the box | Correct |
| Tone Follow Contact is feature code 21; default 23 is a 3 s burst | Feature table: 20 Slow Whoop FC, 21 Tone FC, 23 3 Sec Burst (default 23) | Correct |
| AUX for tone trigger only, Event-Driven, No Delay | AUX codes 62/63, 70/71, 68/69; manual's own night-ring example | Correct |
| mvp130.pdf p.3 Fig. 1; p.6 step 3; p.10 step 7; p.12 steps 9, 10 | All four found as cited | Correct |
| UTI1 Telephone System Connections, pages 7 to 9 | Section starts p.7; loop start, ground start, page port to p.9 | Correct |
| TPU clip in place is Bogen's factory state | TPU manual p.8: "The COM and GND terminals ... are connected using a shorting clip" | Correct |
| WB8 / horn mounting, 4" square box | Bogen mounting strap drawing: "4" Square Electrical Box" | Correct |
| "No leader crosses framing, rails or hanger" (v1-sections, v7-sections) | In the gypsum views the leaders start on the framing hanger wire | **Wrong** (see v1-sections 1, v7-sections 1) |

## Defects that repeat

**W5. Conductors below a box are not all named.** Where a 70 V line loops in and out (V1, V2, V3, V9 speakers), the two cables open in the box and four conductors run down to two screws. Only two of the four carry a color ("Red", "Black"); the out-cable's pair has none. In SE-011 M3 every fanned conductor is named (Red, Black on each fan, White, Black, Red on the contact). *Fix:* name all four. Pair: `w5-fan-names.png`.

## Region by region

**v1-sections** (1)
1. Gypsum view, left: the "16/2 Speaker Cable thru J-hooks" leader starts on the ceiling-framing hanger wire, so the hanger runs between the words and their leader. N1's leaders start clear of every line. *Fix:* start the leader left of the hanger, or move the word column. `v1-gypsum-leader.png`.

**v1-wiring** (1): W5.

**v1-transformer**: PASS. BR strip screws 1W and COM to the T725 primary, secondary to the cone; matches Bogen's S86 sheet (taps 4, 2, 1, 1/2, 1/4, 1/8 W).

**v2-elevation** (1)
1. The WB8 baffle is drawn as a square-front box. Bogen's sheet: "surface mounts at an angle ... the sloping front provides extra downward sound dispersion", 9-1/2"H x 5-1/4"D, "3-1/4" D at bottom". In a side section that is a wedge, deep at the top. *Fix:* draw the side outline as that wedge. `v2-wb8-outline.png`.

The construction now copies N2: ceiling board caps the thin gray wall, box through the wall with its back in the cavity, conduit in the cavity stopping under the ceiling, cable over the ceiling and down. W1 is fixed.

**v3-elevations** (1)
1. Interior view: the cable words read "16/2 Speaker Cable in 3/4" conduit", but the cable is drawn loose over the ceiling (N2's curve) and enters the conduit below the ceiling. N2, and Plot's own V2, say "thru J-hooks or 3/4" conduit". *Fix:* use N2's words. `v3-cable-words.png`.

**v3-wiring** (2)
1. W5.
2. The horn's screws 1 and 2 are wired to nothing inside the box; the driver and selector symbols float. M3's horn/strobe and Plot's own V1 speaker draw the device circuit from its screws. Electrically the drawing shows a horn with no load on the line. *Fix:* wire 1 and 2 through the selector (transformer) to the driver. `v3-horn-screws.png`.

**v4-elevation**: PASS. Matches Edwards Fig. 1 (box flat on the wall, horn on top) and Fig. 4 (two raceways into the bottom knockouts). Note 1 is M3's note with "Sirens".

**v4-wiring** (1)
1. The siren box is captioned "Siren (Edwards 5530M-24N5) / 24 V Input Board", but it also holds the BLACK, BLACK and GRN/YEL power leads, which belong to the main unit (Edwards Fig. 4, Wiring step 2c), not to the input board. *Fix:* caption the box "Siren (Edwards 5530M-24N5)" and mark IN4, N, +VS, GND as the input board, or split the two. `v4-board-label.png`.

Electrically right: COM and N.O. on U3 to IN4 and +VS, N–GND jumper (Fig. 6); 6 mA input (Table 2) well inside the UTI1's 2 A at 30 VDC; 120 VAC, 0.36 A tone-on (Table 3).

**v5-elevation**: PASS. **v6-elevation**: PASS. **v6-wiring**: PASS. **v8-wiring**: PASS (CAN pairs and colors agree end to end; speaker screws 5V, CANH, CANL, GND match Bogen's WT-G3 Fig. 8, call switch GND, CL, CH, 5V match the NQ-E7020 manual).

Not counted: the "RJ45" word under the jack in the IP device boxes (V5–V8). N1's "IP Camera" box has the jack with no word. I treat it as device art, as the last audit did; Isaiah may want it gone.

**v7-sections** (1)
1. Gypsum view: the "CAT6 Cable ...", "Telecom Outlet" and "CAT6 Patch Cord" leaders all start on the left framing hanger wire. Same defect as v1-sections 1. `v7-gypsum-leaders.png`.

**v9-wiring** (1): W5 in both back cans. The attenuator itself is right: 70V RED and COM BLACK spliced to the incoming Red and Black, GREEN to the outgoing Red, COM BLACK to the outgoing Black, as Bogen's attenuator drawing.

**v10-wiring** (1)
1. The UTI1's line is "From Telephone System Trunk or Page Port", but no note says which interface, and the UTI1 manual (pp. 7–9) needs different slide-switch positions for loop start trunk, ground start trunk and page port; ground start also needs GND STRT wired to PBX ground, which is drawn unwired. As drawn the installer cannot set the unit. *Fix:* pick the interface for the library typical and give its switch positions in a note (and wire GND STRT if ground start).

Electrically right otherwise: PAGE ONLY T/R Blue/Green to the source MVP130BG (Bogen's UTI1 to MVP130BG), far-end MVP130BG Blue/Green to TPU TEL T/R (Bogen's MVP130BG to TPU), 70 V and COM to the zone, GND to the ground bar, tone trigger on TN/C. The PAGE ONLY cord's one crossing over the LAN cable is plain and inside the rack box, Schneider's form in M3; not counted.

**v10-rack** (2)
1. Far end: the ground bar (9) is drawn inside the RPK82's right bracket, on top of it. A ground bar does not share a bracket's rack space; Elyon draws no unit over another. *Fix:* put it on a rail or in its own space. `v10-ground-bar.png`.
2. Bubble 10 (receptacle) at the same circle size as one-digit bubbles: "10" touches its circle in both elevations and in the key list. *Fix:* size the bubble to its text. `v10-bubble-10.png`.

**Outside the review regions:** V2 wiring (1): W5. V5 and V7 wiring: no defect.

## Open questions in av-fixes-3.md

1. **V4 jumper across +VS.** Edwards Figure 6 draws the same N–GND jumper crossing the +VS lead, with a hop. Plot draws a plain crossing, which is Schneider's crossing form (M3). It is a jumper on the device's screws, not a fan crossing, so the "cross only inside the box" ruling does not bite. Accept. `q1-jumper.png`.
2. **V4 power spliced in the signal box.** Edwards Wiring step 2c and Figure 4: the 120 VAC is butt-spliced to the leads inside the signal box, tie-wrapped apart from the signal leads, entering by its own knockout. The signal box is the box Schneider's rule asks for. Keep Edwards' way; no separate box. `q2-power-splice.png`.
3. **Two racks for V10.** `mvp130.pdf` shows MVP130BGs only as a pair between sites (Corporate and Branch, Figure 1, steps 9–11), and Bogen's two connectivity drawings are the two ends. The drawing is right for the product. Whether the job needs a site-to-site link is Isaiah's call; if the phone system and the amplifier share a room, the MVP130BG is the wrong product, not the wrong drawing. `q3-two-sites.png`.
4. **Shorting clip default.** TPU manual p.8: the clip ships between COM and GND (unbalanced, grounded line); "To balance the output, simply remove the shorting clip." Bogen's MVP130BG-to-TPU drawing rings COM and GND, clip in. Keeping it is Bogen's default. Accept. `q4-shorting-clip.png`.
5. **Sections not to scale.** SE-011's title block reads "Drawing Scale: None"; N2 and M3 give no dimensions and put heights in notes. Copying N2's paper sizes is what Schneider does. Accept. `q6-not-to-scale.png`.

## Count

| Region | Defects |
|---|---|
| v1-sections | 1 |
| v1-wiring | 1 |
| v1-transformer | PASS |
| v2-elevation | 1 |
| v3-elevations | 1 |
| v3-wiring | 2 |
| v4-elevation | PASS |
| v4-wiring | 1 |
| v5-elevation | PASS |
| v6-elevation | PASS |
| v6-wiring | PASS |
| v7-sections | 1 |
| v8-wiring | PASS |
| v9-wiring | 1 |
| v10-wiring | 1 |
| v10-rack | 2 |
| **Regions** | **12 (6 PASS of 16)** |
| V2 wiring (no region) | 1 |
| **All** | **13** |
