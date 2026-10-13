# UI and print audit, round 22

2026-10-07, on `claude/gallant-brahmagupta-12ilw6`. First round 21's Left list, then a fresh look at the new right rail, the Project window and More, and at printed pages rounds 19 to 21 did not review. Plot is compared with the Schneider guide (`docs/design/schneider-guide/`, `tokens.json`) and with Rayon (`docs/ui/rayon-parity-audit.md`). Calls marked **made by Claude** are dated 2026-10-07, and Isaiah may overrule them (`docs/spec/v2/typicals-decisions.md`, "UI audit 22").

## How I checked

- **Printed set.** I wrote the Sample School to a throwaway jobs root inside the worktree (`scripts/audit-ui-19-job.ts`) and issued it with `plot job issue`, before and after each fix. It is still 25 pages on 11x17. I measured type sizes per page with PyMuPDF and rendered pages with pdftoppm.
- **Desk.** Two scripts, both at 1440 x 900:
  - `scripts/audit-ui-22-rail-measure.mjs` measures the rail, More and the Project window on the built site (font sizes, control heights, motion) and takes their pictures.
  - `scripts/audit-ui-22-text-look.mjs` draws a plan note on a dev server and checks its face and its Width and Height.
- **Pictures** are in `round-22/`: `p*` for print, `d*` for the desk.

## Fixed

### Round 21's Left list

| # | Round 21 said | Now | Where | Picture |
|---|---|---|---|---|
| 2 | G02 and G03's rack unit numbers print at 3.4 to 3.8 pt, the wall's labels at 4.25 to 4.8 pt. | **Fixed.** Two causes. <br>• **Scale.** One scale for the Sheet shrank G02's short rack to its tall wall's height. Each column now has its own scale, as large as the Sheet's height allows, up to Schneider's 6 pt body words. <br>• **Sizes.** The rack's unit numbers were drawn at 0.63 of the body size, and the wall's enclosure sizes, trough label and J marks at 0.8. Unit numbers are now Schneider's 5.04 pt and the wall labels 6 pt. <br>G02's rack prints at 6 pt with 5.04 pt unit numbers. G03 prints everything at 6 pt. A rack Sheet of its own was not needed, so the set stays 25 pages. **Made by Claude.** | `wall-fields/layout.ts` (`wallFieldSlots` scales), `wall-fields/draw-rack.ts` (`RACK_UNIT_PT`), `wall-fields/draw-wall.ts`, `paper-tokens.ts` (`WALL.rackUnit`) | `p02-g02-rack-before`, `p02-g02-rack-after` |
| 3 | Long tags print at 4.64 pt. | **Fixed.** A tag too long for the Sheet's bubble grows its own ring, up to 1.3 times the Sheet's, so its words keep the Sheet's type. Past that, words shrink as before. The placer keeps the larger rings clear of their neighbours. On B01 all 129 tag words print at 6.19 pt (the door contacts' "See CR-1-05" and the WAP tags were 4.64 and 5.84 pt). The door contacts' rings are 1.29 times the others; a WAP's is 1.03. The desk draws the same rings. **Made by Claude.** | `tag-bubble.ts` (`bubbleOwnDiameterIn`, `LONG_TAG_GROW`), `bubble-place.ts` (a radius per bubble), `print-devices.ts` (`ownBubblesIn`), `device-layer.ts` | `p01-b01-long-tags-before`, `p01-b01-long-tags-after` |
| 4 | A picked Text box's Width and Height read in plan feet (71'-5 1/4"). | **Fixed.** Text boxes and Callouts read paper inches, in one W,H row like X,Y. Other Shapes keep feet and inches. **Made by Claude.** | `selection-panel.ts` (`shapeBody`) | `d06-plan-note-regular-inches-1440` |
| 5 | Text box words are bold; Schneider's plan notes are regular. | **Fixed.** A Text box or Callout drawn with the tools saves `weight: "regular"` and prints in the regular face (F1). The desk, the editor while you type and the PDF match, and the words wrap by the regular widths. Closet tags and boxes saved before stay bold. The sample's two site notes on B02 are now regular. **Made by Claude.** | `shapes.ts`, `draw.ts`, `text-size.ts` (`textRegular`), `print-text.ts`, `print-shapes.ts`, `draw-ui.ts`, `text-edit.ts`, `styles/draw.css`, one line each in `main.ts` and `desk-tools.ts` | `d06-plan-note-regular-inches-1440` |
| 1 | L01's fail-secure sentence. | **Waiting on Isaiah.** | | |
| 6 | Pendant cameras' Ceiling Type. | **Left blank**, as asked. | | |

## Fresh pass

### Found and fixed

