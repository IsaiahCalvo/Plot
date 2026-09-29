⚠️ DEGRADED: single-context (subagent with no sub-agent tool, so the design review and the detector run
went one after the other in one context).

# Plot design critique, fifth pass — 2026-09-29

**Target:** branch `claude/gallant-brahmagupta-12ilw6` at `b78ec80`, dev server on port 5592 with a
throwaway jobs root built for this pass: Woodland Park, the Demo Office job from `src/demo/demo-job.json`,
**Big Hospital** (60 Sheets in B, C and E, 500 Devices on B01 over the Demo PDF), **Empty Job** (no
Sheets), a **long-name** job (80-character Project name, 77-character Sheet title) and **Corrupt Job**
(truncated JSON, garbage bytes, an empty file, a future version). A 20-page Arch D PDF and a
12000 × 8000 px aerial (3.3 MB JPEG) were placed through the app. Chromium 141 over CDP at 1440×900 and
1024×768; Playwright Chromium at 390×844, touch, 2x, with CDP touch for swipes, long-press and pinch.
Every screenshot named here is in `fifth/` and was looked at.

**Scoring:** Nielsen's ten heuristics, 0 to 4, as in the first four passes (18, 28, 30, 31).

**Timing caveat:** headless Chromium paints in software. Compare numbers with each other and with
earlier passes, not with Isaiah's GPU.

---

## The short answer for Isaiah

Everything the fourth review called a trap on the paper is fixed. Viewport mode drags now select,
zooming there snaps back on Esc, the title block shrinks long words and the Issue dialog says which
field still spills over, a thumb swipe on the phone pans past a camera, and undo is exact: ten mixed
edits undone one by one gave back the job file byte for byte, and redone gave back the edited one.
Sheets add, delete, reorder and renumber the way story 27 says, each as one undo step, and the new
History panel jumps back and forward.

What is left is mostly about keeping the job file safe and staying quick on a big job:

1. Two browser tabs on one job overwrite each other without a word. A Sheet added in one tab was gone
   from the file a few seconds after the other tab saved.
2. If the Plot server stops, the app says "Saving…" forever. Nothing warns you, nothing retries, and a
   reload throws the work away.
3. On a Sheet with 500 Devices, moving a selection runs at about 7 frames a second and zoom stutters.

## The ten worst problems now

1. **P1.** Two tabs on one job: last save wins, silently. A Sheet added in tab A vanished (`30`).
2. **P1.** Save failure is invisible: "Saving…" forever, no retry, no warning before reload (`31`).
3. **P1.** 500 Devices: selection drag 120 to 160 ms a frame, Ctrl+wheel 120 to 200 ms a notch,
   undo 0.5 s; phone pinch p95 200 ms (`12`, `56`).
4. **P2.** A damaged `.plt` shows "PLT is not valid JSON", does not say which file, and there is no
   backup to fall back on (`02`).
5. **P2.** Sixty Sheets: the tab strip does not scroll with the wheel, shows no sign of more, and has
   no next or previous Sheet key (`10`).
6. **P2.** Keyboard only: Devices are Tab stops with no name, Enter and Space do nothing on them, and
   a Block can only be placed with a mouse click (`60`).
7. **P2, regressed.** Right-click on a schedule row opens Plot's menu on top of the grid's own menu;
   "Ctrl+C", "Ctrl+V" and "Shift+Z" peek out beside it (`77`, `77b`).
8. **P2.** The Door Schedule still finds no door on the Demo: the Reception reader and contact are
   about 5 ft apart, so they stay two rows. Opening a schedule also writes 12 Locations and an undo
   step (`73`).
9. **P2.** Rename: the Project's new name never reaches the file, the Open list or the title block,
   and a file renamed in Explorer while open is written back under the old name, leaving two
   `.plt` files (`92`).
10. **P2.** At 1024 wide the schedule card's header clips: the title is cut by its buttons and the
   close and search buttons fall off the card (`74`).

---
## Design health score

