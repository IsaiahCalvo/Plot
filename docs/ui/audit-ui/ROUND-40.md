# UI audit, round 40

2026-10-14, on `claude/gallant-brahmagupta-12ilw6`. First round 39's Left item 2 (Print this draft stays pressable while it prints), then a fresh pass on an area no round had looked at closely: the Cable Types table in the Typicals panel. Round 26 only listed its columns; no round had typed into it. Compared with the Schneider guide's Cable Types table on the Legend (`docs/design/schneider-guide/legend.md`: Type, Description, Applications, Installation, Manufacturer, Part No.) and with Rayon's property fields, where every field says what it holds (`docs/ui/rayon-parity-audit.md`; Rayon is not on this VM). Words checked against `docs/ui/writing-rules.md`. Nothing printed changes. Calls marked **made by Claude** are dated 2026-10-14, and Isaiah may overrule them (`docs/spec/v2/typicals-decisions.md`, "UI audit 40").

## How I checked

- **Gates first.** Round 39 had not rerun every gate after bug hunt 36's last merge, so I started tsc and the full vitest on round 39's tip before my first edit: tsc clean, 4301 passed, 3 skipped, none failed. Nothing from that merge needed fixing.
- **A dev server** on a throwaway jobs root inside the worktree holding the Sample School and its "Messy" copy (`scripts/audit-ui-38-job.ts`, written fresh before each run). Driven by `scripts/audit-ui-40-look.mjs` at 1366 x 768, 1024 x 768 and 390 x 844 (touch). It presses Print this draft on Messy's B02 with the job folder's copy held back 5 seconds, reads the button, Issue and the Sheet menu's item while it prints, then again after. Then it opens Typicals > Cable Types and types a blank code, a taken code (A4) and "abc" as the longest run on A1, pressing Enter and then Esc each time; presses Add Cable Type; and presses Delete on A1. No page errors at any size, and no sideways scroll at 390. The Typicals panel is not on the phone (left for Isaiah), so Cable Types was looked at on desktop only. The "before" pictures ran the same script on round 39's code. Server restarted after each edit; server and jobs folder deleted after.
- **Pictures** are in `round-40/`. `after-*` is after; `*-pair.png` shows before on the left (or top) and after on the right (or under) the red bar. `a*` Print this draft, `b*` Cable Types. `scripts/audit-ui-40-pairs.py` makes the pairs.

## Round 39's Left list

| # | Round 39 said | Now | Where | Picture |
|---|---|---|---|---|
| 2 | Print this draft stays pressable while it prints. A second press does nothing, while Issue greys out. | **Fixed.** It greys out while Plot is busy, on the page card and in the Sheet menu, and comes back when the print ends. Plot tells both on every paint through one shared flag, and the card's button follows it even when the card does not repaint. **Made by Claude.** | `shell/print-draft-slot.ts`, `shell/page-card.ts`, `sheet/sheet-menu.ts`, `main.ts` | `a-draft-card-1366-pair`, `a-draft-menu-1366-pair`, `after-a-draft-while-1024`, `after-a-draft-while-390` |
| 1, 3, 4 | L01's fail-secure sentence, B01's scale bar, title block Expand at 390 px, N01's pendant Ceiling Type, the Typicals panel on a phone, elevator Typicals, a panic-bar Typical, the Snap menu's F10 and F11, D01 "Camera" vs model, how a no-maker door counts on a panel, floor-change renumbering, the Sample School's second panel. | **Left**, as asked. | | |

## Fresh pass: the Cable Types table

### Found and fixed

- **Empty boxes said nothing.** A cable with no maker or part number (U2 to Y2 in the Sample School) showed two blank grey boxes, and nothing on screen said what they were. Schneider's table heads each column, and Rayon's fields name themselves. Each blank box now shows its name in grey: Code, Size, Use, Maker, Part number. The longest-run box keeps its own hint (295, or None). A new cable's row reads "X1 · Size / Use / Maker · Part number". **Made by Claude.** (`sheet/typicals-pane.ts`.) Pictures: `b-added-1366-pair`, `after-b-added-1024`.
- **A refused entry looked like nothing happened.** On A1, the first row, a blank code, a taken code or a bad longest run put its red line under the row, below the panel's fold. The line now scrolls into view. **Made by Claude.** (`sheet/typicals-bind.ts`.) Pictures: `b-taken-code-1366-pair`, `after-b-taken-code-1024`.
- **Esc kept a refused code in the box.** After "Cable A4 is already in this Project.", Esc left "A4" in A1's box, so the table showed two A4s while the job still had A1. Esc now puts back the saved value and clears the red line, as it does for a refused longest run. A refused value still stays in the box until you press Esc, so you can fix it. **Made by Claude.** (`sheet/typicals-bind.ts`, `sheet/typicals-bind-events.ts`.)
- **Deleting a cable in use read "Cable A1 is still used 41 times; change those first."** It did not say what used it. It now reads "35 Devices and 6 Typicals use cable A1. Give them another cable first." One user reads "1 Device uses cable … Give it another cable first." **Made by Claude.** (`document/typical-actions.ts`.) Picture: `b-delete-used-1366-pair`, `after-b-delete-used-1024`.

### Looked at and working

- **Add Cable Type** adds X1 at the foot, selects its code and says "Cable X1 added; type its code".
- **Code checks**: a blank code reads "A Cable Type needs a code, like A1."; a taken one "Cable A4 is already in this Project."; a bad longest run "Type the longest run in feet, like 295. Leave it blank to follow the cable."
- **1024 x 768**: the Typicals panel floats over the plan and the rows fit its width; nothing is cut.

### Found, not fixed

- **The panel's table has no Installation box.** Schneider's Legend prints Installation ("Plenum, Indoor") for every cable type, and so does Plot. You change it in the Cable Types schedule's grid, not in the panel, and a cable added in the panel starts as "Plenum, Indoor". The grid covers it, so I note it only.

## Gates

- `tsc`: clean.
- Full vitest, one worker, after merging bug hunt 37: 4311 passed, 3 skipped, none failed (434 files). New: `test/ui-audit-40.test.ts`. It covers: Print this draft off on the page card while Plot is busy and on again after; main.ts telling the card and the Sheet menu on each paint; the Cable Types boxes' names; the in-use words for many users and for one; the red line scrolling into view and Esc going back to the saved value. `test/typicals-model.test.ts` now checks the new in-use words.
- `npm run test:walk`: 97 steps, 0 failures. `npm run test:rail`: 33 states at 1366 x 768, none scrolls.
- `npm run test:rebuild`: 25 of 25 pages match. `npm run site:build`: 37 files, 13.87 MB.

## Left, ranked by how much they cost

1. **L01's fail-secure sentence for A1** still waits on Isaiah. I recommend dropping it from A1's Typical, since A1 is fail safe.
2. **B01's floor plan art prints its own scale bar** (demo PDF), left as asked.
3. **Title block Expand at 390 px, N01's pendant Ceiling Type, the Typicals panel on a phone, elevator Typicals, a panic-bar Typical, the Snap menu's F10 and F11, D01 "Camera" vs model, how a no-maker door counts on a panel, floor-change renumbering, the Sample School's second panel**: left, as asked.
