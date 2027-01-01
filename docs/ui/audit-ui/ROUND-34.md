# UI audit, round 34

2026-10-14, on `claude/gallant-brahmagupta-12ilw6`. First round 33's Left item 2 (the Selecting bar over a split view pane's rows), then a fresh pass on the area no round had looked at closely: the job desk before a job is open (the Projects page, its search and sort, the Open dialog, and Create Project with bad names). The bar is compared with Rayon's (`docs/research/rayon-live-study.md`: a 38 px card off the content, right-aligned to its dock) and with round 33's docked schedule; the Projects page with Rayon's home (a 48 px bar, search and sort in the page head); the words with `docs/ui/writing-rules.md`. Nothing printed changes this round. Calls marked **made by Claude** are dated 2026-10-14, and Isaiah may overrule them (`docs/spec/v2/typicals-decisions.md`, "UI audit 34").

## How I checked

- **A dev server** on a throwaway jobs root inside the worktree holding the Sample School (`scripts/audit-ui-19-job.ts`), then a second PLT in the same job folder ("School Annex") and a damaged one ("Broken"). Driven by `scripts/audit-ui-34-look.mjs` at 1366 x 768 and 1024 x 768 (the Patching Schedule opened in a pane, rows 1 and 2 picked, the pane scrolled to the bottom; the Projects page, a search that finds nothing, the Open dialog, Create Project with empty, taken, Windows-bad and blank names) and at 390 x 844 (the job desk; split view is not on a phone). The script lists every word the bar sits over that you could see without it. No page errors at any size, and no sideways scroll at 390. Restarted after each edit for the after pictures; server and jobs folder deleted after.
- **Pictures** are in `round-34/`. A plain name is before, `after-*` is after, and `*-pair.png` crops show before on top, after under the red bar. `a*` the Selecting bar in a pane, `b*` the job desk.

## Round 33's Left list

| # | Round 33 said | Now | Where | Picture |
|---|---|---|---|---|
| 2 | The Selecting bar in a split view pane's grid sits over the rows: the pane has no schedule head. | **Fixed.** A pane's table starts under a 46 px band that holds the pane's floating title card ("Patching Schedule ⌄ ×"). The bar now sits in that band, right of the card and right-aligned to the pane, level with the card. Before, it hid the Description column name and row 1's words, and once the picked row scrolled away it flew off the top of the window (top −558 px). Now it hides no words at 1366 or 1024 and stays while the row scrolls away, as the docked schedule's does. A pane too narrow for it puts the bar back by the rows. **Made by Claude.** | `sheet/selection-bar.ts` (`paneSlots`) | `a-pane-row2-pair`, `a-pane-scrolled-pair`, `after-a-pane-row2-1024` |
| 1, 3, 4 | L01's fail-secure sentence, B01's scale bar, title block Expand at 390 px, N01's pendant Ceiling Type, the Typicals panel on a phone, elevator Typicals, a panic-bar Typical, the Snap menu's F10 and F11. | **Left**, as asked. | | |

## Fresh pass: the job desk

### Found and fixed

- **A taken name was said twice, and stayed.** Create Project with job folder School and name School: the field said "School.plt already exists in this job folder. Pick another name." and the Projects page behind said it again in red. Try Bad/Name next: the fields said why Windows refuses / and :, while the page still said School.plt already exists. Round 24 ruled a mistake is said under its field only; this was the one path that still sent it to the page too. Now only the field says it. **Made by Claude.** (`main.ts`, the create flow.) Picture: `b-create-stale-pair`.
- **The Open dialog said "Open PLT".** The File menu item that opens it says "Open another job…" since round 29, the page behind says Projects, and its empty note said "No PLTs in the jobs folder yet". Now it is titled "Open a job", and the empty note says "No Projects in the jobs folder yet. New Project makes one.", as the Projects page does. **Made by Claude.** (`sheet/chrome-ui.ts`.) Pictures: `b-open-1366`, `after-b-open-1366`.
- **Sort by Name put "School Annex" before "School".** It sorted by the file name with .plt, and a space sorts before a dot. Now it sorts by the name the row shows. **Made by Claude.** (`sheet/chrome-ui.ts`, `sortedPlots`.)

### Looked at and working

- **The Projects page** (`after-b-landing-1366`): Rayon's home in Plot's words. A 48 px bar with one blue New Project and a gray Open…, then "Projects 3 Projects", Search and Last saved in the head, Name, Job folder and Saved columns, 12 px type.
- **A damaged file** shows a warning icon, a red Damaged badge and gray words. Its tip and the error when you press it answer first: "Plot can't open Broken.plt. The file is damaged: its text is garbled or cut short. There is no backup of it yet. Open an older copy of the file if you have one."
- **Search with no match**: "No Projects match "zzz". Search looks in each Project's name and job folder."
- **Create Project refusals** say what to type: "Type the job folder's name, for example Woodland Park Library." (empty or spaces), "Job folder can't use /. Windows refuses it in a name." Both fields are checked in one try.
- **Phone** (`after-b-landing-390`, `after-b-open-390`, `after-b-create-School-390`): rows fold to name over folder and time, the folder is dropped when it matches the name, the dialogs fit with full-width buttons, and nothing scrolls sideways.

## Gates

- `tsc`: clean.
- Full vitest, one worker: 4214 passed, 3 skipped, 0 failed (418 files). New: `test/ui-audit-34.test.ts` (where the bar goes in a pane, or back by the rows; the name sort; the Open dialog's words; the taken name said once).
- `npm run test:walk`: 97 steps, 0 failures. `npm run test:rail`: 33 states at 1366 x 768, none scrolls.
- `npm run test:rebuild`: 21 of 25 pages match. G04, H02, I01 and K01 differ by a few lines of words. They differ the same way with this round's three files put back as they were, so the change comes from the branch merged in (bughunt 32's door and note numbering), not this round; nothing printed changes here. `npm run site:build`: 37 files, 13.85 MB.

## Left, ranked by how much they cost

1. **L01's fail-secure sentence for A1** still waits on Isaiah. I recommend dropping it from A1's Typical, since A1 is fail safe.
2. **Pressing a damaged row says its words twice**: the error card at the top and the row's own tip under the pointer, the same sentence. The card also covers the page's "Projects" head while it shows. Consider keeping the tip quiet once the card says it.
3. **B01's floor plan art prints its own scale bar** (demo PDF), left as asked.
4. **Title block Expand at 390 px, N01's pendant Ceiling Type, the Typicals panel on a phone, elevator Typicals, a panic-bar Typical, the Snap menu's F10 and F11, D01 "Camera" vs model, how a no-maker door counts on a panel**: left, as asked.
