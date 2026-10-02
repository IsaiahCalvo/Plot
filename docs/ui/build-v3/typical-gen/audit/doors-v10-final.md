# Final audit: door typicals and V10

Independent auditor, 2026-10-02. Commit `912169c`, branch `claude/gallant-brahmagupta-12ilw6`. I did not build or fix these typicals. No code was edited. Method: `PROTOCOL.md`, plus the approved rulings in `docs/spec/v2/typicals-decisions.md` (Isaiah's cabling rules, lock home run, DS160 DIP notes, two-line push button name, G1 strike home run).

**Result: 24 of 26 door regions PASS (b3-whole, b4-whole fail). V10: v10-wiring PASS, v10-rack 1 minor defect. 3 defects in all.**

## How I looked
- Plot side: a scratch copy of `scripts/typical-gen/review.mjs` changed only in its output folder and DPI (400). Same env as the earlier AV audits: `SCHNEIDER_DIR=<scratchpad>/schneider/references/schneider`, `BOGEN_DIR=<scratchpad>/stencil-downloads/stencils/bogen/connectivity-drawings`, `RCH_AV_PDF` = the RCH AV System Shop Drawings PDF. Four batches of 7 regions. Nothing under `review/` or `src/` was written.
- Source side: the same script's PyMuPDF crops at 400 dpi (SE-011 pp. 81, 83, 87; Galaxy pp. 127, 129; Madison p. 76; Bogen "UTI312 to TPU Amplifiers"; RCH AV p. 15).
- Each door region: source | Plot | overlay (red = source only, blue = Plot only, 4 px tolerance), with every residual blob listed and read on the page.
- What changed since the last full pass (`b671639`): the committed review SVGs were diffed. Door changes come only from `d10934b` (cabling rules): B3, B4, D2, D5, G1. V10 changed in `fed6cc1` and `4dc1da4`. Every other door region is unchanged and its residuals are the ones already ruled on (Entry/Exit captions, slashed terminals, sheet border, revision deltas).
- Sources for V10: UTI1 manual 54-2095-01A (`uti1_manual.pdf`), TPU manual 54-5900-01F, Bogen "UTI312 to TPU Amplifiers". DS160 relay states: Bosch DS160/DS161 instructions (2001) §4.2 and §4.3.1 (`ds160-relay-table.png`).

## Electrical check, wire by wire (changed doors)
- **B4** (`b4-splices-pass.png`). L2 at the sensor: Black on 12-30 V (−), Red on (+), Green on relay 1 COMMON, White on relay 1 NO. In the box the button's NO pole (D1 White, Green) is dotted onto L2 Green/White, in parallel with relay 1 C–NO: a clean REX pair. The button does **not** touch Red/Black, so pressing it cannot join + to −. L4 Red: supply → E1 Red → relay 2 NC → C → E1 Black → D1 Black → NC pole → D1 Red → L4 Red → maglock. The two dots on L4 Red have no line between them, so both the sensor and the button break maglock power in series. L4 Black runs straight. DIP picture 1, 2, 3, 5, 6, 7 ON and the note line match the ruling. With switch 3 ON (fail safe), Bosch §4.2 shows C–NC closed in normal standby and open on motion or power loss. So NC–C is the right pair for maglock power (Bosch §4.3.1 wires the maglock the same way). The two-line button name is present.
- **G1**: L2 passes through the box unbroken. Black/Red to sensor power, Green COMMON / White NO relay 1 = REX. L4 is the approved home run to the strike's Red/Black. The DIP note "DIP 1, 3, 7 ON: LED on, fail safe, 0.5 sec, high sensitivity" sits under the picture. PASS.
- **B3**: L2 has four conductors. White/Green go to the 6644-1 Blue leads, the assembly's two Black leads go to the lower L2 White/Green, then through the hinge Wt/Gn to both REX switches. Red/Black stop short over "Spare". L4 runs through the hinge Rd/Bk to the trim. The wiring is electrically right, but see defect 1.
- **D2** (`d2-spare-pass.png`): L2 White on NO, Green on C at the button. The spare Red/Black fork off the run and stop over "Spare", as Galaxy p. 124. D1 goes to the operator Open Input, and L3 goes through the 6644-1. PASS.
- **D5**: L2 Green/White go to the button NO pole. Red/Black break out and stop short (now drawn). L4 Red is broken between its dots through the NC pole. The strike is on L4. PASS.
- Counts: lock cables have 2 conductors and contact cables have 2 everywhere. Readers have 4 (OSDP), and A1W has 6 (HID: Red +VDC, Black GND, White D1, Green D0, Orange green LED, Brown red LED). Galaxy's 8-pin Wiegand reader on 4 conductors (B3, D2) is still the open flag in the rulings and is not counted.

## Defects

1. **B3: the L4 column, its LU tag and home-run words, the hinge caption and the resistor assembly moved 0.094" left of Galaxy p. 127** (`d1-b3-l4-column.png`).
   - Where: b3-whole, wiring view. `To Lock Power Supply`, `LU-310-Ryyzz`, the L4 tags (x 1.6756 → 1.5818 in), `Electrified Power Transfer Hinge` (1.5174 → 1.4236), `Resistor Assembly`, `1K`, `GRI 6644-1`, and the lower `L2` tag all shifted by the same 0.0938". The cabling-rules commit `d10934b` caused this. At `b671639` the L4 column overlaid Galaxy exactly (column x 278 px at 200 dpi in both); now Plot is at 259 px.
   - Galaxy: L4 sits 0.37" left of L2. The resistor assembly hangs under the L2 breakout's left pair.
   - Plot: the four-conductor fan widens to the left, and everything to its left was pushed over. The approved difference covers the conductor count and colors, not a layout shift.
   - Fix: keep White/Green at the x of Galaxy's Red/Black (so the assembly stays put) and fan the spare Red/Black to the right of them, as SE-011 A1 does. Then put L4, its tag and the hinge caption back at Galaxy's x.
2. **B4: the sensor's power pair, L2 Red/Black, is not drawn in the junction box** (`d2-b4-l2-in-box.png`).
   - Where: b4-whole, junction box, L2 column. Under both the top and the bottom L2 tags in the box, Plot breaks L2 out to Green and White only. At the sensor, the same L2 lands four conductors (Black −, Red +, Green C, White NO).
   - Rule: "Every wire goes through the junction box as Schneider draws it, so terminations can be tested there." Under the four-conductor rule, Red/Black carry panel power to the DS160. Here they leave the panel, vanish in the box and reappear at the sensor. D5 got the same fix ("four in the data, only two drawn in the box"); B4 did not.
   - Fix: draw L2 Red and Black from the top breakout straight down to the lower breakout (spliced through, no dots onto D1), next to Green/White.
3. **V10 rack: key 7's leader (ground bar) runs through the rack's bottom-left corner and rail** (`d3-v10-key7-leader.png`).
   - Where: v10-rack, keys 3 and 7. Key 3 (the rack) lands on the rack frame. Key 7's leader crosses that same corner and the inner rail to reach the ground bar's left end. At print size it reads as a second pointer to the rack.
   - `v10-fixes-2.md` says "no leader crossing a part"; this one does.
   - Fix: land key 7 on the ground bar's face from below or the right, or drop the bubble below the rack and run a clear horizontal leader into the bar.

## V10 against Bogen
- **v10-wiring: PASS** (`v10-tel-pass.png`).
  - UTI1 PAGE ONLY T → TPU60B TEL T on Blue, R → TEL R on Black. This matches Bogen's UTI312-to-TPU drawing (Blue on the left TEL screw, Black on the right). PAGE ONLY + and − (24 VDC) are left open, which is right for a dry-loop input (TPU p. 6).
  - The trunk enters TRUNK/PAGE PORT by modular cord, with GS/LS at LS and TRUNK/STATION at TRUNK (UTI1 p. 7). GND STRT is open (p. 8). The alert contact is on C Black / TN Red, with NTR idle (pp. 11, 13). AUX COM Red / N.O. Black go to the siren (p. 11).
  - The TPU's 70 V Red / COM Black go to U1. The COM–GND shorting clip is drawn and GND Green goes to the ground bar (TPU p. 8; Bogen rings COM and GND). Both units go to the power strip.
  - Notes 1 to 8 read correctly, including the Tip/Ring polarity sentence in note 7.
- **v10-rack: 1 defect (3).**
  - The TPU60B is on the RPK82 at the top with about 2.2" open below it (TPU p. 5).
  - The UTI1 is drawn 12.2 x 5.2 in on its shelf (UTI1 p. 18).
  - Then come the power strip and the ground bar. All of it sits inside the 21" (12U) rack, and the 48" dimension runs to the rack's center.
- Advisory, not counted: Bogen draws six output screws (70 V, three taps, COM, GND) and a full input strip on the TPU. Plot draws only TEL T/R and 70 V, COM, GND, while it shows every UTI1 screw. A1 "TEL BAL" and the TGB bond (earlier advisories) are still open.

## Count

| Region | Result | Region | Result |
|---|---|---|---|
| a1-elevations | PASS | b4-push-maglock | PASS |
| a1-elevations-42x96 | PASS | g1-whole | PASS |
| a1-key-list | PASS | g1-elevations | PASS |
| a1-home-runs-label-boxes | PASS | g1-wiring | PASS |
| a1-card-reader | PASS | b3-whole | **1 (defect 1)** |
| a1w-card-reader | PASS (HID swap) | b3-elevations | PASS |
| a1-door-contact | PASS | d2-whole | PASS |
| a1-lock-rex | PASS | d2-wiring | PASS |
| a1-hinge | PASS | t1-turnstile-io | PASS (terminal words) |
| a1-whole | PASS | t1-whole | PASS |
| a1-osdp-whole | PASS | d5-whole | PASS |
| b4-whole | **1 (defect 2)** | g5-whole | PASS |
| b4-elevations | PASS | v10-wiring | PASS |
| b4-motion | PASS | v10-rack | **1 (defect 3)** |

Doors: 24 of 26 PASS. V10: 1 of 2 PASS. Open rulings unchanged: Galaxy 4-conductor Wiegand (B3, D2), A1-OSDP door size, the A1 code for CAT6.
