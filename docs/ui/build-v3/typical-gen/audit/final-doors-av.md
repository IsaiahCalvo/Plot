# Final audit: door and AV typicals

Independent auditor. I did not build or fix these typicals and did not write the earlier audits. Commit `0998f95` (branch `claude/gallant-brahmagupta-12ilw6`). Method: `PROTOCOL.md` and `docs/spec/v2/typicals-decisions.md`.

**Result: 26 of 26 door regions PASS. 16 of 16 AV regions PASS. No defects left.**

## How I looked
- Plot side: a scratch copy of `scripts/typical-gen/review.mjs`, changed only in its output folder and dpi (400). `SCHNEIDER_DIR` as given; `BOGEN_DIR=<scratchpad>/stencil-downloads/stencils/bogen/connectivity-drawings`; `RCH_AV_PDF` resolved from `SCHNEIDER_DIR`. Doors in four batches of 5 to 8 regions, then `REVIEW_ONLY=av`. Nothing under `review/` or `src/` was touched.
- Source side: PyMuPDF at 400 dpi of the same rects (SE-011 pages 81, 83, 87, 89, 95; Galaxy 127 and 129; Madison 76; Bogen connectivity drawings; RCH AV pages 14 and 15). Edwards 5530M sheet page 3 and Bogen "UTI1 to MVP130BG" rendered for the V4 and V10 strips.
- Each door region: red/blue overlay with residual maps at 1.1 pt (all) and 0.6 pt (a1-elevations, d2-whole, d2-wiring, b4-motion, g1-wiring), every residual blob read on the page.
- Every door and AV region was also rendered from the fix's parent (`0998f95^`) at 400 dpi and pixel-diffed against `0998f95`, and the generated primitives of all 13 door jobs and all AV typicals were diffed between the two commits. This is how I checked that fix round 6 changed only what it says.
- I read every conductor, splice and terminal of the changed regions as an engineer (below).

Not counted (approved or open rulings): open-circle terminals in place of Schneider's slashed ones; one-line Entry/Exit captions; fonts; revision deltas (D2); sheet border lines; levers under white-filled bubbles; B4 Green/White; the A1-OSDP door size; G1 L4 wording and the approved G1 L4 home run; V10's two racks; the A1 code for CAT6.

Crop pairs are in [final-doors-av/](final-doors-av/): door regions are source | Plot | overlay (red = source only, blue = Plot only); AV regions are Plot | reference; the four Plot-only door presets are Plot alone.

## What fix round 6 changed, checked
Primitive diff `0998f95^` → `0998f95`:

| Typical | Removed | Added | What |
|---|---|---|---|
| A1, A1 42x96 | 6 pinStub + 14 | 14 | stubs; reader bubble, digit, conduit, marker, callout, arrows, dimension moved |
| A1W | 4 pinStub + 14 | 14 | same, HID strip |
| A1-OSDP | 14 | 14 | reader column moved only |
| B4 | 12 pinStub | 0 | reader 6 + DS160 6 |
| G1 | 14 pinStub | 0 | reader 6 + DS160 8 |
| D2 | 4 | 4 | two head markers and their leaders |
| T1 | 5 pinStub | 0 | Gunnebo card |
| V4 | 2 pinStub | 0 | UTI1 N.C., GND STRT |
| V10 | 5 pinStub | 0 | UTI1 N.C., GND STRT, NTR, PAGE ONLY +, − |

No other door, camera or AV typical changed. The 400 dpi pixel diffs agree: the changed pixels sit only on those stubs, A1's reader column and D2's markers. 13 door regions and 14 AV regions are pixel-identical to the parent. This matches `doors-fixes-6.md` line for line.

## V4 and V10 against Bogen and Edwards (special care)
- **Bogen UTI1** (`bogen-uti1-screws.png`): Bogen draws the UTI1 strips as bare screws and puts a wire only on a screw that is used (in "UTI1 to MVP130BG", only PAGE ONLY T and R). AUX CONTACT order N.C., COM, N.O., GND STRT and TONES order NTR, C, TN match Plot.
- **V4** (`v4-wiring-strip-before-after.png`, `v4-wiring.png`): before, N.C. and GND STRT had a 0.7 pt stub above the circle; now they are bare circles. COM (Red) and N.O. (Black) keep their conductors. The relay art inside the box (blade resting on N.C., N.O. open) was there before and is unchanged; it is not a stub. On the siren's 24 V input board all four terminals are used (IN4 Red, +VS Black, N–GND jumper), so all keep their lead, as Edwards Fig. 6 shows (`edwards-fig6.png`). The jumper's hop over +VS is unchanged.
- **V10** (`v10-wiring-strip-before-after.png`): N.C., GND STRT, NTR and PAGE ONLY + and − lose their stubs. Wired: COM Red and N.O. Black (siren), C Black and TN Red (alert contact), T Blue and R Green (MVP130BG). The far-end TPU60B, the modular cord, the shorting clip and the ground bar are unchanged.
- Electrical sense: correct. The relay closes COM to N.O., which puts +VS on IN4 and sounds the siren (Edwards method 2). GND STRT stays open for a loop-start trunk (note 7). The alert contact closes TN to C. Page audio leaves on PAGE ONLY T/R to the MVP130BG FXS/FXO. Nothing that carries current lost a conductor; only marks on idle screws went away.

