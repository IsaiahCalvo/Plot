# Door cable-code fixes

Fixes for the three defects in `doors-v10-final-2.md`, 2026-10-02. Only B3, G5, T1 and the cable table were touched. Rule-driven differences are logged in `docs/spec/v2/typicals-decisions.md` ("Cable-code fixes").

## 1. B3: lower REX cable (L2) now has four conductors
- `L2b` (`presets/door-pair.ts`) carries White, Green, Red, Black. White/Green stay on the hinge pins at Galaxy's x (`boxCenter`), so the hinge, its pin count and the column do not move.
- Red/Black are spare. They rise from the regroup to the cable's first splice row and stop, with Galaxy's word "Spare" over them, as the upper L2 marks its spares.
- Drawing: `wiring-splices.ts` now draws spares on a cable that starts in the box (before, it threw "starts in the box but no splice names it"). No other typical has such a cable, so no other render changed.
- Crop: `doors-cable-fixes/b3-lower-l2.png` (Galaxy p. 127 | Plot).

## 2. G5: D1 shows all four conductors
- The operator output (`presets/openings.ts`) keeps Red on Open Input and Black on Common, and adds White/Green as spares. They break out under the tag and stop short with their color words, as A1's L2 does.
- Crop: `doors-cable-fixes/g5-d1.png`.

## 3. T1: codes from the one table
- FACP: `2C#18AWG` becomes **E2** (18AWG, 2 conductors), which is exactly that cable. The table already had the row, so no row was added.
- Valid outputs (TS-PEDX-IN-VALID, TS-PEDX-OUT-VALID): **E1** (22/2, door relays) in place of L4, the lock cable. They are dry relay outputs that close Enter or Exit to Ground. The cable ids are now `VI` and `VO`.
- D1 (TS-PED1-IN-Alarm, 18/4) keeps Madison's code and now shows White/Green as spares.
- The label boxes, words, landings and shared-return splice are unchanged.
- Crop: `doors-cable-fixes/t1-codes.png`.
- `cable-codes.md`: the D1, E1 and E2 rows name these uses. The 550 Madison line notes L4 on the valid outputs and the uncoded "2C#18AWG".

## Checks
- New test (`test/door-cabling-rules.test.ts`): every B3, G5 and T1 cable code is a table row, and each cable draws exactly the table's conductor count. T1 has no L4. B3 prints "Spare" twice.
- Circuit checker (`test/circuit`, every built-in door): passes, 0 problems, no exceptions.
- Renders rebuilt with `review.mjs` (`REVIEW_ONLY=b3-whole,b3-elevations,g5-whole,t1-whole,t1-turnstile-io`, `SCHNEIDER_DIR` set). Only those regions changed. A full run without `BOGEN_DIR` drops the AV regions from `manifest.json`, so the per-region run is the right one.
- `npx tsc -p tsconfig.json --noEmit` clean; `npx vitest run --maxWorkers=1 --exclude "**/*walk*"`: 122 files, 1736 tests pass.
