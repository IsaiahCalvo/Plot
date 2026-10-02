# Bughunt 1: the next bugs Isaiah would hit on the test site

2026-10-02. Built test site (`npm run site:build`, served with `python3 -m http.server`), Chromium at 1440 x 900, real mouse and keyboard through Playwright. About 60 distinct actions: both samples, New Project with bad and good names, Place floor plan and its scale question, Blocks (camera, reader, AP, speaker, LENS strobe and button, clock), Typical and Cable, home run, arc conduit, freehand J-hooks, grip drags, cloud, text, callout, a tool set, sheet rename (long and empty), every one of the 23 Sheets, Viewport mode in and out, wheel zoom and pan, undo and redo after each kind of edit, Delete, Issue (PDF pages rendered with pdftoppm and read), reload mid-work, project rename then reopen, `?reset`, phone width.

Screenshots: `docs/ui/build-v4/bughunt-1/`. Regression test: `test/bughunt-1.test.ts`.

**Count:** 14 bugs. High 2, Medium 6, Low 6. Fixed 10. Left with a recommendation 4.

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

## Left, with a recommendation

### 11. Entering Viewport mode and switching Sheets take 200 to 470 ms (Medium)
- Event timing: double-click into Viewport mode 330 ms (250 ms in handlers), Esc out 190 ms, a Sheet tab 190 to 470 ms. A profile shows the whole app re-rendered (`render`, `bindDesk`, `startCamera`) for a focus change.
- Recommendation: make Viewport mode a class and camera switch on the desk, not a full `render()`; then cache each Sheet's desk markup. Rayon switches pages in one frame.

### 12. The Sample School fails its own Issue checks (Medium)
- Fresh `?reset`, Issue: "40 link problems" (every card reader's L cable "has no far end"), "DPS1-1-01 feeds 22 loads, 5,225 mA... gives 4,000 mA", Systems Description blank on 11 Sheets.
- The two checks disagree: the right panel and H02 say CR-1-03's lock lands on LPS1-1-01 Output 4, while Links calls the same L cable open. Recommendation: let the Links check count a cable the panel layout lands (src/document/links/check.ts, open ends), then split the sample's doors over two supplies in `scripts/demo/make-site-jobs.ts`, so a fresh sample issues clean and every warning he sees is his own. Shot: `09-sample-fails-own-checks.png`.

### 13. The Viewport bar covers the bottom of the frame (Low)
- After Place floor plan the blue "Editing Viewport" bar sits over the frame's lower edge. Recommendation: lift it above the dock only, or inset the fit by the bar's height. Shot: `11-viewport-bar-over-frame.png`.

### 14. Phone width after a desktop window cuts the paper (Low)
- Resize 1440 to 390: the title block is off the right edge; the paper does not refit. Isaiah does not use a phone; listed so nothing breaks. Recommendation: refit on the layout class change. Shot: `10-phone-after-resize.png`.

## Checked and fine
Zoom and pan stay at 60 fps (no long tasks, worst frame 17 ms). Undo and redo walk back Typical, Cable, drops, drags and grip moves. Live route length updates during a grip drag (52.9 to 69 ft). Rename then reload keeps the job (`Riverside ES Phase 2.plt`). Bad job folder names are refused in plain words. Empty Sheet rename keeps the old name. No console errors in any step.
