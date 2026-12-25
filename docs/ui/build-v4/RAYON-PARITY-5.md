# Rayon parity 5: selection bar, minimap, Arc key

Checked on 2026-10-03 against `docs/ui/rayon-parity-audit.md`, `docs/research/rayon-live-study.md` (Rayon 4.283.0, measured live) and `RAYON-PARITY-4.md`. Rayon is not on this machine, so every Rayon number comes from those notes.

**How:** the built test site (`npm run site:build`, served from `dist-site`) in Chromium at 1440 x 900, then once at 390 x 844. `scripts/rayon-parity-5-look.mjs` picks Devices on the sample school, measures the bar, drags with it up, opens its menus, turns the minimap on, clicks and drags it, reloads, and shows Arc's key. `scripts/rayon-parity-4-look.mjs` ran again for drift.

## What changed

| # | Where | Before | After |
|---|---|---|---|
| 1 | Selection bar (new) | Parity 4 left it out. Pick actions lived only in the right-click menu and the right panel. | A floating card just above the pick (below it when the pick is at the top edge): **Selecting CR-1-01** or **Selecting 3 Devices**, then Lucide buttons for Move to Sheet…, Duplicate, Send to closet…, Typical… and Delete. Each one runs the command that already exists (the right-click menu's Move to Sheet list, Duplicate, Delete; the Closets panel's Send to and Use floor rule; the right panel's Typical list, for every picked Device at once). Shapes get Duplicate and Delete only. A read-only job gets the words and no buttons. It hides while a mouse button is down on the canvas (drag, marquee, pan) and comes back on release. It is off while another tool is armed, while a command runs, and on a phone. `src/sheet/selection-bar.ts`, `selection-bar-html.ts`, `edit.css`. |
| 2 | Minimap | Built earlier (Shift M, the zoom menu), but **a click or drag on it did nothing**: its host lets clicks through to the desk (`pointer-events: none`), and the minimap took that on. Its lines used a raw gray. | It takes clicks again: a click centers the Sheet there, a drag pans. The lines use the `--hairline-strong` token. Still off by default, still kept per viewer in `localStorage` inside try/catch, still hidden on a phone, still the one Sheet camera (`desk.scrollBy`). `src/styles/edit.css`, `src/sheet/minimap.ts`. |
| 3 | Arc key | No single key (Rayon's and AutoCAD's A is Arrow here). | **U**, a free letter shaped like an arc. Typed then Enter, as every tool letter is. The Lines menu shows `U ↵`, the tooltip shows it, and the command line puts Arc first for `u`. `src/shell/tool-labels.ts`. |
| 4 | Typical list from the bar | The canvas menu is 180 wide, so Typical names cut off ("A5 Door, Card Reader Do…"). | The bar's Typical list opens 300 wide. Every other canvas menu stays 180. |

**Placement.** Rayon's bar sits 10 px above the dock, right-aligned. Plot's floats over the pick instead, as asked, because Plot's dock is wider and the Viewport banner already sits above it. The card itself is Rayon's: 38 tall, radius 12, padding 5 5 5 6, gap 4, float shadow, "Selecting" at 60 %.

## Measured at 1440 x 900

| Part | Rayon | Plot |
|---|---|---|
| Selection bar | 38 tall, radius 12, 12 px / 500 | 38 tall, radius 12, 12 px Geist, 295 wide with five buttons |
| Bar buttons | 28 px | 28 x 28, Lucide 18 px glyphs, tooltips with keys (Ctrl D, Del) |
| Bar during a drag | (not measured) | hidden; back 1 frame after release |
| Bar with Line armed | none | none |
| Minimap | 180 x 120, 8 px in, radius 9, off by default | 180 x 120 at the canvas top-right, radius 9, off by default |
| Minimap click | moves the view | view rect moved from 43,29 to 12,8 (top-left click), then to 94,53 (drag) |
| Minimap after reload | (per user) | still on; Shift M turns it off |
| Lines menu | Arc `A` | Arc `U ↵` |

## Drift check (parity 4 numbers, again)

`rayon-parity-4-look.mjs` found no new drift: no sideways scroll, no page errors, and every odd row is a planned size from `RAYON-PARITY-3.md` and `-4.md` (24 px page tabs, Blocks tiles, 34 px rail buttons, the 16 x 58 dock caret, 26 px segmented items, section titles, the 20 px snap caret and paint swatches, the search field's 26 px input inside its 28 px box).

## Left for later

- **Send to closet** only shows when the job has a closet. With none, the Closets panel is where you add one.
- **The minimap draws Shapes and Devices**, not the floor plan picture or the title block, as before.
- **Rayon's tinted Edit button** in its bar has no Plot twin yet; the right panel is Plot's edit place.

## Phone width (390 x 844)

No selection bar, no minimap (Shift M does nothing visible), no sideways scroll.

## Screenshots (`rayon-parity-5/`)

| File | What it shows |
|---|---|
| `01-bar-one-device.png`, `02-bar-close.png` | One Device picked: the bar above it |
| `03-bar-three-devices.png` | Two Devices picked: the bar over the middle of the pick |
| `04-dragging.png` | Mid-drag: the bar is gone |
| `05-typical-menu.png` | The bar's Typical list, 300 wide |
| `06-move-sheet-menu.png` | The bar's Move to Sheet list |
| `07-minimap-on.png`, `08-minimap-dragged.png` | Minimap on, then dragged to the plan's lower right |
| `09-lines-menu-arc-u.png` | The Lines menu with Arc `U ↵` |
| `10-command-line-u.png`, `11-arc-armed.png` | Typing U puts Arc first; Enter arms it |
| `phone-device-picked.png`, `phone-shift-m.png` | Phone width: no bar, no minimap |

## Tests

`test/rayon-parity-5.test.ts`: the bar's buttons per pick, its words, its HTML and CSS, its press-to-hide wiring; the minimap's click-through fix, tokens and safe storage; Arc's U and that no other command uses it.

- `npx tsc --noEmit`: clean
- `npx vitest run --maxWorkers=1 --exclude "**/*walk*"`: 253 files, 3035 tests pass (3 skipped)
- `npm run test:walk` (throwaway jobs root): 97 steps, 0 failures
- `npm run site:build`: builds (34 files, 13.05 MB)
