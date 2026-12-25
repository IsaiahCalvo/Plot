# UI audit, round 36

2026-10-14, on `claude/gallant-brahmagupta-12ilw6`. First round 35's Left items 2 and 3 (the Layers panel's eye and lock words, and a taken Layer name), then a fresh pass on an area no round had looked at closely: the names History and the Undo button give each step. The Layers panel is compared with Rayon's (`docs/research/rayon-live-study.md`: rename in place, no toast for routine edits; Rayon itself is not on this VM, so the study stands in for clicking through it), History with Photoshop's and Rayon's step lists, and the words with `docs/ui/writing-rules.md`. Nothing printed changes this round, and the Legend layout is left to bughunt 34. Calls marked **made by Claude** are dated 2026-10-14, and Isaiah may overrule them (`docs/spec/v2/typicals-decisions.md`, "UI audit 36").

## How I checked

- **A dev server** on a throwaway jobs root inside the worktree holding the Sample School (`scripts/audit-ui-19-job.ts`), written fresh before each size. Driven by `scripts/audit-ui-36-look.mjs` at 1366 x 768, 1024 x 768 and 390 x 844 (touch): it opens the Layers panel, hides, shows, locks and unlocks Cameras and reads the toast after each, adds a Layer, names it "cameras" and presses Enter, types " 2" and presses Enter, then picks a color, Move down and Don't print, opens History, reads every step, hovers a cut step and the Undo button. No page errors at any size, and no sideways scroll at 390. Restarted after each edit for the after pictures; server and jobs folder deleted after.
- **Pictures** are in `round-36/`. `after-*` is after, and `*-pair.png` crops show before on top (or left), after under (or right of) the red bar. `a*` the eye and lock, `b*` the taken name, `c*` History.

## Round 35's Left list

| # | Round 35 said | Now | Where | Picture |
|---|---|---|---|---|
| 2 | Showing or unlocking a Layer says nothing, while hiding or locking toasts. | **Fixed: all four are quiet.** Rayon shows no toast for them, and the row's eye or lock already shows the change. The four still put one sentence shape on the status line ("Hid", "Showed", "Locked", "Unlocked" Cameras on B01), and History now names each one (below). The printer toggle and the framed eye still toast both ways, since they change what prints. **Made by Claude.** | `main.ts` (`setLayer`, `toastWorthy`) | `a-layers-hide-pair`, `after-a-layers-unlock-1366`, `-390` |
| 3 | A taken Layer name closes the name field. | **Fixed.** Enter on a name another Layer has (any case) keeps the field open with what you typed, outlines it red, and says under it: "A Layer named cameras already exists. Pick another name." The words line up with the field. Typing a free name takes the reason away, Esc puts the old name back, and a click away does too with the toast saying why, as before. **Made by Claude.** | `sheet/layers-panel.ts` (`layerNameTaken`, `startRename`), `styles/panels.css` | `b-layers-taken-pair`, `after-b-layers-taken-1366`, `-1024`, `-390` |
| 1, 4, 5 | L01's fail-secure sentence, B01's scale bar, title block Expand at 390 px, N01's pendant Ceiling Type, the Typicals panel on a phone, elevator Typicals, a panic-bar Typical, the Snap menu's F10 and F11, D01 "Camera" vs model, how a no-maker door counts on a panel. | **Left**, as asked. | | |

## Fresh pass: History's step names

### Found and fixed

- **Undo never said which way a Layer step would go.** Both presses of the eye read "Show or hide a Layer", both of the lock "Lock or unlock a Layer", the printer "Print or don't print a Layer" (cut to "Print or don't print a Lay…" in the 1366 list), and a color "Set Layer Color", the action's own code name. Now each step names the Layer and the way: "Hide Cameras on B01", "Show Cameras on B01", "Lock Cameras on B01", "Unlock Cameras on B01", "Add Layer 1", "Rename Layer 1 to cameras 2", "Change the color of cameras 2", "Move cameras 2 down", "Don't print cameras 2", "Isolate Cameras on B01", "Delete …". The Undo button's tip reads the same ("Undo Don't print cameras 2"). **Made by Claude.** (`document/layer-step-names.ts`, `document/history.ts`.) Picture: `c-history-pair`, `after-c-history-1366`, `-1024`, `-390`.
- **A cut step name could not be read.** The row's tip said only "Go back 3 steps". Now a cut name shows whole on hover, as round 35 did for Layer names; a name that fits keeps the row's tip. **Made by Claude.** (`sheet/history-panel.ts`.) Picture: `after-c-history-cut-tip-1024`.

### Looked at and working

- **The list** at all three sizes: "9 steps to undo", the dot, the name and the time, the current step in blue; the phone's History sheet fits with no sideways scroll.
- **The Undo tip**: "Undo" plus the step's name, with Ctrl Z beside it.
- Isolate and Delete were checked in `test/ui-audit-36.test.ts`, not on the desk.

## Gates

- `tsc`: clean.
- Full vitest, one worker: 4243 passed, 3 skipped, 1 failed (422 files). The one, `test/audit-ui-5.test.ts` "plot front rfi adds, edits and removes a row", timed out at 5 s while other helpers loaded the machine; run alone it passes (8 of 8). New: `test/ui-audit-36.test.ts` (the four quiet presses and their one sentence shape, the taken name's check, words, red field and clearing, each Layer step's History name, the cut step's tip). `test/ui-audit-35.test.ts` follows the new sentence shape.
- `npm run test:walk`: 97 steps, 0 failures. `npm run test:rail`: 33 states at 1366 x 768, none scrolls.
- `npm run test:rebuild`: 25 of 25 pages match. `npm run site:build`: 37 files, 13.85 MB.

## Left, ranked by how much they cost

1. **L01's fail-secure sentence for A1** still waits on Isaiah. I recommend dropping it from A1's Typical, since A1 is fail safe.
2. **Some History steps still read as code**, named from the action: "Place Sheet Table", "Move Sheet Table" (also for a resize), "Put Schedule On Sheets", "Lock Pages", "Update Pages", "Detach Page", "Set Floor Rule", "Set Main Closet", "Set Riser Systems", "Set Cable Rounding", "Set Mounting Height". I recommend plain names that say what changed, as this round did for Layers ("Place the Device Schedule on B01", "Resize the schedule").
3. **"Put Sheet in or out of the set", "Turn For Record on or off" and "Hide or show board"** still name both ways, like the Layer steps did. I recommend naming the way it went.
4. **B01's floor plan art prints its own scale bar** (demo PDF), left as asked.
5. **Title block Expand at 390 px, N01's pendant Ceiling Type, the Typicals panel on a phone, elevator Typicals, a panic-bar Typical, the Snap menu's F10 and F11, D01 "Camera" vs model, how a no-maker door counts on a panel**: left, as asked.
