# Rayon parity 4: the chrome, measured again

Checked on 2026-10-03 against `docs/ui/rayon-parity-audit.md`, `docs/research/rayon-live-study.md` (Rayon 4.283.0, measured live) and `RAYON-PARITY-3.md`. Rayon is not on this machine, so every Rayon number comes from those notes.

**How:** the built test site (`npm run site:build`, served from `dist-site`) in Chromium at 1440 x 900, then once at 390 x 844. `scripts/rayon-parity-4-look.mjs` takes the pictures and lists every visible chrome control whose text is not 12, 14 or 9 px Geist or whose height is not 28 px. Small probes measured the rail, the dock, the tab strip, tooltips, dock menus and the left panel by `getBoundingClientRect` and `getComputedStyle`, and drove each one with the mouse and keys.

## What changed

| # | Where | Before | After |
|---|---|---|---|
| 1 | Left panel | A fixed 264 px. Rayon's panel drags wider at its right edge, 264 to 528 px. | The same: a 6 px handle at the panel's right edge with the e-resize cursor and no line. Drag it between 264 and 528 px; double-click it for 264 again. With the handle focused, the arrow keys move it 16 px and Home resets it. The canvas, the Sheet tabs and the Schedule card follow, since they all read one token (`--w-left-rail`). The width holds when you swap panes and after a reload (kept in this browser only; a blocked store just gives 264). The phone drawer has no handle. `src/shell/panel-resize.ts`, `chrome.css`. |
| 2 | Sheet tabs | Picking the last Sheet (T01) from the list of every Sheet left its tab half under the list button: "TC". A fresh paint scrolled the strip before the list button came back, so the strip shrank 18 px after the scroll. | The strip settles its overflow first, then scrolls the open tab into view. T01 shows whole, beside + and the list button. `src/shell/sheet-strip.ts`. |

## Measured, already like Rayon (no change)

| Part | Rayon | Plot at 1440 x 900 |
|---|---|---|
| Icon rail | 44 wide, 43 x 34 buttons, 20 px glyphs | 43 x 34 buttons, 20 px glyphs |
| Left panel | 264 wide, closed on first open, active icon closes it, swap instant | 264 at 44..308; a second click closes it; swap instant |
| Right panel | 264 wide, always open | 1176..1440 |
| Dock | 68 tall, radius 12, 16 px above the bottom, float shadow | 668 x 68 at y 816, radius 12, same shadow (Plot has more groups, so it is wider) |
| Dock groups | 28 px buttons, 2 px gap, 16 x 58 caret, 2 x 58 separator | 28 x 28, 16 x 58 caret, 16 px separator column |
| Dock group menu | 160 wide, opens above, group title, mono shortcuts | 160 wide, opens above, "Lines" title, mono keys |
| Command bar | replaces the dock; icon, prompt with bold word, blue Done; modes in their own card above right | the same: "Set the first **point**", Done; Once / Loop above right |
| Command line | in the dock slot, Actions / Blocks tabs, Enter runs the top hit | the same |
| Tooltips | about 700 ms, then instant between neighbours, 28 tall | 754 ms, a neighbour shows within 60 ms, 28 tall |
| Type | 12 px everywhere, 9 px badges | every visible chrome control is 12 px Geist (14 px titles, 9 px badges) |
| Controls | 28 tall, radius 7 | 28 tall, radius 7; the planned exceptions in `RAYON-PARITY-3.md` |
| Hover | instant | `transition: none` on rail, dock, tab and panel buttons |
| Popovers | 75 ms fade and 3 px slide | `--dur-fade: 75ms`, ease-in-out |
| Bottom-right strip | 28 px snap toggle and scale button at y 866 | 28 px at y 867 |
| Page tabs (Plot's own, from Visio) | Rayon has a Pages panel | 24 px tabs in a 30 px card, wheel scrolls them sideways, cut edges fade, a list names every Sheet |

The look script's other rows are all planned sizes: Blocks tiles (94 and 110 px), segmented items (26 inside a 28 track), section titles (16), the "More cameras" link (20) and the 24 px tabs.

## Left for later

- **Blocks panel at a wide width.** Cameras show six tiles and "More cameras". Dragged to 460 px the six sit as five and one. It still reads, so the count stays six.
- **Fit zoom follows the panel.** While the Sheet is at its fit zoom, opening or widening the left panel fits it again (31% to 24% to 18%). That is the rule since the feel pass; a zoom you set yourself stays.
- **Arc has no single key** in the Lines menu (Rayon's is A). Plot gives A to Arrow, so this stays.
- **Selection bar and minimap.** Plot picks Devices inside the Viewport, so Rayon's "Selecting | Edit" card has no one-to-one place yet. The minimap is not built. Both are bigger than this pass.

## Phone width (390 x 844)

No sideways scroll on the desk, with Line armed, or with the Blocks drawer. The resize handle is hidden there.

## Screenshots (`rayon-parity-4/`)

| File | What it shows |
|---|---|
| `01-tab-picked-before.png`, `01-tab-picked-after.png` | T01 picked from the list: cut under the list button, then whole |
| `02-panel-dragged-wide.png` | Blocks dragged to 460 px; the canvas, tabs and dock follow |
| `03-panel-double-click-reset.png` | Double-click on the edge: back to 264 px |
| `04-desk-1440.png` | The desk at 1440 x 900 |
| `05-command-bar.png` | Line armed: the command bar and the Once / Loop card |
| `06-dock-tooltip.png` | A dock tooltip |
| `07-dock-menu.png` | The Lines menu over the dock |
| `08-phone-390.png` | The desk at 390 x 844 |

## Tests

`test/rayon-parity-4.test.ts` (4): the 264 to 528 clamp, the handle in the left panel and its CSS, the one width token, and the strip settling before it scrolls.

- `npx tsc --noEmit`: clean
- `npx vitest run --maxWorkers=1 --exclude "**/*walk*"`: 241 files, 2929 tests pass (3 skipped)
- `npm run test:walk` (throwaway jobs root): 97 steps, 0 failures
- `npm run site:build`: builds (34 files, 13.02 MB)
