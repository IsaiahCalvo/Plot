⚠️ DEGRADED: single-context (subagent with no sub-agent tool, so the design review and the detector run
went one after the other in one context).

# Plot design critique, fourth pass — 2026-09-29

**Target:** branch `claude/gallant-brahmagupta-12ilw6` at `73f199f`, dev server on port 5572 with a
throwaway jobs root (Woodland Park, the Demo Office job from `src/demo/demo-job.json`, and a new
"Riverside Clinic" made from nothing). Chromium 141 over CDP at 1440×900 and 1024×768 (mouse, wheel and
Ctrl+wheel for a trackpad), and Playwright Chromium at 390×844, touch, 2x (CDP touch for drags and
pinch). Issued PDFs were read and rendered with PyMuPDF. Every screenshot named here is in `fourth/`
and was looked at.

**Scoring:** same as the first three passes (18, 28, 30 out of 40): Nielsen's ten heuristics, 0 to 4.

**Timing caveat:** headless Chromium paints in software, so frame times are pessimistic next to
Isaiah's GPU. Compare them with each other and with the earlier audits, not with a real monitor.

---

## The short answer for Isaiah

Almost everything the last four reviews asked for is done, and it shows: a Project can go from nothing
to an issued PDF in about 35 clicks and 3 to 4 minutes. It names itself from the folder, asks which
PDF page to place and offers a standard scale, and drops Devices in a loop. It renumbers in the order
you click, types notes in a list, pastes a block from Excel, and imports new Excel rows as Unplaced
Devices. Duplicate Sheet asks for the floor and title, and Issue writes the PDF in a third of a
second.

What is left is a short list of traps where the screen and the paper stop agreeing:

1. In Viewport mode, a drag on empty plan slides the floor plan out from under every Device, and it
   saves. Scrolling in Viewport mode shows a new framing that the PDF does not print.
