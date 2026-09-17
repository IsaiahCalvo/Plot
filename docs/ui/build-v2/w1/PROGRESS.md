# W1 Chrome — progress

Branch `v2/chrome`, worktree `C:\Users\icalvo\Projects\Plot-w1-chrome`.
Foundation commit `02aad24`. Chrome is built; every item W1 owns is done.

## What was built

- `src/shell/frame.ts` — the grid: title 44, tools 48, left 248, right 288, status 28.
- `src/shell/title-bar.ts` — File menu, Project name, Sheet tabs plus add, save dot, one `Issue`.
- `src/shell/tool-bar.ts` — undo/redo, Select, four draw split buttons, Place, Modify, Snap, Zoom.
- `src/sheet/stencil.ts` — the left rail: search, categories, two-up tiles, Unplaced, 44px strip.
- `src/shell/context-rail.ts`, `selection-panel.ts`, `src/sheet/layers-panel.ts` — the right rail.
- `src/shell/status-strip.ts` — mode, tool, cursor, scale, snap, paper, sheet in set.
- `src/shell/phone-bar.ts` — 44px top bar, 56px bottom bar, five drawers.
- `src/shell/bind-chrome.ts` — one delegated handler, chrome state that survives a repaint.
- `src/styles/chrome.css` — the whole visual system, tokens only.
- `src/shell/legacy-chrome.ts` deleted; v1 renderers cut out of `src/sheet/chrome-ui.ts`.

## Acceptance items W1 owns

Items 1–13, 15, 23, 24, 30, 38–44 of `docs/ui/design-spec-v2.md` §12. Evidence marked
*measured* comes from `.scratch/w1-audit.mjs` (CDP, four widths); *interaction* from
`.scratch/w1-interact.mjs`; *sizes* from `.scratch/w1-shot-phone.mjs`.

| Item | State | Evidence |
|---|---|---|
| 1 | done | measured: `html`/`body` `overflow: hidden`, `scrollWidth === clientWidth`; `.desk` is the only scroller in the frame |
| 2 | done | measured at 1440x900: title 44, tools 48, status 28, rails 248/288, desk 904x780 |
| 3 | done | measured: no absolute or fixed chrome element intersects the paper box at 1440, 1024, 768; on the phone only a drawer may, by §2.9 |
| 4 | done | measured: no accessible name is `More`; the fifth phone stop is `File` (deviation noted below) |
| 5 | done | measured: every region carries its own heading — Stencil, Layers, Notes, Schedules, Selection |
| 6 | done | measured: exactly one `--accent`-filled button per surface (`Issue`) |
| 7 | done | measured: zero `gradient` backgrounds, zero `backdrop-filter` |
| 8 | done | measured: no chrome radius over 6px; only the scroll thumb is rounder |
| 9 | done | measured: no four-sided bordered box is the direct child of another one in a rail |
| 10 | done | measured at 1024: rails 248 and 44, desk 732, no paper text in the chrome |
| 11 | done | measured at 768: rails 44 and 44, desk 680; an expanded rail is a 288px absolute drawer with a shadow, and `Esc` closes it |
| 12 | done | measured at 390x844: no rails, bottom bar 56 plus safe area, no chrome in the top 40% |
| 13 | done | sizes: every hit rect on the phone is at least 44x44, chevrons included |
| 15 | done | measured: three real tabs at every width; at 390 a labelled sheet chooser replaces them |
| 23 | done | measured and interaction: one armed tool button, and the strip says its name (`Rectangle`) |
| 24 | done | measured: all twelve draw tools sit in the tool bar, two clicks at worst through a split flyout |
| 30 | done | interaction: Undo and Redo are disabled on an empty stack and say `Nothing to undo yet` |
| 38 | done | every feature-map row has an address; see the map below |
| 39 | done for W1's five | exact §10 sentences: no Project (landing, `New Project` filled), Project with no Sheets (desk graphite, `Add Sheet` filled), nothing selected, no Unplaced (header collapses to `(0)`), schedule with no rows. The Sheet-with-no-Underlay line sits inside the Viewport, which is W2's |
| 40 | done | measured: 2px `--accent` ring at 1px offset on every focusable, rail collapse included |
| 41 | done | measured: every visible disabled control has a tooltip saying why and where |
| 42 | done | `layers-panel.ts`: hidden is the eye-off icon plus an italic name, locked is the lock icon plus a leading lock glyph — colour never carries a state alone |
| 43 | done | measured: no value text is `--ink-muted`; the strip's values are `--ink`, labels stay muted |
| 44 | done | no `Not IP` chip, no repeated `Unplaced` button, and no toast: messages land in the status strip as a note |

