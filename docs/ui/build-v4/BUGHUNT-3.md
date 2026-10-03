# Bughunt 3: a real job from nothing, long sessions, odd names

2026-10-03, on `claude/gallant-brahmagupta-12ilw6`. Same method as `BUGHUNT-1.md`: the built test site (`npm run site:build`, served with `python3 -m http.server`), Chromium at 1440 x 900, real mouse and keyboard through Playwright, one browser profile kept for the whole hunt so every save and reload was real. Slow steps were timed with the browser's Event Timing and profiled with an unminified build of the same site.

The walk, as a contractor starting a job:
- **New Project** with bad names (a slash, blanks, 300 letters, the same name twice), then "Café Ñandú — Phase 2 ✓".
- **Place floor plan** from a made 2-page PDF (page pick, "drawn at 1/8, place at 3/16?"), add B02 "Second Floor", rename it to 140 letters with Ü and 日本語, move earlier and later, undo and redo each, delete B01 with 233 Devices, undo, reload.
- **210 cameras** dropped in Loop on one plan, then marquee picks in Sheet and Viewport mode, tag drags, arrow nudges, the right-click menu and Transform, Delete, copy on B01 and paste on B02, Ctrl D, Find (lower case, no match, Enter jumps).
- **Title block** mode: Systems, Site, Address, "This Sheet only" on B01, a revision added by hand on B02, a revision cloud, then Issue Rev 0 and Rev 1 (PDF pages read with `pdftotext` and `pdftoppm`).
- **Camera Schedule** to Excel and back (an edited row, a blank tag, a tag on no plan), undo.
- Zoom from 35% to 320%, Layers, reload after each part.

Screenshots: `bughunt-3/`. Tests: `test/bughunt-3.test.ts` (one per fix).

**Count:** 9 findings. Medium 3, Low 6. Fixed 9 (6 to 9 in a follow-up, below). No console errors or page errors in any step.

## Fixed

### 1. Each Loop drop took 250 to 400 ms on a busy plan (Medium)
- Steps: Blocks, Camera, Loop. Drop 210 cameras on B01.
- Was: the median drop took 256 ms, one in ten took 408 ms, the worst 688 ms. Every drop painted and bound the whole app, because the bar's "next C-1-213" sat in the paint skeleton.
- Now: the prompt is its own slot, so a drop patches the desk like any small edit. At 226 Devices a drop takes 104 to 112 ms (first one 168 ms).
- Shot: `02-210-cameras-loop.png`. Fix: `place-prompt` slot in `src/shell/place-bar.ts`.

### 2. Ctrl Z under a dialog undid work on another Sheet (Medium)
- Steps: paste 6 cameras on B02. Back on B01, pick 6 Devices, press Delete. With "Delete 6 Devices?" up, press Ctrl Z.
- Was: the paste on B02 was undone behind the dialog, with no word. Ctrl V, Ctrl D, Ctrl A and Delete reached the desk too.
- Now: undo, redo, copy, cut, paste, duplicate, delete, select all and group wait until the dialog closes (`modalShown`, `src/shell/modal-trap.ts`; `src/main.ts`; `src/sheet/context-menu-bind.ts`). Text fields inside a dialog keep their own Ctrl Z.

### 3. Letters the PDF can't print came out as "?" with no warning (Medium)
- Steps: name the project "Café Ñandú — Phase 2 ✓" and a Sheet "2ND FLOOR — ÜBER 日本語". Issue.
- Was: every title block printed "Phase 2 ?", B02 printed "ÜBER ???". The screen showed the real letters. (é, Ñ, Ü and the dash print fine.)
- Now: Issue lists them before the set goes out, one row per field: "Project, on 6 Sheets: ✓ prints as ?." and "B02 Drawing Title: 日 本 語 print as ?.", each with Show me (`titleBlockUnprintable`, `pdfUnprintable`).
- Shot: `04-after-issue-unprintable.png`.

### 4. F2 did nothing after clicking a Sheet tab (Low)
- Steps: click B02's tab, press F2. The tab's menu says "Rename F2".
- Was: the click hands focus to the desk, and only a focused tab took F2.
- Now: F2 on the desk, with no text box picked, renames the open Sheet.

### 5. "Its 1 Shape go with it." (Low)
- Steps: draw one cloud on B01, then Delete the Sheet.
- Now: "Its 1 Shape goes with it." Shot (before): `05-delete-sheet-1-shape-go.png`.

## Fixed in the follow-up (were left with a recommendation)

