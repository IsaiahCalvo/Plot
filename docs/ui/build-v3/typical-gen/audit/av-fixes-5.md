# AV typicals: fixes for re-audit 4 (7 defects)

Date 2026-10-01. Input: [av-reaudit-4.md](av-reaudit-4.md) and its crop pairs. Renders rebuilt with `scripts/typical-gen/review.mjs` (`REVIEW_ONLY=av`, `SCHNEIDER_DIR`, `BOGEN_DIR`; `RCH_AV_PDF` from `SCHNEIDER_DIR`). I rasterized the changed SVGs at 3x and compared them by eye with the crop pairs, Bogen's SPT15A tap sheet and the UTI1 manual addendum.

## Fixes

| # | Region | Defect | Change |
|---|---|---|---|
| 1 | v10-wiring 1 | Note 7 said trunk disconnect is on by default. | Note 7 now says it is off by default (feature code 14, UTI1 manual addendum). The typical leaves it off, because it works only if the PBX gives disconnect supervision on that trunk port (manual p. 7). If the port has it, enable it (code 15) so the UTI1 releases the trunk when a caller leaves the page line open. |
| 2 | v10-wiring 2 | Jack read "TRUNK/ PAGE PORT" on one line. | Bogen's two lines, "TRUNK/" over "PAGE PORT". A jack name may now break on a newline; the box grows for the extra line (`av-wiring-devices.ts`). |
| 3 | v1-sections 1 | Gypsum view did not name the Cable Connector or the Speaker Terminal Strip. | Both are named again. The hanger, the left support wire and the rails close a cell round the can top, so the words sit inside it, flush left just inside the hanger, broken to fit ("Cable / Connector", "Speaker / Terminal / Strip"). Their leaders run down to the parts and cross no hanger, rail or framing line; the strip's leader enters the can, as in the lay-in view (`av-section.ts`; `stackCallouts` takes an optional shorter `knee`). The lay-in view is unchanged. |
| 4 | v1-sections 2 | Cable words "thru J-hooks". | N1's words: "16/2 Speaker Cable / thru J-hooks or 3/4" conduit". |
| 5 | v3-elevations 1 | Interior view titled "Surface Wall Mounted - Interior". | "Recessed Wall Mounted - Interior", N2's title for that construction. |
| 6 | v3-wiring 1 | The selector's wiper ended on a bare coil bend. | Seven tap points (Bogen's positions 1 to 7) are drawn on the primary, each a stub from the winding to a dot on the coil's left line, position 1 at the top and 7 nearest the common end. The wiper's arrowhead lands on the fourth dot (Position 4, 7.5 W at 70 V). |
| 7 | v7-sections 1 | Cable words broke over three lines. | N1's two lines: "CAT6 Cable / thru J-hooks or 3/4" conduit". |

## Left for Isaiah

- V10's two racks and the A1 code for CAT6 are still open rulings.
- The gypsum view breaks "Speaker Terminal Strip" over three lines to fit the framing bay. The lay-in view keeps it on one line. If he wants one line, the only room is outside the hanger, and that leader would cross it.

## Files

`src/document/typical-gen/`: `av-section.ts`, `av-view-parts.ts` (optional `knee`), `av-wiring-devices.ts`, `presets/av-speakers.ts`, `presets/av-ip.ts`, `presets/av-head-end.ts`, `presets/av-head-parts.ts`, plus the AV review renders. No camera, door or device-model file was touched.

Checks: `npx tsc -p tsconfig.json --noEmit` is clean. `npx vitest run --maxWorkers=2 --exclude "**/*walk*"` passes: 114 files, 1468 tests.
