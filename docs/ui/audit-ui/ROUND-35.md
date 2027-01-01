# UI audit, round 35

2026-10-14, on `claude/gallant-brahmagupta-12ilw6`. First round 34's Left item 2 (pressing a damaged job on the Projects page), then a fresh pass on the area no round had looked at closely: the Layers panel (its rows, the "…" and color menus, a new Layer, renames that are blank, taken or long, the eye and the lock, Delete). The banner is compared with Rayon's toast (`docs/research/rayon-live-study.md`: top center, off the content) and with the Projects page's own column; the Layers panel with Rayon's Layers panel (28 px tree rows, eye and lock on hover, rename in place, no toast for routine edits); the words with `docs/ui/writing-rules.md`. Nothing printed changes this round. Calls marked **made by Claude** are dated 2026-10-14, and Isaiah may overrule them (`docs/spec/v2/typicals-decisions.md`, "UI audit 35").

## How I checked

- **A dev server** on a throwaway jobs root inside the worktree holding the Sample School (`scripts/audit-ui-19-job.ts`), a second PLT in the same job folder ("School Annex") and a damaged one ("Broken", cut short). Driven by `scripts/audit-ui-35-look.mjs` at 1366 x 768, 1024 x 768 and 390 x 844 (touch): it presses Broken and keeps the pointer on it, then opens the School's Layers panel, hovers a row, opens "…" and the color menu, adds a Layer, renames it blank, to Cameras, and to a 60-letter name, hides and locks it, hovers its cut name, deletes it, and hides Cameras. The job was written fresh before each size. No page errors at any size, and no sideways scroll at 390. Restarted after each edit for the after pictures; server and jobs folder deleted after.
- **Pictures** are in `round-35/`. A plain name is before, `after-*` is after, and `*-pair.png` crops show before on top, after under the red bar. `a*` the damaged job, `b*` the Layers panel.

## Round 34's Left list

| # | Round 34 said | Now | Where | Picture |
|---|---|---|---|---|
| 2 | Pressing a damaged row says its words twice (the error card and the row's tip under the pointer), and the card covers the "Projects" head. | **Fixed.** A tip stays quiet while the file banner already says its words, so the sentence shows once, in the banner. On the Projects page the banner sits under the 48 px bar, as wide as the page's column with its edges in line, and the page moves down by the banner's height, so it covers neither the head, Search, the sort, the column names nor a row. Close puts the page back. A phone keeps the banner at the foot, where it covered nothing already. **Made by Claude.** | `shell/tooltip.ts` (`saidAlready`), `shell/save-banner.ts`, `styles/save-guard.css` | `a-damaged-pair`, `after-a-damaged-1024` |
| 1, 3, 4 | L01's fail-secure sentence, B01's scale bar, title block Expand at 390 px, N01's pendant Ceiling Type, the Typicals panel on a phone, elevator Typicals, a panic-bar Typical, the Snap menu's F10 and F11, D01 "Camera" vs model, how a no-maker door counts on a panel. | **Left**, as asked. | | |

## Fresh pass: the Layers panel

### Found and fixed

- **A long name was cut with no "…" and no way to read it.** The name box was a flex box, which clips text without its ellipsis, so "A very long Layer name for the low voltage riser and closets" read "A very long Layer" once the row's buttons showed. Now it ends in "…", and hovering a cut name shows it whole; a name that fits gets no tip. **Made by Claude.** (`styles/panels.css`, `sheet/layers-panel.ts`.) Pictures: `b-layers-cut-pair`, `after-b-layers-cut-tip-1366`.
- **A taken name said "There is already a Layer named Cameras", and stayed.** No period, no step, and the red toast stayed after the next rename landed. Now: "A Layer named Cameras already exists. Pick another name.", as round 34 says a taken Project name, and it goes once a rename lands. **Made by Claude.** (`document/model.ts`, `document/layer-actions.ts`, `main.ts`.) Picture: `b-layers-taken-pair`.
- **Hiding a Layer said "Hid Cameras · C-1-01 unchanged".** It named one Device on the Layer, as if the others changed. The eye and the lock act on the open Sheet only, so now: "Hid Cameras on B01", "Locked Cameras on B01". **Made by Claude.** (`main.ts`.) Picture: `b-layers-hide-pair`.
- **"Added a Layer" toasted while its name opened for typing.** The list already shows the new row with its name selected, and Rayon shows no toast for it (feel audit 19's rule for routine edits). Now quiet. **Made by Claude.** (`main.ts`, `toastWorthy`.) Picture: `b-layers-new-pair`.

### Looked at and working

- **Rows** (`after-b-layers-1366`, `-1024`): Rayon's 28 px rows, a color pill, the name, then print, eye, lock and "…" on hover; a hidden Layer fades and keeps its eye shown; View cones and Coverage start hidden.
- **The "…" menu** (`after-b-layers-more-1366`): the twelve colors, Rename, "Select everything on it (12)" or "Nothing on it on this Sheet", Isolate, Move up, Move down, and Delete, greyed with "(Plot's own Layer)" for a built-in one.
- **Rename in place**: a blank name keeps the old one; Enter keeps, Esc puts it back. An empty Layer deletes at once (Undo brings it back).
- **Phone** (`after-b-layers-390`, `after-b-layers-hidden-390`, `after-b-layers-color-390`): the drawer's Layers tab shows every button without hover, the New Layer row sits at the list's foot, the menus fit, and nothing scrolls sideways.

## Gates

- `tsc`: clean.
- Full vitest, one worker: 4224 passed, 3 skipped, 0 failed (419 files). New: `test/ui-audit-35.test.ts` (the tip that stays quiet under the banner, the room the Projects page makes for it, the taken Layer name's words and their clearing, the hide and lock words, the quiet new Layer, the cut name's "…" and tip).
- `npm run test:walk`: 97 steps, 0 failures. `npm run test:rail`: 33 states at 1366 x 768, none scrolls.
- `npm run test:rebuild`: 25 of 25 pages match (round 34's four differing pages, G04, H02, I01 and K01, match again after bughunt 32's fix). `npm run site:build`: 37 files, 13.85 MB.

## Left, ranked by how much they cost

1. **L01's fail-secure sentence for A1** still waits on Isaiah. I recommend dropping it from A1's Typical, since A1 is fail safe.
2. **Showing or unlocking a Layer says nothing, while hiding or locking toasts.** The row's icon says both ways; consider making all four quiet, as Rayon does.
3. **A taken Layer name closes the name field.** Rayon keeps the field open with the name typed; consider keeping it open and saying why under it.
4. **B01's floor plan art prints its own scale bar** (demo PDF), left as asked.
5. **Title block Expand at 390 px, N01's pendant Ceiling Type, the Typicals panel on a phone, elevator Typicals, a panic-bar Typical, the Snap menu's F10 and F11, D01 "Camera" vs model, how a no-maker door counts on a panel**: left, as asked.