### 6. A very long Sheet title squeezes the revision strip (Low)
- Steps: rename B02 to 140 letters. The title cell grows up the title block and the revision rows shrink to slivers on screen; the PDF prints the title over the next box (`09-b02-pdf-rev1.png`).
- Plot already warns in the panel ("Too long for its box even on two lines") and in Issue.
- Recommendation: keep the revision strip's height fixed and clip the title to its two lines with "…" on screen, so the warning is the only effect.
- Shot: `03-long-sheet-name.png`.
- Now: the title box stays 0.7 in. A title too long for it stops at its lines (two at the 70% size) and ends in "…", on screen and in the PDF (`clampedDrawingTitle`, `.proj-title.is-cut`). A title that fits is never clipped. The warnings stay.

### 7. A click outside the Viewport frame while placing does nothing, with no word (Low)
- Steps: Loop placing at Sheet fit; click on the paper below the frame.
- Recommendation: the command bar says "Click inside the plan frame" for a second, as the drop rules do elsewhere.
- Now: a press on the paper or desk off the frame shows "Click inside the plan frame" in the command bar for 1.6 s, then the prompt again (`flashPlaceNote`, `src/shell/place-bar.ts`).

### 8. A drop on a 230-Device plan is still at the 100 ms line (Low)
- After fix 1, most of the rest is the second paint after the save and the browser laying out 230 marks. The test site also copies the whole job to its backups on every save (`keepBackup`, 17 to 30 ms).
- Recommendation: skip the paint after the save when nothing on screen changed, and move the test site's backup copy off the click (idle callback).
- Now: a drop paints once, not twice, when the save changes nothing on screen; the test site writes backups when idle (`src/demo/demo-backups.ts`), and before anyone reads them. Measured with `scripts/perf/loop-drop-walk.mjs` (190 drops, last 40 at about 230 Devices, a slower container than the hunt's): main-thread work per drop 226 to 235 ms before, 172 to 174 ms after. The click's own frame barely moves (median 176 to 184 ms before, 160 to 176 after), because the work removed ran after it and slowed the next click. What is left on the click: the set schedules laid out again on each Device change (about 37 ms) and the one paint (about 45 ms).
- Then (2026-10-03): the set schedules' layout no longer repeats its work per row (a Typical's detail Sheet from one index, a Device's runs from one index, the cable runs once for three schedules, wrapped cells kept). In Node at 240 Devices the schedule step went from about 36 ms to 12 ms. Same walk, two runs each, before then after: main-thread work per drop 232 and 226 ms to 157 and 138 ms; click median 192 and 176 ms to 152 and 144 ms.

### 9. "Access Point Schedule · 0 doors" beside the Wireless AP Block (Low)
- The name is Schneider's (door access points) and the count is right, but next to WAPs a contractor reads it as wireless access points.
- Recommendation: subtitle the card "door access points", and keep the printed title as Schneider wrote it.
- Now: the card is "Access Control Point Schedule", as printed, with "Card readers · 0 doors" under it.

## Checked and fine
- New Project refuses a slash, blanks, 81+ letters and a name already in the folder, in plain words.
- Place floor plan: page pick, the scale question, the Underlay note about the plan's own scale bar.
- Move earlier and later keep their numbers (B02 before B01), as spec story 27 says; Renumber is in the menu.
- Delete B01 with 233 Devices, undo, reload: all 233 back, plan back.
- Paste on B02 renames to C-2-01 to C-2-06. Ctrl D, nudges (one undo step, "Nudge"), Find ("c-1-150" finds C-1-150 in Room 101).
- Site "This Sheet only" on B01 leaves B02 on the shared site. Rev 0 and Rev 1 print in every title block and in the Drawing List's Revision Log; the hand-added Rev 0 on B02 is not doubled.
- Excel: export, edit, import ("Updated 1 Device, added 1 Unplaced."), the out-of-step warning, one undo step back.
- Reload after every part kept the job (load 1.3 s with 233 Devices).
- Not an app bug: in this Linux container Chromium names a download "download" when its name has a letter past ASCII (C locale); Windows keeps the name.

## Tests
- `npx tsc --noEmit`: clean.
- `npx vitest run --maxWorkers=1 --exclude "**/*walk*"`: 220 files, 2703 tests passed, 3 skipped. Three CLI tests (`agent-cli-front`, `agent-cli-act-links`) hit their 10 s hook timeout while another helper loaded the machine; run alone, both files pass (7 of 7). New: `test/bughunt-3.test.ts` (4).
- `npm run test:walk` (throwaway jobs root): 97 steps, 0 failures. Earlier runs under heavy load failed at "create real job" (a fixed 600 ms wait); the commit before this hunt failed the same way under the same load.
- `npm run site:build`: builds (34 files, 12.9 MB).
