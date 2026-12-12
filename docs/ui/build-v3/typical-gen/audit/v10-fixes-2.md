# V10 fixes 2: the five defects from v10-head-end-audit

Date 2026-10-02. Fixes every defect in `v10-head-end-audit.md`. The wiring was sound and is unchanged.

## Defects

| # | Defect | Fix | Where |
|---|---|---|---|
| 1 | The UTI1 shelf sat right on the TPU60B. TPU manual p. 5 wants the amplifier at the top of the rack (or 12" open above it) and at least 2" (1 rack space) open below it. | The rack now runs from the top: TPU60B on its RPK82 (5U, with only the 1/2" rail margin above it and nothing else), 2" open, the UTI1 standing on the shelf, the power strip, the ground bar. All of it fits in the 12U (21") rack. The in-rack centre heights in the preset now match that layout. | `src/document/typical-gen/av-rack.ts` (`AMP_CLEAR_IN = 2`), `presets/av-head-end.ts` |
| 2 | The UTI1 was drawn 8.5 x 1.75 x 8 in, a 1U box. | Bogen's size, UTI1 manual p. 18: 12-3/16 W x 5-1/4 H x 2-1/2 D in (12.19 x 5.25 x 2.5). It is a wall-mount box (p. 6), so the elevation draws its face, 12-3/16 wide and 5-1/4 high, standing on the shelf. The shelf drops to fit the tallest unit on it. | `presets/av-head-parts.ts`, `av-rack.ts` |
| 3 | TPU manual cited as 54-9000-01F. | 54-5900-01F, the number printed on the document. | `presets/av-head-end.ts` comment, `docs/reference/typicals/component-primer.md`, `v10-head-end.md` |
| 4 | Plain-English step 2 said the UTI1 makes the port "think it is talking to a phone". | Step 2 now says the UTI1 supplies talk battery to the phone system's trunk port, the way a phone company line does. Step 1 now says "trunk port" too. | `v10-head-end.md` |
| 5 | Note 7 left out the Tip and Ring polarity warning. | Note 7 adds: the centre two conductors of the TRUNK/PAGE PORT jack are Tip and Ring (24 VDC) and have a specific polarity; if the trunk port needs the opposite polarity, use a reversing modular cord or reverse Tip and Ring at a modular block (UTI1 manual p. 7). | `presets/av-head-end.ts` note 7 |

## Rack layout, inches down from the rack top (rack centre 48" AFF, top 58-1/2")

| Item | From | To | Centre AFF |
|---|---|---|---|
| RPK82 with TPU60B (5U) | 0.5 | 9.25 | 53.6 |
| Open, TPU manual p. 5 | 9.25 | 11.25 | |
| UTI1, face 12-3/16 x 5-1/4 | 11.25 | 16.5 | 44.6 |
| Shelf | 16.5 | 16.75 | 41.9 |
| Power strip (1U) | 17.25 | 19.0 | 39.6 |
| Ground bar | 20.0 | 20.5 | 38.3 |

The TPU60B body is 8-3/8 high, centred in its 5U, so the clear space between it and the UTI1 is a little over 2".

## Test

`test/typical-gen-av.test.ts`, new case "V10 rack": the amplifier is the top item in the rack with nothing above it, at least 2" sits between it and the UTI1, the UTI1 is drawn 12.19 x 5.25, everything stays inside the rack, and note 7 carries the polarity sentence.

## Renders

Rebuilt with `REVIEW_ONLY=v10-wiring,v10-rack`, `SCHNEIDER_DIR=references/schneider`, `BOGEN_DIR=<scratchpad>/stencil-downloads/stencils/bogen/connectivity-drawings`, `RCH_AV_PDF` = the Rock Center AV PDF. `v10-rack-plot.png` and `.svg` changed; `v10-wiring-plot` is byte-identical (the wiring does not use the UTI1's size). I looked at `v10-rack-plot.png` and at the whole V10 sheet at 150 dpi: the TPU60B at the top, a clear gap, the larger UTI1 on its shelf, keys 1 to 8 in order down the left column with no leader crossing a part, and note 7 reads in full with no overlap.

## Checks

- `npx tsc -p tsconfig.json --noEmit`: clean.
- `npx vitest run --maxWorkers=1 --exclude "**/*walk*"`: 1539 passed, 17 skipped. Three files that start a dev server (notes-typing, title-block-pixels, viewport-mode) fail in this worktree because it has no `node_modules/vite`; that has nothing to do with this change. (The first run also caught "centre" in note 7 under the American-spelling test; it now reads "center" and that test passes.)

## Not changed

- Advisory A1 ("TEL BAL" on the TPU input) and the TGB bonding advisory are left as they were; the audit did not count them.
- V4 shares the UTI1 part. Its UTI1 is a remote wiring box there, so the new size does not change V4's drawing.
