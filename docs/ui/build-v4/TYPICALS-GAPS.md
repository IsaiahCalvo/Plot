# Typicals that had no drawing

Built 2026-10-03 from CLI-E2E's "Left" list (`docs/ui/build-v4/CLI-E2E.md`): Devices on C1, M4, M8, M9 and the AMP Block raised Issue's spec-fact warnings (no back box, voltage, label, panel termination) because their Typicals were forms with no drawing, and the AMP Block had no Typical at all. A grep of the library found no other Typical whose drawing kind is `none`, and none prints "Typical to be issued".

| Code | Library id | What | Preset |
|---|---|---|---|
| C1 | `lib-door-c1` | Schlage AD-400 wireless lock at the door, on its gateway (M4). No cable | `presets/door-wireless-c1.ts` |
| M4 | `lib-misc-m4` | Schlage PIM400-485 on the wall near the panel, one L6 to the panel's reader port | `presets/gateway-pim.ts` |
| M8 | `lib-misc-m8` | Point-to-point radio, no product named: roof mast, Ethernet surge protector, A7 to a PoE injector | `presets/radio-ptp.ts` |
| M9 | `lib-misc-m9` | Ubiquiti airFiber 60 LR, the same section with the AF60-LR and its 48 VDC PoE adapter | `presets/radio-ptp.ts` |
| V18 | `lib-av-v18` | Bogen NQ-A4060-G2 (V17's amplifier) on its own in a 10U wall cabinet; the AMP Block's default | `presets/av-nyquist-amp.ts` |

Library rows: `typicals-builtin.ts` (C1, M4), `typicals-builtin-radio.ts` (M8, M9), `typicals-builtin-av.ts` through `av-index.ts` (V18). Block default: `block-defaults.ts` (`block-amp` → V18). Stencils, drawn from published sizes (`symbols/products/drawn.ts`, no logos): `ubiquiti/` (AF60-LR, ETH-SP-G2, the 48 V PoE adapter) and `hand/` (PIM400-485, the generic radio; the generated `schlage/` folder is rewritten by `extract-products.py`, so hand-drawn looks live apart). Test: `test/typicals-gaps.test.ts`. Review renders: `docs/ui/build-v3/typical-gen/review/lib-{c1-wireless-lock,m4-wireless-lock-gateway,m8-ptp-radio,m9-af60-lr,v18-nyquist-amplifier}-plot.png`, listed in `review/manifest.json` (`scripts/typical-gen/review-gaps.mjs`).

## Sources

- **AD-400, PIM400-485**: the C2 sources in `docs/ui/build-v3/typical-gen/wireless-lock-vape.md` (data sheets 104446, 104447; user guides 104387, 24303034; Verkada's AD Series setup page). PIM400-485 user guide p.7: four #6 screws through the enclosure, "MOUNT THIS SIDE UP"; p.3: NEMA 4 enclosure.
- **AF60-LR**: Ubiquiti data sheet (`dl.ubnt.com/ds/af60-lr_ds`) p.2: Ø413 x 360 mm (Ø16.3 x 14.2 in) with mount; Precision Alignment Kit for a Ø1-3 in pole; 18 W max; passive PoE, 48 VDC ± 10 %, from the 48 VDC 0.65 A gigabit PoE adapter in the box. Beam and reach: `radio-range.ts`.
- **ETH-SP-G2**: Ubiquiti data sheet: 91 x 61 x 32.5 mm, two RJ45, ground screw.
- **NQ-A4060-G2**: `docs/reference/paging-design.md` 4a and V17 (2 x 120 W at 70 V bridged, 2U, RJ45, line cord).

## Checks

Circuit checker: all five pass with no exceptions; every terminal has a role. Generator: no conflicts, no crossings, nothing undrawn. A new job with a C1 door, an M4, an M8, an M9 and an AMP has no spec-fact warning (`test/typicals-gaps.test.ts`).

Run 2026-10-03: `npx tsc --noEmit` clean; `npx vitest run --maxWorkers=1 --exclude "**/*walk*"` 228 files, 2784 tests pass (3 skipped); `npm run test:walk` 97 steps, 0 failures; `npm run site:build` built.

Not done: the independent reviewer pass from the plot-new-system skill (no subagent tool in this session); the renders were checked by eye. Still flagged by spec facts elsewhere in the library (not in this slice): voltage on A2, M7, V4, V7, V8, J1-J3, X3, X12, Z2-Z4, Z8; termination on V11, V14-V16, X2-X6, X9-X11, Z7, Z8; label on X7, X9, Z6; back box on Z2, Z3, Z6.
