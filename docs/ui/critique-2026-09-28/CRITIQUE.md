# Plot design critique — 2026-09-28

⚠️ DEGRADED: single-context (this ran as a subagent with no sub-agent tool, so Assessment A and
Assessment B ran one after the other in one context instead of as two isolated agents). The design
review was written before the detector ran.

**Target:** the running app on `main` at `2d7bbf3`, served by Vite on a throwaway jobs root. Driven
with Playwright (Chromium at `/opt/pw-browsers/chromium`) at 1440×900, 1024×768 and 390×844 (touch,
2x). Every screenshot named below is in this folder and was looked at.

**Walk:** landing → New Project → add Sheet B1 → place `prototype/assets/woodland-library.png` as the
Underlay → drag five Blocks onto the Viewport → click a Device → draw a Rectangle and a Line → select
them → open a split-button flyout → Layers, Notes, Schedules tabs → Camera and Patching schedules →
double-click the title block → File menu → Issue → resize to 1024 → phone: every bottom-bar stop and
a tap on a Device.

**Caveat on type.** The Linux VM has no Segoe UI, so `system-ui` fell back to DejaVu Sans. DejaVu is
wider and heavier than Segoe, so every screenshot reads a little chunkier than Isaiah's Windows
screen does. Nothing below depends on the font itself. Sizes, weights, spacing and layout are the
same on both.

---

## The short answer for Isaiah

He is right. The app looks like three different products stuck together. There is a clean,
restrained desk shell, which is DESIGN.md's "drafting station". A Rayon dock was dropped on top of it
without the frame being redesigned around it. And whole v1 surfaces were never restyled: the
schedule dock and the Issue dialog render as raw, unstyled browser HTML. On top of that, the drawing
itself looks like a coloring book. Devices are tiny blue glyphs with oversized bold tags that run
into each other, and the Underlay is solid black when the spec says 55% grey.

Rayon feels polished because it has **one** visual system, tight density, and a canvas that owns
the screen. Plot has two contracts that disagree: DESIGN.md says "zero interface on the paper, tools
in a top bar", and the 25 September amendment says "Rayon bottom dock". The code does half of each.
Until one contract wins, every local polish pass will keep looking amateur.

## The five worst problems

1. **The schedule dock and the Issue dialog are unstyled.** 16px default buttons, a native
   `Choose File` input, 40px form fields, radio buttons floating on the far side of their labels, and
   a panel that runs over both rails and the dock. (`19`, `20`, `23`)
2. **Clicking a placed Device drops a new one.** With Select armed, one click on a Camera added a
   Camera (14 → 15 Devices, Camera Schedule 7 → 8 rows, status "Dropped C-1-08"). This is a data bug,
   not a style bug, but it is the worst thing found. (`32`, measured in the walk)
3. **The frame fights itself.** The tool "dock" is a 70px graphite band across the full width. It
   cuts off the bottom of both rails, holds a white rounded pill with 27 look-alike icons, clips off
   the right edge at 1024, and wraps "Floor plan" onto two lines. (`08`, `24`)
4. **The drawing looks crude.** The Underlay is full-strength black and fights the Devices. Device
   glyphs are about 12px while their bold tags are larger than the glyph. Tags collide (CR-1-01 over
   D-1-01), and on the phone they overprint each other. (`06`, `30`)
5. **The phone drawers are broken.** Stencil shows two-letter stubs (`CA DO MO BU…`). Layers shows
   four bare icons in a column. Tools is a ragged icon grid with a greyed "Desk only" list. The
   Sheet uses about a third of the screen. (`31-*`, `30`)

---

## Design health score