| # | Heuristic | 1st | 2nd | 3rd | 4th | Now | Key issue |
|---|-----------|-----|-----|-----|-----|-----|-----------|
| 1 | Visibility of system status | 2 | 3 | 3 | 3 | 3 | Prompts, Loop's "next C-1-12", the Issue dialog's title block list with Show me (`69`). Held back: "Saving…" never turns into an error (`31`); the Text box prompt says "Set the first point" while you type (`71`). |
| 2 | Match system / real world | 2 | 3 | 3 | 3 | 3 | Story 27 numbering is right: gaps stay, reorder keeps ids, Renumber by position. Still "B1" in Find and the Device card against "B01" everywhere else (`52`, `57`). |
| 3 | User control and freedom | 2 | 3 | 3 | 3 | 4 | History panel with jump back and forward (`28`, `90`); a full undo sweep restores the file exactly; Viewport zoom is a look-around that snaps back (`65`, `66`). |
| 4 | Consistency and standards | 1 | 3 | 3 | 3 | 3 | Two stacked menus on a schedule row (`77b`); History says "Change Underlay display" twice for opacity and colour; Ctrl+D still undoes as "Paste". |
| 5 | Error prevention | 1 | 2 | 3 | 2 | 3 | Every paper trap from pass four is closed (Viewport drag, swipe on the phone, title block overflow). Held back by the two-tab overwrite (`30`). |
| 6 | Recognition rather than recall | 2 | 3 | 3 | 4 | 4 | Shortcut sheet, Ctrl K, trade-word search, a Title block field list in the right panel (`67`). |
| 7 | Flexibility and efficiency | 3 | 3 | 4 | 4 | 4 | Loop placing, Renumber, Excel paste, Alt+↑/↓ to move a Sheet, drag to reorder. Keyboard-only placing is missing (`60`). |
| 8 | Aesthetic and minimalist design | 1 | 3 | 3 | 3 | 3 | Calm at Fit now that tags wait until they can be read. Routine toasts remain ("Added B04", "Deleted B03"); a sideways scrollbar in Title block mode (`67`). |
| 9 | Error recovery | 2 | 3 | 3 | 3 | 2 | Corrupt file: a developer message with no file name and no backup (`02`). Save failure: no message at all (`31`). |
| 10 | Help and documentation | 2 | 2 | 2 | 3 | 3 | Unchanged. Ctrl K "find" still says "No action by that name". |
| **Total** | | **18** | **28** | **30** | **31** | **32/40** | **Good.** Paper and screen now agree; the job file itself needs guarding. |

## Design specificity verdict

**LLM assessment.** Unmistakably Plot, and more so than last pass: Sheet numbers that behave like a
drawing register, a delete dialog that says "The other Sheets keep their numbers; B03 is left open",
an Issue dialog that names the title block fields that will spill, and a Door Schedule that talks in
feet. The weak spots are no longer on the paper but around the file: two tabs, a stopped server, a
damaged `.plt`.

**Deterministic scan** (`impeccable detect --json src`): 44 findings (42 last pass), 4 warnings and 40
advisories. The warnings are `overused-font` on Geist (the Rayon contract) and Arial (the title block
contract), both false positives pinned by the brief. Advisories: 26 colours outside DESIGN.md (17 in
`styles/draw.css`, drawing ink, and 4 in `document/print.ts`), 8 font sizes off the ramp and 6 radii.
No new user-visible trouble. No overlay was injected (single-context run).

---
## Verification: CRITIQUE-4 and the completeness matrix, re-walked

**Fixed** means the walk did what the fix promised. **Partly** means better but not done.
**Open** means unchanged. **Regressed** means worse than before.

### CRITIQUE-4 (31/40)

