# W3 Drawing — progress

Branch `v2/drawing`, worktree `C:\Users\icalvo\Projects\Plot-w3-drawing`. Foundation `02aad24`.

The contract is `docs/ui/design-spec-v2.md` §4, §5, §8, §11 and
`docs/research/survey-draw-and-scroll.md` §1–7, §9, §10. Acceptance items 25–30, findings SH-1…SH-25.

## Rules this session follows

- Owned files only: `src/sheet/desk-tools.ts` (except `bindUnderlay`, which W2 is moving out),
  `draw-ui.ts`, `select-ui.ts`, new `handles.ts`, `hit.ts`, `src/document/shapes.ts`, `select.ts`,
  new `src/document/drawing-geometry.ts`, `src/styles/draw.css`, and the four owned tests.
- Frozen-file needs go to `docs/ui/integration-requests/w3.md`, never a local edit.
- Dev server on port 5403 with `PLOT_JOBS_ROOT` in `%TEMP%\plot-w3-jobs`.

## Plan

1. Pure geometry first: `drawing-geometry.ts` (gesture gates, arrowhead frame, marquee semantics),
   `handles.ts` (handle sets, sqrt sizing, culling, cursors), `hit.ts` (screen-px tolerance).
2. Document actions for move / resize / rotate / endpoint on Shapes, in `shapes.ts`.
3. Rewire `desk-tools.ts` gestures: window-bound pointer handlers, one gesture one checkpoint.
4. Selection overlay in `select-ui.ts` + `draw.css`.
5. Browser pass at 1440×900 and 390×844, screenshots in this folder.

## Status

- [ ] Step 1 pure geometry
- [ ] Step 2 document actions
- [ ] Step 3 gestures
- [ ] Step 4 overlay
- [ ] Step 5 browser pass

## Log

- Read the build plan, the spec, the Survey report and the SH findings. Nothing built yet.