2. "Security and Access Control" (the firm's usual Systems Description) prints over the next box on
   every issued sheet. Only a sticky toast says so, and the Issue dialog does not.
3. On the phone, a swipe that starts on a Device moves that Device and saves.

## The ten worst problems now

1. **P1.** Viewport mode: a left-drag on empty plan moves the Underlay alone; Devices stay behind, off
   their rooms, and it autosaves as "Nudge Underlay" (`67`, `68`).
2. **P1.** Viewport mode: wheel and zoom reframe the plan on screen, it stays that way after Esc, but
   nothing is saved and the PDF prints the old framing (`71` against `72`).
3. **P1.** The firm's standard Systems Description clips in the issued title block; the Issue dialog
   gives no warning (`31`).
4. **P1 (phone).** A one-finger swipe that starts on a Device moves it; C-1-04 ended outside the
   building and saved (`62`).
5. **P2.** After "Leave a gap" and an undo, the next Delete silently renumbers tags on every Sheet.
6. **P2.** Tags collide or hide at Fit; a door contact's symbol prints over "CR-1-01" on screen, so the
   screen does not match the paper (`20`, `21`).
7. **P2.** The Door Schedule does not see the architect's doors: every reader and contact is "not on
   a door", and a reader and contact at the same door stay two rows (`74`).
8. **P2.** Tab into a filled title block field appends: the title became "Sheet B01First Floor
   Security Plan".
9. **P2.** Notes: keys typed within about 40 ms of Enter land in the command line (19 characters lost
   in one run, `25`).
10. **P2.** Text box and Callout at Fit: the words being typed are 3 px tall, and a single click then
   typing sends the words to the command line with the spaces eaten (`22`, `23`).

---
## Design health score

| # | Heuristic | 1st | 2nd | 3rd | Now | Key issue |
|---|-----------|-----|-----|-----|-----|-----------|
| 1 | Visibility of system status | 2 | 3 | 3 | 3 | Prompts advance ("Set the arrow point", "…first corner of the text"), Loop shows "next C-1-07", Renumber previews chips (`17`). Held back: after Viewport mode the screen shows a framing that will not print (`71`/`72`), and a stale "2 of 2 here" pill follows you to another Project (`76`). |
| 2 | Match system / real world | 2 | 3 | 3 | 3 | NTS, B01, Location read from room names ("Conference 110"), feet-and-inch fields that take `2'` and `10+2`. The Door Schedule only knows Plot's Door Block, not the doors in the PDF (`74`). |
| 3 | User control and freedom | 2 | 3 | 3 | 3 | Esc, Done, named undo, a toast action on Delete, Backspace on an empty note deletes it. Undo after a Viewport drag restores the file but not the screen until a reload. |
| 4 | Consistency and standards | 1 | 3 | 3 | 3 | One chrome family. Still mixed names: B01 on tabs, "B1" in Find, the Device card and the new-Project toast, "PS1" in the Put-on-Sheets toast. Three kinds of door (Stencil Door, Opening tool, Libraries). |
| 5 | Error prevention | 1 | 2 | 3 | 2 | New and old traps all touch the deliverable: the Viewport drag, the swipe-moves-Device on the phone, the title block clip, the silent renumber. |
| 6 | Recognition rather than recall | 2 | 3 | 3 | 4 | Shortcut sheet on `?`, F1, Alt Q, the rail and Ctrl K (`63`); search finds "dome", "PTZ", "rex", "access point" and Enter arms Loop (`19`); the grid footer says how it works. |
| 7 | Flexibility and efficiency | 3 | 3 | 4 | 4 | Loop placing, Renumber across/down/click order, Excel block paste as one undo, Ctrl+D, arrow nudge, Alt-click cycling "2 of 2". Rayon-grade. |
| 8 | Aesthetic and minimalist design | 1 | 3 | 3 | 3 | Quiet and even on the desk. Held back by a sticky warning toast stacked with routine toasts (`43`), the phone's 60% grey bands (`51`), and tag collisions at Fit. |
| 9 | Error recovery | 2 | 3 | 3 | 3 | Import applies what it can and says "Updated 2 Devices, added 2 Unplaced"; the clash dialog is calm (`35`). The title-block warning has no "Show me" action. |
| 10 | Help and documentation | 2 | 2 | 2 | 3 | The shortcut sheet exists and is grouped like the dock; the grid carries a one-line how-to. Ctrl K "find" still says "No action by that name". |
| **Total** | | **18** | **28** | **30** | **31/40** | **Good.** The workflow is mint; the remaining work is keeping screen, file and paper in step. |

## Design specificity verdict

**LLM assessment.** Unmistakably Plot. The desk is a faithful Rayon copy (two-row dock, command line
in the dock slot, 12 px Geist, Selection / Modify / Properties / Network), and the parts that are
Isaiah's own are now the strongest in the app: the Eastern DataComm title block with a revision row
that dates itself, Location read from the architect's room names, the Network block with "Edit in
Patching Schedule", a Device card on the phone in big type, and an Excel import that speaks his
language. The weak spots are all where two views of the same thing drift apart.

**Deterministic scan** (`impeccable detect --json src`): 42 findings, 4 warnings and 38
advisories. The warnings are `overused-font` on Geist (the Rayon contract) and Arial (the title block
contract): both are **false positives**, pinned by the brief. Advisories: 24 colours outside DESIGN.md
(16 in `styles/draw.css`, which is drawing ink rather than chrome, and 4 in `document/print.ts`),
8 font sizes off the ramp (three `rem` sizes in `styles/base.css`, 16 px in `styles/chrome.css:261`
and `styles/workflow-find.css`, which is the phone's anti-zoom input and so legitimate) and 6 radii
(2 px swatches and a 99 px pill). None of them is user-visible trouble. No overlay was injected
(single-context run).

---
## Every earlier P0, P1 and P2, re-checked in the running app

**Fixed** means the walk did what the fix promised. **Partly** means better but not done. **Open**
means unchanged. **Regressed** means worse than when it was reported. No item regressed.

### CRITIQUE-3 (30/40)

| Finding | Now | What the walk showed |
|---|---|---|
| 1 Tags print at 6 pt | Fixed | Every tag in the Riverside and Demo PDFs is 9.0 pt; symbols are 0.25 in (Project panel: Symbols 0.25 in, Tags 9 pt). |
| 2 Device size follows the plan's scale | Fixed | Same Camera is 11 px at Fit on B01 and on the 1" = 10' site plan B02. |
| 3 Handles hide a small Device | Fixed | Four brackets sit outside the symbol and move with it mid-drag (`41`, `42`). |
| 4 Phone crops the Sheet, drawer stays open | Fixed | The Viewport fits the width (6 to 384 px); the Sheets drawer closes on a pick (`51`, `53`). Grey bands remain; see finding 13. |
| 5 "Drawing Scale None", odd scales | Partly | NTS on an unscaled Sheet, blank on a schedule Sheet, 3/16" = 1'-0" on the demo. The demo's plan still prints its own "SCALE: 1/4" = 1'-0"" and scale bar next to it (`72`). |
| 6 No shortcut sheet | Fixed | `?`, F1, Alt Q, the rail key icon, the menu and Ctrl K "help" all open it (`63`). |
| 7 A left panel hides the title block | Fixed | At Fit, each panel refits (24% with Stencil, 31% closed; 1024: 11% then 19%). |
| 8 Callout arrows over tags | Fixed | CR-1-03 and DC-1-02 read cleanly beside the arrow on the phone (`54`). |
| 9 Patching page in one corner | Fixed | 0.75 in rows fill a third of the Arch D page (`77-woodland-pdf-p2`). |
| 10 Pick a Patching row, then `M` types in the cell | Fixed | Esc gives the keyboard back; `M` Enter says "Pick start point". |
| 11 `W` tooltip | Fixed | Shown as "W ↵" in the sheet. |
| 11 Stencil height | Fixed | Motions, Buttons and ACP share a row (`11`). |
| 11 Libraries search focus | Fixed | The cursor lands in Search (`43`). |
| 11 Ctrl+1 about the pointer | Fixed | The reader and contact under the pointer stayed in view (`40`). |
| 11 Long Project name | Partly | At rest the field still cuts to "Woodland Park Public Lil" and the header to "Woodland Park Pu…" (`76`). |
| 11 Context-menu icons | Fixed | None now (`16`). |
| 11 Console 404 | Fixed | No console errors or failed requests in any run. |

### CRITIQUE-2 (28/40)

| Finding | Now | What the walk showed |
|---|---|---|
| N1 Patching Schedule adds a Sheet | Fixed | Only "Put on Sheets" adds PS01, with a toast and "Go to". |
| N2 Snap pulls Walls out of square | Fixed | Fixed in the third pass; not re-drawn this time. |
| N3 `M` is Marker | Fixed | `M` lists Move first; the sheet shows Move `M ↵`. |
| N4 Tags cross Walls and move | Partly | Halo and leaders work; at Fit tags still hide or collide (finding 6). |
| N5 Phone plan is a postcard | Fixed | Fits the width, 24 px tag targets, Find zooms to a Device (`56`). |
| N6 DESIGN.md contradicts the app | Fixed | Now describes the 44 px rail, no title bar, 264 px panels. |
| N7 Patching Sheet looks unfinished | Fixed | See CRITIQUE-3 item 9. |
| N8 Title block mode nearly invisible | Fixed | Blue frame, "Title block" pill, "Editing Title block · Done" (`27`). Its fields are still 7 px wide at Fit (finding 15). |
| N9 Two kinds of door | Partly | Now three: Stencil "Door D", the Opening tool, and 15 Libraries doors. Only the first feeds the Door Schedule (finding 7). |
| N10 Device X,Y not editable | Fixed | X,Y and W,H are inputs on a Device. |
| N11 Schedule Type shows "C" | Fixed | "Camera (C)" (`73`). |
| N12 Scrollbars painted at rest | Fixed | Rails are opacity 0 at rest and fade 700 ms after a scroll. |
| N13 Dimension text unreadable | Not re-tested | |
| C1 "paper small, graphite huge" | Partly | Fine at 1440; at 1024 with the Stencil open the Sheet is 388 px wide (finding 12). |
| C1 Stencil tiles oversized | Fixed | Single-tile categories flow side by side. |

### Feel audit (`audit-2026-09-28-feel`)

| Finding | Now | What the walk showed |
|---|---|---|
| 1 Text can never be edited again | Fixed | Double-click or Enter opens an in-place editor; the panel has a Text field; undo says "Edit text" (`78`). |
| 2 Phone drag moves a Device twice as far | Fixed | Finger 40,30 moved the Device 40,30. New risk: see finding 4. |
| 3 Letters switch tools mid-command | Fixed | Letters open the command line and never arm a tool mid-draw. Words typed there lose their spaces (finding 10). |
| 4 Zero-move click writes undo; line middle bends | Partly | A still click writes nothing. Dragging the middle of a selected Line still adds a bend, "Undo Edit vertex" (`79`, finding 14). |
| 5 Text entry is a modal dialog | Fixed | Typed in place; a click outside commits. |
| 6 Schedules card is a form | Fixed | Enter moves down, Tab and arrows move, a 7×6 TSV block pasted as one "Edit 42 schedule cells", undo keeps the card open. |
| 7 Number fields drop input and focus | Fixed | Tab goes W to H; `2'` and `10+2` are accepted. |
| 8 Viewport left-drag pans and saves "Nudge Underlay" | Open | Still pans, still "Nudge Underlay", and now visibly strands every Device (finding 1). |
| 9 Multi-selection has no handles | Partly | A union box with four corner squares (`65`); no side handles or rotate. |
| 10 Stacked Devices unreachable | Fixed | Repeat click or Alt-click cycles; pill says "2 of 2 here". |
| 11 Arrows pan instead of nudging | Fixed | → then Shift+→ moved C-1-02 9.4 px at 31%, written as one "Nudge" step. |
| 12 Title block undo per letter | Fixed | One step per field. |
| 13 Opening a panel changes the zoom | Fixed | Refits only when the view was at Fit. |
| 14 50 to 90 ms hitch on commit | Partly | Handler time is now 20 to 22 ms (pointerdown, Ctrl+Z), but input-to-paint is still 48 to 80 ms and a quarter of drag frames take 33 ms (finding 16). |
| 15 Pinch selects; double-tap does nothing | Partly | Pinch is clean (60 fps, no selection). Double-tap still does nothing. |
| 16 Shift lock, rotate readout | Open | Shift pressed after the drag starts does not lock: the mouse went +80/+20 and so did the Device. Rotate pill not re-tested. |
| 17 Polyline, Callout prompts, Enter repeat | Fixed | Double-click finishes a Polyline; Callout prompts advance; an empty Enter repeats. |
| 18 Grey desk does not deselect | Fixed | |
| 19 Ctrl+D, Shift+Z, toasts, Delete modal, layer rename, title block targets | Partly | Ctrl+D works (undo says "Paste"); Shift+Z caps at 125%; Delete remembers the choice with a toast action; layers rename on double-click. Routine toasts remain; title block fields are 7 px wide at Fit. |

### Workflow audit (`audit-2026-09-28-workflow`)

| Finding | Now | What the walk showed |
|---|---|---|
| 1 Space swallowed in Notes | Fixed | The PDF prints `All cameras mount at 10'-0" AFF unless noted.` |
| 2 Notes list cannot be typed; marker hits the wrong note | Fixed | Rows are fields, Enter adds the next note, Backspace on an empty row deletes it, "Place marker for note 2" placed two "2" markers (`26`). Very fast typing after Enter still loses keys (finding 9). |
| 3 Schedule row and Device not linked | Fixed | A cell selects the Device; a plan click marks the row `is-linked`; the header has Find and full-width buttons. |
| 4 One new Excel row rejects the import | Fixed | "Imported from Excel. Updated 2 Devices, added 2 Unplaced." SW-1-01 and C-1-07 land in Unplaced (`36`). |
| 5 Duplicate Sheet copies patching, title, revisions | Fixed | Dialog has Floor 2, "Second Floor Security Plan", and unticked network facts and revision history (`37`). |
| 6 Only page 1; replacing wipes the scale | Fixed | "Place which page?" with thumbnails (`12`); replacing with page 2 kept 3/16" and said so (`39`). |
| 7 Twenty drags, no renumber | Fixed | A tile click arms Loop; Renumber offers Across, Down and Click order with chip previews (`15`, `17`, `18`). |
| 8 Layers fixed | Fixed | Layer select in the panel, "Move to Layer", "+ New Layer", rename in place. |
| 9 Phone: no find, card, or edit | Fixed | Find takes tag, room, IP or note; the card edits Description and Location (`55` to `57`). |
| 10 Calibrate drops the length, odd scale | Fixed | Placing a PDF reads its printed scale and offers "Place at 3/16" = 1'-0"" (`13`). The calibrate form itself was not re-walked. |
| 11 Title block Tab stops and overflow | Partly | Tab skips computed fields and the revision date fills itself. The overflow still prints (finding 3), and Tab appends (finding 8). |
| 12 Search: names only, two boxes, Enter does nothing | Fixed | One search over Blocks and Libraries with synonyms; Enter arms the top hit (`19`). |
| 13 Schedules hold too little | Fixed | Camera: Location, Model, Mount height. Door: Door, Reader, Contact, REX. Patching xlsx: numbers as numbers, bold frozen header, fitted widths. |
| 14 Create Project asks twice | Fixed | The name fills from the folder; it opens on B01 with "Place floor plan" (`10`, `11`). |
| 15 Clash dialog heavy | Fixed | Neutral toast, plain two-way choice, "Also applying 3 other changes from Excel" (`35`). |

---
## Findings, worst first

P0 blocks the task, P1 causes real confusion or a bad deliverable, P2 is an annoyance, P3 is polish.
No P0 was found.

### 1. P1. A drag in Viewport mode slides the floor plan out from under the Devices

- **What I did.** On the Demo's B01, double-clicked the plan (Editing Viewport), then left-dragged
  across an empty office 120 px right and 60 px down, as you would to look around or window-select.
- **What happened.** The Underlay moved; no Device did. C-1-04 and ACP-1-01 now sit above the
  building, WAP-1-03 outside its wall (`67`, `68`). No marquee appeared. It autosaved as "Undo Nudge
  Underlay". Undo put the file back, but the screen kept the moved plan until a reload.
- **Reference.** Rayon's view edit, AutoCAD's model space through a viewport, and Bluebeam all move
  the drawing and everything on it together; a left-drag on empty space is a window select.
- **Fix.** Make a left-drag on empty plan a window or crossing select in Viewport mode too, as the feel
  audit asked. Keep pan on Space-drag, middle button and wheel. If "nudge the Underlay" is still
  wanted for aligning a replaced plan, put it behind the Underlay's own selection (click the Underlay,
  then drag or arrow), label the step "Move the Underlay", and repaint after undo.

### 2. P1. After Viewport mode, the screen shows a framing the PDF will not print

- **What I did.** Entered Viewport mode, scrolled the wheel five notches to frame the plan, pressed
  Esc, and issued.
- **What happened.** On screen the plan stayed shifted 200 px up inside the frame (`71`). Nothing was
  saved or undoable ("Nothing to undo yet"), and the PDF printed the original framing (`72`). A reload
  also snaps back.
- **Reference.** Rayon: panning inside a view changes the view, and the page shows it. Every CAD
  viewport is WYSIWYG once you leave it.
- **Fix.** Pick one rule and hold it. Either Viewport mode's pan and zoom are the framing (save them
  as one undo step, "Frame the plan", on Done or Esc) or they are only a look-around (snap back on Esc).
  The first matches Rayon and the "two cameras" rule in AGENTS.md.