| Finding | Now | What the walk showed |
|---|---|---|
| 1 Viewport drag slides the plan | Fixed | A drag across Office 104 picked C-1-04; the Underlay and every Device stayed put; nothing written to undo (`64`). |
| 2 Viewport framing does not print | Fixed | Wheel in Viewport mode reads "Zoom here only looks. Done shows what prints."; Esc snaps back; the file is unchanged (`65`, `66`). |
| 3 Systems Description clips | Fixed | Fields shrink first; a 76-character description and a 64-character title still spill, and the Issue dialog lists both with "Show me" (`69`). |
| 4 Phone swipe moves a Device | Fixed | A 60 × 40 px swipe starting on C-1-01 panned; no Device moved on disk. |
| 5 Undo forgets "Leave a gap" | Fixed | Gap, undo, delete C-1-02: tags stay C-1-01, C-1-03, C-1-04; the toast offers "Renumber instead". |
| 6 Tags collide at Fit | Partly | Unselected, only symbols show until tags can be read. Select all at 31% and every tag is drawn and collides ("CR-1-01DC-1-01", "C-1-01" over "LOBBY") (`30`, `12`). |
| 7 Door Schedule ignores the architect's doors | Partly | Grouping works within 3 ft (Big Hospital: "2 doors"). On the Demo the Reception reader and contact are about 5 ft apart and stay "5 not on a door"; Type still cuts to "Card reader…" (`73`). |
| 8 Tab into a filled title block field appends | Fixed | Tab selects the field ("sel=Sheet B01"); typing replaced it. |
| 9 Notes lose keys after Enter | Fixed | Four notes typed at machine speed with no pause landed whole (`70`). |
| 10 Text box unreadable, needs two clicks | Fixed | One click, then type; the editor shows 13 px text at Fit; one undo step "Add Text box" (`71`). |
| 11 Phone card covers the Device; long-press opens two things | Fixed | The plan slides so C-1-01 sits above the card (`52`); long-press opens only Info, Move, Duplicate, Delete (`53`). |
| 12 Stamp-sized Sheet at 1024 | Partly | Panels stand over the Sheet now. The schedule card clips its own header at 1024 (`74`), and "Edit in Patching Schedule" is still cut at the bottom (`75`). |
| 13 Phone grey bands | Open | Known and deliberate. |
| 14 Line middle bends | Fixed | Dragging the middle of a picked Line moved it: "Undo Move Shape", still straight (`72`). |
| 15 Title block mode stays at 24% | Fixed | Right panel lists Systems, Project, Site, Address, Title and the firm's lines (`67`). It now scrolls sideways. |
| 16 Frame timing | Regressed (measured) | Ctrl+wheel on the Demo's PDF plan: 115 to 119 frames over 33 ms out of 134 to 263 (last pass 43 of 325). Woodland's PNG plan: 14 of 190. See finding 3. Known open item. |
| 17 Renumber click order ignores the tag | Fixed (commit `b35ac44`; not re-walked). | |
| 18 Routine toasts | Partly | "Stopped placing" is gone; "Added B04", "Deleted B03", "Filled 12 Locations…" remain. |
| 18 "2 of 2 here" pill after switching | Fixed | Not seen in any switch. |
| 18 B01 vs B1 | Open | Find, the Device card and the phone card say "B1" (`52`, `57`). |
| 18 Woodland status NTS vs 3/16" | Fixed | Status strip says "No scale" on an NTS Sheet (`94`). |
| 18 Ctrl+D undo named "Paste"; Ctrl K "find" | Open | Both unchanged. |
| 18 Stencil headers cut | Open | "Camer…", "Interc…", "Switch…" with room to spare (`80`). |
| 18 Shift lock during drag | Fixed | Shift pressed mid-drag: mouse +80, +20, Device +80, 0. |
| 18 Phone double-tap does nothing | Fixed | Double-tap enters Viewport mode. On a Device it also opens the card (`58`). |

### Completeness matrix "fixed" cells (sampled in the app)

| Cell | Now | What the walk showed |
|---|---|---|
| Underlay Remove, with undo | Fixed | Removed at once (no dialog), one Ctrl+Z put it back on disk. |
| For Record Off / On switch | Fixed | On writes `forRecord: true`; undo writes it back. |
| Schedule row "Delete Device…" | Regressed | The menu works, but the grid's own menu opens under it (`77b`). |
| Notes typing on the paper and in the panel | Fixed | See CRITIQUE-4 item 9. |
| Drags as one undo step | Fixed | Device drag, Line drag and Notes frame place each wrote one named step. |
| Viewport / Underlay nudge | Fixed | Replaced by "Move plan" in the Underlay panel; a plain drag no longer nudges. |
| Phone Redo | Fixed | Redo sits beside Undo in phone Tools. |
| Sheets add, delete, reorder, renumber (story 27) | Fixed | Add took B03 then B04; delete of B03 left B01, B02, B04; the next add took B05, not B03; "Move earlier" and drag kept ids; Renumber Sheets in this Section made B01 to B04 by position in one step and every Device followed its Sheet; each step undid and redid exactly on disk. |
| History panel | Fixed | Named, timed steps; clicking "Add Sheet B04" went back five steps, and the file on disk matched (`28`, `90`). History does not survive a reload. |

