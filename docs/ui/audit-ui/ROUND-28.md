# UI audit, round 28

2026-10-14, on `claude/gallant-brahmagupta-12ilw6`. First round 27's Left item 5 (a note's number on a phone), then a fresh pass on the area least recently audited, the File menu and the Issue dialog (last looked at in round 18; exports in round 15), then the issued Sample School read page by page against the Schneider guide (`docs/design/schneider-guide/`, `tokens.json`). The desk is compared with Rayon (`docs/ui/rayon-parity-audit.md`, the reference shots). Calls marked **made by Claude** are dated 2026-10-14, and Isaiah may overrule them (`docs/spec/v2/typicals-decisions.md`, "UI audit 28").

## How I checked

- **A dev server** on a throwaway jobs root inside the worktree holding the Sample School (`scripts/audit-ui-19-job.ts`), restarted after each edit, deleted after.
- **`scripts/audit-ui-28-look.mjs`** at 1366 x 768 and 390 x 844 (touch). On the phone it measures each note's number against the first line it draws; then it opens File, Issue, Advanced, and types a page range from 9 to 2. No page errors and no sideways scroll at either size.
- **The printed set**: `plot job issue` before and after each print fix, 25 pages on 11x17, read page by page at 110 and 300 dpi, with PyMuPDF for type sizes, words past the frame and words over words.
- **Pictures** are in `round-28/`: `a*` notes, `b*` File and Issue, `p*` print.

## Round 27's Left list

| # | Round 27 said | Now | Where | Picture |
|---|---|---|---|---|
| 5 | On a phone, a note's number sits a few pixels below its first line when the note starts with a page chip. | **Fixed.** The chip copy drawn behind the field kept the desk's 6 px top padding while the phone's field and number use 14 px, so the words rode 8 px high. Both now pad 14 px; the script measures 0 px between number and line on all three notes. The grey "Prints:" line under a chip note also sat 4 px left of the note's words, on desk and phone; it now lines up with them. | `styles/panels.css` | `a1-phone-notes-390`, `a2-phone-notes-zoom-390`, `a3-notes-1366` |
| 1 | L01's fail-secure sentence. | **Still waiting on Isaiah**, as asked. | | |
| 2 to 4 | Title block Expand at 390 px, N01's pendant Ceiling Type, the Typicals panel on a phone. | **Left**, as asked. | | |

The F10 and F11 switches in the Snap menu and elevator Typicals are unchanged, as asked. I stayed out of bug hunt 27's work (the BOM's weatherproof boxes per pole, H02's door terminations).

## Fresh pass: the File menu and the Issue dialog

### Found and fixed

- **A bad page range said its error twice, once out of sight.** Typing 9 to 2 and pressing Issue PDF put "Type the page range from low to high" in red above the buttons and also in a toast, which sat behind the dialog with only its corner showing. With the dialog open, the red words are now the only message. **Made by Claude.** (`main.ts`.) Pictures: `b4-issue-bad-range-1366`, `b4-issue-bad-range-390`.
- **Issue's two side notes read two ways.** "The PDF takes the revision in its name…" was grey; "A locked page keeps this drawing…" was full black with a wider gap above it. Both are now the same grey note, 4 px under their control. (`styles/panels.css`.) Pictures: `b2-issue-1366`, `b2-issue-390`.

### Looked at and working

- **File menu** at 1366: Rename, Project settings, Save now with Ctrl S, Add a Sheet, New Project, Open another, Keyboard shortcuts with Alt Q, About, in Rayon's 12 px rows (`b1-file-menu-1366`). **Phone File drawer**: Issue a PDF first, each row with a line saying what it does (`b1-phone-file-390`).
- **Issue dialog**: 400 px wide, title with close, Pages as a two-part switch, Paper read from the Project panel, the open Sheet warning with Show me, the revision record's five fields in one column of labels, Advanced folded, the page count bottom left and Cancel and Issue PDF bottom right. The foot stays in view when Advanced opens (`b3-issue-foot-1366`). On a phone the dialog fills the width and scrolls inside itself (`b3-issue-foot-390`).

## The printed set against the Schneider guide

Read in order, A01 to T01. What a reviewer at Schneider would mark, smallest change first:

### Fixed (deliberate print changes)