### 3. P1. The firm's usual Systems Description clips on every issued sheet

- **What I did.** Filled the title block the normal way ("Security and Access Control", Riverside
  Clinic, address, "First Floor Security Plan", revision 0) and issued.
- **What happened.** The words wrap to two lines and "Control" prints on top of "Sheet in Set" and
  "Drawing Size" (`31`). A sticky yellow toast says "Systems Description is 1 line over its box and
  will clip when issued", but the Issue dialog says only "1 Arch D Sheet in one PDF" and issues anyway.
  The toast has no action, stays for the whole session, and at 1024 truncates to "…will clip whe…".
- **Reference.** The source set fits this phrase. AutoCAD's Fit text and Bluebeam's text boxes shrink
  a single-line field into its box.
- **Fix.** Shrink single-line title block fields to fit, down to about 70% of their size, before they
  wrap. List any field that still overflows in the Issue dialog with a "Show me" link that enters
  Title block mode on that field. Give the toast the same action.

### 4. P1 (phone). A swipe that starts on a Device moves it, and saves

- **What I did.** On the phone, dragged with one finger from empty plan (it panned), from the grey
  desk (it panned), and from C-1-04 (to pan past it).
- **What happened.** The last swipe moved C-1-04 50 by 40 px, out of Office 104 and above the building.
  It saved at once and wrote "Undo Move Devices", with no card, handles or warning first (`62`). With
  11 px symbols and 24 px tag targets across a busy plan, a one-handed pan will start on a Device often.
