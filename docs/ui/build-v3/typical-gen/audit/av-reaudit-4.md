# Re-audit 4: AV / paging typicals V1–V10

Auditor: independent (did not build, fix, or write any earlier AV audit or fix). Date 2026-10-01. Commit 3e894a2 (after 569d1fb). Method: `PROTOCOL.md`, "Fidelity rule" and "Rulings for the audits" in `docs/spec/v2/typicals-decisions.md`. Crop pairs in [av-reaudit-4/](av-reaudit-4/), Plot on the left, source on the right.

**Result: 11 of 16 regions PASS. 7 defects left, in 5 regions.** V10's two racks and the A1 code for CAT6 are open rulings and not counted.

## How I looked

- Ran `scripts/typical-gen/review.mjs` with `REVIEW_ONLY=av`, `SCHNEIDER_DIR` as given, `BOGEN_DIR=<scratchpad>/stencil-downloads/stencils/bogen/connectivity-drawings`; `RCH_AV_PDF` resolves from `SCHNEIDER_DIR`. 16 regions written; the fresh files match the committed ones (`git status` clean).
- Rendered every V typical whole at 400 dpi with Playwright (`/opt/pw-browsers/chromium`) and read them in tiles.
- Sources at 400 dpi with PyMuPDF: SE-011 page 95 (N1, N2) and page 89 (M3). Also read: Edwards 5530M sheet (Figs. 4, 6), the UTI1 manual **including its addendum (first page of the PDF)**, page 7 (loop start switch figure), Bogen `UTI1_to_MVP130BG`, `MVP130BG_to_TPU...`, `SPT15A_&_5A_Tap_Settings`, `Speaker_Line_Attenuator`, the T725 bracket drawing, `mvp130.pdf` (steps 3 and 7), and RCH AV pages 14–15.

## Claims in av-fixes-4.md, checked

| Claim | What I found | Verdict |
|---|---|---|
| W5: all four conductors under a looped device named | V1 (three speakers), V2, V3, V9 back cans: Red, Black, Red, Black, each to the right screw; one in/out crossing inside the box | Correct |
| Horn: screw 1 to primary common, screw 2 through the selector, wiper "on the fourth stub" | Wiring is as described, but the coil has **no tap stubs**; the arrow ends on a bare winding bend | Partly wrong (v3-wiring 1) |
| Loop start trunk is how Bogen's "UTI1 to MVP130BG" sets the switches | The drawing's GS/LS slider sits at LS and the TRUNK/STATION slider at TRUNK; manual p. 7 shows the same for loop start | Correct |
| "Trunk disconnect is on by default" (note 7) | Manual p. 7 says enabled, but the **addendum corrects page 7: disabled by default**, feature code 14 (disable, default), 15 (enable) | **Wrong** (v10-wiring 1) |
| GND STRT quote is "UTI1 manual p. 8" | The quote ("Used only when the ground start interface is selected") is callout 3 of the Feature Callouts (p. 4); p. 8 says to connect GND STRT to PBX ground | Wrong page; the wiring (left open) is right |
| Gypsum leaders clear the hanger | True: the cable tap and word column are left of the hanger in V1 and V7 | Correct |
| Gypsum views no longer name the Cable Connector | True, and that is a defect (v1-sections 1) | — |
| WB8 wedge, 9-1/2" H, 5-1/4" top, 3-1/4" bottom | Drawn deep at top, shallow at bottom, sloping front | Correct |
| V4 caption and strip name | Caption "Siren (Edwards 5530M-24N5)"; "24 V INPUT BOARD" centred under IN4–GND. The power leads are not in a "separate block" (no divider), only further right; reads clearly enough | Accept |
| V10 ground bar in its own space; bubble 10 clears its circle | Both true | Correct |

## Region by region

**v1-sections** (2)
1. Gypsum view: the Cable Connector and Speaker Terminal Strip are drawn on the can but not named. The lay-in view of the same can names both, and N1 names its connection point (Telecom Outlet) in both of its views. The fixer dropped the words because the hanger stands between the left word column and the can; that is a layout problem, not a reason to drop source words. *Fix:* name both in the gypsum view (for example from a word column inside the framing bay, or from the right with a leader that crosses nothing). `v1-gypsum-connector.png`.
2. Both views: the cable words read "16/2 Speaker Cable / thru J-hooks". N1 reads "thru J-hooks or 3/4" conduit", and Plot's own V2, V3 and V9 use the full phrase. *Fix:* "16/2 Speaker Cable / thru J-hooks or 3/4" conduit". `v1-cable-words.png`.

**v1-wiring**: PASS (W5 fixed; every tap on the right screw, parallel loop).

**v1-transformer**: PASS. 1W and COM to the primary, secondary to the cone, as Bogen's T725 drawing.

