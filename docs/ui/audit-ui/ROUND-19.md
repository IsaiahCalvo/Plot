# UI and print audit, round 19

2026-10-07, on `claude/gallant-brahmagupta-12ilw6`. Round 18's Left list first, then a fresh pass over the desk chrome against Rayon (`docs/ui/rayon-parity-audit.md`) and the printed set against the Schneider guide (`docs/design/schneider-guide/`, `tokens.json`). Calls marked **made by Claude** are dated 2026-10-07, and Isaiah may overrule them (`docs/spec/v2/typicals-decisions.md`, "UI audit 19").

## How

- **Printed set.** The Sample School written to a throwaway jobs root in the worktree (`scripts/audit-ui-19-job.ts`, which also lists each site camera with its Typical), issued with `plot job issue` (23 pages, 11x17). Type sizes per page and per detail column and stroke weights per page measured with PyMuPDF; pages rendered with pdftoppm. A copy with the site cameras put back on N1 gave the "before" pictures.
- **Desk.** The dev server on the same root at 1440 x 900 and 390 x 844. `scripts/audit-ui-19-probe.mjs` lists every visible chrome text size and every control that is not 28 px tall, outside the paper. `scripts/audit-ui-19-look.mjs` (steps in `audit-ui-19-steps.mjs`) opens N01, each left rail panel, the Legend and a right-click menu on B01. Every check passed, no console errors, no sideways scroll at 390.
- **Pictures** (`round-19/`): `p*` print, `d*` desk.

## Round 18's Left list

| # | Round 18 said | Now | Where | Picture |
|---|---|---|---|---|
| 2 | The sample's site cameras use indoor N1, so N01 prints "Indoor, Ceiling, Recessed" for cameras on outside corners and in the lot. | **Fixed.** The four building-corner cameras are now Verkada CB53 bullets on their Block's Typical, Q1 (exterior wall). The three in the lot and the drive are Verkada CD63 domes on EDC's pole camera, library N12, set as the job's CD63 Typical before they are dropped, so no unused ceiling dome comes in. N01 now reads "Bullet Camera, Outdoor, Wall, N/A, Wall, A1, Verkada CB53-E, DTK-MRJPOES, Q1(O02)" and "Dome Camera, Outdoor, Pole, N/A, N/A, Pole, A7, Verkada CD63-E, ACC-MNT-PEND-1, ACC-MNT-ARM-1, N2(O01)". **Made by Claude.** | `scripts/demo/site-plan-sheet.ts` (`cd63OnPoles`) | `p01-n01-site-before.png`, `p01-n01-site-after.png`, `d01-n01-1440.png` |
| 1 | L01's fail-secure sentence for A1. | **Waiting on Isaiah.** Unchanged; Issue still flags it. | | |
| 3 | Pendant cameras' Ceiling Type. | **Left blank**, as asked. | | |

### What moved with item 2, and why

- **Typical numbers.** Issue's Renumber closes each family up in library order, so the pole camera (library N12) is now N2 and the CD53 dome (library N14) moves from N2 to N3. N1 (Axis), Q1, R1, W1 and the A codes are unchanged. `test/sample-jobs.test.ts` now expects N12 as N2, N14 as N3 and Q1 as Q1.
- **The Legend** lists N2 "Verkada Outdoor Dome – Pole, Outdoor CAT6" on O01, the A7 outdoor cable under Cable Types, and the CD63 exterior dome under Symbols.
- **O01** now holds N1, N2 (pole) and N3; O02 holds Q1 and R1. Still 23 pages.
- **The rebuild proof needed no change.** It already reads a Verkada camera's Block from N01's model (CB53, CD63) and each Block's Typical from the tags, so it rebuilt the new sample at 23 of 23. A first try that kept the plain camera Block and only changed the Typical failed the proof on A02, D01 and G06: the rebuild could not tell a plain camera on Q1 from a Verkada CB53, so it chose the Verkada Block. Real outdoor cameras on a Verkada job are Verkada Blocks, so the sample now drops those.
- **`test/detach-note-refs.test.ts`** builds the sample inside one test and timed out at 5 s once under load (as `gear-overrides` did in round 18). It gets a 60 s timeout. No expectation changed.

