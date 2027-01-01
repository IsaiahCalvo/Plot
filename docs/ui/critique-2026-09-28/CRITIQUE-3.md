⚠️ DEGRADED: single-context (subagent with no sub-agent tool, so the design review and the hands-on walk
ran one after the other in one context). The detector was not rerun; CRITIQUE-2 has its last output.

# Plot design critique, third pass — 2026-09-28

**Target:** branch `claude/gallant-brahmagupta-12ilw6` at `2b7be6f`. Two builds were driven with
Playwright (Chromium at `/opt/pw-browsers/chromium`):

- the dev app on port 5552, `PLOT_JOBS_ROOT` pointed at a throwaway copy of the scratch jobs folder
  (Woodland Park Public Library, uncalibrated, 13 Devices);
- the demo build (`npm run demo:build`, served from `dist-demo`) on port 5553: "Demo Office", Sheet
  B1 on a faded floor plan and **Sheet B2, a site plan on a colour aerial photo**.

Sizes: 1440×900 and 1024×768 desk, 390×844 phone with touch at 2x. Both sets were issued and the PDFs
read with PyMuPDF. Every screenshot named below is in `third/` and was looked at.

**Skipped on purpose (with the other builder right now):** text box type spilling at Fit; casing for
walls, zones and symbols on colour underlays; Sheet rename and numbering (the `PS1` in Section D);
the Schedule grid's Tab wrap, Type picker, paste undo, Door rows, row numbers and location guess (so
the printed "Location: B1" is not listed); the calibrated-underlay outline.

**Scoring:** same as `CRITIQUE.md` (18/40) and `CRITIQUE-2.md` (28/40): Nielsen's ten heuristics, 0 to
4 each, for how the app looks, feels and works in Isaiah's hands.

---

## The short answer for Isaiah

The app works now. The big traps from last time are gone: the Patching Schedule only adds a Sheet
when you press "Put on Sheets", and it says so; `M` is Move; a square room stays square; a tile click
arms Loop and shows the next tag; on the phone, tapping a tag opens the Device card, and Find zooms to
it.

What is left is mostly about the Devices themselves: they are the smallest thing on the drawing.
On the issued PDF, tags print at 6 pt and the symbols are about 3/16 inch. The architect's room
names print bigger. The symbol size also depends on the plan's scale, so on the site plan every
Device is smaller again: 3 pixels at Fit. When you select one, the handles cover it.

## The five worst problems now

1. **Devices and tags print too small.** Tags print at 6.0 pt on every page, below the 3/32 inch
   (6.75 pt) lowest size drafting standards allow. Symbols are about 0.16 inch on B1 and 0.11 inch on
   B2. The grey room names on the underlay print larger than the tags. (`52-pdf-page1`, `58`, `53`)
2. **A Device's size follows the plan's scale, not the paper.** The same Camera is 18.6 px at 100%
   on B1 and 11.0 px on the B2 site plan. At Fit, B2's Devices are 3.5 px specks. (`02`, `55`, `56`)
3. **Selecting a small Device hides it.** Four 8 px handles cover a 3 to 8 px symbol and its tag, on
   the desk at Fit and on the phone at any zoom. While dragging, the handles stay at the old spot.
   (`90`, `91`, `61`, `64`)
4. **The phone still crops the Sheet and leaves grey bands.** Fit is wider than the screen, so tags
   are cut at both edges, and the Sheets drawer stays open over 60% of the plan after you pick a
   Sheet. (`60`, `65`, `66`, `67`)
5. **"Drawing Scale None" prints in the title block**, and the demo prints scales like
   1" = 5'-1 7/8" next to the architect's own "SCALE: 1/4" = 1'-0"". (`84`, `52-pdf-page1`, `01`)

---
## Design health score

