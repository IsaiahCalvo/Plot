# Re-audit 5: AV / paging typicals V1–V10

Auditor: independent (did not build, fix, or write any earlier AV audit or fix). Date 2026-10-01. Commit 92baf1b (f368b1b plus a door-audit commit; no `src/` or `scripts/` change since f368b1b). Method: `PROTOCOL.md`, "Fidelity rule" and "Rulings for the audits" in `docs/spec/v2/typicals-decisions.md`. Crop pairs in [av-reaudit-5/](av-reaudit-5/), Plot on the left, source on the right.

**Result: 12 of 16 regions PASS. 4 defects left, in 4 regions.** All 7 defects from re-audit 4 are fixed. The 4 left are new finds; earlier audits passed these regions. V10's two racks and the A1 code for CAT6 are open rulings and are not counted.

## How I looked

- Ran `scripts/typical-gen/review.mjs` with `REVIEW_ONLY=av`, `SCHNEIDER_DIR` as given, `BOGEN_DIR=<scratchpad>/stencil-downloads/stencils/bogen/connectivity-drawings`; `RCH_AV_PDF` resolves from `SCHNEIDER_DIR`. 16 regions written. The fresh files match the committed ones (`git status` clean).
- Rendered every region SVG at 400 dpi with Playwright (`/opt/pw-browsers/chromium`, fonts ready). Also rendered the whole SVG beyond the region's viewBox for V1, V3 and V10, so I could read the key lists and notes.
- Sources: SE-011 pages 95 (N1, N2) and 89 (M3) at 400 dpi; RCH AV pages 14–15; Bogen connectivity drawings at 300 dpi (Series/Parallel, Speaker with Recessed Volume Control, SPT15A tap settings, Speaker Line Attenuator, UTI1 to MVP130BG, MVP130BG to TPU, Horn Mounting Strap, UTI1 PBX Switch Settings); Edwards 5530M sheet (Figs. 4–6, 400 dpi); the UTI1 manual including its addendum (PDF page 1) and the feature-code table (PDF page 18); `mvp130.pdf`; the TPU35B/60B/100B/250 manual (output wiring).
- Diffed every region SVG between 5c4d28c (re-audit 4) and f368b1b. Ten regions are byte-identical. Six changed: v1-sections, v3-elevations, v3-wiring, v7-sections, v10-wiring, and v10-rack (the notes moved down one line).

## Claims in av-fixes-5.md, checked

| # | Claim | What I found | Verdict |
|---|---|---|---|
| 1 | Note 7: trunk disconnect off by default (code 14, addendum); enable with 15 only with disconnect supervision | The addendum says "disabled by default", codes 14 disable / 15 enable, default 14. Manual p. 7 says the PBX must give disconnect supervision on that trunk port. The note text matches. | Correct |
| 2 | Jack reads "TRUNK/" over "PAGE PORT" | Two lines, centered under the jack, as Bogen prints it | Correct |
| 3 | Gypsum view names Cable Connector and Speaker Terminal Strip, leaders cross no hanger, rail or framing | Both named, inside the hanger bay; the leaders cross nothing. The strip leader enters the can, as in the lay-in view. The words break over 2 and 3 lines (see below). | Correct |
| 4 | V1 cable words are N1's | "16/2 Speaker Cable / thru J-hooks or 3/4" conduit", two lines, both views | Correct |
| 5 | V3 interior title is N2's "Recessed Wall Mounted - Interior" | True | Correct |
| 6 | Seven tap points on the horn primary, position 1 at the top, wiper on the fourth | Seven dots, wiper arrow on the fourth from the top. Bogen's table gives Position 4 = 7.5 W at 70 V. Position 1 (0.9 W, the most turns) sits farthest from the common end, which is right. | Correct |
| 7 | V7 cable words on N1's two lines | True, both views | Correct |

The note 5 citations were also checked against the feature-code table. Tone Follow Contact is code 21. The AUX relay events override, tone trigger, page and night ring are codes 60–67. Event-Driven is 71 and No Delay is 69. The TPU manual confirms note 4: the shorting clip joins COM and GND and makes the output unbalanced (grounded). The `mvp130.pdf` text confirms note 2: FXS Loop Start, Pass Through, Auto Call.

## Region by region

**v1-sections**: PASS. Not counted, for Isaiah: the gypsum view breaks "Cable / Connector" and "Speaker / Terminal / Strip" to fit the hanger bay, while the lay-in view keeps each on one line. No source prints these words (N1 has a telecom outlet), so there is no source line break to break. The fixer flagged the same point.

**v1-wiring**: PASS. Not changed since re-audit 4. Red on the tap, Black on COM; in and out on the same screws.

