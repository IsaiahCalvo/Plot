# Build plan v3: Rayon-grade chrome, meshed with Plot

Owner request (2026-09-28): the whole UI and design feel wrong. Copy Rayon's look, spacing, type and motion, and reach feature parity with Rayon where it serves Plot. No multi-user or cloud features.

Sources, in order of authority:
1. `docs/research/rayon-live-study.md`: measured in the live Rayon editor. Numbers win.
2. `docs/ui/critique-2026-09-28/CRITIQUE.md`: what is wrong with Plot today, ranked.
3. `docs/research/rayon-public-study.md`: verb lists and shortcut tables.
4. `PRODUCT.md`, `CONTEXT.md`: product truth and words. The paper, title block and Notes geometry do not change.

Tokens already moved to Rayon's values in `src/styles/tokens.css` (commit baaca2b). Geist ships in `src/assets/fonts/`.

## Target frame (desktop)

- No top title bar. Left: 44 px icon rail (Menu/File, Sheets, Layers, Stencil, Schedules, Notes) opening one 264 px left panel at a time, closed by default except Stencil on a new Sheet. Clicking the active icon closes it.
- Right: 264 px properties panel, always open. Its 48 px header holds the Project name, Saved state and the blue Issue button. Empty selection shows Sheet settings; a selection shows Selection / Modify / Style / Properties rows on Rayon's 28 px grid.
- Bottom: white 608 x 68 dock, 16 px above the bottom, radius 12, groups of 2 x 2 28 px buttons with a 16 px caret column. Undo/redo, zoom and snap move to the bottom-right strip (snap toggle + scale/zoom button), as in Rayon.
- Sheet tabs: small page tabs at the top-left of the canvas area, not a title bar.
- Command flow: while a command runs, the dock is replaced by the 578 x 38 command bar (icon, prompt with bold nouns, Done), with argument pills card above-left and mode toggles card above-right. Ctrl+K and type-anywhere open the command line in the dock slot. Space repeats the last command.
- Phone (390): Plot's own layout. Sheet fills the screen; a bottom bar opens sheets-style drawers. Rayon has none to copy.

## Workstreams and file ownership

Nobody edits a file they do not own. Needs outside your files go in `docs/ui/integration-requests/v3-<ws>.md`.

| WS | Owns | Job |
|---|---|---|
| W1 frame | `src/main.ts`, `src/shell/*` except `selection-panel.ts`, `src/styles/chrome.css`, `src/styles/base.css`, `src/styles/responsive.css`, `src/styles/app.css`, `index.html` | Frame, rail, dock, command bar, command line, bottom-right strip, sheet tabs, tooltips, menus, phone layout |
| W2 canvas | `src/sheet/draw-ui.ts`, `handles.ts`, `handle-drag.ts`, `select-ui.ts`, `hit.ts`, `figures.ts`, `desk.ts`, `desk-tools.ts`, `desk-underlay.ts`, `scrollbars.ts`, `camera.ts`, `viewport-camera.ts`, `src/styles/draw.css`, `src/styles/desk.css` | On-canvas look and feedback: hover blue, 8 px handles, window/crossing marquee, snap markers, live length pills, underlay grey, readable Device tags, closed-shape fill hit, light desk |
| W3 panels | `src/shell/selection-panel.ts`, `src/sheet/stencil.ts`, `layers-panel.ts`, `schedule-ui.ts`, `patching-table.ts`, `sheet-table-view.ts`, `print-ui.ts`, `calibrate-form.ts`, `calibrate-ui.ts`, `duplicate-ui.ts`, `notes.ts`, `sheet-view-ui.ts`, `src/styles/panels.css` | Contents of every panel and dialog: property grid, stencil tiles, layer rows, schedules as a floating 792 px card, Issue and other dialogs, notes list |

Not touched by anyone: `src/document/*` (model), `src/sheet/title-block*.ts`, `src/styles/title-block.css`, `prototype/`.

## Done means

Each workstream: `npx tsc -p tsconfig.json --noEmit`, `npx vitest run` all green, then use the app at 1440 x 900 and 390 x 844 with Playwright the way Isaiah would, compare side by side with the matching shot in `docs/research/rayon-live-shots/`, and fix what differs. Screenshots go in `docs/ui/build-v3/<ws>/`.
