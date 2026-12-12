# Plot workflow audit, 2026-09-28

Whole jobs, end to end, the way Isaiah does them. Earlier audits covered look (`docs/ui/critique-2026-09-28/CRITIQUE-2.md`) and feel (`docs/ui/audit-2026-09-28-feel/AUDIT.md`). This one counts clicks, keys, waits and dead ends per job. Viewport frame, underlay clipping and colour-underlay legibility belong to another builder and are left out.

**Method.** Branch `claude/gallant-brahmagupta-12ilw6`, Vite on port 5532 with a throwaway jobs root, Playwright Chromium at 1440 x 900 and 390 x 844 (touch). The plan is `scripts/demo/demo-floor-plan.pdf` (a 120' x 80' office). Every gesture goes through the counters in `lib.mjs`, so the click and key counts below are measured. Human time uses the keystroke-level model (point and click 1.1 s, drag 2 s, key 0.28 s, one 1.35 s decision per step) plus the app's own measured waits. The dead-end costs are estimates and are labelled as such. Every probe is a `wN*.mjs` file in this folder. Run one from the repo root with `node docs/ui/audit-2026-09-28-workflow/<file>`. `setup.mjs` builds the calibrated "Maple Ave School" job, and `reset.mjs <snapshot>` restores the job between probes.

Sources read first: `PRODUCT.md`, `CONTEXT.md`, `docs/spec/plot-v1.md`, `docs/research/rayon-live-study.md`, and Survey's `src/home/DocumentsLedger.jsx`, `src/sidebar/*` and `src/components/ExcelSyncConfirmModal.jsx`.

## Clicks and time per job, now and target

| Job | Now: clicks / drags / keys+chars | Now: time (KLM + waits) | Dead ends hit | Target clicks / drags / keys+chars | Target time |
|---|---|---|---|---|---|
| 1. New Project to issued PDF (1 Sheet, 20 Devices, 4 notes, 2 markers, title block, rev row, Issue) | 34 / 21 / 30 + ~370 | about 5 min, plus 3 to 5 min of redo (see note) | Notes lose every space. Calibrate loses the typed length. Both markers point at the wrong note. | 18 / 0 / 20 + ~330 | about 3 min |
| 2. Camera, Door, Patching Schedules (type, paste, fill down, sort, rename, row and plan, xlsx round trip) | 25 / 0 / 8 + 30 | about 1.5 min with no dead end. The failed import adds an Excel edit and a retry (about 1 min). | Row and plan are not linked in either direction. One new row in Excel rejects the whole import. | 14 / 0 / 6 + 30 | about 50 s |
| 3. Duplicate Sheet for floor 2 and adjust | 2 to copy, then about 20 to fix | about 1.5 min, plus a trip outside Plot to split the PDF | Cannot pick page 2 of the PDF. The copy carries 10 duplicate IPs. | 6 | about 25 s |
| 4. Layers: hide, lock, move a Device to another Layer | 3 to hide and lock; moving is impossible | 6 s, then stuck | There is no way to move an item to another Layer or to add a Layer. | 3 hide/lock, 2 to move | 10 s |
| 5. Stencil and Libraries search and place | 2 to 4 plus typing, per search | 5 to 15 s per Block | Synonyms (PTZ, dome, REX, access point) find nothing. There are two separate searches. | 1 + typing + Enter | 4 s |
| 6. Phone: open job, find C-2-04, read note 4, make one correction | 5 taps, then panning and pinching by eye | 30 to 60 s to find, and the correction cannot be made | No find. The Device card shows nothing. Note 4 is 3 px text off screen. Only move or delete works. | 6 taps + 5 chars | about 15 s |

Note on job 1: "Redo" is the time to retype four notes after the spaces vanish, retype the length after calibrate drops it, and re-point a marker. It was observed as a failure, not timed.

## Findings, worst first

### 1. P0. The space bar is swallowed while typing a Note, so every note issues as one word