| # | Heuristic | 1st | 2nd | Now | Key issue |
|---|-----------|-----|-----|-----|-----------|
| 1 | Visibility of system status | 2 | 3 | 3 | Mode bars now say "Editing Title block · Done" and "Editing Viewport · Done" with a blue frame (`70`, `71`); Loop says "next MD-1-04" (`39`); "Added Sheet PS1… Go to PS1" (`80`). Held back: a selected small Device is hidden by its own handles (`90`). |
| 2 | Match system / real world | 2 | 3 | 3 | Feet-and-inch readouts, AutoCAD prompts, "Undo Move Devices". But the title block prints "Drawing Scale None" (drafting says NTS), and tags print at 6 pt, below drafting minimums. |
| 3 | User control and freedom | 2 | 3 | 3 | Esc, Done, named undo, Once/Loop, and schedules no longer add Sheets on their own. The phone Sheets drawer stays open after a pick. |
| 4 | Consistency and standards | 1 | 3 | 3 | One chrome family throughout. A Device's printed size changes from Sheet to Sheet with the plan's scale (`55`). |
| 5 | Error prevention | 1 | 2 | 3 | Click-to-copy, `M`-is-Marker and the snap skew are gone (`95`). New small trap: after picking a Patching row, a command letter types into the cell (`94`). |
| 6 | Recognition rather than recall | 2 | 3 | 3 | Type-anywhere list shows each match with its key (`40`); dock menus and tooltips name keys. Stencil and Libraries still split furniture. |
| 7 | Flexibility and efficiency | 3 | 3 | 4 | Loop placing with the next tag, Renumber, Find (Ctrl+F and on the phone), `M` + Enter for Move, right-click menu with keys (`36`). Rayon-grade. |
| 8 | Aesthetic and minimalist design | 1 | 3 | 3 | Quiet and even. The phone view still has grey bands and cut tags; the Patching page prints a small table in one corner of a 36-inch sheet (`83`). |
| 9 | Error recovery | 2 | 3 | 3 | Named undo, inline dialog errors, toasts with an action. Nothing new broke here. |
| 10 | Help and documentation | 2 | 2 | 2 | Still no shortcut sheet: `?`, `Alt Q` and `F1` do nothing, and Ctrl+K "help" or "short" gives "No action by that name" (`22`, `23`). |
| **Total** | | **18/40** | **28/40** | **30/40** | **Good.** The chrome is finished; the remaining work is on the paper, meaning Device and tag size, and on the phone. |

## Design specificity verdict

This does not look like a generic app. The desk is a close copy of Rayon (floating two-row dock,
command line in the dock slot, 12 px Geist, a properties panel with Selection / Modify / Properties /
Network) and the parts that are Plot's own are the strongest: the Eastern DataComm title block, the
Network block in the Selection panel, the Device card on the phone, and the colour aerial site plan,
which prints clean (`52-pdf-page2`). The weak spot is the one Isaiah will hand to a GC: the issued
sheet, where the Devices are the quietest thing on the page.

---
## Findings, worst first

P0 blocks the task, P1 causes real confusion or a bad deliverable, P2 is an annoyance, P3 is polish.
No P0 was found.

### 1. P1. Devices and tags print smaller than drafting standards allow

- **What I did.** Issued the demo set (two Sheets) and the Woodland set, then read every text span
  in the PDFs with PyMuPDF and cropped the Devices at 150 dpi.
- **What happened.** Every Device tag prints at **6.0 pt** (1/12 inch) on every Sheet. The Camera
  symbol is about 0.16 inch across on B1 and 0.11 inch on B2. At page view the Devices read as dots;
  the underlay's grey room names ("OFFICE 104", "CONFERENCE 110") are the largest type in the plan.
  (`52-pdf-page1`, `58-pdf-b1-device-crop`, `53-pdf-b2-door-cluster`)
- **Reference.** The US National CAD Standard sets 3/32 inch (6.75 pt) as the smallest plotted text,
  and 1/8 inch (9 pt) is the usual size for tags on a low-voltage set. On a shop drawing the Devices are the content, so they should be the darkest and
  clearest thing on the sheet.
- **Fix.** Print tags at 8 pt minimum (`print-tag-font.ts`, `tagSizePt` in `print-devices.ts`), and
  give Blocks a default printed size of 1/4 inch. Keep the screen tag rule (`--tag-px`) matched to it
  so screen and paper agree.

