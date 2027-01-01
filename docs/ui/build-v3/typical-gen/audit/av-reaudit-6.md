# Re-audit 6: AV / paging typicals V1–V10

Auditor: independent (did not build, fix, or write any earlier AV audit or fix). Date 2026-10-01. Commit e47e8ff. Method: `PROTOCOL.md`, "Fidelity rule" and "Rulings for the audits" in `docs/spec/v2/typicals-decisions.md`. Crop pairs in [av-reaudit-6/](av-reaudit-6/), Plot on the left, source on the right.

**Result: 16 of 16 regions PASS. 0 drawing defects left. 1 citation is wrong** (the jumper hop cites Edwards Fig. 6; Edwards draws that hop in Fig. 7). All 4 defects from re-audit 5 are fixed. V10's two racks and the A1 code for CAT6 are open rulings and are not counted.

## How I looked

- Ran `scripts/typical-gen/review.mjs` with `REVIEW_ONLY=av`, `SCHNEIDER_DIR` as given, `BOGEN_DIR=<scratchpad>/stencil-downloads/stencils/bogen/connectivity-drawings`; `RCH_AV_PDF` resolves from `SCHNEIDER_DIR`. 16 regions written. The fresh files match the committed ones (`git status` shows no change under `review/`).
- Rendered all 16 region SVGs at 400 dpi with Playwright (`/opt/pw-browsers/chromium-1194`, fonts ready), a few at a time.
- Sources: SE-011 pages 95 (N1, N2), 97 (P3 exterior) and 89 (M3); Bogen "Speaker with Recessed Volume Control Assembly" (the v1-transformer reference); Edwards 5530M sheet page 3, Figs. 5, 6 and 7 at 400 dpi.
- Diffed every region SVG between 92baf1b (re-audit 5) and e47e8ff. Eight are byte-identical: v3-wiring, v5-elevation, v6-elevation, v6-wiring, v7-sections, v8-wiring, v10-wiring, v10-rack. I rendered and read them again; they are as re-audit 5 passed them.
- Changed: v1-transformer, v1-wiring, v9-wiring (speaker box leads), v3-elevations and v4-elevation (titles), v4-wiring (hop). v1-sections and v2-elevation also changed, but only in the speaker box drawn below their viewBox (y > 8 in), so nothing visible moved. v4-elevation also carries the new hop below its viewBox.

## Claims in av-fixes-6.md, checked

| # | Claim | What I found | Verdict |
|---|---|---|---|
| 1 | The N–GND jumper hops +VS "as Edwards 5530M Fig. 6 does" | The hop is there: a semicircle on the jumper, bulging up, where it passes the +VS lead. Nothing else hops; cable conductors still cross plainly. But Fig. 6 draws the hop on the **+VS lead** over the jumper, not on the jumper. The jumper-hops-the-lead drawing is Edwards **Fig. 7** (24 VDC strapped input). See citation 1 below. | Drawing correct, citation wrong |
| 2 | V3 exterior title "Concrete Surface Wall Mounted - Exterior" | True. N2 prints "Concrete Surface Wall Mounted - Interior" over the same hatched view; Plot swaps only the last word, as re-audit 5 asked. | Correct |
| 3 | V4 title "Concrete Surface Wall Mounted - Interior" | True, word for word N2 (page 95). | Correct |
| 4 | Tap (70 V) on the top end of the T725 primary, COM on the bottom; leads do not cross | True in v1-transformer, v1-wiring (three boxes) and v9-wiring (two boxes). The tap leaves left and drops to the top end. COM leaves right, runs down the box's right side and under the speaker to the bottom end. No crossing. The COM lead runs about 1.4 pt inside the box's bottom edge, but stays clearly apart at 400 dpi. | Correct |

## Electrical sense

- **v4-wiring**: matches Edwards Fig. 6 (method 2): alert contact on IN4 and +VS, jumper N to GND. The hop now keeps the +VS lead from reading as joined to N and GND.
- **v1 / v9 speaker box**: 70 V tap to the start of the primary, COM to the other end, as Bogen. Same circuit as before, now drawn the source's way up.
- Unchanged regions keep the wiring re-audit 5 checked: V3 horn tap at Position 4 (7.5 W @ 70 V), V9 attenuator splices (70V RED to incoming Red, COM BLACK to both Blacks, GREEN to outgoing Red), V10 UTI1 PAGE ONLY T/R to MVP130BG, far-end FXS/FXO to TPU TEL, TPU 70 V/COM on U1 with the COM–GND shorting clip.

## Citations

1. **Jumper hop (v4-wiring)**: `src/document/typical-gen/av-wiring-ends.ts` ("Edwards' hop (5530M Fig. 6)"), `av-wiring-draw.ts` ("as Edwards 5530M Fig. 6 draws") and `av-fixes-6.md` fix 1 all cite Fig. 6. Fig. 6 hops the vertical +VS lead over the N–GND jumper. Fig. 7 hops the N–GND jumper over the +VS lead, which is what Plot draws. *Fix:* cite "Edwards 5530M Fig. 7" for the hop (keep Fig. 6 as the source of the wiring itself). No drawing change. `v4-hop-vs-fig6.png`, `v4-hop-vs-fig7.png`.

Every other citation I checked holds: N2's two titles (SE-011 p. 95), Bogen's 70 V-on-top / COM-on-bottom (`v1-primary-ends.png`), SE-011 M3's plain crossing for cable conductors.

## Not counted, for Isaiah

- V3's exterior title "Concrete Surface Wall Mounted - Exterior" is no source's exact words. N2 has only "- Interior". SE-011's one exterior wall view (P3, page 97) is "Wall Mounted – Exterior (Podium)" over a stone wall, a different build. Plot's choice is N2's view with "Exterior", which is what re-audit 5 asked for.
- The concrete hatch spacing observation from re-audit 5 still stands (Plot's strokes heavier and wider spaced than N2's).
- V10's two racks and the A1 code for CAT6 remain open rulings.

## Count

| Region | Defects |
|---|---|
| v1-sections | PASS |
| v1-wiring | PASS |
| v1-transformer | PASS |
| v2-elevation | PASS |
| v3-elevations | PASS |
| v3-wiring | PASS |
| v4-elevation | PASS |
| v4-wiring | PASS (1 wrong citation, no drawing change) |
| v5-elevation | PASS |
| v6-elevation | PASS |
| v6-wiring | PASS |
| v7-sections | PASS |
| v8-wiring | PASS |
| v9-wiring | PASS |
| v10-wiring | PASS |
| v10-rack | PASS |
| **All** | **0 drawing defects (16 PASS of 16); 1 citation to fix** |