---
## Findings, worst first

P0 blocks the task, P1 causes real confusion, lost work or a bad deliverable, P2 is an annoyance, P3
is polish. No P0 was found.

### 1. P1. Two tabs on one job overwrite each other without a word

- **What I did.** Opened the Demo in two tabs. In tab A added a Sheet, "Added in tab A" (the file on
  disk then held B01, B02, B03). In tab B, which still showed two Sheets, nudged the Devices.
- **What happened.** Tab B saved its whole document and B03 was gone from the file. Tab B said
  "Saved"; tab A still showed B03 and would put it back on its next save, wiping tab B's nudge
  (`30`). The server's save writes whatever arrives (`src/node/local-api.ts`, `/api/plots/save`).
- **Reference.** Excel and Word lock an open file ("in use by another user, open read-only?"); Visio
  does the same; Survey refuses a stale write. Two tabs is easy to do by accident: a second click on
  a bookmark, or the phone and the desk open at once.
- **Fix.** Send the file's last-modified time (or a revision counter) with every save; the server
  refuses a save whose base is older than the file. On refusal, show "This job changed in another
  window. Reload it" with a Reload button, and stop autosaving in that tab. Also post a
  BroadcastChannel message so a second tab opens read-only.

### 2. P1. A failed save says "Saving…" forever

- **What I did.** With the Demo open, cut the network to the Plot server and nudged the Devices; then
  restored it; then cut it again and reloaded.
- **What happened.** The title bar showed "Saving…" and never changed, even after the server came back
  (the save is not retried). Nothing warned before the reload, and the nudge was lost (`31`). In the
  code, `writeOpen` sets "saving", and a failed request never reaches "saved" or an error state.
  The write itself is a plain `writeFileSync` with no temporary file or backup, so a crash mid-save
  can leave a half-written `.plt`, which then opens as "PLT is not valid JSON" (finding 4).
- **Reference.** Google Docs and Figma turn the badge red ("Can't save. Retrying…") and block closing
  the tab with unsaved work; Word writes to a temp file and swaps it in.
- **Fix.** Catch the failure and set the badge to a red "Not saved · Retry"; retry with back-off and
  on `online`; add a `beforeunload` prompt while anything is unsaved. On the server, write
  `name.plt.tmp`, then rename over the old file, and keep the previous version as `name.plt.bak`.

### 3. P1. A 500-Device Sheet is slow to move, zoom and undo

- **Measured** (rAF frame gaps and long tasks, headless software paint):

| Case | Gesture | Result |
|---|---|---|
| Big Hospital B01, 500 Devices | Drag the whole selection, 30 steps | p50 33 ms, p95 150 ms, 29 long tasks of 111 to 416 ms (about 7 fps) |
| same | Ctrl+wheel, 20 notches | one 115 to 202 ms long task per notch |
| same | Drag one Device | 2 long tasks of about 390 ms (press and release) |
| same | Ctrl+A / Ctrl+Z / Ctrl+Shift+Z | 538 ms / 525 to 633 ms / about 500 ms |
| same, phone | Pinch | p95 200 ms, 17 long tasks of 133 to 238 ms |
| Demo, 12 Devices on a PDF plan | Ctrl+wheel, 40 notches | 115 to 119 frames over 33 ms (last pass 43 of 325) |
| Woodland, PNG plan | Ctrl+wheel, 40 notches | 14 of 190 over 33 ms |
| Big Hospital | Open / Issue 60 Sheets | 1.4 s / 2.3 s; heap 21 to 31 MB, no leak after three GC rounds |
| 12000 × 8000 aerial | Drop, pan, zoom | Placed in 1.8 s; pan 0 late frames; heap 31 to 75 MB; the `.plt` grew to 5.3 MB |