- **The test site showed 24 Sheets, not 25.** It loads its drawing art after the first screen. Opening the Sample School laid the door details out before they could be measured, so all three fit L01 and L02 was dropped: on the site, L01 printed at 4 pt and the Project window said "Sheets 24". Until the art lands, a job now keeps the detail pages it was saved with (`detail-sheets.ts`, `withDetailSheets`). The desk and `plot` bundle the art and were never affected.
- **The Project window sat in one 600 px column.** Its wide window lays sections out two across, but the sections were wrapped in one box, so the grid saw one item. The box now steps aside (`display: contents`), and two sections side by side share a height, so their bottom rules line up (`styles/right-rail.css`). Picture: `d03-project-window-1440`.
- **C01's MDF feed count ran across the closet's dashed side** ("(3) A7, (21) A1"). A count too long for the room inside the box now breaks at its commas, stacked over the feed (`riser-draw-links.ts`, `leftFeedLabel`). Pictures: `p03-c01-feed-count-before`, `p03-c01-feed-count-after`.

### Looked at and working

- **The right rail, More and the Project window against Rayon.** Every word is 12 px. Fields and selects are 28 px, segmented buttons 26 px inside their 28 px track, section titles 12 px at weight 600. More is 288 px wide and opens in 75 ms (`plot-pop-up`); the Project window is 720 px. Window titles are 12 px strong, the same as every other Plot dialog. Pictures: `d01`, `d02`, `d04`, `d05`.
- **A01, A02, C01, G01, G04, G05 and H01** at 11x17: nothing of Plot's own prints under 5 pt. C01's raised "st" in "1st Floor" is 3.23 pt, Schneider's 3.24. G05 holds the last 5 Cable Schedule rows because G04 is full to its frame.
- B01's smallest words (3.74 pt) are the architect's own scale bar in the underlay, not Plot's.

### Found, not fixed (see Left)

- **G02's wall prints its words at 5.31 pt**, not 6. Its key and two tables stack under a two-plywood wall, so the column is too tall for the Sheet.
- **The camera rail's "Zoom" reads in degrees** ("109°"). It is the lens's view angle, between its tele and wide ends.

## Left, ranked by how much they cost

1. **L01's fail-secure sentence for A1** is waiting on Isaiah. I recommend dropping the sentence from A1's Typical, since A1 is fail safe.
2. **G02's wall words at 5.31 pt.** I recommend setting the wall's key and its two tables side by side under the drawing when the wall is wide enough for two, instead of one under the other. Schneider keeps the same order under the drawing (key, then the current table at the foot, left). That brings the column under the Sheet's height and the words to 6 pt.
3. **The camera's "Zoom 109°"** is a view angle. I recommend the label "View angle", since "Zoom" with a degree sign reads like a turn.
4. **Title block Expand at 390 px** is still too small to read. That is what Isaiah asked for; I note it only.
5. **N01's Ceiling Type for pendant cameras** stays blank until a maker says.

## Overlaps with the other helpers

- **Bug hunt 21 and 22, control sweep 6, green-the-branch**: merged three times while this round ran with no conflicts in code. The only shared file was `typicals-decisions.md`, where each heading is kept.
- **Bug hunt 22 (riser redundant backbones)** works in the riser too. This round's riser change is one new function (`leftFeedLabel`) on the left feed's count; the backbones are untouched.
- `desk-tools.ts` and `main.ts` got one line each, for the editor's face.

## Checks

- `test/ui-audit-22.test.ts` covers:
  - A tool's Text box and Callout are regular and print in F1; an old box and a closet tag stay bold (F2); the desk marks regular boxes; the weight survives save and reopen; a regular note wraps by regular widths.
  - A picked Text box on scaled B01 reads W,H in inches (no feet).
  - On the Sample School's B01, every bubble's words print at the Sheet's size, no ring is over 1.3 times the Sheet's, and the tag boxes the placer uses match the rings.
  - G02's rack column is at full scale with 18 unit numbers at 5.04 pt.
  - The Project window's CSS: `display: contents` and `align-items: stretch`.
  - The riser's left feed count breaks inside its box, and stays one line with room.
- `test/ui-audit-22-site.test.ts`: with the art not yet loaded, the saved Sample School opens with all 25 Sheets, L02 among them. It fails without the fix.
- Tests changed for this round: `ui-audit-21-text` reads the regular face (F1) as well as bold; `ui-audit-19` reads the MDF's feed count on two lines ("(3) A7," and "(21) A1").
- `scripts/audit-ui-22-text-look.mjs` passes: the editor and the box are weight 400, and W,H read 7.31 by 1.33 in; no console errors.
- `scripts/audit-ui-22-rail-measure.mjs` measures as listed above.
- Gates on the merged head (`7752a31`):
  - tsc: clean.
  - Full vitest with one worker: 376 files passed, 3 skipped; 3962 tests passed, 3 skipped, 2 failed. One was this round's (`ui-audit-19`, the feed count now on two lines), fixed above. The other, `bughunt-17` (a typed backbone length), passed when run again on the head with the latest merge, with `ui-audit-19`.
  - `npm run test:rebuild`: 25 of 25 pages match.
  - `npm run test:rail`: 31 states at 1366 x 768, none scrolls.
  - `npm run test:walk`: 97 steps, 0 failures. Two earlier runs under a load average of 16 failed on page timeouts, and once on Layers' hide and lock buttons; neither part was touched here.
  - `npm run site:build`: done.