- **Step:** Job 1, notes.
- **What I did:** Placed a Notes frame, clicked note 1's line on the paper and typed `All cameras mount at 10'-0" AFF unless noted.` (`w1j.mjs`, `w1k.mjs`).
- **Friction:** The textarea receives `mountattenfeet`. A synthetic Space keydown on the textarea comes back `defaultPrevented: true`. The cause is the desk's Space-to-pan handler: `src/sheet/desk.ts:1448` skips `HTMLInputElement` but not `HTMLTextAreaElement`. The issued PDF prints `Cardreadersat48"AFF,latchside.` (see `w1n-issued-pdf.png`). Text boxes and the title block keep their spaces because they sit outside that handler (`w1q.mjs`).
- **Reference apps:** Every one of them types a space.
- **Fix:** In `desk.ts`, test `isTextEntryTarget(event.target)` (already exported from `document/history.ts` and used by `main.ts:3483`) instead of `instanceof HTMLInputElement`. Add a regression test that types "a b" into a Note.

### 2. P1. The Notes list cannot be typed in, and Place marker ignores the row you picked

- **Step:** Job 1, notes and markers.
- **What I did:** Clicked "Place Notes frame", clicked the "1 Empty note" row, and typed.
- **Friction:**
  - Clicking the row does not open it for editing. The keystrokes start the command line (`data-command-input value="c"`) and run tools. See `w1j` log line "after Enter, focus".
  - Note text can only be typed in a textarea about 11 px tall inside the frame on the paper. The frame lands half under the right panel and past the paper edge (`w1i-2-frame.png`, `w1j-2-markers.png`).
  - Enter adds a newline instead of the next note, so every note costs "Add note", then a hunt for the new tiny line, then a click.
  - Clicking note 1 and then "Place marker" pointed the marker at note 4, the last one focused. Both markers read "4". Four notes plus two markers took 7 + 6 clicks.
- **Reference apps:** Bluebeam's Markups List and Survey's side lists are editable rows. Excel moves to the next row on Enter. Rayon types text in place at readable size.
- **Fix:**
  - Make each left-panel row an inline field. Enter commits and opens the next note; Backspace on an empty row deletes it.
  - "Place marker" targets the highlighted row and stays armed until Esc, so several Markers can go down in a row.
  - Place a new frame in empty paper inside the visible area, never under a panel.

### 3. P1. A Schedule row and its Device are not linked in either direction

- **Step:** Job 2, find a Device from its row and back.
- **What I did:** Clicked a cell, double-clicked the row number, and right-clicked it. Then clicked DC-1-01 on the plan with the card open (`w2b.mjs`, `w2c.mjs`).
- **Friction:**
  - A cell click leaves the plan selection empty. The row number does nothing.
  - Right-click shows Jspreadsheet's stock Copy / Paste / "Save as..." (`w2b-3-row-context.png`).
  - Clicking a Device on the plan highlights no row.
  - The 792 px card sits on top of the plan it describes (`w2a-2-camera-schedule.png`). There is no find or filter box.
  - A Device's IP, switch and port never show in the Selection panel, so the only way to learn C-1-04's IP is to scan the grid by eye.
- **Reference apps:** Bluebeam: click a Markups List row to zoom to the markup, and the reverse. Survey: every side-panel list navigates on click, and the ledger has a search box over sortable columns. Rayon: the table card has a source select and "Zoom to selection".
- **Fix:**
  - Selecting a row selects the Device on the plan. Double-click or Shift+Z zooms to it.
  - Selecting a Device scrolls the grid to its row and highlights it.
  - Add a Find box in the card header that filters rows.
  - Replace the stock context menu with Show on plan, Copy, Paste, Clear.
  - Show the Patch fields read-only in the Selection panel, with an "Edit in Patching Schedule" jump.

### 4. P1. One new row in the estimator's Excel rejects the whole import