**v2-elevation**: PASS. WB8 wedge correct; N2's recessed construction and title.

**v3-elevations** (1)
1. Interior view title reads "Surface Wall Mounted - Interior", but the view is N2's recessed construction (box through the gypsum wall, conduit in the cavity). N2 titles that construction "Recessed Wall Mounted - Interior", and Plot's V2, V5, V6, V8, V9 use N2's title for the same drawing. *Fix:* "Recessed Wall Mounted - Interior". `v3-view-title.png`. The cable words now match N2 (re-audit 3's defect is fixed).

**v3-wiring** (1)
1. Inside the horn the selector's wiper arrow ends on a bend of the primary coil. No taps are drawn, so the reader cannot count positions or see that Position 4 is set; the code comment and av-fixes-4 say "stub n − 1 from the top", but the T725 symbol has no stubs. Electrically the circuit is right (screw 1 to the primary common, screw 2 through the selector to a primary tap, secondary to the driver; Position 4 = 7.5 W at 70 V per Bogen's table). *Fix:* draw the selector's tap points on the primary (seven, positions 1–7 as Bogen's table) and land the wiper on the fourth, or number the tap the wiper lands on. `v3-selector.png`.

**v4-elevation**: PASS. **v4-wiring**: PASS. COM/N.O. to IN4/+VS, N–GND jumper (Edwards Fig. 6); 120 VAC Black and White butt-spliced to the two BLACK leads, Green to GRN/YEL, in the signal box (Fig. 4).

**v5-elevation**: PASS. **v6-elevation**: PASS. **v6-wiring**: PASS. **v8-wiring**: PASS (CAN pair Blue/White-Blue, power pair Orange/White-Orange, same colors at both ends).

**v7-sections** (1)
1. Both views: the cable words break over three lines, "CAT6 Cable / thru J-hooks or / 3/4" conduit". N1 prints two: "CAT6 Cable / thru J-hooks or 3/4" conduit". Line breaks are not an approved difference. *Fix:* N1's two lines. `v7-cable-words.png`. Leaders now clear the hanger (re-audit 3's defect is fixed).

**v9-wiring**: PASS. 70V RED to the incoming Red, COM BLACK to both Blacks, GREEN to the outgoing Red, all spliced in the box, as Bogen's attenuator drawing.

**v10-wiring** (2)
1. Note 7 says "Trunk disconnect (on by default) needs disconnect supervision on that port." The UTI1 addendum corrects manual page 7: trunk disconnect is **disabled** by default (feature code 14, default 14; 15 enables). An installer reading note 7 will assume the UTI1 releases a hung trunk when it will not. *Fix:* "Trunk disconnect is off by default; enable it (feature code 15) only if the trunk port has disconnect supervision." `v10-note7.png`.
2. The jack label reads "TRUNK/ PAGE PORT" on one line with a space after the slash. Bogen prints "TRUNK/" over "PAGE PORT". *Fix:* Bogen's two lines (or "TRUNK/PAGE PORT" if Isaiah approves a one-line form). `v10-trunk-label.png`.

Electrically right otherwise. Loop start: LS and TRUNK (manual p. 7, Bogen drawing), modular cord to the TRUNK/PAGE PORT jack, GND STRT open (ground start only). PAGE ONLY T/R Blue/Green to the source MVP130BG FXS/FXO (Bogen's UTI1 to MVP130BG); far-end FXS/FXO Blue/Green to TPU60B TEL T/R (Bogen's MVP130BG to TPU); note 2's FXS Loop Start, Pass Through and Auto Call match `mvp130.pdf` steps 3 and 7; tone trigger on TN/C; AUX COM/N.O. to the siren.

**v10-rack**: PASS. Ground bar (9) in its own space on the left rail under the power strip; bubble 10 clears its circle in both racks and the key.

## Not counted

- V10's two racks and the A1 code for CAT6 (open rulings).
- The "RJ45" word in the IP device boxes (V5–V8), as the last two audits treated it.
- The UTI1 box shows only the used terminals and jacks, not the slide switches; note 7 carries the settings.

## Count

| Region | Defects |
|---|---|
| v1-sections | 2 |
| v1-wiring | PASS |
| v1-transformer | PASS |
| v2-elevation | PASS |
| v3-elevations | 1 |
| v3-wiring | 1 |
| v4-elevation | PASS |
| v4-wiring | PASS |
| v5-elevation | PASS |
| v6-elevation | PASS |
| v6-wiring | PASS |
| v7-sections | 1 |
| v8-wiring | PASS |
| v9-wiring | PASS |
| v10-wiring | 2 |
| v10-rack | PASS |
| **All** | **7 (11 PASS of 16)** |