## Bug hunt 17's two Legend and riser looks (handed over mid-round)

| Bug hunt 17 said | Now | Where | Picture |
|---|---|---|---|
| The Legend names a dome by its model ("Verkada CD53") and a bullet by its kind ("Bullet camera, exterior (CB53-E)"). | **Fixed.** Every camera row says kind, side and model, as Schneider names a symbol by what it is: "Fixed camera, interior (CD53)", "Fixed camera, exterior (CD63-E)", "Bullet camera, exterior (CB53-E)", "360° camera, interior (CH53-E)", "Fixed camera, interior (P3265-LV)". Words he types still win. Double-click on the printed row still finds its Block: it used to match only the Block's name, so a camera row whose words differ had no hit. **Made by Claude.** | `front-data.ts` (`legendSymbolRows`), `page-sources.ts` (`legendBlockOf`) | `p02-a02-symbols.png` |
| The riser's "Backbone:" words under IDF 1 cross the backbone lane. | **Fixed.** The words break at the semicolon, then the commas, then the spaces, into lines that end before the lane; the run along the band's foot drops under the extra lines when the band has room. The sample's words fit on one line, so the picture renames the MDF "Main Distribution Frame" to show the break. **Made by Claude.** | `riser/riser-draw-backbones.ts` (`backboneWordLines`) | `p05-c01-backbone-words-wrap.png` |

## Fresh pass

### Found and fixed

- **The Legend printed one symbol twice** when two Blocks draw it: a plain camera on the CB53 bullet's Typical beside a Verkada CB53 gave two "Bullet camera, exterior (CB53-E)" lines with the same art. The Legend now prints one row per symbol and words, counting both Blocks' Devices. **Made by Claude.** `front-data.ts` (`sameSymbolOnce`). `p02-a02-symbols.png`, `d02-a02-legend-1440.png`

- **The MDF said "A7 Patch Cords", and its ACP drop was ticked "A7"**, once the three pole cameras came in: the code was the closet's first data code, and the A7 group is drawn first. Patch cords in a closet are the closet's own CAT6. Now the code most of its runs use: "A1 Patch Cords" and an "A1" tick, beside "(3) A7, (21) A1". **Made by Claude.** `riser/riser-draw.ts` (`patchCode`). `p04-c01-a1-patch-cords.png`

### Looked at and working

- **Desk type.** Every visible chrome word at 1440 is 12 px (page tabs, rails, right panel, dock tips, menus), Rayon's size.
- **Controls.** Fields and the Issue button are 28 px. The page tabs are 24 px inside their 30 px tab card, the left rail buttons 34 px and the dock's group carets span both rows; these are the shipped tab card and dock, not drift.
- **Focus and hover.** Tab shows the blue focus ring on dock buttons; Escape from a dock menu leaves the ring on its caret; hover shows the tool tip with its key ("Select V").
- **Empty states.** Notes ("This Sheet has no Notes frame yet." with Place Notes frame), Markups ("Nothing drawn on this Sheet yet."), Links ("No problems") and History read plainly. `d03-context-menu-1440.png` shows the right-click menu with greyed rows for an empty pick.
- **390 wide.** No sideways scroll; the phone opens on B01's plan fitted to the width, as built (`d04-desk-390.png`).
- **Print sizes on 11x17** against `tokens.json`: title block labels, values and title 5.91, 7.88, 9.9 pt (6, 8.04, 9.96); cover 35.75, 23.83, 11.92 (36, 24, 12); Legend body 8.04 and heading 9.96; Drawing List 8.25; Enclosure Schedule 8.26; Board Schedule 8.24; riser 5.03 (5.04); camera and point schedules 6.74 pt set; frame 0.72 pt on every page; table rules 0.75 pt on G01, G04 to G06, H01, I01, K01 and N01; wall layouts 0.25, 0.5 and 0.72 pt. No drift since the 11x17 pass.