**v1-transformer** (1)
1. Speaker box, primary winding: the 1W lead goes to the *bottom* end of the T725 primary and COM to the *top*. Bogen's "Speaker with Recessed Volume Control Assembly" puts 70 V on the top end and COM on the bottom. Plot's own V3 horn also puts the common end at the bottom. It works the same electrically, but the drawing is flipped against the source. The same speaker symbol repeats in v1-wiring and v9-wiring. *Fix:* land COM on the bottom end and 1W on the top end. Swap the two screws' routes inside the box so the leads still do not cross. `v1-primary-ends.png`.

**v2-elevation**: PASS. **v5-elevation**: PASS. **v6-elevation**: PASS. All three use N2's recessed construction and N2's title.

**v3-elevations** (1)
1. Exterior view title reads "Surface Wall Mounted - Exterior". The view is N2's hatched concrete view (av-fixes-3 says the surface views use N2's "Concrete Surface Wall Mounted" view), and N2 titles it "Concrete Surface Wall Mounted - Interior". Plot drops "Concrete". Re-audit 4 asked for the interior title to follow N2 for the same reason. *Fix:* "Concrete Surface Wall Mounted - Exterior". `v3-exterior-title.png`. The interior title is fixed.

**v3-wiring**: PASS. Seven taps and the wiper on Position 4. Screw 1 goes to the primary's common end, screw 2 through the selector, and the secondary to the driver. In and out on screws 1 and 2, Red/Black each to the right screw. Note 1 (positions 6–7 not on 70 V) matches Bogen's asterisks.

**v4-elevation** (1)
1. Title reads "Surface Wall Mounted - Interior" over N2's hatched concrete view. N2: "Concrete Surface Wall Mounted - Interior". *Fix:* N2's title. `v4-view-title.png`.

**v4-wiring** (1)
1. 24 V input board: the N–GND jumper runs straight across the +VS lead with a plain four-way crossing, with no hop and no dot. Edwards' Fig. 6 draws a hop where the jumper passes the +VS lead, because a reader who takes that crossing as a joint ties +VS to N and GND, which shorts the board's supply. *Fix:* draw Edwards' hop (a semicircle) on the jumper where it passes +VS, or route the jumper below the strip so it crosses nothing. `v4-jumper-crossing.png`. The rest is right: COM and N.O. go to IN4 and +VS, Red/Black at both ends. 120 VAC Black and White are butt-spliced to the two BLACK leads and Green to GRN/YEL in the signal box (Fig. 4).

**v6-wiring**: PASS. **v8-wiring**: PASS. The CAN pair and the power pair keep the same colors at the speaker and at the call switch.

**v7-sections**: PASS. The patch cord in the gypsum view passes the hanger line, but it is a cord in a section behind a hanger, not a leader, and N1 also draws the cord free.

**v9-wiring**: PASS. 70V RED is spliced to the incoming Red. COM BLACK is spliced to both Blacks. GREEN is spliced to the outgoing Red. All splices are in the junction box, as Bogen's attenuator drawing shows.

**v10-wiring**: PASS. PAGE ONLY T/R take Blue/Green (Bogen UTI1 to MVP130BG). The far-end FXS/FXO goes to TPU TEL T/R, Blue/Green (Bogen MVP130BG to TPU). The alert contact is Red on TN and Black on C. AUX COM/N.O. take Red/Black to the siren. The TPU has 70 V and COM on U1, the shorting clip COM–GND, and GND to the ground bar. GND STRT is left open. The jack label is fixed.

**v10-rack**: PASS (the two racks are an open ruling). The key list and notes 1–7 read cleanly. Note 7 is fixed.

## Observation, not counted

- Hatched concrete wall (V3 exterior, V4): N2's hatch is a dense fine dashed 45° pattern, about 20 px apart at 400 dpi. Plot draws heavier solid strokes about 33 px apart. The wall width matches (about 25 px). This looks like the "crisp art" allowance, but Isaiah may want the spacing matched.

## Count

| Region | Defects |
|---|---|
| v1-sections | PASS |
| v1-wiring | PASS |
| v1-transformer | 1 |
| v2-elevation | PASS |
| v3-elevations | 1 |
| v3-wiring | PASS |
| v4-elevation | 1 |
| v4-wiring | 1 |
| v5-elevation | PASS |
| v6-elevation | PASS |
| v6-wiring | PASS |
| v7-sections | PASS |
| v8-wiring | PASS |
| v9-wiring | PASS |
| v10-wiring | PASS |
| v10-rack | PASS |
| **All** | **4 (12 PASS of 16)** |