- **Reference.** Rayon and Bluebeam hold 60 fps with thousands of symbols because the drawing is one
  canvas and only the chrome is DOM.
- **Fix.** During a drag, move the selection's layer with one CSS transform and commit on release;
  during zoom, scale the Sheet layer and re-render once when the wheel stops (about 150 ms idle); keep
  the PDF Underlay as a bitmap per zoom band instead of re-rendering it every notch; make undo patch
  only the Devices that changed instead of rebuilding the Sheet.

### 4. P2. A damaged job file gives a developer message and no way back

- **What I did.** Opened four broken files in "Corrupt Job": half a JSON file, eleven garbage bytes, an
  empty file, and a file claiming version 99.
- **What happened.** The Projects page listed all four like good jobs. Opening one printed "PLT is not
  valid JSON" or "Unsupported PLT version: 99" in red above the list, without the file's name, and the
  highlighted row was the one before (`02`). There is no backup to open instead.
- **Reference.** Word: "Word found unreadable content in X. Do you want to recover the contents?";
  AutoCAD offers the `.bak` and `.sv$`.
- **Fix.** Say "Truncated.plt could not be opened: the file is damaged or incomplete." Offer "Open the
  last good copy" when a `.bak` exists (finding 2's fix provides it). Mark a file that fails to parse
  in the list, and for a newer version say "This job was saved by a newer Plot."

### 5. P2. Sixty Sheets outgrow the tab strip

- **What I did.** Opened Big Hospital (B01 to B32, C01 to C15, E01 to E13) at 1440.
- **What happened.** The strip shows B01 to B22 and cuts off a half "B" at the edge, with no fade or
  arrow (`10`). The mouse wheel does not scroll it (Shift+wheel does); after clicking a tab, arrow keys
  go to the Sheet, and Ctrl+PgDn does nothing. The Sheets panel lists all 60 and is the only way to E13
  (`15`).
- **Reference.** Excel: tab-scroll arrows, Ctrl+PgUp/PgDn, and a right-click list of every sheet.
  Chrome shrinks tabs and shows a list button.
- **Fix.** Map vertical wheel to horizontal scroll on the strip, fade the cut edge and add a "▾ all
  Sheets" button at the end; bind Ctrl+PgUp/PgDn to the previous and next Sheet; keep the open tab
  scrolled into view.

### 6. P2. Keyboard only, you can move a Device but not pick or place one

- **What I did.** Tabbed through the Demo from the desk; pressed Enter and Space on the first stop;
  armed Camera with `/`, "camera", Enter, and tried Enter and a typed "10,10".
- **What happened.** The first twelve Tab stops are the Devices on the plan: buttons with no name
  (a screen reader hears "button" twelve times) and a faint focus ring (`60`). Enter and Space on one
  select nothing. An armed Block says "Click the plan to drop Camera · next C-1-12" and only a click
  drops it. Ctrl+F, a tag and Enter does pick the Device; arrows then nudge and Del deletes.
- **Reference.** Rayon and AutoCAD take coordinates on the command line; Figma selects the focused
  layer on Enter.
- **Fix.** Name each Device button by its tag ("C-1-01, Camera, Office 104"); Enter or Space selects
  it. While a Block is armed, Enter drops it at the centre of the view (or at a typed `x,y` in inches),
  then Loop moves the next drop one grid step right.

### 7. P2, regressed. A schedule row's right-click opens two menus

- **What I did.** Right-clicked a row in the Camera Schedule.
- **What happened.** Plot's menu (Show on plan, Delete Device…, Copy, Paste, Clear) opened on top of
  the grid's own menu, whose shortcuts "Shift+Z", "Ctrl+C", "Ctrl+V" and a "Delete" show at its right
  edge. Plot's menu also draws in a different face from the rest of the chrome (`77`, `77b`).
- **Fix.** Turn off jspreadsheet's context menu (`contextMenu: () => false`, or return an empty list)
  so only Plot's opens, and style it with the shared menu class.

### 8. P2. The Door Schedule still sees no door on the Demo, and opening a schedule edits the job

