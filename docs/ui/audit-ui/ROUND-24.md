# UI audit, round 24

2026-10-13, on `claude/gallant-brahmagupta-12ilw6`. First round 23's Left items 2 and 3, then a fresh look at the area least recently audited: the Projects page, New Project, Open, an empty job and the shortcuts panel, which round 14 last looked at. Plot is compared with the Schneider guide (`docs/design/schneider-guide/`, `tokens.json`) and with Rayon (`docs/ui/rayon-parity-audit.md`, the reference shots). Calls marked **made by Claude** are dated 2026-10-13, and Isaiah may overrule them (`docs/spec/v2/typicals-decisions.md`, "UI audit 24").

## How I checked

- **A dev server** with a throwaway jobs root inside the worktree (deleted after), restarted after every edit: its file watcher misses edits, as round 14 found.
- **`scripts/audit-ui-24-draw-first.mjs`** slows every save to 2.5 s and makes ten edits the way Isaiah would, timing each from the press to the moment the desk shows it, and reading the title bar's save dot at that moment. While it waits for an edit to show, it holds that edit's save, so an edit drawn only after its save can never pass, however busy the PC. (Its first version failed one edit at 1.6 s with the dot still "Saving" when the machine was busy; holding the save makes the proof not hang on the clock.) Then it reads the job back from the disk. Its kit is `scripts/lib/audit-ui-24-kit.mjs`.
- **`scripts/audit-ui-24-front-rows-look.mjs`** works the Legend's Abbreviations and Legend rows windows on the Sample School at 1366 x 768 and 390 x 844.
- **`scripts/audit-ui-24-projects-look.mjs`** walks the Projects page, New Project with a bad name, Open, a new empty job and the shortcuts panel at both widths, measuring words and controls against Rayon's 12 px and 28 px.
- **Pictures** are in `round-24/`, all of the desk (`d*`). No printed page changed this round.

## Round 23's Left list

| # | Round 23 said | Now | Where | Picture |
|---|---|---|---|---|
| 2 | 44 edits in `main.ts` draw only after the file saves. | **Fixed for 34 more; three wait on purpose.** Each one now draws, then saves, as `setLayer` and the drop already did. The undo step is taken before the paint and the save writes the same job, so undo, save order and the saved file are unchanged. With saves slowed to 2.5 s, ten edits show in 0.2 to 1.3 s with the save dot still "Saving": draw a Rectangle, Delete, Erase, delete a Device, Duplicate Sheet, Add Sheet (a control: it already drew first), Take off and Put in the set (three presses), and leave a printed column out. On the old `main.ts` the same walk failed nine of ten, each showing after 2.8 to 3.3 s; with each save held until the edit shows, those nine never showed at all, and on this `main.ts` all ten show while the save waits (rerun at a load of 18 on 4 cores). **Left waiting, and why:** a View's wheel zoom (a paint ends the wheel's undo step, so drawing first would make one undo step per notch); the Issue (its dialog waits on the PDF anyway); a title block field's flush (nothing new to draw). Dragging a schedule or a View never drew after its save; the drag already shows it. | `main.ts`, four commits by area (plan edits; Notes, Markers, Views and floor; schedules; Sheets, Underlay and title block) | `d01-rectangle-before-save-1366`, `d02-duplicate-before-save-1366`, `d03-print-set-before-save-1366` |
| 3 | Abbreviations and Legend symbols rows are whole-row toggles. | **Fixed.** Each row is a plain row with the Layers pane's eye; a code you added also has an x. A press on the row's words does nothing (checked on a company code, on your own code and on a Legend row). The buttons show on hover, while a row is hidden, and when Tab reaches them: they fade rather than hide, so Tab still lands on them. On a touch screen they always show, 28 px. Hiding ACP leaves it listed, muted, with its eye crossed out; the x removes only EOL; company codes have no x. **Made by Claude.** | `shell/front-panel.ts`, `.fp-row` in `styles/panels.css` | `d04-abbreviations-hover-1366`, `d05-abbreviations-acp-hidden-1366`, `d06-legend-rows-hover-1366`, `d07-abbreviations-phone-390` |
| 1 | L01's fail-secure sentence for A1. | **Still waiting on Isaiah**, as asked. | | |
| 4 | Title block Expand at 390 px. | **Left**, by Isaiah's choice. | | |
| 5 | Pendant cameras' Ceiling Type. | **Left blank**, as asked. | | |