- **Step:** Job 2, Excel round trip.
- **What I did:** Exported the Patching Schedule, then in Excel added a MAC and a description for C-1-01, changed C-1-02's IP, and added a row `SW-1-01 Core switch`. Imported it back (`w2d.mjs`).
- **Friction:** The red toast "SW-1-01 is not a Device in this Project" is the only result. Nothing is applied, including the MAC and description on known tags, and there is no summary of what was skipped (`w2d-1-import.png`). The spec says a new Excel row becomes an Unplaced Device (stories 56 and 59, and `CONTEXT.md` "Unplaced Device").
- **Reference apps:** Survey's Excel sync applies what it can and asks only about the rest. Excel's own Get Data shows a preview.
- **Fix:**
  - Apply every known-tag change.
  - Turn an unknown tag into an Unplaced Device, choosing the Block from the tag prefix (SW, WAP, C). Ask only when the prefix is unknown.
  - End with one summary line, such as "Updated 9 Devices, added 1 Unplaced, skipped 0".

### 5. P1. Duplicate Sheet copies the network patching, the drawing title and the revision history

- **Step:** Job 3.
- **What I did:** Clicked "Duplicate sheet" and pressed Enter (floor 2, bring Devices). Copying took two gestures, and the tags renumber correctly to C-2-xx (`w3a.mjs`).
- **Friction:**
  - The Patching Schedule now holds 20 rows, and floor 2 repeats floor 1's IPs, switch ports and patch-panel ports exactly (`10.20.1.102` twice and so on; see the `w3b` log and `w3c-1-after-place.png`). No warning is given.
  - The copy keeps the title "First Floor Security Plan", the Sheet name and revision row 0. Fixing the title takes a double-click and 8 Tabs.
- **Reference apps:** Visio's Duplicate Page and the Revit or AutoCAD sheet-set "new sheet from" flow both prompt for the new sheet's number and title.
- **Fix:**
  - Clear the Patch fields on copied Devices.
  - Add a Title field to the Duplicate dialog, prefilled with the floor word swapped ("Second Floor Security Plan").
  - Start the copy with an empty revision table.
  - Mark a duplicate IP or switch port in red in the grid.

### 6. P1. Only page 1 of a PDF can ever be placed, and replacing the Underlay wipes the scale

- **Step:** Job 3 (floor 2 plan), and any real architect set.
- **What I did:** On B2, placed a two-page PDF from the dock's floor-plan button (`w3c.mjs`).
- **Friction:**
  - Plot silently takes page 1. `src/sheet/underlay-source.ts:14` hardcodes `page: 1`, and no UI anywhere changes the page.
  - The Scale row resets to None, so floor 2 must be calibrated again, even though the calibrate form offers "all pages / range".
  - Isaiah's real GC sets are multi-page, so floor 2 needs a trip outside Plot to split the PDF.
- **Reference apps:** Bluebeam's Insert Pages and page thumbnails, and Rayon's Import, both let you pick the page.
- **Fix:**
  - When a PDF has more than one page, show a page-thumbnail picker on place, with page labels from the PDF.
  - "Replace Underlay" keeps position and scale when the new page shares the source's calibrated scale.

### 7. P1. Twenty Devices means twenty long drags, and there is no renumber

- **Step:** Job 1, drop and number 20 Devices.
- **What I did:** Dragged 8 C, 4 CR, 4 DC, 2 MD, 1 WAP and 1 ACP from the Stencil (`w1g.mjs`). That took 20 drags of 500 to 900 px each, plus a search to reach WAP and ACP, which sit below the fold.
- **Friction:**
  - Click-to-arm drops once and then disarms: 3 clicks gave 1 camera (`w1o.mjs`; `main.ts` sets `pendingBlockId = null` after every drop). After a click-armed drop, focus stays on the tile, so Ctrl+D does not duplicate.
  - Tags follow drop order. No tool renumbers them in walking order, so fixing the order means retyping tags one cell at a time in the Schedule.