- **What I did.** Opened the Door Schedule on the Demo, then on Big Hospital.
- **What happened.** Big Hospital shows "2 doors · 123 not on a door", so grouping works. On the Demo,
  Isaiah's first look, CR-1-01 and DC-1-01 at Reception are about 5 ft apart and stay two rows with
  empty Door, Reader, Contact and REX; the card reads "5 not on a door". Type still cuts to "Card
  reader…" and "Door conta…" while Description has room. Opening the schedule also popped "Filled 12
  Locations from room names on the plan. Ctrl+Z takes them back" and wrote a step: looking at a
  table changed the job (`73`).
- **Fix.** Put the Demo's reader and contact at the same door (or widen the rule to the door leaf,
  about 4 ft). Size Type to its longest value. Fill Locations when a Device is placed or moved,
  not when a schedule opens.

### 9. P2. A renamed Project keeps its old name everywhere but the header

- **What I did.** Renamed "Demo Office" to "Demo Office West" in the Project panel, reloaded, and
  opened the Open list; separately, renamed the `.plt` in the file system while it was open.
- **What happened.** The file stays `Demo Office.plt`, the Projects page and Open list still show
  "Demo Office", and the title block's Project still prints "Demo Office" (`92`). The file renamed
  outside was written back under its old name on the next save, leaving two `.plt` files that
  disagree.
- **Reference.** Visio and Word: Save As renames the file; a file moved while open is reported on save.
- **Fix.** Show the Project name (from the file) in both lists with the file name under it. Offer
  "Also rename the file" on rename. When the open path no longer exists at save time, ask before
  writing a new file.

### 10. P2. At 1024 wide the schedule card loses its close button

- **What I did.** Opened the Door Schedule at 1440, then at 1024 × 768 with the Stencil open.
- **What happened.** The card's header clips: "Door Sch" runs under "Put on sheet", and the search,
  full-width and close buttons are pushed off the card; only the "…" shows (`74`).
- **Fix.** Let the header wrap its buttons into the "…" menu below about 760 px of card width, and
  keep the close button pinned at the right.

### 11. P3. Smaller things

- **20-page PDF.** "Place which page?" shows 20 thumbnails labelled "Page 1" to "Page 20" at about 150 px,
  too small to read "LEVEL 17"; no page labels or zoom. It placed page 17 in 0.4 s and offered
  3/32" = 1'-0" from the plan's own 1/8" note.
- **Over-long Project name.** Typing 95 characters and Enter: a toast says "max 80 characters" and
  the field then looks empty (it stays scrolled past the restored name) (`82`). Use `maxlength=80`.
- **Empty Project.** Every dock tool arms with no Sheet ("Set the first point"), and Ctrl+P does
  nothing, with no message (`03`).
- **History names** are generic: "Change Underlay display" twice (opacity, colour), "Delete the
  selection" (WAP-1-02), "Edit the title block" for a Sheet rename; old ids after a renumber
  ("Add Sheet B03" now names another Sheet). History is lost on reload.
- **Delete Sheet wording.** "B03 is left open" reads as "the Sheet stays open"; say "B03's number is
  not reused" (`23`).
- **Phone double-tap on a Device** opens its card and Viewport mode together (`58`).
- **Title block mode** gives the right panel a sideways scrollbar (`67`).
- **Text box** prompt still says "Set the first point" while you type (`71`).
- **Notes frame** lands over the building's east wall on the Demo (`70`).
- Still open from pass four: "B1" in Find and the card, Ctrl+D undoes as "Paste", Ctrl K "find",
  cut Stencil headers, routine toasts, and the Demo prints "Sheet B01" as its title.

---
## Edge cases