- **Reference.** Bluebeam Revu for iPad and Apple Maps: one finger on an unselected thing pans; you tap
  to select, then drag. The phone brief says "read-first, with the occasional correction".
- **Fix.** On touch, a drag on an unselected Device pans. Tap selects (and opens the card); only a drag
  that starts on the selected Device moves it, or use the long-press menu's Move.

### 5. P2. Undo forgets "Leave a gap", and the next Delete renumbers silently

- **What I did.** Deleted MD-1-01 and chose "Leave a gap" in the dialog ("Plot remembers your
  choice"), undid, then deleted C-1-02.
- **What happened.** No dialog. C-1-03 became C-1-02 and C-1-04 became C-1-03; the saved file says
  `deviceDeleteMode: "resequence"`. The toast reads "Deleted 1 item · Leave a gap instead", as if the
  gap were not the choice. Renumbering changes tags other Sheets and the Excel file rely on.
- **Reference.** A remembered preference is not part of the document's undo history in Word, Excel
  or Visio.
- **Fix.** Keep the delete choice out of the undo snapshot (or restore it on redo only), and make the
  toast name what was done: "Deleted C-1-02 · renumbered 2 tags · Leave a gap instead".

### 6. P2. At Fit, tags hide or pile up, so the screen does not match the paper

- **What I did.** Placed a card reader and a door contact 0.2 in apart at the same door (Riverside,
  24%), and selected all on the Demo B01 (31%).
- **What happened.** The contact's tag is hidden and its symbol sits on the reader's tag, which reads
  "CR-1-Ø1" (`20`, `21`). With everything selected, tags run into room names ("OPEN OFC-1-02",
  "C-1-01BY") and each other ("CR-1-01DC-1-01") (`65`). At 100% and on the PDF the same two tags are
  clean and separate (`40`, `30`).
- **Reference.** Bluebeam and AutoCAD draw annotation at print size and scale it with the view, so
  what you see at page view is the page.
- **Fix.** Use the print layout for tags at every zoom. Below the size where a tag can be read, draw
  the symbol only (no half-hidden tags), and never draw a symbol over another Device's tag.

### 7. P2. The Door Schedule does not see the architect's doors

- **What I did.** Put card readers and door contacts at the doors printed in the floor-plan PDF
  (Riverside, and the Demo), then opened the Door Schedule.
- **What happened.** "5 not on a door". Door, Reader, Contact and REX are empty on every row, and
  CR-1-01 and DC-1-01, which sit at the same Reception door, are two unrelated rows (`74`). Only a
  Stencil "Door" Block counts as a door, and nothing on the plan says so. Its Type column also cuts to
  "Card reader…" and "Door conta…" while the card has room.
- **Reference.** Isaiah's doors come from the architect's PDF. A door schedule in any security shop
  set has one row per opening with its hardware.
- **Fix.** Group a reader, contact and REX that sit within about 3 ft of each other into one door row,
  named by the room ("Reception door 1"), and let the Door field override. Say "Door Blocks or
  hardware within 3 ft make a door" in the card footer.

### 8. P2. Tab into a filled title block field adds to the old words

- **What I did.** In Title block mode, tabbed from Address into Drawing Title (which reads "Sheet
  B01") and typed "First Floor Security Plan".
- **What happened.** The title became "Sheet B01First Floor Security Plan". The revision date field
  does the same after it fills itself ("09/29/2612 Main St").
- **Reference.** Windows, Excel and every form: Tab into a field selects its contents, so typing
  replaces them.
- **Fix.** Select all on focus by Tab (keep a caret on mouse click).

### 9. P2. Keys typed right after Enter in the Notes list go to the command line

- **What I did.** Typed four notes, pressing Enter between them, at machine speed; then again with a
  pause after Enter of 0, 40, 80, 120 and 160 ms.
- **What happened.** At machine speed notes 2 to 4 lost their first 12 to 19 characters, which turned
  up as "Cardreadersat48"HomerunstoIDFCoordinateW" in the command line (`25`). With a pause, only the
  0 ms case lost its first letter. A fast typist rolling Enter into the next word can hit this.
- **Fix.** Create the next note's field and move focus to it inside the same keydown handler (before
  any re-render), or buffer keys typed while the list re-renders.

### 10. P2. Text box and Callout: the words are unreadable while you type them at Fit

- **What I did.** At Fit (24%), armed Text box, clicked once and started typing; then clicked the
  second corner and typed "MDF ROOM mount rack".
- **What happened.** After one click, the words went to the command line as "MDFROOMmountrack" (Space
  is Enter there) (`22`). After the second corner, typing worked in place, but the letters are about
  3 px tall on screen (`23`). Callout needs three clicks before it takes text.
- **Reference.** Rayon's Text (`DT`) and AutoCAD's single-line text: one click, then type. Bluebeam
  zooms or shows the text at a readable size while editing.
- **Fix.** Start a text box on one click (grow it as you type; a drag still sets its width). While
  editing, if the paper-size text is under about 11 px on screen, show the editor at 12 px in a
  floating field anchored to the box.

### 11. P2 (phone). The Device card covers the Device, and long-press opens two things

- **What I did.** Tapped C-1-01 low on the screen; long-pressed C-1-03.
- **What happened.** The card rose over C-1-01 and the plan did not move, so nothing on screen shows
  which Device the card is about (`59`). A long-press opened the card and, on top of it, a menu with
  Info, Move, Duplicate and Delete (`60`).
- **Reference.** Apple Maps and Google Maps slide the map up so the pin stays visible above the card.
- **Fix.** On opening the card, pan so the Device sits in the middle of the space above it. Long-press
  opens only the menu (Info then opens the card).

### 12. P2. At 1024, the Stencil or Libraries leaves a stamp-sized Sheet

- **What I did.** Opened the Stencil and Libraries at 1440×900 and 1024×768.
- **What happened.** Libraries at 1440 takes the Sheet to 16% (561 px wide) (`43`). At 1024 the Stencil
  card and the always-open 264 px right panel leave a Sheet 388 px wide at 11% (`45`). The right
  panel's "Edit in Patching Schedule" is cut off at the bottom.
- **Fix.** Below about 1200 px, let the right panel collapse to its header when nothing is selected, and
  let the left panel overlay the Sheet instead of shrinking the fit.

### 13. P2 (phone). Sixty percent of the phone screen is empty grey

- **What I did.** Opened the Demo at 390×844.
- **What happened.** The plan fits the width (272 px tall) with about 250 px of grey above and below
  (`51`, `53`). That is the right fit for a landscape sheet in portrait, but the space does nothing.
- **Reference.** Bluebeam for iPad and Google Maps put a list under the drawing.
- **Fix.** Use the lower band for this Sheet's Devices and Notes as a scrolling list (tap a row to zoom,
  as Find does).

