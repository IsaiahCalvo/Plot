# Bughunt 1: the next bugs Isaiah would hit on the test site

2026-10-02. Built test site (`npm run site:build`, served with `python3 -m http.server`), Chromium at 1440 x 900, real mouse and keyboard through Playwright. About 60 distinct actions: both samples, New Project with bad and good names, Place floor plan and its scale question, Blocks (camera, reader, AP, speaker, LENS strobe and button, clock), Typical and Cable, home run, arc conduit, freehand J-hooks, grip drags, cloud, text, callout, a tool set, sheet rename (long and empty), every one of the 23 Sheets, Viewport mode in and out, wheel zoom and pan, undo and redo after each kind of edit, Delete, Issue (PDF pages rendered with pdftoppm and read), reload mid-work, project rename then reopen, `?reset`, phone width.

Screenshots: `docs/ui/build-v4/bughunt-1/`. Regression test: `test/bughunt-1.test.ts`.

**Count:** 14 bugs. High 2, Medium 6, Low 6. Fixed 10 in the hunt, the other 4 after it (below).

## Fixed

### 1. A Loop of drops picks the route under the click and stops placing (High)
- Steps: Blocks, Speaker, Loop. Click the corridor once (drops SPK-1-01). Click the corridor again on the home run.
- Was: the second click picked the home run and ended placing, with no word. Same class as review 8's "five cameras lost".
- Now: a click on a route drops the next Block. Markers and scale setting get the same pass.
- Shot: `01-loop-click-picks-route.png`. Fix: `routePress` in `src/sheet/pathway-drag.ts`.

### 2. In Sheet mode a click picks a route inside the Viewport (High)
- Steps: Sheet mode (no blue frame). Click the home run.
- Was: the route was picked, the same thing Isaiah reported for Devices.
- Now: routes are picked in Viewport mode only. A route picked there keeps its grips draggable in Sheet mode.
- Shot: `01-loop-click-picks-route.png` (the route picked with no blue Viewport bar).

### 3. Speakers, LENS parts and clocks land on the Shapes Layer (Medium)
- Steps: drop a Speaker, read Layer in the right panel.
- Was: "Shapes". Hiding Shapes hid every speaker, strobe and clock.
- Now: Paging, LENS and Clocks Layers. Older files move these Devices off Shapes on open; the new Layers go after WAPs, not under Pathways.
- Shot: `02-speaker-on-shapes-layer.png`.

### 4. A picked Device's tag jumps onto its neighbor's tag (Medium)
- Steps: Viewport mode at 100% (sheet fit). Pick C-1-02 in the corridor, or drag it and undo.
- Was: the tag stepped a full bubble down, onto WAP-1-02's tag.
- Now: the tag steps out past the pick frame only where it lands clear; else it stays home.
- Shot: `08-picked-tag-on-neighbor.png`. Fix: `tagLandsOnAnother` in `src/sheet/device-tags.ts`.

### 5. The Legend prints SPK, ST-I, CW instead of names (Medium)
- Steps: place a speaker, a strobe and a clock. Issue. Read page A02.
- Was: Symbols rows "SPK", "LDB", "ST-I", "CW"; the Abbreviations list had none of them.
- Now: "Speaker", "Interior Strobe", "Wireless Clock", and the same in Abbreviations. The plain names live in `src/document/block-words.ts` for both the Blocks panel and the Legend.
- Shot: `07-legend-codes.png`.

### 6. Pathway mode labels break over two lines (Medium)
- Steps: Elements, Pathway, at 1440 wide with Blocks open.
- Was: "Home / run" and "J- / hooks" in the 578 px command card.
- Now: mode labels never wrap; the command cards grow like the dock does.
- Shots: `04-pathway-modes-wrap.png`, after `04-after-pathway-modes.png`.

### 7. The toast covers the Sheet tabs (Low)
- Steps: Blocks open, set a Cable. "Cable set" lands on G01 to G03.
- Now: the toast sits below the tab card. Shot: `03-toast-over-tabs.png`.

### 8. Checker words that do not agree with one Device (Low)
- "LDB-1-01 reach no police call", "CW-1-01 take their time from one", "1 Device still say TBD".
- Now: "reaches", "takes its time", "still says". Shot: `06-issue-checker-words.png`.

### 9. The custom color swatch sits 5 px high (Low)
- Steps: arm Cloud; look at Color in Next shape. The rainbow swatch is a label with a label's bottom margin.
- Shots: `05-custom-swatch-high.png`, after `05-after-swatches.png`.