## Feature map — where each v1 feature lives now

File actions, Save, Open, New Project, Rename, Print set: title bar `File` menu, and the
phone `File` drawer. Issue: the one filled button in the title bar, mirrored in the phone
File drawer. Add Sheet: the `+` on the tab strip, the File menu, and the phone Sheets
drawer. Duplicate and Delete Sheet: right-click a Sheet tab. Stencil: the left rail.
Layers, Notes, Schedules: the right rail's tabs, mirrored in the phone Layers drawer.
Excel in and out and Patching: the Schedules tab. Calibrate: the Underlay flyout, the
status strip's scale button, and the Underlay selection panel. Underlay place: the
Underlay split button. Trim and Erase: the Modify group. Undo and Redo: the tool bar and
the phone Tools drawer. Zoom: the tool bar control and the phone Tools drawer.

## Deviations, written down

- **The fifth phone stop is `File`, not `More`.** §2.9 lists `More` while §12.4 bans it.
  `File` names its contents, and every control in it has one permanent address.
- **Notes in the rail is a read-only list.** Row text is edited on the paper, which is
  where the field is bound today. Clicking a row selects that note.
- **Zoom, Snap and some Selection fields render disabled with a reason** until W2 and W3
  fill `cameraApi`, `setSnap` and the selection setters. Each says so in its tooltip.

## Integration requests filed

`docs/ui/integration-requests/w1.md` — seven, each with the exact diff:

1. `main.ts` provides `documentHistory` to the `historyFacts` slot.
2. `main.ts` renders the Stencil inside the frame instead of beside it.
3. W3 provides a `setSnap` slot so the Snap toggle can bite.
4. W2 provides `cameraApi` so the zoom control can bite.
5. Shape model carries an arrowhead per end so the rail can show it.
6. `desk.css` stops setting `display` on `.desk-stack` — W1 owns the frame's layout.
7. W2's camera re-fits on `plot:desk-inset`, which the rails now publish.

## Checks

`npx tsc --noEmit` clean. `npm test`: 19 files, 210 tests, all passing.
`npm run build` clean. Impeccable detector on `src/styles/chrome.css`, `src/shell/*` and
the owned `src/sheet` files: 0 anti-patterns, 2 advisories, both in `DESIGN.md`'s own
shadow values. Screenshots in this folder: `desk-1440.png`, `desk-1024.png`,
`desk-768.png`, `desk-phone.png`, `rail-drawer-1024.png`, `rail-drawer-768.png`, the five
phone drawers, and three crops of the title bar, right rail and status strip.

To re-prove any of it: `.scratch/w1-qa.mjs` (screenshots plus the paper-overlap assertion),
`.scratch/w1-audit.mjs` (the numbered items), `.scratch/w1-interact.mjs` (the verbs),
`.scratch/w1-shot-phone.mjs` (phone drawers and target sizes). Each starts its own Vite on
port 5401 against `$env:TEMP\plot-w1-jobs`.

## Log

- Read the build plan, the spec, the audit and the prototype. Mapped every `data-*` hook
  `main.ts` binds before writing markup, so the new chrome reuses the existing verbs.
- Built the frame, then each region, then the phone layout.
- Replaced per-element listeners with one delegated handler after finding that a repaint
  between `mousedown` and `mouseup` was eating the first tap on the phone.
- Moved messages out of a toast and into the status strip, per item 44.
- Measured all four widths by CDP rather than trusting screenshots.
