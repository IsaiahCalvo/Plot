# UI and print audit, round 20

2026-10-07, on `claude/gallant-brahmagupta-12ilw6`. Isaiah's two comments on the color popover first (the coordinator made them top priority mid-round), then round 19's Left list, then a fresh pass over pages and desk areas that rounds 17 to 19 did not cover. Compared against the Schneider guide (`docs/design/schneider-guide/`, `tokens.json`) and Rayon (`docs/ui/rayon-parity-audit.md`). Calls marked **made by Claude** are dated 2026-10-07, and Isaiah may overrule them (`docs/spec/v2/typicals-decisions.md`, "UI audit 20").

## How

- **Printed set.** The Sample School written to a throwaway jobs root in the worktree (`scripts/audit-ui-19-job.ts`), issued with `plot job issue` (now 24 pages, 11x17). Type sizes measured per page with PyMuPDF, pages rendered with pdftoppm.
- **Desk.** The built site (`npm run site:build`, served from `dist-site`) at 1440 x 900, driven by `scripts/audit-ui-20-color-look.mjs` (with `AFTER=1`, the checks in `audit-ui-20-color-checks.mjs`). The same script with the old code took the "before" pictures.
- **Opacity on paper.** `scripts/audit-ui-20-opacity-pdf.ts` writes one page with a line under a blue fill at 100, 50 and 20 percent and a red outline at 40 percent.
- **Pictures** (`round-20/`): `before-*` and `after-*` desk, `p*` print.

## Fixed

### Isaiah's color popover comments

| He said | Now | Where | Picture |
|---|---|---|---|
| "make these selections like" HeroUI's ColorSwatchPicker | Every swatch row (the popover's Drafting colors and Recent, the Next shape colors, a Layer's colors) is round swatches in a grid, one radio group per row. The picked swatch has a ring with a gap and a check (dark on light colors). Swatches grow a little on hover and press. Tab lands on the picked swatch, the arrow keys move between them (Up and Down by row), and Space or Enter picks. A pick keeps the popover open. **Made by Claude.** | `shell/swatch-picker.ts`, `styles/swatch.css`, `color-popover.ts`, `tool-paint-panel.ts`, `sheet/layers-menu.ts` | `before-d11-fill-popover`, `after-d11-fill-popover`, `before-d12-layer-swatches`, `after-d12-layer-swatches`, `after-d10-next-shape-swatches` |
| The bottom bar: "a color picker, an input for the hex number, an input for the opacity", with "sliders for color and opacity above it" (Kibo UI's picker) | Under the saturation square: a round hue bar, an opacity bar over a checkerboard, then one row with the eyedropper (Chrome and Edge, hidden elsewhere), the hex field (3, 6 or 8 digits, with or without #) and the opacity field (0 to 100). Each control shows the others' changes. Each change is one undo step. Bad words say how to type them. It fits at 390 px. **Made by Claude.** | `color-popover.ts`, `color-popover-parts.ts`, `styles/color-picker.css`, `icons.ts` (Lucide pipette) | `after-d13-fill-popover-opacity`, `after-d15-popover-at-390` |
| Opacity must really change the fill and outline, on the desk and on paper | A Fill and an Outline each save an opacity (left out at 100 percent, so old jobs read the same). The desk paints it (`opacity`, `stroke-opacity`). The PDF prints it with graphics states (`ca` for fills, `CA` for strokes), so line work under a see-through fill shows on paper. **Made by Claude.** | `fill-style.ts`, `fill-style-actions.ts`, `shapes.ts`, `fill-paint.ts`, `print-shapes.ts`, `pdf-write.ts` (`strokeAlpha`), `draw-ui.ts` | `after-d14-desk-opacity`, `p20-opacity-on-paper-1` |

Found while testing it: **the arrow keys inside the popover nudged the picked shape** on the desk, and the swatch or bar never moved, because the desk's window-level key handler took them first. The desk now leaves keys alone inside the color popover, a swatch row, a slider, a list or a menu (`shell/own-keys.ts`, one guard line in `desk-tools.ts`'s key handler).

### Round 19's Left list

| # | Round 19 said | Now | Where | Picture |
|---|---|---|---|---|
| 2 | O01's detail words print at 3.64 to 3.85 pt. | **Fixed.** Measured again: it was not only the pole detail. Three to a Sheet, every camera detail was too wide or too tall for 5.04 pt. Schneider's O01 holds two details, so a camera Sheet now holds two, and a detail still too tall for its column (the pole camera) stands its mounting view beside its wiring. O01 to O03 print their body words at 5.15 to 5.31 pt. The sample is 24 pages (O03 is new). **Made by Claude.** | `typicals.ts` (camera columns 2), `detail-layout.ts` (`fitColumn`) | `p21-o01-two-columns-21` |
| 3 | Pole cameras print 8 ft; the site note says 14 ft. | **Fixed.** N12 and N13 mount at 14 ft. N01 prints 14 ft, and Reach is worked from 14 ft. A Mount Height you type now drives Reach and the cone too. **Made by Claude.** | `presets/camera-pole-ptz-lpr.ts`, `view-cone-resolve.ts` | |
| 4 | Renaming a closet re-homes its Devices. | **Fixed.** A rename carries every home run's "TO" words ("MDF", "MDF (120)") and any boxed "MDF (120)" tag with it, in one step. Renaming the MDF keeps all 54 Devices where they were, after save and reopen too. **Made by Claude.** | `closet-rename.ts`, `model.ts` | |
| 1 | L01's fail-secure sentence. | **Waiting on Isaiah.** | | |
| 5 | Pendant cameras' Ceiling Type. | **Left blank**, as asked. | | |