### 14. P2. Dragging the middle of a selected line bends it

- **What I did.** Drew a Line, selected it, and dragged from its middle 30 px.
- **What happened.** A new vertex appeared and the line kinked ("Undo Edit vertex") (`79`).
- **Reference.** AutoCAD's midpoint grip moves the line; Rayon and draw.io move a selected object when
  you drag its body.
- **Fix.** A drag on the body moves; bending or adding a vertex needs the small midpoint diamond or Alt.

### 15. P2. Title block mode does not bring the title block to you

- **What I did.** Double-clicked the title block at Fit and worked through its fields.
- **What happened.** Mode, frame and Done bar are clear (`27`), but the view stays at 24%: fields are
  rotated and 5 to 16 px wide, the revision cells 7×10 px. Typing is blind; Tab is the only sane way in.
- **Fix.** On entering Title block mode, zoom to the strip, or show the fields as a horizontal list in
  the right panel (which today still shows Project and Sheet).

### 16. P2. One frame in four is late while dragging and panning

- **Measured** (rAF frame gaps and the Event Timing API, headless software paint):

| Gesture | p50 | p95 | Frames over 33 ms | Handler time |
|---|---|---|---|---|
| Drag a Device at Fit, 30 steps | 16.7 ms | 33.4 ms | 16 of 66 | |
| Wheel pan, 60 notches | 16.7 ms | 33.4 ms | 33 of 181, worst 67 ms | |
| Ctrl+wheel zoom, 40 notches | | 33.3 ms | 43 of 325, worst 50 ms | |
| Six fast Loop drops | 16.7 ms | 50 ms | 17 of 38 | |
| Phone pinch | 16.7 ms | 16.8 ms | 0 of 65 | |
| Click a Device / Ctrl+Z / open a panel | | | | 22 / 20 / 18 ms; 48 to 80 ms to paint |

  No long tasks over 50 ms. Issue takes 317 ms for one Sheet; a 42-cell paste lands in under 0.7 s.