| Case | Result | Detail |
|---|---|---|
| Empty Project (no Sheets) | Pass, polish | "This Project has no Sheets yet · Add Sheet"; Issue disabled. Tools still arm; Ctrl+P silent (`03`). |
| 60 Sheets | Partly | Opens in 1.4 s; Sheets panel lists all; tab strip unreachable past B22 without Shift+wheel (`10`, `15`). Issue of 60 Sheets: 2.3 s, 60 pages, 1.4 MB. |
| 500 Devices on one Sheet | Fail (speed) | Correct, clean PDF (`86`), schedules open in 0.8 s and scroll at 60 fps (`91`); drag, zoom and undo are slow (finding 3). |
| Very long names | Pass, polish | 80-character Project and 77-character Sheet title end in an ellipsis in the header and panel, wrap in the title block, and the Issue dialog flags the spill (`80`). An 81st character is refused only after Enter (`82`). |
| 20-page PDF | Pass, polish | Page picker with 20 thumbnails in 1.1 s; page 17 placed with its scale offered. Thumbnails too small to tell floors apart. |
| Huge aerial (12000 × 8000) | Pass | Placed in Colour in 1.8 s; pan 60 fps; heap +44 MB; job file 5.3 MB, which every autosave re-sends. |
| Offline / server stopped | Fail | "Saving…" forever; no retry; reload loses the edit (`31`). |
| Corrupt `.plt` (4 kinds) | Partly | Refused without a crash; message names no file; no backup; listed as normal (`02`). |
| Two tabs on one job | Fail | Silent overwrite (`30`). |
| Rename, then reopen | Partly | Reopens with the new name; lists and file keep the old one (`92`). |
| Two `.plt` in one job folder | Pass | Both listed by file name and open separately. |
| Sheets add, delete, reorder (story 27) | Pass | Permanent numbers, gaps kept, next free number, Renumber by position, exact undo and redo. |
| Undo and redo across ten kinds of edit | Pass | Undo to "Opened" restored the file byte for byte (except the remembered delete choice, by design); redo restored the edited file exactly. |
| Keyboard only | Partly | Find, nudge, Del, Tab through title block, Alt+↑/↓ for Sheets work. Picking by Tab and placing a Block do not (`60`). |
| Phone on site | Pass | Swipe pans, card keeps the Device in view, long-press menu, Find over 500 tags, History and Redo in reach (`52`, `53`, `57`, `59`). Pinch is slow at 500 Devices. |

## What is already mint

- **Undo you can trust.** Ten mixed edits undone to "Opened" gave back the file on disk byte for byte;
  the History panel names each step and jumps (`28`, `90`).
- **Sheet numbers as a drawing register** (story 27): gaps stay, a new Sheet takes the next free number,
  reorder keeps ids, Renumber by position is one step and every Device follows its Sheet (`23`).
- **Paper and screen agree.** Viewport mode selects on drag and only looks on zoom; tags wait at Fit
  until they can be read; the Issue dialog lists title block spills with "Show me" (`64`–`69`).
- **Typing.** Notes at machine speed, a text box on one click, Tab that replaces a title block field.
- **The phone** as a read-first tool: pan past Devices, a card that keeps its Device in view, a clean
  long-press menu, Find across 500 tags (`52`, `53`, `57`).
- **Big inputs.** A 60-Sheet set issues in 2.3 s; a 20-page PDF offers a page and a scale; a 96-megapixel
  aerial places and pans smoothly; memory stays flat.
- **Printed Devices** at 500 on a Sheet are legible and separate on the PDF (`86`).

## Persona red flags

- **Isaiah at the desk.** Has the job open in yesterday's tab and today's; adds the second floor in
  one and loses it to the other (finding 1). Leaves the laptop, the Plot server stops, and an
  afternoon of work sits behind "Saving…" (finding 2).
- **Isaiah on a hospital job.** Selects a wing's 300 Devices to shift them and watches them crawl
  (finding 3); looks for E13 among 60 tabs (finding 5).
- **Isaiah on site.** Fine; the phone is the calmest part of the app.

## Files

- Screenshots in `docs/ui/critique-2026-09-28/fifth/`: landing and corrupt `01`–`03`; Big Hospital
  `10`, `12`, `15`; Sheets and History `20`, `22`, `23`, `28`, `90`; two tabs and offline `30`, `31`;
  20-page PDF and aerial `43`, `45-huge-aerial-b`; phone `52`, `53`, `56`–`59`; keyboard `60`, `62`;
  Viewport `64`–`66`; title block and Issue `67`, `69`; typing and drawing `70`–`72`; schedules
  `73`, `77`, `77b`, `91`; 1024 `74`, `75`; long names `80`, `82`; PDF `86`; rename `92`; Woodland `94`.
- Probe scripts, the generated jobs (`c5/make-jobs.ts`) and the test PDF and aerial are in the
  session scratchpad and not kept in the repo.
