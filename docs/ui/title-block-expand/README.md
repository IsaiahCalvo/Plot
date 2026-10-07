# Title block mode: the blue edge and Expand

Isaiah's comment (2026-10-07): the blue box round the title block stood off it; turn the title block's own border blue instead, and give a way to see the title block big and level to type in, with the Sheet dimmed and blurred behind it. Rulings: `docs/spec/v2/typicals-decisions.md`, "Title block Expand".

Pictures from `scripts/title-block-expand-look.mjs` (before = the build at a259a0a):

- `before-mode-*.png`, `after-mode-*.png`: Title block mode, the old separate box and the new blue edge, with Expand on the strip.
- `before-edge-zoom-titleBlock.png`, `after-edge-zoom-titleBlock.png`: the company box's corner at 4x. The blue now sits on the title block's own edge. `*-edge-zoom-sheet.png` is the same corner out of the mode.
- `after-mid-vertical-*.png`: Expand 90 ms into its 280 ms flight, the title block turning level as it grows.
- `after-expanded-vertical-*.png`: the big copy, with the caret in the field he was in. Only the canvas dims and blurs.
- `after-mid-collapse-*.png`: Collapse on its way back.
- `after-mode-level-*.png`, `after-mid-level-*.png`, `after-expanded-level-*.png`: a test-only title block along the Sheet's foot (Plot has none yet; the picture says so). It rises with no turn.
- `after-look.jsonl`: what the look script measured: live typing both ways, Esc, a click on the dim, Collapse, Done, Ctrl Z, Undo and Redo, reload, no sideways page scroll at 390, and reduced motion.

Tests: `test/title-block-expand.test.ts` and `test/title-block-expand-walk.test.ts`.