- **Reference.** Rayon paints the drawing on a canvas and moves only chrome in the DOM, so drag and pan
  hold 60 fps. Plot moves about 2,000 DOM and SVG nodes.
- **Fix.** Pan and zoom with one CSS transform on the Sheet layer during the gesture and re-render once
  on release; cache the faded Underlay as a bitmap per zoom band.

### 17. P2. Renumber by click order ignores clicks on the tag

- **What I did.** In Renumber, chose Click order and clicked the tags and the blue preview chips.
- **What happened.** Only a click on the 11 px symbol counts; the tag and the chip, the obvious
  targets, do nothing.
- **Fix.** Count the tag and the chip as part of the Device.

### 18. P3. Small things

- Routine toasts remain: "Redo Move Devices", "Stopped placing", "Note 4", "Done placing markers",
  "Zoomed to the selection". Rayon shows none for these.
- The "2 of 2 here · click again for the next" pill stays up after switching Project (`76`).
- Sheet names mix: B01 on the tabs, "B1" in Find, the Device card and "place the floor plan on B1",
  "PS1" in the Put-on-Sheets toast while the PDF prints PS01.
- Woodland's status strip reads 3/16" = 1'-0" while its Sheet says NTS (`76`).
- Ctrl+D's undo step is named "Paste". Ctrl K "find" says "No action by that name".
- Stencil headers cut to "Camer…", "Interc…", "Switch…" with room to spare (`11`).
- The Notes frame lands on top of an existing text box (`26`); the "Place at 3/16"?" dialog shows the
  empty-Sheet card through it (`13`).