| # | Heuristic | Score | Key issue |
|---|-----------|-------|-----------|
| 1 | Visibility of system status | 2 | Title block mode changes only the status word; the rail header says TITLE BLOCK while the body shows a Line's properties (`21`). "Saved" appears twice. |
| 2 | Match system / real world | 2 | Customer-facing builder copy: "Reserved · not authored in v1", "Excel cannot place or move a Device on the plan", "A door that homes to it does not". |
| 3 | User control and freedom | 2 | Esc does not close the schedule dock (`20`). Undo is there, but a click on a Device silently adds a Device. |
| 4 | Consistency and standards | 1 | Three button styles (v2 28px, v1 16px outline, native file input). Two dialog styles. The desk rail uses tabs; the phone uses bare icons. |
| 5 | Error prevention | 1 | Click-to-duplicate Devices. Trim and Text box both claim `T` (still open from the 18 Sep audit). Tools are armed with no Sheet open (`03`). |
| 6 | Recognition rather than recall | 2 | 27 icon-only dock buttons, 13 of them look-alike CAD verbs (Offset, Fillet, Chamfer, Array, Scale, Mirror) with no labels. |
| 7 | Flexibility and efficiency | 3 | Shortcut letters, split flyouts with `kbd` hints, Ctrl+S, and page tabs. |
| 8 | Aesthetic and minimalist design | 1 | 13 always-open layer rows, 108×102 Stencil tiles showing one Block per row, and duplicate labels ("C / C", "CR / CR · Doors"). |
| 9 | Error recovery | 2 | No error states were hit. The Issue dialog's disabled path was not reachable. |
| 10 | Help and documentation | 2 | Tooltips exist on every tool. There is no in-context hint for Viewport mode other than the blue pill on the paper. |
| **Total** | | **18/40** | **Poor.** A major overhaul of the chrome is required. The core flow works. |

The 18 September audit scored presence and geometry, and that is why it passed things that look
wrong. This score is about how the app looks and feels in use.

## Design specificity verdict

**LLM assessment.** Plot is category-generic in its chrome and specific only in its paper. The
Eastern DataComm title block, the Arch D sheet and the Device tags are the most authored things on
screen, and they belong to the drawing. The chrome around them could be any 2020s admin tool:
`system-ui` at mixed sizes, uppercase grey rail headers, a blue filled button, and grey hairlines.
Nothing about the frame says "drafting". Rayon's chrome is also generic in its parts. It reads as
crafted because it is **dense, consistent and quiet**, and it gives nearly the whole screen to the
canvas. Plot misses on all three counts.

**Deterministic scan.** `impeccable detect --json src index.html` returned 35 findings, all advisory
except one warning:
- 31 × `design-system-color`: literal colours outside DESIGN.md, mostly `#16324f` and `#1f4e79` in
  `src/document/print.ts` and `src/document/shapes.ts`, plus `#8aa8c4` in `src/styles/base.css:94`.
  That navy `#16324f` is the Device and Shape ink on the paper. It is a real, undocumented second
  blue, and it is why Devices read as "blue clip-art" next to the Plan Blue chrome.
- 2 × `design-system-font-size` (16px, 1px), 1 × `design-system-radius`.
- 1 × `overused-font` on Arial in `src/styles/title-block.css:75`. **False positive.** Arial is the
  accepted paper contract.

The detector found **none** of the five worst problems. It reads the stylesheet tokens, not the
rendered page. So it cannot see that `.schedule-dock-panel`, the schedule buttons, the file input
and the Issue dialog's fieldset have no v2 rules at all and fall back to browser defaults. It also
cannot see labels colliding on the paper.

**Visual overlays.** The detector was not injected into the page (no `live-server` run). No
user-visible overlay exists.

---

## Findings by area, worst area first

Each area's items are ranked worst first. The P tags follow the skill: P0 blocks the task, P1 causes
real confusion, P2 is an annoyance, and P3 is polish.

### 1. Dialogs and the schedule dock — worst

- **[P0] The schedule dock is unstyled v1 HTML.** Buttons are 16px browser-default outline buttons
  (`Put on sheet`, `Back to Sheets`, `Export .xlsx`, `Copy`, `Paste`). Import is a native grey
  `Choose File / No file chosen` control. Cells are 40px bordered inputs in 16px type, and the Tag
  column is solid Plan Blue pills. The panel starts at x=44 and runs *under* the left rail's tiles
  and *over* the dock, so the bottom tool row pokes out beneath it. (`19`, `20`)
  *Why:* a schedule is half the product ("the schedule and the drawing are one thing"). It looks like
  a debugging page. *Fix:* restyle `.schedule-dock-panel` to the v2 tokens: one 28px text-button row
  with `Export .xlsx` as the single filled button, Import as a text button that opens a real hidden
  input, and a 12px table with 28px rows, hairline grid, tabular numbers and sticky header. Dock it
  as a bottom sheet **between** the rails (left 248, right 288), above the tool band, with a
  6px-radius top and the Popover shadow. Esc and `Back to Sheets` close it. Model it on
  Rayon's table panel or on Excel's grid, not on a form.
