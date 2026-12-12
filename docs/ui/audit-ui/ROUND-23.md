# UI and print audit, round 23

2026-10-13, on `claude/gallant-brahmagupta-12ilw6`. First round 22's Left list, then a fresh look at the front of the set on the desk: the Cover, Legend and Drawing List rails, their windows (Legend rows, Cable Types, Abbreviations, Attached documents, Pending RFIs), Search (Ctrl K) results, and More at phone width. Plot is compared with the Schneider guide (`docs/design/schneider-guide/`, `tokens.json`) and with Rayon (`docs/ui/rayon-parity-audit.md`). Calls marked **made by Claude** are dated 2026-10-13, and Isaiah may overrule them (`docs/spec/v2/typicals-decisions.md`, "UI audit 23").

## How I checked

- **Printed set.** I wrote the Sample School to a throwaway jobs root inside the worktree (`scripts/audit-ui-19-job.ts`) and issued it with `plot job issue`, before and after each fix. It is still 25 pages on 11x17. I measured type sizes with PyMuPDF and rendered pages with pdftoppm.
- **Desk.** Two scripts, at 1440 x 900:
  - `scripts/audit-ui-23-front-measure.mjs` measures the front Sheets' rails, their five windows and Search on the built site (font sizes, control heights, words cut off), checks More at 390 wide, and takes their pictures. Its kit is `scripts/lib/audit-ui-23-kit.mjs`.
  - `scripts/audit-ui-23-layers-look.mjs` slows every save to 2.5 s on a dev server, then presses the Layers eye and lock and times how soon each shows pressed.
- **Pictures** are in `round-23/`: `p*` for print, `d*` for the desk.

## Fixed

### Round 22's Left list

| # | Round 22 said | Now | Where | Picture |
|---|---|---|---|---|
| 2 | G02's wall prints its words at 5.31 pt: its key and two tables stack under a two-plywood wall, so the column is too tall for the Sheet. | **Fixed.** Under a drawing wide enough for two, the key and tables sit in two columns side by side, in their order, split where the heights come closest: the key on the left, Current (120 VAC) and Terminations on the right, both starting level under the floor line. G02's wall now prints at full size, 114 words at 6.0 pt (from 5.31). A rack, an enclosure or an existing wall is too narrow for two, so it keeps one column. The set stays 25 pages. **Made by Claude.** | `wall-fields/columns.ts` (`stack`, `flow`) | `p01-g02-wall-before`, `p01-g02-wall-after` |
| 3 | The camera's "Zoom 109°" is a view angle. | **Fixed.** It reads **View angle** on the rail (a fixed lens's "Angle" too), in the desk's Camera Schedule (it read "Set to"), on the printed Camera Schedule ("View Angle", it read "Set To"; it wraps on two lines like "Mount Height"), and in a refusal ("Type a view angle in degrees"). Search finds "Camera view angle" by "view angle", "zoom", "lens" or "field of view". The CLI has no camera command; `plot actions` lists `setDeviceView` with `view: DeviceViewPatch`, so the `plot` skill now says `zoomDeg` is the View angle, and the type's note says so too. The PLT keeps `zoomDeg`. **Made by Claude.** | `view-cone-panel.ts`, `view-cone.ts`, `tables/camera.ts`, `set-schedules/camera.ts`, `setting-commands.ts`, `.claude/skills/plot/SKILL.md` | `p02-n01-view-angle-before`, `p02-n01-view-angle-after` |
| 6 | Layers' hide and lock buttons failed once in `test:walk` under load. | **A real lag, fixed, and the walk made sturdy.** Pressing the eye or lock changed the job, then waited for the file to save before drawing anything. On a slow save the Layer stayed on the plan and the button stayed unpressed, and a second press asked for the same state again (the button reads its own state). The pane now draws first, then saves. With saves slowed to 2.5 s, the eye shows pressed in 0.55 s and the Cameras leave the plan (12 Devices drawn, then 8); before, 2.1 s. The walk now waits for the button to change (up to 4 s) instead of reading it after a fixed 200 ms. | `main.ts` (`setLayer`), `scripts/job-walk.mjs` | `d01-layers-answer-before-save-1440` |
| 1 | L01's fail-secure sentence for A1. | **Still waiting on Isaiah**, as asked. | | |
| 4 | Title block Expand at 390 px is tiny. | **Left**, by Isaiah's choice. | | |
| 5 | Pendant cameras' Ceiling Type. | **Left blank**, as asked. | | |

## Fresh pass: the front of the set on the desk

### Found and fixed

- **The Legend's rail read "37 cables type".** Plot's plural put the s on the first word, which only suits "Devices to remove". It now goes on the noun: the word before a "to", "of" or the like, else the last word. "37 cable types", "IP Devices", "older revisions", "typed page numbers". The Legend's page card had its own copy of the old rule; it now uses the one plural (`tables/spec.ts` `many`, `page-sources.ts`). Picture: `d03-legend-rail-1440`.
- **The Abbreviations window spread one list across 720 px**, each meaning right-aligned 600 px from its code. It is now the Cable Types window's width (420 px), and the meaning sits beside its code, as the Legend prints it (`front-panel.ts`, `.fp-abbr` in `styles/panels.css`). Picture: `d06-abbreviations-window-1440`.
- **The Legend rows window's two lists did not line up.** The left list (what you placed) had 24 px rows 1 px apart; the right (the words that print) 28 px fields 4 px apart, so by the last row they were 79 px apart. In a window, both are now Rayon's 28 px rows 4 px apart, and each row sits level with its twin (`styles/panels.css`). Picture: `d04-legend-rows-window-1440`.
- **Four windows said their name twice**: "Cable Types" over a "Cable Types" section, and the same for Abbreviations, Attached documents and Pending RFIs. A window that holds one list now names it once, in its title bar, and the list can't be left folded with no fold button (`styles/right-rail.css`). The Legend rows window holds two lists, so both keep their titles. Pictures: `d05`, `d06`, `d08`, `d09`.