- A draw click outside the Viewport frame is ignored with no message.
- Shift pressed during a drag does not lock the axis. Phone double-tap does nothing.
- On the colour aerial, tag halos read as outlined letters at 100% (`78`); a white backing box, like
  the text box's, would read cleaner.
- The Demo, Isaiah's first look, prints "Sheet B01" as its drawing title and no Systems Description.

---
## What is already mint

- **New Project to first Device in under a minute.** One name (the Project fills from the folder), a
  page picker with thumbnails, and a scale offer that reads the plan's own "SCALE: 1/4" = 1'-0"" and
  picks the largest standard scale that fits (`10`–`14`).
- **Loop placing and Renumber.** A tile click arms Loop with "next C-1-07"; Renumber previews every
  new tag as a chip and offers Across, Down and Click order, finishing on the last click (`15`–`18`).
- **Search that knows the trade.** "dome", "PTZ", "rex" and "access point" find the right Block, and
  Enter arms it (`19`).
- **The Patching grid is Excel.** Arrows, Tab, Enter, F2, a 7×6 block paste as one undo, sort, row to
  plan and plan to row, and an import that applies what it can and says so (`33`–`36`).
- **Duplicate Sheet and Replace.** Floor and title in one dialog, network facts and revisions off by
  default, page 2 of the same PDF keeping the scale (`37`–`39`).
