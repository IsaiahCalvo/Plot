# UI audit, round 25

2026-10-13, on `claude/gallant-brahmagupta-12ilw6`. First round 24's Left items 2 to 4, then a first look at what merged today and no audit had seen: snap tracking and polar tracking, curve fillet with TTR and the round grips, hatch, Layers' Don't print, Isolate and Match, and the right rail's group Typical and library Typicals. Plot is compared with the Schneider guide (`docs/design/schneider-guide/`, `tokens.json`) and with Rayon (`docs/ui/rayon-parity-audit.md`, the reference shots and Rayon's own docs). Calls marked **made by Claude** are dated 2026-10-13, and Isaiah may overrule them (`docs/spec/v2/typicals-decisions.md`, "UI audit 25").

## How I checked

- **A dev server** with a throwaway jobs root inside the worktree (deleted after), restarted after every edit.
- **`scripts/audit-ui-24-draw-first.mjs`**, the held-save walk, gains an eleventh edit: three Ctrl + wheel notches on a View. They go to the View's own wheel listener in one burst, each read as it lands, so a busy PC's 600 ms gap between real notches cannot end the step by the clock.
- **`scripts/audit-ui-25-projects-look.mjs`** seeds five jobs saved at different times (one whose folder is not its Project's name) and works the Projects page and Open at 1366 x 768 and 390 x 844 (touch).
- **The feature looks that came with today's slices**, run at 1366 x 768 and 390 x 844: `tracking-look.mjs`, `curve-fillet-look.mjs` (`LOOK_SIZE=1366x768`), `hatch-v2-look.mjs`, `layers-v2-look.mjs` (it now takes `LOOK_W`, `LOOK_H`), and the right rail's follow-up pictures.
- **Pictures** are in `round-25/`.

## Round 24's Left list

| # | Round 24 said | Now | Where | Picture |
|---|---|---|---|---|
| 2 | The Projects page has no search and no "last saved first" order. | **Fixed.** The page's head has Search and a sort pick (Last saved, Name), as Rayon's home has. The last saved Project comes first; Open lists in the same order. Search looks at name and job folder, keeps the cursor while it filters, and says "No Projects match “zzz”" when nothing does. A found row opens with one press. **Made by Claude.** | `sheet/chrome-ui.ts`, `main.ts bindLandingTools`, `.landing-tools` in `styles/chrome.css`, a Lucide sort icon | `d20-projects-last-saved-*`, `d21-projects-search-*`, `d22-projects-no-match-*`, `d23-projects-by-name-*`, `d24-open-by-name-*` |
| 3 | A View's wheel zoom still draws after the save. | **Fixed.** A paint no longer ends the wheel's undo step; its 600 ms pause does, as a nudge burst's does. With the save held, three notches show at 130, 169 and 220% with the dot still "Saving", one Undo goes back to 100% and Redo to 220%, and the file keeps 2.197. Before, the first notch waited for the save, one notch in three was lost (169%, not 220%), and Undo went back one notch. | `main.ts closesOnPause`, `zoomSheetView` | `d00-view-zoom-before-save-1366` |
| 4 | Phone rows end in ↵ and drop the Saved time. | **Fixed.** The second line drops a folder that repeats the name and shows the Saved time; a folder that differs reads "Adelphi Mill · 9:54 PM". A touch screen shows no ↵. **Made by Claude.** | `.landing-row-meta` in `styles/chrome.css` | `d20-projects-last-saved-390`, `d24-open-by-name-390` |
| 1 | L01's fail-secure sentence. | **Still waiting on Isaiah**, as asked. | | |
| 5 | Title block Expand at 390 px. | **Left**, as asked. | | |
| 6 | N01's pendant Ceiling Type. | **Left blank**, as asked. | | |

## Fresh pass: today's merges

### Found and fixed

- **The strip's two tracking buttons cut the Drawing Scale to "3/16…".** The right rail's 263 px foot held Undo, Redo, the magnet, the new snap tracking and polar tracking buttons, the Snap caret and the scale; the scale word had 36 of the 69 px it needs, and Undo and Redo shrank to 21 px. Rayon's strip has one magnet and puts its snap modes in the menu, so Plot's does too: snap tracking (F11) and polar tracking (F10) are switches in the Snap menu, and each says its new state on the status line ("Snap tracking is off · F11 turns it back on"). Undo and Redo are 28 px again and "3/16" = 1'-0"" shows whole. **Made by Claude.** (`shell/zoom-control.ts`, `shell/tracking-toggles.ts`.) Pictures: `d30-strip-before-1366`, `d30-strip-scale-whole-1366`, `d31-snap-menu-one-magnet-1366`.
- **Tracking tips spoke AutoCAD.** "Endpoint: 19'-6" < 180°" now reads "Endpoint: 19'-6" at 180°", and a crossing "Endpoint at 270°, Endpoint at 180°". **Made by Claude.** (`sheet/tracking-ui.ts trackTip`.) Picture: `d32-tracking-tip-at-1366`.
- **The Snap menu's polar angles crowded.** Seven equal cells put "22.5°" against "30°"; each step now takes its own width plus an equal share (`.polar-step`). Picture: `d31-snap-menu-one-magnet-1366`.
- **Layers named a view by its number.** With a view picked, the Layers head said "Framed eye: hide in B01/2 only" and the toast "Doors hidden in B01/2 only", while the view's card called it "Front doors". Both now say "the Front doors view"; a view with no name reads "view B01/2". **Made by Claude.** (`sheet/layer-view.ts`.) Picture: `d33-view-hide-by-name-1366`.

### Looked at and working

- **Tracking.** Acquire, a crossing of two guides, a polar guide and a typed length on a guide all pass at 1366 and 390; the Distance and Angle pill sits above the command bar and fits a phone (`d32-distance-pill-390`).
- **Curve fillet, TTR and TTT, the round grips.** All 17 steps pass at 1366 x 768: Fillet on a Line and a Circle, on two Arcs, Whole Polyline (the Radius pill, One corner and Whole Polyline), Chamfer, Circle tangent to 2 and to 3, and the Quadrant, Tangent and deferred tangent snaps. A rounded corner shows three grips. The prompt words read plainly ("Pick a Polyline to round all its corners").
- **Hatch.** H fills the area under the click with the circle left out, a click outside is refused, undo, redo and reload keep the regions, and a phone hatches with one tap and no sideways scroll. The rail shows Fill and Hatch (scale ×, angle °) for a picked hatch.
- **Layers.** Don't print shows its crossed printer and says "Cameras stays on the desk and won't print"; Isolate puts "Isolated: Cameras" with Unisolate at the head of the list; Match and the view-only eye work at 1366.
- **Right rail.** Three pole cameras share one "Typical and cable" section; the list ends "From the EDC library (adds it to this job)"; `test:rail` walks both states.

### Found, not fixed (see Left)

- **At 1366 a click on a hatch's split line picked the hatch** in `hatch-v2-look.mjs` (it passes at 1440; at 1366 the plan is drawn smaller). I have not yet told whether the walk's fixed offsets miss the line or the line's pick loses to the hatch. Picture: `d34-hatch-line-click-picks-hatch-1366`.
- **At 390 px a picked view's card is cut off** by the plan's edge: Lock, Pan, Layers and Delete show only their tops (`d35-view-card-clipped-390`). Phone width only has to not break, so I note it.
- **The rail says a group's count three times** ("Selection 3", "Devices 3", "Typical and cable 3").

## Gates

- `tsc`: clean.
- Full vitest, one worker: 4117 passed, 1 failed, 3 skipped. The one was `test/ui-audit-24.test.ts`, which listed the View's wheel zoom among the edits that draw after the save; this round moved it, so the list now drops it, and the file passes (5 of 5).
- `npm run test:walk`: 97 steps, 0 failures. `npm run test:rail`: 33 states at 1366 x 768, none scrolls.
- `npm run test:rebuild`: 25 of 25 pages match. `npm run site:build`: 37 files, 13.82 MB.
- This round's walks: the held-save walk passes all eleven edits; the Projects look passes at both widths; `tracking-look.mjs` passes at 1366 and 390 (its checks now read "at" and the F11 status line); the curve fillet look passes 17 of 17 at 1366; the Layers look passes at 1366.

## Left, ranked by how much they cost

1. **L01's fail-secure sentence for A1** still waits on Isaiah. I recommend dropping it from A1's Typical, since A1 is fail safe.
2. **A hatch's edge line at 1366.** I recommend finding out whether a click on the line picks the hatch at a smaller zoom; if it does, the line should win, as it does at 1440.
3. **A view's card at 390 px** is cut off by the plan's edge. I recommend letting it open above the plan's edge, as menus do, when it would not fit.
4. **The rail's group count** shows three times. I recommend keeping it on the section heads only.
5. **Title block Expand at 390 px** is still too small to read, as Isaiah asked; noted only.
6. **N01's Ceiling Type for pendant cameras** stays blank until a maker says.