## Fresh pass: the Projects page, New Project, Open, an empty job, shortcuts

### Found and fixed

- **New Project's Job folder showed the browser's black triangle** (a field with a list of the jobs folder's folders). It now wears the chevron every pick list has; the browser's own triangle stays, unseen, over it, so a click there still opens the list (`sheet/chrome-ui.ts`, `.field-pick` in `styles/panels.css`). Picture: `d11-new-project-bad-name-1366`.
- **A bad folder name was said three times.** "Oak/Ridge" put "Job folder can't use /. Windows refuses it in a name." under Job folder, the same words for Project name (which only followed the folder), and a third copy on the Projects page behind the dialog. It is now said once, under Job folder, with the cursor put back there. A Project name you typed yourself still gets its own reason (`main.ts`, `createAndSave`). **Made by Claude.**
- **A schedule's Print menu ran off the top of the window.** It opens upward from the band under the plan and was 440 px tall, so at 1366 x 768 its first 86 px (where it prints, Go to N01, Take off the set) sat above the window and could not be reached. It now takes the room above its button and scrolls the rest (`sheet/schedule-print.ts`). Found by this round's walk; the walk now checks it. Picture: `d03-print-set-before-save-1366`.

### Looked at and working

- **Projects page** at 1366: Rayon's own home in Plot's words. A 48 px bar with Open and the one blue New Project, then Name, Job folder and Saved; every word 12 px, rows 36 px, header 28 px. At 390 the folder drops under the name and nothing scrolls sideways. Pictures: `d10-projects-1366`, `d10-projects-390`.
- **Open** lists the same rows in a 560 px window; at 390 it sits 16 px in from each side. Pictures: `d12-open-1366`, `d12-open-390`.
- **A new empty job** opens on B01 with "Created Oak Ridge … · place the floor plan on B01" and a real Place floor plan button; at 390 the page never scrolls sideways. Pictures: `d13-empty-job-1366`, `d13-empty-job-390`.
- **Shortcuts (?)**: two columns spelled from the one keymap, 12 px words, keys in the mono face, 26 px rows; the rest scrolls inside the window at 768 tall. Picture: `d14-shortcuts-1366`.

### Found, not fixed (see Left)

- **The Projects page has no search and sorts by folder name.** Rayon's home has Search and "Last modified". Isaiah's real jobs folder holds dozens of jobs.
- **At phone width each project row ends in an Enter-key glyph** (↵), a keyboard hint on a touch screen, and the second line repeats the name when the folder and the file share it, while the Saved time is dropped.

## Gates

- `tsc`: clean.
- Full vitest, one worker: 4101 passed, 6 failed, 3 skipped. All six were browser walks timing out while other runs held the machine (`critique-6-walk`, `review7-leftovers-walk`, `round7-walk`), files this round did not touch; run again on their own, all 13 tests in those three files pass.
- `npm run test:walk`: 97 steps, 0 failures. `npm run test:rail`: 33 states at 1366 x 768, none scrolls.
- `npm run test:rebuild`: 25 of 25 pages match. `npm run site:build`: 37 files, 13.82 MB.
- This round's own walks: the draw-first walk passes 10 of 10 (and fails 9 of 10 on the old `main.ts`); the rows walk passes.

## Left, ranked by how much they cost

1. **L01's fail-secure sentence for A1** is still waiting on Isaiah. I recommend dropping the sentence from A1's Typical, since A1 is fail safe.
2. **The Projects page has no search and no "last saved first" order**, as Rayon's home has. I recommend a Search field and Rayon's sort pick (Last saved, Name) in the page's head, once his real jobs folder is on the page.
3. **A View's wheel zoom still draws after the save.** I recommend letting a paint keep the wheel's undo step open, so it can draw first like the rest.
4. **Phone-width project rows** show ↵ and drop the Saved time. I recommend the Saved time on the second line in place of a folder that repeats the name, and no ↵ on a touch screen.
5. **Title block Expand at 390 px** is still too small to read. That is what Isaiah asked for; I note it only.
6. **N01's Ceiling Type for pendant cameras** stays blank until a maker says.
