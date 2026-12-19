# UI audit, round 26

2026-10-13, on `claude/gallant-brahmagupta-12ilw6`. First round 25's Left items 2 to 4, then a fresh pass on the area no round had looked at since round 3: the Typicals panel (the job's Typicals, an open Typical's form, Mounting heights, the EDC library, Cable Types) and the terminal editor. Plot is compared with the Schneider guide (`docs/design/schneider-guide/`, `tokens.json`) and with Rayon (`docs/ui/rayon-parity-audit.md`, the reference shots). Calls marked **made by Claude** are dated 2026-10-13, and Isaiah may overrule them (`docs/spec/v2/typicals-decisions.md`, "UI audit 26").

## How I checked

- **A dev server** with a throwaway jobs root inside the worktree (deleted after), restarted after every edit, and the built site (`npm run site:build`, served from `dist-site`) for the hatch look.
- **`scripts/hatch-v2-look.mjs`** at 1440 x 900, 1366 x 768 and 390 x 844.
- **Throwaway probes** (not kept): a picked view's card on the Layers 2 job at 390 x 844 (touch) and 1366 x 768, with the view dragged to the paper's foot; three cameras picked together; and a look at the Typicals panel, an open Typical, Mounting heights, the library, Cable Types and the terminal editor at 1366 x 768.
- **Pictures** are in `round-26/`. Round 25's `d35-view-card-clipped-390` is the before picture for item 3.

## Round 25's Left list

| # | Round 25 said | Now | Where | Picture |
|---|---|---|---|---|
| 2 | At 1366 a click on a hatch's split line picks the hatch. | **Fixed; the walk was wrong, not the app.** At 1366 x 768 the walk's rectangle sat at the plan's top edge, so the line's first click (20 px above it) landed off the plan, on the paper's margin. No line was drawn, the first hatch filled the whole rectangle, and the "line" click had only the hatch to pick. The walk now keeps the rectangle 40 px under the plan's top, checks that the line is drawn, and clicks outside any closed area on the plan rather than on the page tabs. It passes at 1440, 1366 and 390. | `scripts/lib/hatch-v2-walk.mjs`, `docs/ui/hatch-v2/README.md` | `d01-hatch-line-picked-1366` |
| 3 | At 390 px a picked view's card is cut off by the plan's edge. | **Fixed.** The paper clips what runs past its edge. A card that would run off the paper's foot now opens above the view, 12 px clear of its grips; with no room there either (a phone), it slides up until its foot sits on the paper's edge, and its Layers list opens upward. It fits again when a wheel or pinch zoom rests. **Made by Claude.** | `sheet/enlarged-plan-fit.ts`, `enlarged-plan-bind.ts`, `styles/enlarged-plans.css` | `d02-view-card-whole-390`, `d03-view-card-layers-up-390`, `d04-view-card-above-1366` |
| 4 | The rail shows a group's count three times. | **Fixed.** A pick of one kind says "3 Devices" in the Selection head, as the bar over the plan says "Selecting 3 Devices". The "Devices 3" row and the count on Typical and cable are gone. A mixed pick keeps the total in the head and the kinds in rows, since there the rows say something new. **Made by Claude.** | `shell/selection-panel.ts multiBody`, `sheet/typical-fields.ts` | `d05-group-count-once-1366` |
| 1 | L01's fail-secure sentence. | **Still waiting on Isaiah**, as asked. | | |
| 5 | Title block Expand at 390 px. | **Left**, as asked. | | |
| 6 | N01's pendant Ceiling Type. | **Left blank**, as asked. | | |

Round 25's move of F10 and F11 into the Snap menu is unchanged, as asked.

## Fresh pass: the Typicals panel and the terminal editor

Rounds 1 to 3 were the last to look at this panel; the terminal editor had one look, in round 2.

### Found and fixed

- **Two unlabeled boxes under every part.** Each part in an open Typical's Parts has a second line with two empty boxes and "By others". Nothing said what the boxes were for. They now say "Maker" and "Part no." until filled ("Part number" cut to "Part nu…" in the 63 px box). **Made by Claude.** (`sheet/typical-editor.ts partsHtml`.) Picture: `d10-typical-parts-wiring-1366`.
- **Wiring's counts stood 4 px in from the part names.** "3 terminals" wrapped under "Door Contact" but kept the margin meant for sitting beside it. It now lines up under the name, as the Typicals list does. (`.ty-wire-row .ty-facts` in `styles/typicals.css`.) Picture: `d10-typical-parts-wiring-1366`.
- **Cut names had no way to read them whole.** The library's 84 rows cut most names ("Card Reader Door, OSD…" beside "Card Reader Door, Elect…"), and so does the job's list. Each name now shows whole on hover. (`sheet/typicals-pane.ts`.) Picture: `d14-library-1366`.

### Looked at and working

- **The job's Typicals** list by kind with the Sheet each prints on ("3 Devices · L01"), 12 px type, 28 px controls (`d11-typicals-pane-1366`).
- **An open Typical**: code, title, the Generated, Picture and Other firm switch, Door operation, Cable, Blocks, the pin box, Save back to library and Delete all sit on the right rail's rows.
- **Mounting heights**: one row per part, the height and what it is measured from, "Not in this job" in grey (`d12-mounting-heights-1366`).
- **Cable Types**: code, size, use, maker, part number and longest run.
- **The terminal editor**: the table, the conductors with "Every conductor is landed or spare.", and the picture with its zoom bar fit the dialog at 1366 x 768 with nothing cut off (`d13-terminal-editor-1366`).
- **No sideways scroll and no page errors** at 1366.

### Found, not fixed

- **A phone cannot open the Typicals panel**: its dock has Find, Sheets, Stencil, Tools, Layers and File. Plot builds no phone features, so I note it only.

## Gates

- `tsc`: clean.
- Full vitest, one worker: 4125 passed, 3 failed, 3 skipped. None of the three is in a file this round touched, and each fails alone too. They came with today's merges from other helpers, and fixing them is a call on their rules, so I list them:
  - `test/workflow-ux.test.ts` "says nothing once the set is whole": Issue now warns that B01 is an empty plan Sheet (from "Warn at Issue when a plan Sheet is empty").
  - `test/detail-sheets-generated.test.ts` "writes the column to the Issue PDF": no camera column is found (from the stock mini-dome's move to N2).
  - `test/ui-audit-19.test.ts` "says A1 Patch …": C01 no longer prints "(21) A1" (from counting an intercom's network cable at the patch panel).
- `npm run test:walk`: 97 steps, 0 failures. `npm run test:rail`: 33 states at 1366 x 768, none scrolls.
- `npm run test:rebuild`: 25 of 25 pages match. `npm run site:build`: 37 files, 13.83 MB.
- `hatch-v2-look.mjs` passes at 1440 x 900, 1366 x 768 and 390 x 844. The view card refits after a zoom: zoomed in, a card that had opened above the view opens below it again.

## Left, ranked by how much they cost

1. **L01's fail-secure sentence for A1** still waits on Isaiah. I recommend dropping it from A1's Typical, since A1 is fail safe.
2. **The EDC library has 84 rows and no search.** Rayon's libraries filter as you type; I recommend a Search field at the head of the library, as the Projects page now has.
3. **Title block Expand at 390 px** is still too small to read, as Isaiah asked; noted only.
4. **N01's Ceiling Type for pendant cameras** stays blank until a maker says.
5. **The Typicals panel on a phone** has no way in; noted only, since phone width only has to not break.