### Found, not fixed

- **O01's detail words print at 3.64 to 3.85 pt** (Schneider 5.04; 4.27 before this round). A detail Sheet prints every drawing at one scale, and the pole detail (N2) is tall: its pole and its wiring stack in one column, so it sets the scale for N1 and N3 beside it. `p03-o01-pole-detail.png`
- **Renaming the MDF re-homes the Devices whose plan Sheet shows it only by its old name.** In the picture for the Backbone words, the rename moved the ACP and 29 runs into IDF 1: B01's home run and closet tag still say "MDF", and the one-closet-per-Sheet rule (bughunt 16) reads them by name. A rename should carry the tag's and home run's words with it.
- **A pole camera's Mount Height reads 8 ft** (from N12's drawing heights), while the site plan's note says "Pole cameras mount at 14 ft." Typing 14 ft changes only the cell, not Reach, which uses the drawing's height.

## Overlaps with the other helpers

- **Bug hunt 17** handed over its Legend and Backbone-words items (above). It merged riser, termination and backbone work and its own rulings while this round ran; the only conflict was the two new headings at the end of `typicals-decisions.md`, kept both. Nothing of theirs is redone here.
- **Bug hunt 18** (below-grade floors, head end and amplifier tags, the ACP on D01, garage ceiling type) touched `riser-model.ts` and `riser-words.ts` while this round changed `riser-draw.ts` and `riser-draw-backbones.ts`; merged with no conflict. None of its items is touched here.
- **Control sweep 4** owns dead controls and `scripts/control-sweep*`; nothing shared.
- **The rebuild proof** (`scripts/agent-rebuild/`) is unchanged by this round.

## Left, ranked by how much they cost

1. **L01's fail-secure sentence for A1** waits on Isaiah. Recommend dropping the sentence from A1's Typical, since A1 is fail safe.
2. **O01's detail words at 3.64 pt.** Recommend that a detail whose own column scale is under 0.85 of the others' takes the mounting-beside-wiring layout across two columns, or starts the next Sheet, so it stops shrinking its neighbours.
3. **A pole camera at 8 ft.** Recommend N12's pole mount height be 14 ft, the usual lot pole height and what the sample's note says, so Mount Height and Reach agree with the plan.
4. **A closet rename leaves its tags and home runs on the old name**, and Devices re-home. Recommend renaming the closet's tags and every home run's "TO" words with it, in one undo step. Medium; bug hunt's to weigh.
5. **N01's Ceiling Type for pendant cameras** stays blank until a maker says.

## Tests and checks

`test/ui-audit-19.test.ts`: the corner cameras are Verkada CB53 Blocks on Q1 and the lot cameras CD63 Blocks on N12, with no N15 in the job; N01 prints every site camera Outdoor, Wall or Pole, A7 on the poles, none Indoor or Recessed; a plain camera put on Q1 beside the CB53s prints one Legend bullet row counting all eight; every camera row says kind, side and model, and `legendBlockOf` finds the CD53 Block from "Fixed camera, interior (CD53)"; `backboneWordLines` keeps each line inside its room and breaks at the semicolon first; C01 says "A1 Patch", not "A7 Patch". `test/sample-jobs.test.ts` and `test/detach-note-refs.test.ts` as above. `scripts/audit-ui-19-look.mjs` checks N01 and the Legend on the desk; `scripts/audit-ui-19-probe.mjs` measures the chrome.

Gates on the merged head (with bug hunts 17 and 18): tsc clean on every merge; full vitest with one worker, 355 files passed, 3 skipped, 3794 tests passed (an earlier full run had three failures: UI audit 15's plain-camera check, fixed here; UI audit 11, fixed by bug hunt 17; and `round7-walk` timing out under load, which passes on its own); `npm run test:walk` 97 steps, 0 failures; `npm run site:build` done; `npm run test:rebuild` 23 of 23.