- **Reference apps:** Rayon's Once/Loop mode card (Plot already shows it for Text box, see `w1q-textbox.png`). Bluebeam's Tool Chest drawing mode with auto-sequence. Visio's Number Shapes add-on (by click order or by position).
- **Fix:**
  - Clicking a tile arms it in Loop: each click drops the next tag, and Esc stops. Show the same Once/Loop card.
  - Add "Renumber" to a multi-selection, with two orders: the order you click, and left-to-right then top-to-bottom. It resequences the Series and keeps Excel identity by tag history.

### 8. P1. Layers are fixed; nothing can be moved between them and none can be added

- **Step:** Job 4.
- **What I did:** Hid Cameras and locked the Underlay (3 clicks including hover, `w4a.mjs`). Then selected CR-1-01 to move it to another Layer.
- **Friction:**
  - The Selection panel's Layer row is static text. The right-click menu offers only "Hide its Layer" and "Lock its Layer". The Layers panel has no "+".
  - Layers are one per Category. Spec story 90 ("Layers I create") is not met.
  - Lock and hide icons show only on hover, so you cannot scan which Layers are locked (`w4a-2-hidden-locked.png`).
- **Reference apps:** Rayon's Selection panel has a Layer select plus a ">" jump. AutoCAD has the Layer dropdown on Properties and LAYISO. Visio has "Assign to Layer".
- **Fix:**
  - Make the Layer row a select, with "Move to Layer >" on the right-click menu and a "+" in the Layers panel.
  - Keep the lock icon visible while a Layer is locked, the way the hide icon already stays visible.

### 9. P1 (phone). On site you cannot find a tag, read a note, or change a field

- **Step:** Job 6.
- **What I did:** At 390 x 844 with touch, opened Maple, went to B2, looked for C-2-04, tried to read note 4, and tried to make one correction (`w6b` to `w6e`).
- **Friction:**
  - A Patching Schedule left open at the desk reopens full-screen over the phone plan (`w6b-1-open.png`).
  - The bottom bar has Sheets, Stencil, Tools, Layers and File. None of them offers a search, a Schedule or a notes list.
  - C-2-04 is a 10 px label found by eye. Tapping it shows only resize handles, with no tag, description or IP card (`w6d-2-tap-device.png`).
  - Tapping marker 4 shows nothing. The Notes frame sits off screen at x 518, with rows 11 px tall.
  - Long-press opens the desktop edit menu (`w6e-2-longpress.png`). The only corrections possible are move, duplicate and delete. A description or IP cannot be edited.
- **Reference apps:** Rayon has no phone layout (study section 8). Bluebeam Revu for iPad: tap a markup for its properties, plus a searchable Markups list. Survey's mobile has search and list navigation.
- **Fix:**
  - Add Find to the phone bar: type `C-2-04` to zoom to it and open a bottom card with tag, Block, description, patch fields and an editable description.
  - Tapping a marker opens its note text in the same card.
  - Never restore a floating Schedule card on the phone.
  - The long-press menu on the phone becomes Info, Move, Delete.

### 10. P1. Calibrate drops the typed length, hides its own button, and prints an odd scale

