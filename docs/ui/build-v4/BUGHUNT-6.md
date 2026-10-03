# Bughunt 6: the wide left panel, the closet switch, and the words around them

2026-10-03, on `claude/gallant-brahmagupta-12ilw6`. The built test site (`npm run site:build`, served with `python3 -m http.server`), Chromium at 1440 x 900 through Playwright, one browser at a time, then 390 px; plus `plot` on a throwaway jobs root under the worktree. I read BUGHUNT-1 to 5, DECISIONS-AUDIT-4, RAYON-PARITY-4 and the end of `typicals-decisions.md` first; nothing below repeats them.

Walked: the left panel dragged from 264 to 528 px, arrow keys, Home and End, double-click, reload, every pane, windows 1280, 1024 and 800 px wide; the Sheet tabs with the last Sheet open while the panel opens and widens; the Blocks panel at 264, 330, 400, 460 and 528 px and in the phone drawer; a blank job (New Project with an empty, slashed, dotted, reserved and taken folder name), three cameras, a closet, Land all, undo, redo, a Switch Device in that closet, undo, redo, reload; the Sample School's SW-1-01 deleted (Renumber), undo, redo; two Switch Devices in one closet; By EDC and By others with `plot closet wall`, undo, and typed Inside words; a stock camera with Model CD53 on the desk and with `plot device set`; `plot typical renumber`, undo, redo, renumber with no gap; `plot job issue` gap lines; a C2 door and an A2 Wiegand door on AC62, AC43, AC12, AC42 and LP1502.