## Door regions
- **A1** (11 regions, SE-011 p. 81): all PASS. The reader column now overlays SE-011: no line residual at 0.6 pt in a1-elevations. The only residuals are the Entry caption (approved) and the reader's slashes (approved). The reader block's unused terminals 10 to 5 (and HID's 6, 7, 9, 10 on A1W) have no line, as SE-011. Electrical: L1 reader, L3 contact, L2 REX through the hinge to the lock's NO pair, L4 lock power through box and hinge. A1W HID colors: Red +VDC, Black ground, White D1, Green D0, Orange green LED, Brown red LED. A1-OSDP: A/B White/Green, +12 VDC Red, GND Black.
- **B4** (4 regions, p. 83): all PASS. DS160 strips now carry a line only at Power −/+ and the four used relay terminals, the same screws as SE-011 (`b4-motion.png`). Electrical: L4 Red broken between its dots through the motion relay NC and the button NC, so both break maglock power; button NO to L2.
- **G1** (3 regions, p. 87): all PASS. DS160: lines only at 12-30 V −/+ and relay 1 COMMON/NO. Residuals are the approved L4 home run and the known 0.54 pt box offset. Electrical: strike on L4, motion relay 1 sends REX on L2, contact L3, reader L1.
- **B3** (2 regions, Galaxy p. 127): PASS, pixel-identical to the parent. Contacts in series through the 6644-1 assembly; L2 to both REX switches; L4 through the hinge to the trim.
- **D2** (2 regions, Galaxy p. 129): PASS. The two exit-view head markers now overlay Galaxy's; the only residuals are the revision triangles. Electrical: D1 to the operator's Open Input, button on L2, contact through the 6644-1 on L3.
- **T1** (t1-turnstile-io, Madison p. 76; t1-whole): PASS. The Gunnebo card's Invalid, Enter Disable and Exit Disable have no line, as Madison; Ground, Enter, Exit, FACP and General Alarm are wired as before.
- **D5, G5** (Plot-only presets): pixel-identical to the parent, which passed.

## AV regions
All 16 PASS. Fourteen are pixel-identical to the parent of the fix, which re-audit 6 passed against the same sources; I re-read each pair (`v*.png`). v4-wiring and v10-wiring differ only by the removed stubs, checked above.

## Count

| Region | Result | Region | Result |
|---|---|---|---|
| a1-elevations | PASS | v1-sections | PASS |
| a1-elevations-42x96 | PASS | v1-wiring | PASS |
| a1-key-list | PASS | v1-transformer | PASS |
| a1-home-runs-label-boxes | PASS | v2-elevation | PASS |
| a1-card-reader | PASS | v3-elevations | PASS |
| a1w-card-reader | PASS | v3-wiring | PASS |
| a1-door-contact | PASS | v4-wiring | PASS |
| a1-lock-rex | PASS | v4-elevation | PASS |
| a1-hinge | PASS | v5-elevation | PASS |
| a1-whole | PASS | v6-elevation | PASS |
| a1-osdp-whole | PASS | v6-wiring | PASS |
| b4-whole | PASS | v7-sections | PASS |
| b4-elevations | PASS | v8-wiring | PASS |
| b4-motion | PASS | v9-wiring | PASS |
| b4-push-maglock | PASS | v10-wiring | PASS |
| g1-whole | PASS | v10-rack | PASS |
| g1-elevations | PASS | | |
| g1-wiring | PASS | | |
| b3-whole | PASS | | |
| b3-elevations | PASS | | |
| d2-whole | PASS | | |
| d2-wiring | PASS | | |
| t1-turnstile-io | PASS | | |
| t1-whole | PASS | | |
| d5-whole | PASS | | |
| g5-whole | PASS | | |
| **Doors** | **26 of 26** | **AV** | **16 of 16** |

Defects left: none. Open rulings for Isaiah are unchanged: B4 Green/White, A1-OSDP door size, G1 L4 wording, V10 two racks, the A1 code.