- **[P0] The Issue dialog is unstyled.** The `Pages` fieldset has a browser-default legend. Its
  radios float 250px right of their 11px grey labels, so "Whole issued set" is not visibly tied to
  its radio. `Advanced` is a raw `<details>` triangle, and the body copy is 16px. (`23`)
  *Fix:* use the Create Project dialog's structure. Put radios on the left with 12px labels on the
  same line, add a 13px section label, turn Advanced into a text-button disclosure, and put the
  primary button last on the right with Cancel as a text button.
- **[P1] Dialogs disagree with each other.** Create Project has a grey 15px title (Ink Muted used as
  a value, which breaks DESIGN.md's Muted-Is-Never-A-Value rule), 11px labels, a filled `Create`
  and a 15px outline `Cancel` in a different size and font. The landing card behind it stays
  visible and half-covered, so it reads as a dialog on a dialog. (`02`)
  *Fix:* one dialog component. 15px/600 Ink title, 12px body, 11px labels, 28px controls, primary
  plus text-button pair, 16px padding. Hide the landing card when the dialog opens.
- **[P2] Builder notes shown to the customer.** "Reserved · not authored in v1" twice in the Device
  panel (`06`). "One row is one Device. Identity is the tag. Excel cannot place or move a Device on
  the plan." (`19`). "IP Devices only. The ACP has a row. A door that homes to it does not." (`20`).
  "Every action is written to the .plt as you work." (`22`).
  *Fix:* delete them. Hide rows that are not built yet. Replace dock sentences with a column header
  tooltip if they are needed at all.

### 2. Overall frame

- **[P0] Two layout contracts at once.** DESIGN.md says a 48px top tool bar and "zero interface on
  the paper". The spec's amendment says a Rayon bottom dock. The build ships a 70px full-width
  graphite band at y=802 holding a white rounded pill (`08`). The band runs under both rails, so
  the Stencil's bottom (`ACP` header) and the Layers list are cut off mid-row (`04`, `15`). The paper
  gets no extra room, because the band takes 70px of height that a floating dock would not.
  *Fix:* pick Rayon, and do it all the way. The rails run the full height down to the status strip.
  The dock is a floating 40px pill centred over the **desk only**, 12px above its bottom edge, with
  no band. The desk re-fits so the dock sits over graphite, not paper. Then update DESIGN.md's
  Layout section and delete the "top tool bar" language. Leaving both documents in force is why
  every builder produced a hybrid.
- **[P1] The paper is small and the graphite is huge.** At 1440×900 the sheet is 856×571 inside a
  904×758 desk, which is fine. But with 248 + 288px of rails, 44px title bar, 70px band and 28px
  status, only 47% of the window is drawing. Rayon gives the canvas about 80%.
  *Fix:* rails default to 232/264. The right rail is **contextual**: it opens only when something is
  selected or a panel is chosen, as Rayon does. The left rail collapses to a 44px strip once a
  Block has been dropped this session.
- **[P1] The frame breaks at 1024.** The dock overflows the right edge (Array and later are
  clipped), "Floor plan" wraps to two lines, and the right rail becomes an icon strip with no
  labels. (`24`) *Fix:* the dock must fit at 1024. Drop the text label from Floor plan, put the
  Modify verbs behind one split (see §3), and test 1024 as a shipped width.
- **[P2] Status is said twice and in two voices.** "Saved" in the title bar and again in the status
  strip. A dangling "—" in the status strip when there is no pointer position. The status strip is
  13px while the rails are 12px. *Fix:* the title bar owns save state. The status strip shows mode,
  tool, coordinates, scale and sheet, at 11px tabular. Hide the coordinate slot when it is empty.

### 3. Dock / tool bar

- **[P1] 27 icon-only buttons of equal weight.** Undo, Redo, Select, Lasso, four draw splits, Floor
  plan, Block, Notes, Marker, View, then Erase, Trim, Offset, Fillet, Chamfer, Rotate, Move, Copy,
  Scale, Mirror, Array, Group, Ungroup, Snap and zoom (`08`). Offset (`//`), Fillet and Chamfer
  (two nearly identical corner glyphs) and Array (a 2×2 grid) cannot be told apart at 16px.
  Rayon's dock shows about 10 tools, and edit verbs appear in the command bar *after* you select.
  *Fix:* the dock holds Select, Lasso, the four draw splits, Place (Floor plan / Block / Notes /
  Marker as one split), Modify (one split whose face is the last verb), Snap and Zoom. That is 11
  addresses. Modify verbs also appear as labelled buttons in the right rail when a Shape is
  selected. This still satisfies "no More menu", because a split lists one family.
- **[P1] The dock looks pasted on.** It is a white pill with an 8px radius and hairline border
  sitting in a graphite band, above a light status strip, below a white paper, and is one of
  three differently styled bars. *Fix:* match Rayon's dock. Either dark graphite (`#26292E`) with
  light glyphs, 40px tall, 10px radius, Popover shadow and no band, or a white dock over the desk.
  Pick one and use the same treatment for the command bar.
- **[P2] The armed treatment is used twice.** Select and Snap both wear the same wash-and-border box
  (`08`). The 18 Sep A-6 finding is still open. *Fix:* Snap is a toggle. Give it a filled dot or
  "On" text, not the armed-tool box.
- **[P2] "Floor plan" is the only text button**, with a chevron 6px lower than every other chevron
  (`08`). *Fix:* use an icon face like the other splits, and keep "Floor plan" in the tooltip and
  flyout.
- **[P2] Flyouts float free.** The Pen flyout opens 40px above the dock, left-aligned to nothing, over
  the graphite (`16`). *Fix:* anchor the flyout's left edge to the split's left edge, 6px above the
  dock, with a 4px caret-free gap. This is how Rayon's dock menus do it.
- **[P2] Tools are live with no Sheet open** (`03`). Select is armed and the whole dock is enabled
  on a Project with no Sheets. *Fix:* disable the dock, with a tooltip saying "Add a Sheet first".

### 4. Selection and handles

- **[P0] A click on a Device adds a Device.** Measured twice on desktop (Devices 14 → 15, Camera
  Schedule 7 → 8, status "Dropped C-1-08") and once by touch (C-1-04 became C-1-05, `31-phone-*` →
  `32`). A click with Select armed seems to be treated as a Stencil drop. Isaiah will get duplicate
  cameras and skipped tag numbers without noticing. This is a bug, so fix it directly.
- **[P1] A Shape's interior still does not select** (18 Sep A-2 still open). A click in the middle
  of the Rectangle selects nothing (`13`). A click on its 1px edge does (`14`). *Fix:* add a
  transparent fill hit target for closed Shapes.
- **[P1] The selection looks weak next to Rayon.** Handles are now 7×7 on screen, but they are
  white squares with a 1.5px blue ring on a navy shape, with no bounding-box line between them. The
  edge bars are 24×6 pills, and the rotate handle is a hollow circle on a stalk (`14`). Device
  handles are four squares crowding a 26px glyph and overlapping its tag (`11`). *Fix:* draw a 1px
  Plan Blue bounding box, make corners 8×8 filled white with a 1px blue border, drop the edge bars
  (Rayon has none), and move rotate to a corner hover zone or a small handle 16px out. For a Device,
  use only a bounding box plus one corner resize handle, placed outside the tag.
- **[P2] The right rail lies about selection.** With nothing selected, it shows an "Underlay" card
  under "Nothing selected" (`07`). In title block mode, the header says TITLE BLOCK and the body
  shows the last Line (`21`). *Fix:* the rail header is the selection's name. With nothing
  selected, show the Sheet's own properties.

### 5. The drawing on the paper (colour, contrast, legibility)

These are **not** title-block or paper-geometry changes. They cover how authored content and the
Underlay render, which DESIGN.md already specifies.

- **[P1] The Underlay is full strength.** DESIGN.md says Underlay Grey `#7B8290` at 55%. The render
  is black walls at full opacity (`05`), so the architect's plan shouts over Isaiah's Devices.
  *Fix:* draw the Underlay at the specified grey and 55%, as every CAD xref fade does. This single
  change will make the sheet look more professional than any chrome change.
- **[P1] Device tags are bigger than the Devices and they collide.** Tags are bold ~12px (on screen
  at 25%) next to ~12px glyphs. `CR-1-01` and `D-1-01` overprint (`06`). On the phone, `CR-1-01` is
  unreadable under `D-1-01` (`30`). *Fix:* regular weight at about 70% of the glyph height, placed
  by a leader-free offset that avoids neighbours (try right, then below, then left), with a white
  halo stroke so a tag stays readable over walls.
- **[P2] A second navy.** Devices and Shapes are `#16324f`, next to Plan Blue `#1F6CA8` for selection
  (detector: 31 hits). On printed paper, the Device ink should be Paper Ink `#111111`, or a single
  documented device colour. *Fix:* decide, then add it to DESIGN.md.
- **[P2] The Viewport pill sits on the paper.** A blue "Viewport · Esc leaves" pill is pinned to the
  sheet's top-left (`05`). That is the v1 HUD-on-paper pattern that DESIGN.md forbids. *Fix:* show
  the mode in the status strip and the command bar, and change the Viewport frame colour. Keep the
  paper clean.

### 6. Rails

- **[P1] Stencil tiles are oversized and repeat themselves.** Tiles are 108×102 with a 40px glyph
  cropped at the top (the camera's ring is cut off, `09`), a bold short name, then the same short
  name again ("C / C", "MD / MD", "CR / CR · Doors"). Categories with one Block leave half the row
  empty. Nine categories need about four screen-heights of scrolling. *Fix:* a 3-up grid of 72×72
  tiles with a 32px glyph (uncropped) and one 11px name, or a Visio-style 32px list row (glyph,
  name, series). Collapse categories you are not using. Keep the IP badge on the header.
- **[P1] Layers are always open and 40px each.** Thirteen rows with an eye and a lock push the
  Notes and Schedules tabs' content far down. With something selected, the Layers list starts at
  y=345 (`15`). *Fix:* 28px rows, and move the Layers / Notes / Schedules tabs to the top of the
  rail, with Properties as the first tab, as Rayon does.
- **[P2] Tab underlines do not match tab widths.** "Schedules" has an underline wider than its word
  and offset right (`17`). *Fix:* underline the text width, or make equal-width tabs with a full-cell
  underline.
- **[P2] Rail headers shout.** `STENCIL`, `SHEET`, `VIEWPORT` and `TITLE BLOCK` are 13px bold
  uppercase letter-spaced grey. That is louder than the content and it changes with the mode. *Fix:*
  11px Label, and name the selection, not the mode.

### 7. Empty states

- **[P2] The empty-sheet card sits on the paper** (`04`). A white floating card with a shadow, on
  white paper, breaks the "paper is never covered" rule and looks like a modal. *Fix:* draw a dashed
  drop target inside the Viewport frame with one line of 12px text and the `Place floor plan`
  button. The dashed frame disappears on drop.
- **[P2] The landing card is a dialog with nothing behind it** (`01`). A 32px bold "Plot", a tagline
  that uses file jargon ("One .plt in the job folder"), a 16px bold primary and a 12px link-blue
  "Open…". *Fix:* a proper start screen, left-aligned: logo mark, "Recent jobs" list, and New
  Project / Open buttons at the same size. Rayon's file browser is the model.
- **[P3] "No Sheets yet" sits in the tab strip** (`03`) as grey text beside a lone `+`. *Fix:* the
  empty desk card is enough. Show just the `+` in the strip.

### 8. Type

- **[P1] Too many sizes, and 16px defaults leak in.** Measured or observed: 32px (landing title),
  16px (schedule buttons, Issue body, schedule cells, default dialogs), 15px (dialog title, Cancel),
  13px (rail headers, status strip, project name), 12px (rail body), 11px (tile labels, dialog
  labels). DESIGN.md allows four sizes and says nothing is bigger than 15px. *Fix:* one CSS reset
  that sets `button, input, select, textarea { font: inherit }` and a 12px body on `.app`. Then
  purge every 16px.
- **[P2] Bold is overused.** The project name, tile names, tags on the paper, rail headers, the
  active tab and dialog titles are all 600 or 700. When everything is bold, nothing is.
  *Fix:* keep 600 for the project name, the dialog title and the active tab. Everything else is 400.
- **[P3] The project name truncates while there is room.** "Woodland Park Public ..." is cut at
  199px while 900px of the title bar is empty (`10`). *Fix:* let it grow to 320px before the tabs.

### 9. Colour

- **[P2] Plan Blue does more than three jobs.** It is on the Issue button, Place floor plan, Put on
  sheet, the Tag cell pills, "Calibrate Drawing Scale", Delete/Group/Ungroup links, the Viewport
  frame and pill, Snap, the active tab and the Select tool (`05`, `15`, `19`). *Fix:* audit per
  DESIGN.md's Three-Job Rule. Rail actions become Ink text buttons with an icon, and schedule tags
  become Ink text.
- **[P3] The graphite band and the status strip clash.** The graphite `#35393F` band meets a
  `#F7F8FA` status strip with no rule, under a white pill. *Fix:* removing the band (§2) removes
  this.

### 10. Spacing

- **[P2] No consistent rhythm.** Rails pad 12px, the rail's "Nothing selected" text sits 8px from
  the edge, the dialog pads 16px, the schedule dock 12px, the dock pill has 18px of vertical space,
  and Stencil tiles have 8px gutters with an 8px internal pad. *Fix:* a 4px grid with named steps
  (8 inside a control, 12 in a panel, 16 in a dialog), and every text block starting on the same
  12px left line in a rail.

### 11. Motion

- **[P3] It is mostly absent, which is fine.** Drawers and flyouts appear instantly. Rayon uses a
  120–160ms fade and slide on menus and panels, and that is a large part of why it feels smooth.
  *Fix:* 120ms opacity plus 4px translate on popovers and drawers, instant under
  `prefers-reduced-motion`. Nothing else should move.

### 12. Phone (390×844)

- **[P0] The Stencil drawer shows two-letter stubs.** `CA DO MO BU AC IN SW WA FU` are stacked in a
  single centred column under a lone cube icon. These are the desk's collapsed-rail labels,
  rendered as the drawer. (`31-phone-2-stencil`) *Fix:* render the real Stencil list in the drawer.
- **[P0] The Layers drawer is four bare icons** (select, layers, notes, table) in a column
  (`31-phone-4-layers`). This is also the collapsed rail strip shown as content. *Fix:* the drawer
  shows the Properties / Layers / Notes / Schedules tabs with their lists.
- **[P1] The Tools drawer is a ragged icon grid** (`31-phone-3-tools`). Rows of 2, 6, 6 and 1 icons,
  a wrapped "Floor plan" label, a duplicate image icon, a Snap toggle and zoom stepper floating
  right-aligned, and a "DESK ONLY" list of greyed items. For a read-first site user this drawer
  should be tiny. *Fix:* Select, Pan, Measure, Text note, Markup cloud, and zoom. Hide desk-only
  tools rather than listing them disabled.
- **[P1] The Sheet uses a third of the screen.** It opens at 11% with 500px of graphite above it
  (`30`). *Fix:* on the phone, fit the sheet to width and anchor it to the top. Better still, open
  in landscape-aware "Fit plan" so the Viewport fills the screen, which is what Isaiah checks on
  site.
- **[P2] The top bar has a boxed `B1 ▾` chooser flush to the top edge** with a 1px border and no top
  margin, and the save state is only a green dot. *Fix:* a 44px bar with the chooser as a text
  button, and a word ("Saved") beside the dot, per the colour-is-never-the-only-signal rule.
- Positive: the 56px bottom bar with five labelled stops, each 78×56, meets the 44pt target.

---

## What is working

- **The paper itself.** The Arch D sheet, the rotated Eastern DataComm title block, and the real
  cast shadow on graphite are the one part of the screen that looks professional. Keep them.
- **Page tabs and the File menu.** The `B | B1 | D | PS1 | +` strip reads like AutoCAD or Visio
  layouts. The File popover is compact, with icons, `kbd` shortcuts and clear groups (`22`). That
  File menu is the quality bar the rest of the chrome should hit.
- **Split-button flyouts** list one family each with shortcut letters (`16`), so twelve draw tools
  take four addresses with no `More` menu.

## Persona red flags

**Isaiah at the desk (project persona: owner-drafter, Visio mental model, a few days a month).**
He drags a camera and gets C-1-01. He clicks it to check it and gets a second camera (C-1-02),
which he doesn't notice. He opens the Camera Schedule to check, and a 1995-looking form appears
over his Stencil with a "Choose File" button. He cannot tell Fillet from Chamfer in the dock. He
double-clicks the title block and nothing visible happens.

**Isaiah on site (project persona: iPhone, sun, one hand, read-first).** The sheet is a postcard in
the middle of a grey screen. The camera tag he needs is printed on top of the door tag. He taps
Stencil and sees "CA DO MO". He taps Layers and sees four unlabelled icons.

**Alex (power user).** Shortcut letters exist, but `T` is claimed by both Text box and Trim. Esc
does not close the schedule dock. 27 dock targets slow down scanning.

**Sam (accessibility).** Radios in the Issue dialog are 250px from their labels. Save state on the
phone is a colour-only green dot. Muted grey dialog titles are used as values.

## Minor observations

- The "Scale None" status slot is grey and disabled, with a click-to-calibrate tooltip (18 Sep A-10).
- Horizontal and vertical desk scrollbars stay painted at rest in some captures (`06`, `07`).
- The Patching Sheet's page has a single rounded top-left corner and an 18px bold navy heading,
  which looks like a web card rather than a drawing sheet (`20`).
- The phone Sheets drawer lists Section B only, while the Project also
  has D / PS1 (`31-phone-1-sheets`). Worth checking.
- The rail's "Calibrate Drawing Scale" is a blue link with a ruler icon, while the dock's Underlay
  flyout has the same verb. Two addresses for one verb.

## Questions to consider

- What would it look like if the right rail only existed when something was selected?
- If the dock held eleven tools instead of twenty-seven, which six Modify verbs would Isaiah miss?
- Should the schedule be a real sheet-like grid (like Excel, which he already knows) rather than a
  form of inputs?

## Recommended order of work

1. **Fix the click-duplicates-Device bug** (bug, not design).
2. **`/impeccable shape` on the frame.** Retire DESIGN.md's top-bar layout, adopt the Rayon floating
   dock over the desk, give rails full height, and make the right rail contextual. Update DESIGN.md
   in the same change.
3. **`/impeccable polish` on the schedule dock and the Issue dialog**, with one dialog component and
   one button set, and no browser defaults anywhere.
4. **`/impeccable adapt` on the phone drawers** (Stencil, Layers, Tools) and the phone camera fit.
5. **`/impeccable typeset` + `/impeccable colorize` (quieter)**: four sizes, bold only where it
   earns it, Plan Blue down to three jobs, Underlay at 55% grey, Device tags that avoid each other.
6. **`/impeccable distill` on the Stencil and Layers**: smaller tiles, no duplicated labels, 28px
   layer rows.
7. **`/impeccable polish`** last, then re-run this critique.

## Questions for Isaiah

1. ❓ Should Plot copy Rayon's layout all the way (floating tool dock over the drawing, side panels
   running full height, properties panel only when something is picked), and drop the old top-bar
   plan? ➡️ Yes. Half of each is what looks wrong now.
2. ❓ Should the fix start with the pages that look broken (schedules, Issue, phone drawers), or
   with the overall layout? ➡️ Start with the broken pages. They are small, and they are the ugliest
   thing on screen.
3. ❓ Can the six rarely used edit tools (Offset, Fillet, Chamfer, Scale, Mirror, Array) move into
   one "Modify" button that shows the last one you used? ➡️ Yes. The bar gets calmer, and nothing
   gets harder to find.

---

## Method notes

- Drivers were throwaway scripts in the session scratchpad and are not committed. The server was
  Vite on port 5431 with `PLOT_JOBS_ROOT` pointed at a scratch folder. No OneDrive path was touched.
- `impeccable context` ran through `sh` (the launcher is not marked executable in the repo).
- `impeccable critique-storage` persistence and the in-page overlay were skipped. The deliverable
  is this file.
- No app code was changed.