### 2. P1. A Device's size follows the plan's scale, so site plans get specks

- **What I did.** Opened B1 and B2 in the demo, pressed Ctrl+1 on each, and measured the same
  Camera Block with `getBoundingClientRect`.
- **What happened.** On B1 a Camera is **18.6 px** at 100%. On B2, the site plan, it is **11.0 px**,
  40% smaller, because Block width is stored in plan inches inside the Viewport. At Fit on B2 every
  Device is **3.5 px** and only its tag shows (`02`). On the phone B2 Devices are 2 px (`66`).
- **Reference.** AutoCAD annotative Blocks and Bluebeam markups keep a fixed paper size whatever the
  viewport scale; only their position is in model units. Rayon's furniture is real size because it
  is furniture, not a symbol.
- **Fix.** Store the Device's position in plan units but its symbol size in paper inches. A camera
  is the same 1/4 inch on every Sheet; "Resize this Block…" still overrides it per Block.

### 3. P1. Selecting a small Device hides it under its own handles

- **What I did.** On B2 at Fit, clicked C-1-09; dragged C-1-11. On the phone, tapped the C-1-02 tag
  and used Find for CR-1-02.
- **What happened.** Four 8 px white-and-blue handle squares sit on the corners of a 3 to 8 px box,
  so they cover the symbol and the first letters of the tag: "C-1-0" in blue under a knot of squares
  (`90`, `61`, `64`). During the drag the preview moves but the handles stay at the start point
  (`91`).
- **Reference.** Rayon, Figma and Visio give the selection frame a minimum size so handles sit
  outside a small object, and the frame moves with the object during a drag.
- **Fix.** Give the Device frame a 20 px minimum on screen (24 px on touch). Below that, drop the
  resize handles and show a 2 px blue ring plus the blue tag; W,H in the panel still resizes. Move the
  frame with the drag preview.

### 4. P1 (phone). Fit crops the Sheet, and the Sheets drawer does not close

- **What I did.** Opened the demo at 390×844 touch, then opened Sheets, picked B2 and tapped a tag.
- **What happened.** B1 opens wider than the screen: WAP-1-03 and WAP-1-02 are cut at the left and
  right edges, and there are still ~120 px grey bands above and below (`60`). After picking B2 the
  drawer stays up over 60% of the plan (`66`); the first tap only dismisses it, and the plan then
  jumps down about 150 px and loses the building's left side (`67`).
- **Reference.** iOS Files, Bluebeam Revu for iPad and Rayon's page picker close on choice, and a
  PDF viewer fits the whole page on open.
- **Fix.** Fit the Viewport frame (the plan, not the full Arch D sheet) into the space between the
  Sheet pill and the bottom bar, whole, with no crop. Close the Sheets drawer when a Sheet is picked
  and keep the camera still when any drawer closes.

### 5. P2. The title block prints "Drawing Scale None", and the demo prints odd scales

- **What I did.** Issued the uncalibrated Woodland job with the Patching Schedule put on Sheets, and
  issued the demo, which is calibrated.
- **What happened.** Woodland's B1 and its Patching Sheet both print **"Drawing Scale None"**
  (`84-wood-pdf-titleblock`, `83-wood-pdf-page2`). The demo prints **1" = 5'-1 7/8"** on B1 and
  **1" = 9'-2 3/8"** on B2 (`52`); B1's underlay prints its own "SCALE: 1/4" = 1'-0"" a few inches
  away, so the same page gives two scales that disagree.
- **Reference.** Drawing sets say "NTS" (not to scale) for an unscaled plan and "As noted" or leave
  the box blank on a schedule sheet. Scales are standard fractions (1/8" = 1'-0").
- **Fix.** Print "NTS" when a Sheet has no calibration and leave Drawing Scale blank on a Schedule
  Sheet. In `scripts/demo/make-demo-job.ts`, calibrate B1 so it lands on 1/8" = 1'-0" (take the
  snap-to-standard offer), since the demo is Isaiah's first look.

### 6. P2. No shortcut sheet and no help