- **Step:** Job 1, calibrate.
- **What I did:** Used Calibrate from the Scale row, clicked the ends of the 120'-0" dimension at 24 %, typed `120'` and pressed Enter (`w1e.mjs`).
- **Friction:**
  - The Length field is not focused after the second point. The keystrokes go to the desk and the scale stays None (`w1e-3-scaled.png`).
  - "Set scale" and "Cancel" sit under the "Editing Viewport" bar. `elementFromPoint` on the button hits `edit-crumbs` (`w1f` log).
  - Once the field is clicked it works, but the result is `1" = 5'-1 3/4"`. That value goes into the title block and the issued PDF.
  - Clicking at 24 % is guesswork. Nothing snaps to the PDF's own dimension-line ends.
- **Reference apps:** Bluebeam Calibrate focuses the length and offers preset scales. Takeoff tools read the PDF's printed scale ("SCALE: 1/4" = 1'-0"").
- **Fix:**
  - Autofocus Length after the second point.
  - Lift the form above the edit bar.
  - After calibrating, offer "Use 1/8" = 1'-0"", which rescales the Underlay to the nearest standard architectural scale so the title block reads like a real set.
  - Zoom to the picked point for the second click.

### 11. P2. Title block: wasted Tab stops, a real overflow with no warning, and a false warning

- **Step:** Job 1, title block and revision row.
- **What I did:** Double-clicked Systems Description and tabbed through, typing (`w1m.mjs`). This part is quick: 2 clicks and 22 keys for 8 fields.
- **Friction:**
  - Tab stops on 5 computed fields that nobody types in (Sheet in Set, Drawing Number, Drawing Size, Drawing Scale, For Record).
  - "Security and Access Control" wraps into the Drawing Size cell in the issued PDF (`w1n-issued-pdf.png`), with no warning.
  - Meanwhile a revision "#" of `0` raises a false warning, "Revision 1 # is 20 lines over its box" (`w1m-2-issue-dialog.png`).
  - The revision row starts blank. Nothing fills in the next number, today's date or the initials.
- **Reference apps:** An AutoCAD attribute editor skips constant attributes. Bluebeam's revision stamp fills in the date.
- **Fix:**
  - Tab skips computed fields.
  - Fix the overflow measure for rotated single-line cells, and flag Systems Description.
  - Tabbing into an empty revision row fills in `#` (last + 1), today's date and the last initials used.

### 12. P2. Stencil and Libraries search: names only, two boxes, and Enter does nothing

- **Step:** Job 5.
- **What I did:** Searched `PTZ`, `dome`, `rex`, `access point` and `speaker` (no hits), and `c` (7 hits). Pressed Enter on "motion" (nothing happened). Tried Ctrl+K "camera" (the Blocks tab is empty and it says "Enter finds camera in the Stencil"). Searched `camera` in Libraries (0 hits). See `w5a.mjs` and `w5b.mjs`.
- **Friction:**
  - Libraries widens the panel to 523 px over the plan (`w5b-2-placed-desk.png`).
  - Library click-to-place says "R turns it, Esc stops" but places only once.
- **Reference apps:** Rayon's Ctrl+K has a Blocks tab that places the Block directly. Visio's Search for Shapes covers every stencil.
- **Fix:**
  - One search across Stencil and Libraries, with synonyms stored on each Block (PTZ and dome for C, REX for PB, access point for WAP).
  - Enter arms the top hit in Loop.
  - The Ctrl+K Blocks tab lists and places Blocks.
  - Library placement honours the "Esc stops" promise.

### 13. P2. The Schedules hold too little to replace the Excel Isaiah uses today