- **Notes as a list.** Type, Enter, type; Backspace removes an empty note; markers follow the chosen
  note (`26`, `30`).
- **The shortcut sheet** (`63`), grouped like the dock, on every key people try.
- **Printed Devices.** 9 pt tags and 0.25 in symbols on every Sheet, clean on the colour site plan.
- **The phone.** Find by tag, room, IP or note, a readable card with editable Description and
  Location, a clean pinch, and a Sheets drawer that closes on a pick (`55`–`58`).
- **Housekeeping.** No console errors, reload reopens the last Project and Sheet, Issue in 0.3 s.

## Persona red flags

- **Isaiah at the desk.** Frames the plan in Viewport mode by dragging, as he would in Rayon, and
  ships a set with every camera in the wrong room (findings 1, 2). Types the firm's standard
  description and hands a GC a title block with overprinted text (finding 3).
- **Isaiah on site.** Pans with his thumb, starts on a camera, and moves it without noticing (finding
  4). Taps a camera and the card hides it (finding 11).

## Files

- Screenshots: `docs/ui/critique-2026-09-28/fourth/` — landing and Demo `01`–`03`; new job `10`–`31`
  (PDF renders `30`, `31`); schedules and Excel `32`–`36`, `73`, `74`; duplicate and replace
  `37`–`39`; selection, panels and 1024 `40`–`45`; phone `50`–`62`; shortcut sheet, menu and feel
  `63`–`70`; Viewport framing `71`, `72`; Woodland `76`, `77`; aerial `78`; line `79`.
- Probes ran from the scratchpad; issued PDFs were read there and not kept in the repo.
