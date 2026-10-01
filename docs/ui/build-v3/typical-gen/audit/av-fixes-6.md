# AV typicals: fixes for re-audit 5 (4 defects)

Date 2026-10-01. Input: [av-reaudit-5.md](av-reaudit-5.md) and its crop pairs. Renders rebuilt with `scripts/typical-gen/review.mjs` (`REVIEW_ONLY=av`, `SCHNEIDER_DIR`, `BOGEN_DIR`; `RCH_AV_PDF` from `SCHNEIDER_DIR`). I rasterized the changed SVGs with Playwright and compared them by eye with the crop pairs.

## Fixes

| # | Region | Defect | Change |
|---|---|---|---|
| 1 | v4-wiring 1 | The N–GND jumper crossed the +VS lead plainly, which reads as a joint and would short the siren supply. | Where a jumper between a device's own screws passes a wire, it now draws a semicircular hop over it, as Edwards 5530M Fig. 7 does (Fig. 6 hops the +VS lead instead; corrected after re-audit 6) (`av-wiring-ends.ts`). The jumper hops +VS; nothing else changes. Cable conductors still cross plainly, as SE-011 M3 draws them. |
| 2 | v3-elevations 1 | Exterior title "Surface Wall Mounted - Exterior". | "Concrete Surface Wall Mounted - Exterior", N2's wording (`presets/av-speakers.ts`). |
| 3 | v4-elevation 1 | Title "Surface Wall Mounted - Interior". | "Concrete Surface Wall Mounted - Interior", N2's title (`presets/av-alerts.ts`). |
| 4 | v1-transformer 1 | 1W landed on the bottom of the T725 primary and COM on the top, flipped against Bogen. | The tap (70 V) now lands on the top end and COM on the bottom end, as in Bogen's "Speaker with Recessed Volume Control Assembly" (`av-wiring-devices.ts`). |

## Note on fix 4

Bogen's strip puts the tap screw left of COM, and the transformer sits to their right. With both leads coming in from the left, tap to the top and COM to the bottom must cross. So COM now leaves its screw to the right, runs over the transformer and speaker, down their right side and under them to the bottom end. The tap drops straight to the top end. The leads do not cross. The same speaker box appears in v1-wiring, v9-wiring and the wiring parts of v1-sections and v2-elevation; all were rebuilt and checked.

## Left for Isaiah

- V10's two racks and the A1 code for CAT6 are still open rulings.
- The concrete hatch spacing observation from re-audit 5 is unchanged.

## Files

`src/document/typical-gen/`: `av-wiring-ends.ts`, `av-wiring-draw.ts` (comment), `av-wiring-devices.ts`, `presets/av-speakers.ts`, `presets/av-alerts.ts`, plus the AV review renders. No camera, door or device-model file was touched.

Checks: `npx tsc -p tsconfig.json --noEmit` is clean. `npx vitest run --maxWorkers=2 --exclude "**/*walk*"` passes: 114 files, 1468 tests.