- **What I did.** Pressed `?`, `Alt Q` and `F1`; searched Ctrl+K for "short" and "help"; opened the
  menu.
- **What happened.** Nothing opens; Ctrl+K says "No action by that name" (`22`, `23`). The menu has
  Rename, Save, Add a Sheet, New Project, Open another PLT and About, but no Help (`17`). Nothing says
  that double-click enters Title block or Viewport mode, or that `W` needs Enter.
- **Reference.** Rayon has "Keyboard shortcuts `Alt Q`" at the bottom of the rail, a two-column
  sheet grouped like the dock.
- **Fix.** Add a Keyboard shortcuts button at the bottom of the left rail, on `Alt Q` and `?`, and as
  a Ctrl+K action. Group it the way the dock is grouped; add the two double-click modes and "type a
  command, then Enter".

### 7. P2. Opening a left panel hides the title block, and it stays hidden

- **What I did.** At Fit, opened Sheets, Stencil and Libraries in turn; then resized to 1024 and
  closed the Stencil.
- **What happened.** The paper shifts right about 130 px and keeps its zoom, so the title block goes
  under the right panel (`12`, `14`). Libraries is 520 px wide and pushes it further (`72`). At 1024,
  after the panel closes the sheet does not come back to Fit: the left edge and the whole title block
  stay off screen (`74`).
- **Reference.** Rayon's panels open instantly and the canvas simply gets narrower; what Isaiah was
  looking at does not slide under the other panel.
- **Fix.** If the view was at Fit when a panel opens or closes, re-fit to the new canvas. Otherwise
  keep the plan point at the canvas centre fixed.

### 8. P2. Arrows and callouts draw over Device tags

- **What I did.** Zoomed into the B2 entrance, where a callout points at a card reader and a door
  contact.
- **What happened.** The callout's arrowhead covers the CR-1-03 tag, which reads "CR-1-0", and cuts
  into DC-1-02 (`05`, `56`); on the phone both are unreadable (`66`).
- **Reference.** In AutoCAD and Bluebeam, device tags sit on a top annotation layer; arrows stop at
  the symbol.
- **Fix.** Draw Device tags above Shapes and callouts, and let the tag layout treat arrowheads as
  things to avoid, as it already avoids other tags.

### 9. P2. The Patching page uses one corner of the sheet

- **What I did.** Put the Patching Schedule on Sheets and issued.
- **What happened.** Fourteen rows at 9 pt fill the top 16% of a 36-inch sheet; 9 of 11 columns are
  empty and still print as a grid (`83-wood-pdf-page2`, `85`). The installer gets a tiny table and
  an empty page.
- **Reference.** Excel prints the used range. A schedule sheet in a CAD set is laid out to be read
  on a ladder.
- **Fix.** Grow row height and type (up to about 14 pt) until the table fills about half the sheet
  height, so blank cells are big enough to write in on site. If Isaiah never fills them by hand, also
  drop columns that are empty for every row.

### 10. P2. Picking a Patching row, then typing a command, writes into the cell

