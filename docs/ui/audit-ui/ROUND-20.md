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

### Isaiah's three follow-ups on the popover (live v118)

| He said | Now | Picture |
|---|---|---|
| "All these items need to be in the same row ... The alignment is just terrible." | base.css gives every label a bottom margin and every input a top margin and padding, so the eyedropper sat 5.2 px below the fields and "#" and "%" sat 2.2 px off the words. The foot is now one row that never wraps. The eyedropper, hex field and opacity field are 28 px boxes with one 7 px corner radius. "#" and "%" sit inside their fields, on the words' line. The hex field takes the spare width and the opacity field stays 56 px. `audit-ui-20-color-measure.mjs` checks the boxes: one top, bottom and height, one radius, one text line, and the title, square, bar and foot on one pair of edges, at 1440 and 390. | `tight-before-d11`, `tight-before-d15` (measured, failing), `tight-after-d11`, `tight-after-d13`, `tight-after-d15` |
| "Kind of bulky ... a lot of blank white space ... the color swatches are a little too big." | A 224 px card (was 236 at 1440 and 280 at 390) on a 12 and 8 px rhythm. Swatches are 18 px (were 24). The hue and opacity bars are 10 px with 14 px thumbs. "Recent" is an 11 px grey uppercase label. | same |
| "I like the square version of the color swatches." | Every swatch row uses HeroUI's square variant: 4 px corners (`--r-small`), with the same ring, check, hover, focus and keys. | `square-d10`, `square-d12`, `square-d15` |

Rayon and Figma do not run on this VM, so the report has no side-by-side screenshots of their popovers. The sizes follow Figma's picker (about 240 px, small swatches, slim bars, one 28 px foot row) and Kibo UI's layout.

## Fresh pass

### Found and fixed

- **The arrow keys in the color popover moved the picked shape** (see above). `own-keys.ts`.
- **O01's words** (round 19's item 2, above) turned out to be the column count, not only the pole detail.

### Looked at and working

- **A03 Drawing List, D01 and D02 Patching Schedule, H02 Panel Type A, I01, K01** at 11x17: no type under 4.9 pt outside the title block, and nothing overlaps. They were not covered by rounds 17 to 19.
- **The set's type sizes** by page with PyMuPDF. The only words under 5.04 pt that Plot draws itself are L01 (4.00 pt), the plan tags (below) and the default Text box (below).
- **Opacity on paper**: a line shows through a fill at 50 and 20 percent, and at 100 percent the fill hides it (`p20-opacity-on-paper-1.png`).

### Found, not fixed

- **Every Text box and callout prints at 4.47 pt** on 11x17, and nothing can change it. A new Text box has no size of its own, so it uses the 9.75 pt desk default, which 11x17 shrinks to 4.47 pt. Schneider's plan notes are 6.29 pt. The sample's "Pole cameras mount at 14 ft." prints at 4.47 pt on B02. A box with a size of its own is also drawn bold and centered (the closet tag's rule), so giving new boxes 6.29 pt would change how they look too.
- **L01's door details print at 4.00 pt.** The A9 detail is tall, and the one-scale-per-Sheet rule (UI audit 3) shrinks A1 and A5 to its size. Schneider's L01 keeps three columns at 5.04 pt. A split like the pole camera's does not help in a third of the page.
- **Plan tags print at 5.3 to 5.6 pt, and long tags at 4.2 pt** ("DC-1-05 / See CR-1-05"), against Schneider's 6.29 pt Arial Narrow in a 27 pt bubble. This is known (floor-plan.md, item 4). The PDF has no narrow face embedded.
- **A text box's words ignore outline opacity.** The opacity applies to lines and fills. Text uses the outline color at full strength.

## Left, ranked by how much they cost

1. **L01's fail-secure sentence for A1** waits on Isaiah. Recommend dropping the sentence from A1's Typical, since A1 is fail safe.
2. **Text boxes and callouts at 4.47 pt.** Recommend giving the Text and Callout tools a Size (default 6.29 pt on 11x17, Schneider's plan note) on the Next shape panel and the Style section, and keeping "centered" as its own setting instead of a side effect of having a size.
3. **L01 at 4.00 pt.** Recommend letting a door detail whose height sets the Sheet's scale stand side by side within its column when that brings the Sheet to 5.04 pt, as the pole camera does now; failing that, two door details to a Sheet only when three would print under 4.5 pt.
4. **Plan tags under 6.29 pt.** Recommend embedding Liberation Sans Narrow (SIL OFL) for tags and growing the bubble to Schneider's 0.376 in on 11x17.
5. **Text and outline opacity.** Recommend painting a text box's words at its outline opacity, on the desk and the PDF.
6. **N01's Ceiling Type for pendant cameras** stays blank until a maker says.

## Overlaps with the other helpers

- **Bug hunt 18** merged its report and rulings while this round ran. The only conflict was the two new headings at the end of `typicals-decisions.md`, and both are kept. Two tests failed before this round's changes, at the starting head `e6769ba`: `bughunt-2-left` ("gives IDF 2 no amplifier", U1 count 6 against 7) and `notes.test.ts` ("clamps a tiny resize", 0.84 against 1.2). They belong to bug hunt 18's paging work and the notes-box helper; this round did not touch them.
- **The handles helper**: no handle code was touched. `desk-tools.ts` got one guard line in its key handler.
- **The notes-box and title block helpers** merged with no conflict.
- **Control sweep 5**: nothing shared.

## Checks

- `test/ui-audit-20.test.ts`: renaming the MDF keeps every Device on its closet, after save and reopen too, one more edit puts the old words back, and words for other closets stay. Camera Sheets hold two details at 5.04 pt or more, with the pole camera in two halves. The lot cameras' optics read 168 in (14 ft) and N01 prints 14 ft. A typed 20 ft drives Reach.
- `test/ui-audit-20-color.test.ts`: swatch radio groups and their Tab stop, square corners, the foot row's CSS, the compact sizes, "#" and "%" inside their fields, hex and opacity parsing, and opacity saving, painting and printing (the PDF's `ca` and `CA` graphics states, read back with pdf-lib).
- `scripts/audit-ui-20-color-look.mjs` with `AFTER=1`: every check passes at 1440, plus the open popover at 390.
- Tests changed for the 24-page set: `agent-cli-plan-text` (24 pages), `note-refs-live` ("O01 through O03"). `overrides` and `note-refs-live` get a 60 s suite timeout, since they build the sample.
- Gates on the merged head (with bug hunt 18, the notes-box and title block helpers): tsc clean on every merge. Full vitest with one worker: 357 files passed, 3 skipped, 3868 tests passed, 6 failed. One failure was this round's (`where-shown` expected the camera detail on O01; it now expects O02, and passes). Two passed when run alone (`bughunt-2` and `title-block-expand-walk`, which timed out under a load average of 14). Three are not this round's and also fail on the head without it: `notes.test.ts` and `round7-walk` (Notes frame, notes-box helper), and `american-spelling` (`neighbourPx` in `handle-kit.ts` and `handle-svg.ts`, handles helper). `npm run test:walk`: 97 steps, 0 failures (two earlier runs crashed on page timeouts under load, and the head without this round crashed once too). `npm run site:build` done. `npm run test:rebuild`: 24 of 24 pages match.