- **Step:** Job 2.
- **What I found:**
  - Camera and Door Schedules have four columns only: Tag, Type, Sheet, Description.
  - Patching's "Location" is the Sheet id (`B1`), not a room.
  - The Door Schedule lists card readers and contacts as rows, not doors.
  - Exported .xlsx files store numbers as text (Excel's green corner triangles on ports and VLANs), have no bold or frozen header, and set every column to width 13.
  - The fixed 792 px card needs sideways scrolling for Gateway and MAC (`w2c-3-patching-pasted.png`).
- **What already works:** Type-to-replace, a TSV block paste (10 x 7 cells in 1 s), Ctrl+D fill down, undo and rename all worked on the first try (`w2b` log).
- **Fix:**
  - Fill Location with the room name under the Device (from the Underlay's text), and let it be edited.
  - Add Mount height and Model to Cameras, and Door and Hardware to Doors.
  - Write numbers as numbers, with a bold frozen header and fitted widths.
  - Let the card be resized, or opened full width (the "..." menu could hold it).

### 14. P2. Create Project asks twice, then shows an empty Project

- **Step:** Job 1, create.
- **What I did:** Clicked New Project, typed the job folder, then the Project name (`w1b.mjs`).
- **Friction:**
  - The Project name is not prefilled from the folder, so the name is typed twice (32 characters).
  - The new Project has no Sheet. You get "This Project has no Sheets yet" and one more click. Issue is live with 0 Sheets.
  - The Sheet name "Sheet B1" cannot be edited in the right panel.
  - The Drawing Number is `B1`; the spec's example is `B01`.
- **Fix:**
  - Prefill the name from the folder.
  - Start every Project on Sheet B01 with the "Place floor plan" prompt already showing.
  - Disable Issue while the Project has no Sheets.

### 15. P2. The clash dialog is right in substance but heavy in tone

- **Step:** Job 2, import with one same-field clash (`w2e-1-import-clash.png`).
- **Friction:** A red error toast appears on top of a normal question. There is no "Keep all mine" or "Take all Excel" for a long list. The dialog does not say how many non-clashing changes will also be applied.
- **Reference app:** Survey's confirm modal has three plain choices and remembers "always".
- **Fix:** Use a neutral toast. Add bulk choices. Add a line such as "Also applying 2 other changes from Excel".

### 16. P3. Small things found along the way

- The Issue toast reads "Maple Ave **Ave** School.pdf", while the file on disk is "Maple Ave School.pdf" (`w1n`).
- The scale toast is cut off: "Drawing Scale 1" = 5'-1 on B1" (`w1f-2-scaled.png`).
- The blue calibration line and its label stay drawn on the plan after calibrating.
- Sort is a double-click on a header, with a tiny caret. Survey's ledger and Excel's filter sort from a single click on an arrow. After a sort, the row numbers read 1 to 8 again, so row numbers no longer mean anything.
- With the header row selected, the Type column clips its text to "amera (C)" (`w2b-3-row-context.png`).
- The phone's "Put on Sheets" button is one tap from the Sheets tab. A mis-tap made Sheet PS1 during this audit.
- A search left in the Stencil box hides every other tile. Clicking the Stencil rail icon again closes the panel instead of clearing the search.

## What already works (keep it)

- Title block entry is fast and exact: double-click, then Tab and type through 8 fields plus a revision row, with spaces kept.
- The Schedule grid is a real spreadsheet: type-to-replace, Enter moves down, a TSV block paste, Ctrl+D fill down, one Ctrl+Z, and a tag rename that reaches the plan label at once.
- Duplicate Sheet takes 2 gestures, and the tags on the copy renumber to the new floor correctly.
- Issue takes 2 clicks and 0.7 s. The PDF is written to the job folder and downloaded, the Underlay prints as vectors, and the page is Arch D.
- The Excel clash dialog asks only about the one real clash.
- Placing the PDF opens straight into Viewport mode and fits the plan.

## Shortest paths to build toward

1. **New job:** name it once. It opens on B01 with "Place floor plan" showing, then a page picker, then calibrate with autofocus and a standard scale.
2. **Devices:** click a tile, which arms Loop. Click, click, click. Esc stops. Select them all and choose Renumber, in click order.
3. **Notes:** click the Notes rail. Type, Enter, type, Enter. Select row 4, choose Place marker, click the plan.
4. **Tables:** clicking a row selects the Device, and clicking a Device selects its row. Find box in the header. Paste from Excel. An import creates Unplaced Devices and says what it did.
5. **Floor 2:** Duplicate, then one dialog: floor, title, PDF page. Patch fields cleared.
6. **Phone:** open, Find `C-2-04`, then read the card. Tap marker 4 to read the note. Edit the description in the same card.

## Files

- Probes: `lib.mjs` (counters and helpers), `setup.mjs` and `reset.mjs` (fixtures), `w0` landing, `w1a`–`w1q` job 1, `w2a`–`w2e` job 2, `w3a`–`w3c` job 3, `w4a` job 4, `w5a`–`w5b` job 5, `w6a`–`w6e` job 6.
- Screenshots are named after the probe that took them, for example `w1j-2-markers.png` and `w2d-1-import.png`. `w1n-issued-pdf.png` is page 1 of the issued PDF, rendered.