- **What I did.** Clicked a cell in the open Patching Schedule (its footer says "Pick a row to find
  its Device on the plan"), saw C-1-09 selected on the plan, then pressed `M` and Enter to move it.
- **What happened.** "m" was written into C-1-09's Switch port and Enter moved down a row (`94`).
  The Selection panel then showed "Port: m". Plan handles and the grid cursor were both showing, so
  nothing said which one had the keyboard.
- **Reference.** Excel types into the cell, which is right for a grid. The trouble is that Plot shows
  two live selections at once, and a CAD user's hands go to `M` when a Device is selected.
- **Fix.** While a grid cell has focus, draw the plan selection grey without handles, as a "found
  here" marker. A click on the plan gives the keyboard back to the plan. Pressing Esc in the grid
  should give it back too.

### 11. P3. Small things

- **`W` tooltip.** The Wall tooltip says "W", but `W` alone opens the command line and waits for
  Enter (`40`). Rayon's Command-line mode does the same, but its tooltips then show `W` as a typed
  command. Show "W ↵" in tooltips and dock menus.
- **Stencil height.** Five of six Block categories hold one tile, and each takes a full row, so eight
  Blocks need 800 px (`14`). Flow single tiles side by side under small category labels.
- **Libraries search.** Switching to Libraries leaves the cursor on the canvas, so typing "door"
  opens the command line (`72`). Put the cursor in the Libraries search box.
- **Ctrl+1** zooms around the sheet centre, so the thing under the pointer leaves the screen. Ctrl+
  wheel anchors correctly (measured: C-1-09 moved 0.6 px). Zoom to 100% around the pointer when it
  is over the canvas.
- **Right-panel name** truncates to "Woodland Park Pu…" in the header and "Woodland Park Public Lil"
  in the Name field. Let the field scroll to the end on focus and give the header a tooltip.
- **Context menu icons.** Only "Zoom to selection" and "Renumber…" carry icons (`36`). All or none.
- **Console.** Each load logs one 404 from a missing resource. Find it and remove the request.

---
## The second critique's five worst, re-checked

| CRITIQUE-2 finding | Now | What the walk showed |
|---|---|---|
| Opening the Patching Schedule adds a Sheet | **Fixed** | Opening it changes nothing (Sheets stayed `B1`). "Put on Sheets" adds PS1 and says so, with "Go to PS1" (`21`, `80`). |
| Snap pulls a room out of square | **Fixed** | A five-click Wall room next to Devices and plan lines closed square (`95`, `37`). |
| `M` is Marker; Move has no key | **Fixed** | `M` lists Move, Mirror, Marker, Measure, Cloud; Enter arms Move and the bar asks for a "start point". |
| Tags cross walls and shuffle | **Partly** | Tags carry a halo on screen and in print and leaders keep them apart; arrows still cover them (finding 8). |
| Phone plan small and hard to hit | **Partly** | Tags are now the tap target, and a tap opens the Device card (`61`). The Sheet is cropped, and the symbols are 2 to 8 px (findings 3 and 4). |

## What is already mint

- **The colour site plan prints clean.** The aerial prints in full colour behind white-haloed tags
  and dashed runs, and the title block and revision table sit crisp beside it (`52-pdf-page2`, `53`).
- **Loop placing.** Click the Motion tile, then click, click, click: MD-1-01, 02, 03, with "Click the
  plan to drop Motion · next MD-1-04" and Once/Loop above the dock (`32`, `39`).
- **Drag from the Stencil.** The dropped Camera lands selected, tagged C-1-13, with Tag, Block,
  Layer, Description, X,Y, W,H and a Network block that links to the Patching Schedule (`31`).
- **Type-anywhere commands** in the dock slot, with keys beside each match, exactly as Rayon does
  it (`40`).
- **Right-click menu** with keys, Select similar, Hide/Lock its Layer, Move to Layer, Zoom to
  selection, Resize this Block and Renumber (`36`).
- **Mode bars.** Title block and Viewport mode each get a blue frame, a corner pill and an
  "Editing … Done" bar, so there is no guessing which mode you are in (`70`, `71`).
- **Ctrl+wheel zoom** holds the point under the cursor to within a pixel; plain wheel scrolls, as in
  Rayon; "Undo Move Devices" names the step.
- **Layers** show eye, lock and "…" on hover on the desk and always on the phone (`68`).
- **Phone Device card.** Tapping a tag opens a bottom card with the tag, Block, Sheet, Description,
  Location and the network facts in large type; Find zooms to the Device and says so (`61`, `64`).
- **Patching grid.** Sticky header, row numbers, sort arrows, Update Sheets, Import and Export, and
  a plain-English footer on how to use it (`21`).
- **Landing page** is one quiet table of Projects with Open… and New Project (`10`).

## Files

- Screenshots: `docs/ui/critique-2026-09-28/third/` (desk `01`–`40`, PDF `52`–`58` and `83`–`85`,
  phone `60`–`68`, modes and 1024 `70`–`74`, selection `90`–`96`).
- Issued PDFs were read from the scratchpad and not kept in the repo.