### Looked at and working

- **Cover A01, Legend A02 and Drawing List A03 rails**: every word is 12 px, fields 28 px, segmented buttons 26 px in their track, nothing cut off, and none scrolls at 1440 x 900. Pictures: `d02`, `d03`, `d07`.
- **Attached documents and Pending RFIs windows**: 420 px, 28 px fields, plain words ("List an outside document, like the maker's cut sheets."). The empty RFI window says what to do first. Pictures: `d08`, `d09`.
- **Search (Ctrl K)**: "legend" finds Legend rows, Abbreviations and Cable Types on the Legend; "view angle" finds Camera view angle, greyed until a camera with a zoom lens is picked, as Rotation is until a Device is. Rows are 28 px, words 12 px. Pictures: `d10`, `d11`.
- **More at 390 wide** (phone width only has to work): it opens inside the window, 8 px from each side, over the drawer, and the page never scrolls sideways. Picture: `d12-more-phone-390`.
- **A03's dashed box and triangle** by the revision column are Schneider's revision cloud and delta, printed on purpose.

## Left, ranked by how much they cost

1. **L01's fail-secure sentence for A1** is still waiting on Isaiah. I recommend dropping the sentence from A1's Typical, since A1 is fail safe.
2. **Other edits still draw only after the file saves.** The Layers buttons were one of 44 places in `main.ts` that wait on the save (`await persistOpen`) before they draw; the edit commands (`src/sheet/edit-*.ts`) already draw first. On a slow save each of the others shows its change late, the way the Layers eye did. I recommend drawing first, then saving, in each of them, as `setLayer` and the edit commands now do, with one walk step per kind that slows the save as `scripts/audit-ui-23-layers-look.mjs` does. It is bigger than this round and touches most of `main.ts`, so I left it.
3. **The Abbreviations and Legend symbols rows are whole-row toggles.** A press on a company code hides it; a press on a code you added removes it, with nothing on the row to say so (only a hover tip). I recommend Rayon's Layers pattern: an eye to hide and, on your own codes, an x to remove, shown on hover, so a stray click never deletes a code.
4. **Title block Expand at 390 px** is still too small to read. That is what Isaiah asked for; I note it only.
5. **N01's Ceiling Type for pendant cameras** stays blank until a maker says.

## Overlaps with the other helpers

- **Bug hunt 23, control sweep 6, the rail follow-ups and green-the-branch**: merged three times while this round ran, with no conflicts. Bug hunt 23 added the gate Typical and `indoor-outdoor.ts`; this round touches neither. One merge briefly brought a type error in `test/curve-actions.test.ts` (another helper's); the next merge cleared it.
- **`main.ts`**: one function (`setLayer`) draws before it saves. **`scripts/job-walk.mjs`**: only its Layers step waits on the buttons.
- **`typicals-decisions.md`**: one new heading, "UI audit 23", at the end.
- **The printed Camera Schedule header** ("View Angle") and **G02's layout** change the issued set; `npm run test:rebuild` still matches 25 of 25 pages (both paths draw them the same way).

## Checks

- `test/ui-audit-23-g02.test.ts`: G02's wall at full scale with body words at 6 pt; its key heads the left column and the Current and Terminations tables start level with it on the right, in order; the rack keeps its key and table one under the other.
- `test/ui-audit-23-view-angle.test.ts`: the rail's camera View section says "View angle" (no "Zoom"), a refusal says "Type a view angle in degrees", the desk and printed Camera Schedules head the column View angle, and Search holds "Camera view angle".
- `test/ui-audit-23-front.test.ts`: plurals put the s on the noun ("37 cable types", "Devices to remove"); the Legend's page card reads "cable types"; Abbreviations is not a wide window and its rows are `fp-abbr`; window rows are 28 px, 4 px apart; a one-list window hides its section title and never stays folded.
- `scripts/audit-ui-23-layers-look.mjs` passes with the fix (eye pressed in 0.55 s, lock in 0.16 s, with saves slowed to 2.5 s) and fails without it (2.1 s).
- `scripts/audit-ui-23-front-measure.mjs` measures as listed in the fresh pass; no page errors.
- `scripts/agent-rebuild/read-facts.mjs` reads the Camera Schedule's "Angle" header word (it read "To", from "Set To"), so the rebuild still finds each column.
- Gates:
  - tsc: clean on the merged head.
  - `npm run test:rebuild` on `0b5010a`: 25 of 25 pages match.
  - `npm run test:walk` on `dcd9516`: 97 steps, 0 failures; the Layers step reads "hide pressed=true; lock pressed=true" on desk and phone. Two earlier runs at a load average of 40 to 47 crashed the browser before the Layers step; not a result.
  - `npm run site:build` on `dcd9516`: done.
  - `npm run test:rail` on `dcd9516`: 33 states at 1366 x 768, none scrolls.
  - Full vitest with one worker (run at a load average near 40): 393 files, 13 tests failed. Rerun alone on an idle machine, 7 pass; the 6 still failing belong to other helpers' work, none to a file this round changed: `agent-docs-commands` (the new `sheet number-by-floor` command is not in the guide's table), `spec-facts-library` (D2's `backBox`), `plan-legibility` (white plates under a Color Underlay in the PDF), `round7-walk` (the Snap flyout at 1024), `critique-6-walk` (Esc on the schedule's More menu) and `title-block-pixels` at phone width.