- **A02: MDF and IDF were missing from Abbreviations,** though they are the most printed codes in the set (145 and 44 times: every schedule's Location, the riser, the wall layouts). The list read device tags, titles, notes, cable types and Typicals, but not the closets. It now reads the closet names too, so MDF and IDF print in order. **Made by Claude.** (`document/front-data.ts`.) Picture: `p1-a02-abbreviations`.
- **C01: "To Card Readers (Typ. of 1): CR-1-06" and "To Intercoms (Typ. of 1)".** Schneider writes one of a kind in the singular ("To AOR Intercom (Typ. of 1): IC-4-01", `riser.md`). A group of one now reads "To Card Reader (Typ. of 1):", "To Intercom (Typ. of 1):"; groups of two or more stay plural. **Made by Claude.** (`document/riser/riser-words.ts`, `riser-model.ts`.) Picture: `p2-c01-one-reader`.
- **D01 and D02 named one room two ways.** ACP-1-01's and SW-1-01's Location printed "MDF 120" under the band "MDF (120), switch by others". A Location typed as a closet now prints as its closet does, "MDF (120)", as the set schedules already did (UI audit 15's rule). The Excel file and the grid keep what was typed. **Made by Claude.** (`document/patching-print.ts`, `print.ts`, `sheet/patching-table.ts`.) Picture: `p3-d01-acp-location`.

Pages that change: A02 (two Abbreviations rows), C01 (two riser heads), D01 and D02 (one Location cell each). `npm run test:rebuild` still matches 25 of 25: the proof rebuilds the set from the issued PDF with the same code, so both sides print the new words.

### Looked at and working

- **A01 cover** matches `cover.md`: the stack centered left of the company block, 35.75 and 23.8 pt bold, revision and basis at 36 pt.
- **A03** clouds revision 0 and marks it with a delta, as Schneider's drawing list does.
- **G01, H01, I01, K01, N01**: header and body sizes as earlier rounds left them; no words past their cells or the frame.
- **Small type**: outside the plan tags (known, `floor-plan.md` item 4) and C01's raised "st" (3.23 pt, Schneider 3.24), nothing of Plot's own prints under 5 pt; the 3.9 and 4.4 pt words are the logo box's legal line, which Schneider sets at 4 to 4.7 pt.

## Gates

- `tsc`: clean.
- Full vitest, one worker: 4140 passed, 3 skipped, 1 failed. The one failure, `decisions-audit-3-rulings` ("the riser names the gateway"), expected the old plural "Gateways (Typ. of 1)"; I changed it to the singular with `riser.test.ts`, `riser-fidelity.test.ts` and `bughunt-8.test.ts`, and it passes alone (13 of 13). New: `test/ui-audit-28.test.ts` (MDF and IDF in Abbreviations, singular riser heads, the Patching Schedule's closet Location, the phone note padding, Issue's notes, no toast behind the dialog).
- `npm run test:walk`: 97 steps, 0 failures (the bad page range still shows its words on screen). `npm run test:rail`: 33 states at 1366 x 768, none scrolls.
- `npm run test:rebuild`: 25 of 25 pages match. `npm run site:build`: 37 files, 13.83 MB.

## Left, ranked by how much they cost

1. **L01's fail-secure sentence for A1** still waits on Isaiah. I recommend dropping it from A1's Typical, since A1 is fail safe.
2. **Abbreviations still miss codes the set prints**: LPS, UPS, NVR, PP, GND, NO and NC, POE, VLAN and IP appear on G01 to I01 and the details but not on A02. The list should read the closet contents and the panel and enclosure names too; a larger change than this round's.
3. **B01's floor plan art prints its own "SCALE: 1/4" = 1'-0"" scale bar,** which disagrees with the title block's 3/64" = 1'-0". It is in the demo plan PDF, not Plot's words, but a reviewer would cloud it. I recommend a demo plan without the scale bar.
4. **I01's intercom door row** fills its Lock Power Terminations cell edge to edge with four lines; the other rows have three and some air.
5. **The desk's File menu says "Open another PLT…"**; the phone's drawer says "Open another job", which follows the writing rules better.
6. **Title block Expand at 390 px, N01's pendant Ceiling Type, the Typicals panel on a phone**: left, as asked.