### 10. Long values clip in the right panel (Low)
- Steps: pick a card reader. "Lands on: ACP-1-01, lock on LPS1-1" cut at the panel edge with no ellipsis.
- Now: any read-only value that is only words ends in "…"; the full landing is its tooltip.
- Shot: after `13-after-lands-on.png`; before in `04-pathway-modes-wrap.png` (right panel).

## Fixed after the hunt (the four it left)

Measured with `scripts/perf/sheet-switch-walk.mjs` on the built test site (`npm run site:build`), headless Chromium at 1440 x 900, Sample School after `?reset`, Event Timing (input to the next frame). Three runs after, two before; ranges are across runs.

| Action | Before | After |
| --- | --- | --- |
| Double-click into Viewport mode (median) | 152 to 176 ms | 48 to 64 ms |
| Esc out of Viewport mode (median) | 160 ms | 48 to 80 ms |
| Back to a Sheet: C01, H02, G01 | 104 to 176 ms | 56 to 80 ms |
| Back to B01 (plan, 44 Devices) | 136 to 152 ms | 96 to 120 ms |
| First visit: H02, G01 | 120 to 192 ms | 64 to 136 ms |

### 11. Entering Viewport mode and switching Sheets were slow (Medium)
- Viewport mode is now a switch on the desk: `data-focus`, two classes, the dock's blue bar, and which camera the gestures move (`switchDeskMode` in `src/sheet/desk.ts`, `src/shell/mode-paint.ts`). The last paint's skeleton is rewritten into the other mode; if that is not exactly the new paint, the app paints in full as before.
- A Sheet switch keeps the chrome: the few attributes and words that differ (current tab, Place or Replace floor plan) are written onto the nodes on screen, the desk alone is built new, and only the desk is bound again (`src/shell/sheet-paint.ts`). The desk's binds on chrome nodes carry one abort signal that the next desk bind pulls first (`src/shell/bind-scope.ts`), so nothing is bound twice. Checked: the listener count on every node, and the DOM itself, match a full paint after eight switches.
- The drawn PDF plans of the last three Sheets are kept by paint key (`src/sheet/desk-underlay.ts`), so going back to a plan does not draw the PDF again. Any edit to the file, page, placement or scale draws it again.
- Left: B01 is near the line (96 to 120 ms); most of it is the browser laying out the new desk. A first visit to a G, H or K Sheet still builds its drawing once (17 ms on H02), and a first visit that opens the Stencil for a fresh Sheet (C01) takes 170 to 210 ms.

### 12. The Sample School failed its own Issue checks (Medium)
- The Links check now counts a door's cables as landed when the panel layout lands the door on an ACP board port, as H02 and the right panel show (`panelLanded` in `src/document/links/document.ts`).
- The sample jobs (`scripts/demo/make-site-jobs.ts`): every camera and access point cable lands on a port of its closet's switch; each reader and its door contact sit within 3 ft, so they are one door; the front office push button names the Main Entry door; the two-story job has its own ACP in IDF 2; every Sheet has a Systems Description. The Sample School's DPS1-1-01 now carries 2,500 of 4,000 mA. Both samples issue with no warning (`test/bughunt-1-left.test.ts`).

### 13. The Viewport bar covered the bottom of the frame (Low)
- Fit sheet leaves the bar's height (46 px) free above and below the paper, so double-clicking in, which never moves the camera, puts the bar under the frame. Before, it covered the frame at 1440 x 760, 1280 x 720 and 1920 x 1080; now it is clear at all five sizes tried, and the paper's top stays clear of the tab strip.

### 14. Phone width after a desktop window (Low)
- A camera set in another layout (wide, medium, narrow, phone) fits again when the window crosses into a new one, even at a zoom he chose. Desktop zoomed in to phone used to keep the zoom with the paper far off screen; now it shows what opening on a phone shows. The phone's Fit is the plan by design (critique 2 and 3), so the title block sits right of the screen there.

## Checked and fine
Zoom and pan stay at 60 fps (no long tasks, worst frame 17 ms). Undo and redo walk back Typical, Cable, drops, drags and grip moves. Live route length updates during a grip drag (52.9 to 69 ft). Rename then reload keeps the job (`Riverside ES Phase 2.plt`). Bad job folder names are refused in plain words. Empty Sheet rename keeps the old name. No console errors in any step.