Scripts: `scripts/bughunt-6-look.mjs` (tiles at each width, phone), `bughunt-6-panel.mjs` (width, keys, reload, panes, narrow windows), `bughunt-6-tabs.mjs` (open tab while the panel widens), `bughunt-6-switch.mjs` (delete the closet's switch), `bughunt-6-flow.mjs` (blank job to switch, Model hint). Pictures in `bughunt-6/`.

**Count:** 9 findings. Fixed 9 (item 9 in a follow-up the same day).

## Fixed

### 1. Blocks showed five and one when the panel was wide (Low, left by Rayon parity 4)
- Steps: Blocks, drag the panel to 460 px.
- Was: six camera tiles sat as a row of five and a row of one.
- Now: a folded long group shows whole rows at any width: six in three columns, eight in four, ten in five, six in six. The panel refits as you drag it (a `ResizeObserver`), and when every camera fits there is no "More cameras" link. The armed Block still shows beside them, as the 2026-10-03 ruling says ("plus the armed Block"). `shownForColumns`, `pickShown`, `fitWholeRows` in `src/sheet/stencil.ts`; `tiles-*.png`.

### 2. The open Sheet's tab went off the strip when the panel opened or widened (Medium)
- Steps: open T01 from the list of every Sheet, then open Blocks and press End on the panel's edge.
- Was: the strip showed G03 to K; T01, the open Sheet, sat past its end. The strip only scrolled to the open tab when the tab changed.
- Now: when the strip's width changes, the open tab comes back into view (`watchStripWidth` in `src/shell/sheet-strip.ts`). `tabs-panel-wide.png`.

### 3. Deleting the closet's Switch Device lost the switch from the parts list (Medium)
- Steps: Land all makes SW-MDF; place a Switch in that closet (it takes the switch over as SW-1-01); delete it.
- Was: the closet's switch kept the gone Device's tag, SW-1-01, so the Patching Schedule named a switch that no longer exists, the parts list counted no switch at all, and the checker said "SW-1-01 is tied to a Device that is gone." On the Sample School, deleting SW-1-01 with Renumber left both closets' switches named SW-1-01.
- Now: the closet's switch is "SW-MDF" again, its cables stay landed on the same ports, and the parts list counts it ("Network Switch (by others)"). If another Switch Device sits in that closet, it takes the switch over in the same step. Undo and redo walk it back and forth (`untieGoneSwitches` in `src/document/land-all.ts`).

### 4. A second Switch Device in a by-others closet read "Switches, no Typical yet" (Low)
- Steps: two Switch Devices in an MDF whose switch is by others; open the parts list.
- Was: one switch read "Switches (by others)"; with two the row turned into "Switches, no Typical yet", since only the switch tied to the closet's gear counted.
- Now: a Switch Device follows its home closet's one By EDC / By others setting too (`switchDeviceByOthers` in `set-schedules/bom.ts`).

### 5. "Land all 1 cable on SW-MDF" (Low, words)
- Seen on the Sample School's MDF after the switch was deleted.
- Now: "Land 1 cable on SW-MDF". Two or more still read "Land all 5 cables on ...", as ruled (`landAllButton`).

### 6. The No port message named the wrong doors (Low, words)
- Steps: two doors on one ACP, Model AC12.
- Was: "No port: 1 door lands on ACP-1-01, and its AC12 has 1 door port, all taken (102)." It reads as if 102 took the port; 102 is the door left out.
- Now: "No port: 1 door (102) can't land on ACP-1-01. Its AC12 has 1 door port, and other doors take it. Use a bigger controller, or land that door on another panel." (`panel-layout/check.ts`).

### 7. The left panel ran under the right panel in a narrow window (Low)
- Steps: drag the panel to 528 px, then make the window 800 px wide.
- Was: the panel stood over the properties panel.
- Now: the panel takes the width you asked for when the window has room, and shrinks (never under 264) so the rail, a strip of canvas and the right panel stay clear. Widen the window and it grows back. `fitLeftPanelWidth` in `src/shell/panel-resize.ts`; `panel-wide-at-*.png`.
- Also: End on the focused handle goes to the widest width, as Home goes to the narrowest.

### 8. The Verkada Model hint missed the short names (Low)
- Steps: a stock camera, Model "CB53" (or "Verkada CB53").
- Was: no hint; only "CB53-E" exactly matched.
- Now: "CB53", "Verkada CB53", "cb53-e" and "CB53-E" all give "Use the Verkada CB53-E Block to give this camera its own Typical, Q1." (`model-hint.ts`).

### 9. A Verkada AC41 is read as a Mercury panel (Medium)
- Steps: `plot panel set ... --model AC41` (or type AC41 in the panel's Model).
- Was: Plot had no AC41 board, so the panel fell back to a Mercury LP1502 and said "the Mercury LP1502 reader port has no A".
- Now: the AC41 is in the Verkada catalog from Verkada's datasheet, install guide and help pages (`panel-layout/catalog.ts`). "AC41", "Verkada AC41", "ac41" pick it. Its doors land on Door 1 to 4, a C2 or M4 PIM lands on the AUX cassette's RS-485 on L6, and the H Sheets, schedules, wall field and parts list name it. A Model Plot doesn't know keeps the fallback and says "Plot doesn't know AC99, so it draws a Verkada AC43 instead." Guessed parts are listed in `typicals-decisions.md` (2026-10-03). Tests: `test/verkada-ac41.test.ts`.

## Checked and fine
- Panel width: drag, arrows (16 px), Home, double-click, reload and every pane keep it; the canvas, the Sheet tabs and the Schedule card follow; no console errors.
- Land all on a blank job: "Land 3 cables on a new SW-MDF", undo, redo; a Switch Device placed after takes it over as SW-1-01; undo gives SW-MDF back; reload keeps SW-1-01.
- By EDC / By others: `plot closet wall --network edc` changes the parts list's row, undo puts it back; typed "SW (by others)" sets it.
- CD53 hint on the desk (right panel, under the Typical) and in `plot device set --model CD53`'s `hints`. Plot never switches the Typical.
- `plot typical renumber`: N14 becomes N3, one undo step, redo, and "No family skips numbers" when nothing skips. `plot job issue` lists each family's gap.
- PIM: AC62 and AC43 warn for a C2 door; AC42 says nothing. An A2 Wiegand door lands on the Verkada port.
- New Project: an empty, slashed, dotted, reserved (CON) or taken folder name keeps the dialog open with a plain reason.
- Phone width (390 px): no sideways scroll; the Blocks drawer shows whole rows (four and four).

## Tests
- `npx tsc --noEmit`: clean.
- `npx vitest run --maxWorkers=1 --exclude "**/*walk*"`: 242 files passed, 3 skipped; 2941 tests passed, 3 skipped. New: `test/bughunt-6.test.ts` (12).
- `npm run test:walk` (throwaway jobs root under the worktree): 97 steps, 0 failures.
- `npm run site:build`: builds (34 files, 13.02 MB).
