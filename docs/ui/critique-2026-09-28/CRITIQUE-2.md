⚠️ DEGRADED: single-context (this ran as a subagent with no sub-agent tool, so Assessment A and
Assessment B ran one after the other in one context. The design review was written before the
detector ran.)

# Plot design critique, second pass — 2026-09-28

**Target:** the running app on `claude/gallant-brahmagupta-12ilw6` at `eea0ef9`, served by Vite on
port 5481 with `PLOT_JOBS_ROOT` pointed at a throwaway copy of the scratch jobs folder. Driven with
Playwright (Chromium at `/opt/pw-browsers/chromium`) at 1440×900, 1024×768 and 390×844 (touch, 2x).
Every screenshot named below is in `second/` and was looked at. Rayon comparisons use
`docs/research/rayon-live-study.md` and `docs/research/rayon-live-shots/`.

**Walk:** landing → open the Woodland Park job → Stencil → drag Camera, Card reader and Door close
together → click a placed Device → zoom in → draw a 4-Wall room → place a Door with the Opening tool →
Dimension along the bottom wall → select a Wall → right-click menu → Rectangle → try Move with `M`
and a typed distance → Offset → Stencil Libraries → search "door" → drag "Door, left" onto the plan →
Layers, Notes, Sheets, Schedules → Camera Schedule (typed junk into a cell) → Esc → Patching
Schedule → Ctrl+K "sched" → File menu → Issue → read the PDF → title block mode → Viewport mode →
window-select drag → dock group menu → tooltip → New Project with an empty name and a bad name →
Rename then reopen → Undo a Wall → 1024 → phone: every bottom-bar stop, tap a Device, Properties.

**Caveat on type.** Geist now ships as a web font, so, unlike the first pass, the type in these
screenshots is what Isaiah sees on Windows.

**Same scoring as the first critique** (`CRITIQUE.md`, 18/40): Nielsen's ten heuristics, 0 to 4
each, for how the app looks and feels in use.

---

## The short answer for Isaiah

Most of it is fixed. The app now reads as one product, and at a glance it is Rayon: a 44px icon
rail, a floating two-row tool dock, a command bar with typed pills, a properties panel on the right,
floating menus with the same shadow, and 12px Geist everywhere. The schedule is a clean floating
table, the Issue dialog is tidy, the floor plan is faded grey, the phone drawers are real, and
clicking a Device no longer copies it.

What is left is less about looks and more about things that surprise him while he works. Opening the
Patching Schedule quietly adds a Sheet to the job and jumps to it, so it lands in the issued PDF.
`M` places a Marker, not Move, and he is an AutoCAD user. Snap pulls a square room out of square.
Device tags still print across walls. On the phone the plan is still a postcard with 11px Devices.

## The five worst problems now

1. **Opening the Patching Schedule adds a Sheet and jumps to it.** Clicking the Patching Schedule
   card took the job from one Sheet to two (`B1` → `B1, PS1`), moved the view off the floor plan to
   the new Sheet at 78%, and that Sheet was printed as page 2 of the Issue. Nothing asked, nothing
   said so except a toast reading "Patching Schedule". (`29`, `33`, `35-pdf-page2`)
2. **Snap pulls a room out of square.** Four clicks on a clean rectangle made a trapezoid: two
   corners jumped several pixels to nearby Devices and plan lines. With snap off the same clicks
   make a square room. Walls are the one thing that must be square. (`12`, `56`)
3. **`M` is Marker, and Move has no key.** With a Rectangle selected, `M` then `24` then Enter gave
   a red "Add Notes before you drop a Marker". AutoCAD and Rayon both use `M` for Move. (`18`)
4. **Device tags cross walls and plan lines, and they shuffle.** Tags now avoid each other, but
   `D-1-01` and `CR-1-02` are cut by the new Wall on screen and on the PDF, with no white halo. The
   tag ring around a crowded spot rearranges itself when the zoom or selection changes, so a tag
   is never in the same place twice. (`14`, `36-pdf-crop-devices`, `02` vs `04`)
5. **On the phone the plan is still small and hard to hit.** The sheet opens at 11%, fitted to the
   width, with 250px of grey above and below. Devices are 11×11 CSS px targets, a quarter of the
   44pt minimum. It is readable only after pinching. (`71`, `73`)

---
## Design health score

| # | Heuristic | Was | Now | Key issue |
|---|-----------|-----|-----|-----------|
| 1 | Visibility of system status | 2 | 3 | Command bar prompts, live length and angle pills, toasts and "Saved" all work. Title block mode is still only a pale "Title block" pill in the corner, with no frame and no fields in the right panel (`43`). |
| 2 | Match system / real world | 2 | 3 | Feet-and-inch pills, tape-style fractions, AutoCAD prompts. But the Camera Schedule's Type column shows the series letter `C`, not "Camera" (`27`), and the issued Patching page prints "14 IP Devices · 10.0 pt Arial Narrow" (`35-pdf-page2`). |
| 3 | User control and freedom | 2 | 3 | Esc closes the schedule, undo names its step ("Undo Draw Walls"), Once/Loop, Done. Opening a schedule changes the job's Sheets without asking. |
| 4 | Consistency and standards | 1 | 3 | One button set, one shadow, one radius family, one dialog. Two door models remain (the Opening tool cuts a Wall; the Libraries "Door, left" is a loose Shape), and furniture is in both Stencil Blocks and Libraries. |
| 5 | Error prevention | 1 | 2 | Click-to-copy is gone. New traps: `M` arms Marker, snap skews Walls, a schedule card adds a Sheet. |
| 6 | Recognition rather than recall | 2 | 3 | Rayon-style 2×2 dock groups with a caret menu that names each tool and its key (`47`), tooltips with keys (`48`), Ctrl+K search (`30`). Faces are still unlabelled icons, as in Rayon. |
| 7 | Flexibility and efficiency | 3 | 3 | Type-anywhere command line, typed pills, right-click menu with keys (`17`), Space repeats. Held back by `M` and by Move having no key at all. |
| 8 | Aesthetic and minimalist design | 1 | 3 | Quiet, dense, Rayon-grade chrome. Still: the right panel is always open with Project and Sheet facts, scrollbars are painted at rest, and the Patching Sheet looks like a web card with tall empty rows. |
| 9 | Error recovery | 2 | 3 | Inline dialog errors in red under the field (`51`), named undo. The schedule's "unknown Type" toast echoes 120 characters of junk and is cut off (`40`). |
| 10 | Help and documentation | 2 | 2 | Prompts and tooltips are good. No keyboard-shortcut sheet (Rayon has one on `Alt Q`), and nothing says double-click enters title block or Viewport mode. |
| **Total** | | **18/40** | **28/40** | **Good (bottom of the band).** The foundation is right; the remaining problems are behaviour, not styling. |

## Design specificity verdict

**LLM assessment.** The chrome is now a faithful Rayon copy, which is what Isaiah asked for, and it
is well built: the dock, command bar, pills, menus and properties grid match Rayon's measured sizes
closely (compare `11` with `rayon-live-shots/09`, `17` with `rayon-live-shots/21`, `02` with
`rayon-live-shots/01`). The Plot-specific parts are where the character is: the Eastern DataComm
title block, the tag rings with leaders, the Sections in the phone Sheets drawer (A Cover, B Floor
plans, C Risers, D Schedules). The weak spot is the paper, not the frame. The issued PDF still looks
like a quick export in places: a navy "Patching Schedule" heading in a web-style rounded card,
fourteen 1.5-inch rows with 10pt text top-left, and tags drawn through walls.

**Deterministic scan.** `impeccable detect --json src index.html` returned 38 findings (6 warnings,
32 advisory):
- 25 × `design-system-color` (advisory): literal colours, mostly in `src/styles/draw.css` (15) and
  `src/styles/edit.css` (5), plus `src/document/print.ts` (4).
- 4 × `overused-font` (warning): Geist in `src/styles/tokens.css:10` and Geist Mono at `:18`, Arial
  in `title-block.css:75` and `walls.css:73`. **False positives.** Geist is Rayon's face on purpose,
  and Arial is the paper contract.
- 2 × `design-system-font` (warning): Geist and Geist Mono are "not declared in DESIGN.md". **This
  one is real, but the fault is DESIGN.md.** See finding N6.
- 5 × `design-system-radius`: 2px, 9px, 11px, 99px in `chrome.css`, `edit.css`, `panels.css`. These
  are Rayon's measured radii; DESIGN.md still says nothing exceeds 6px.
- 2 × `design-system-font-size`: 16px at `src/styles/chrome.css:261` (an invisible full-size file
  input, a false positive) and 1px in `title-block.css` (also not visible text).

The detector agrees with the review on one point, that DESIGN.md is stale, and found nothing the
review missed. It cannot see any of the five worst problems, because they are behaviour.

**Visual overlays.** Not injected. No live-server run, so no overlay exists.

---
## The first critique's P0 and P1 findings, re-checked

| Old finding | Sev | Status | What the walk showed |
|---|---|---|---|
| Schedule dock is unstyled v1 HTML | P0 | **Fixed** | A floating card between the rails, like Rayon's table panel: 12px table, 32px rows, sticky header, one blue `Export .xlsx`, Import as a text button, a `…` menu and a close `×`. Esc closes it. (`27`) |
| Issue dialog is unstyled | P0 | **Fixed** | Same dialog as Create Project: segmented Whole set / Page range, `Advanced` disclosure, a count line, Cancel plus blue `Issue PDF`. (`33`) |
| Dialogs disagree with each other | P1 | **Fixed** | One dialog component, 12/600 title, dimmed backdrop, inline red errors. (`49`–`51`) |
| Two layout contracts at once | P0 | **Partly** | The code is all-Rayon now: no top bar, no band, a floating dock. But DESIGN.md was never updated. It still says a 44px title bar, a 48px tool bar, `system-ui`, "nothing exceeds 6px" and "no pills". (N6) |
| Paper small, graphite huge | P1 | **Partly** | No band, and the canvas is 870 of 1440px. But the right panel is always open with Project and Sheet facts, and at 1024 the paper is about 670×445. (`02`, `60`) |
| Frame breaks at 1024 | P1 | **Fixed** | The dock fits and folds its groups; nothing clips. Libraries floats over the canvas as a card. (`60`, `62`) |
| 27 icon-only dock buttons | P1 | **Partly** | Now Rayon's layout: nine 2×2 groups with carets whose menus name each tool and its key. Same count as Rayon, still icon-only faces. (`47`) |
| Dock looks pasted on | P1 | **Fixed** | White, 12px radius, Rayon's shadow, floating 16px above the bottom, no band. (`02`) |
| A click on a Device adds a Device | P0 | **Fixed** | 18 Devices before and after a click on desktop, 15 before and after a tap on the phone. |
| A Shape's interior does not select | P1 | **Fixed** | A click in the middle of a Rectangle selects it. (`55`) |
| Selection looks weak | P1 | **Fixed** | 1px blue box, 8px white corner squares, no edge bars, blue tag on a selected Device. Matches `rayon-live-shots/16`. (`06b`, `18`) |
| Underlay at full strength | P1 | **Fixed** | Faded grey, so Devices and Walls read on top. (`02`, `35-pdf-page1`) |
| Tags bigger than Devices, and colliding | P1 | **Partly** | Regular weight, and tags fan out with leaders so they no longer print on each other. They still cross Walls and plan lines, have no halo, and move when the zoom changes. (N4) |
| Stencil tiles oversized, duplicate labels | P1 | **Partly** | 77×94 tiles three to a row, one name plus the series letter. Categories with one Block still leave two thirds of a row empty, so nine categories need three screens of scroll; Chair, Table and Sofa sit in Blocks and again in Libraries. (`04`) |
| Layers always open, 40px rows | P1 | **Fixed** | Layers is its own rail panel with 30px rows and colour pills; Properties / Layers / Notes / Schedules are tabs on the phone. (`23`, `74`) |
| Too many sizes, 16px leaks | P1 | **Fixed** | Chrome is 12px Geist throughout, with 10px only in badges. |
| Phone Stencil shows two-letter stubs | P0 | **Fixed** | The real Stencil with Blocks and Libraries tabs. (`72-phone-stencil`) |
| Phone Layers is four bare icons | P0 | **Fixed** | Properties / Layers / Notes / Schedules tabs with content. (`72-phone-layers`) |
| Phone Tools is a ragged grid | P1 | **Fixed** | A 3-column labelled grid: Select, Measure, Cloud, Text box, Callout, Pen, Line, Erase, Undo, Fit Sheet. (`72-phone-tools`) |
| Phone sheet uses a third of the screen | P1 | **Partly** | Fitted to the width now, but still 11% with 250px of grey above and below, and 11px Device targets. (`71`, N5) |

Tally: 14 fixed, 6 partly fixed, none left untouched.

---
## New findings, worst first

P0 blocks the task, P1 causes real confusion, P2 is an annoyance, P3 is polish. Nothing found this
pass blocks the task, so there is no P0.

**N1 [P1] Opening the Patching Schedule changes the job.** One click on the Patching Schedule card
added Sheet `PS1`, switched the view to it at 78%, and left him there with the floor plan gone. The
right panel then said "Sheets 2", and the next Issue printed two pages. A schedule is something he
looks at; it must never edit the job as a side effect. (`29`, `33`, `35-pdf-page2`)
*Fix:* the card opens the floating table over the current Sheet and nothing else. The Sheet is
added only by `Put on sheet`, which then says "Added Sheet PS1" with an Undo action in the toast,
and does not switch Sheets. Suggested command: `/impeccable harden`.

**N2 [P1] Snap pulls Walls out of square.** Five clicks on an exact rectangle gave a room whose
right wall leans about 10px and whose bottom wall tilts (`12`). The same clicks with snap off gave a
square room (`56`). Nothing on screen said what the corners snapped to.
*Fix:* in the Wall command, test the axis first. If the new segment is within 5° of horizontal or
vertical, lock it to the axis, then allow only snaps that lie on that axis. Snap to Wall ends and
Wall faces before Devices, and never to a Device. Show the snap kind with Rayon's purple marker
(square for an endpoint, triangle for a midpoint) so he can see it before he clicks.

**N3 [P1] `M` places a Marker; Move has no key.** Rayon's AutoCAD set and AutoCAD itself use `M`
for Move and `CO` for Copy. Here `M` arms Marker, and with no Notes on the Sheet it throws a red
error toast (`18`). The dock tooltips list Move, Copy, Rotate, Scale and Mirror with no key at all.
*Fix:* `M` Move, `CO` Copy, `RO` Rotate, `SC` Scale, `MI` Mirror, typed in the command line the way
`PLINE` already works. Marker becomes `MK`. Update the tooltips and the caret menus.

**N4 [P1] Tags cross Walls and plan lines, and they move.** The tag spreader avoids other tags only.
`D-1-01` is cut in half by a Wall on screen (`14`), and `CR-1-02` is struck through on the PDF
(`36-pdf-crop-devices`). The fan of tags around a crowded spot is laid out again at every zoom and
selection. At 31%, `C-1-12` sits below its camera while selected and above it once deselected
(`02`, `43`); at 24% the whole fan is different again (`04`), and the PDF has its own layout.
*Fix:* lay tags out once in paper inches and store each tag's offset on its Device, so the screen
at any zoom and the PDF agree. Add Walls, Openings, Dimensions and Shapes to the obstacles. Draw a
2px white halo behind tag text (`paint-order: stroke`) on screen and in `print-devices.ts`. Let him
drag a tag to override.

**N5 [P1] The phone plan is still a postcard.** It opens at 11% fitted to the sheet's width, with
about 250px of grey above and 250px below (`71`). Devices are 11×11 CSS px; the tap on `C-1-02`
worked, but only because the script aimed at its centre (`73`).
*Fix:* on the phone, open on "Fit plan" (the Viewport's extent, not the sheet), which roughly
doubles the plan. Give every Device an invisible 44px hit circle, and let a tap pick the nearest
Device within 22px.

**N6 [P1] DESIGN.md contradicts the app.** It still describes a 44px title bar and 48px tool bar,
`system-ui` type, "nothing exceeds 6px" and "no pills in the interface". The code ships Geist,
radii of 7, 11, 12 and 15, pill arguments and a floating dock. The first critique's step 2 said to
update DESIGN.md in the same change; that did not happen. The next builder who reads DESIGN.md will
build the old app.
*Fix:* `/impeccable document` from `src/styles/tokens.css`, adopt `rayon-live-study.md` §2 to §5 as
the chrome contract, and keep the paper sections (title block, Underlay Grey) as they are.

**N7 [P2] The Patching Schedule page looks unfinished.** On the PDF, fourteen rows are stretched to
about 1.5 inches each so the table fills the page, with 10pt text in the top-left corner of each
cell. The heading is 18pt navy bold and, on screen, the page has one rounded corner. A builder note,
"14 IP Devices · 10.0 pt Arial Narrow", prints at the bottom. (`35-pdf-page2`, `38`, `29`)
*Fix:* rows sized to the text (about 0.3 inch), text centred on the row, the heading in the title
block's black Arial, square corners, and delete the footer line.

**N8 [P2] Title block mode is nearly invisible.** Double-clicking the title block changes only a
small pale "Title block" pill in the top-right corner. The right panel keeps showing Project and
Sheet, and the title block gets no frame (`43`). The prototype used an orange mode.
*Fix:* do it the way Rayon edits a View: a coloured frame around the title block strip, dim the
rest of the paper, a coloured edit bar in the dock slot reading "Editing Title block" with Done,
and the title block's fields and revision rows in the right panel.

**N9 [P2] Two kinds of door.** The Opening tool (`H`) cuts a Wall and swings (`14`). Libraries
also offers fifteen "Door" symbols, which land as loose Shapes that ignore Walls and print tiny at
no scale (`22`). He will not know which one is "the door".
*Fix:* when a Libraries door or window is dropped on a Wall, make it an Opening of that kind. Off a
Wall it stays a symbol. Say so on the card tooltip.

**N10 [P2] Device properties are half editable.** For a Device, `W,H` are inputs but `X,Y` are plain
text and the Tag cannot be edited (`06`). For a Rectangle all four are inputs (`18`). Rayon makes
X,Y editable for everything and adds a Status row (lock, hide) (`rayon-live-shots/12`).
*Fix:* make Device `X,Y` inputs. Show the Tag as an input that renames the Device, or, if tags are
only set by numbering, a one-line note under it saying so. Add Rayon's Status row.

**N11 [P2] Schedule cells take anything and complain in a toast.** The Type column shows the series
letter `C`, not "Camera". Typing 120 letters into it gave a red toast that repeats the junk and is
cut off, far from the cell (`40`).
*Fix:* make Type a select of Block names, "Camera (C)", as the right panel already does. Show the
error on the cell (red outline plus a short line under the row), and put the old value back.

**N12 [P2] Scrollbars are painted at rest.** A vertical bar at x≈1170 and a horizontal bar under the
dock show on every desk screenshot (`02`, `12`, `27`). Rayon shows none; it has the minimap.
*Fix:* hide the canvas scrollbars unless the pointer is over their track, or drop them.

**N13 [P2] Dimension text is unreadable on screen.** The 8pt dimension label is about 4px tall at
55% zoom (`15`, `16`). It prints fine (`36-pdf-crop-devices`).
*Fix:* on screen only, draw dimension and tag text at no less than 9px, as CAD viewers do.

**N14 [P3] Toasts linger and say too much.** "Opened" appears on every open. "Dropped D-1-02" was
still up after he clicked something else (`06`). *Fix:* no toast for Opened; clear a toast when the
next action starts.

**N15 [P3] The context menu opens with a focus ring on "Copy"** when opened by mouse (`17`).
*Fix:* show the ring on `:focus-visible` only.

**N16 [P3] The Place menu has an empty row** between "Replace floor plan…" and "Calibrate Drawing
Scale" (`47`). *Fix:* remove the hidden item's spacing.

**N17 [P3] Status slot truncates to "No sca…"** in Viewport mode at 100% (`44`). *Fix:* give the
zoom a fixed-width slot so the scale text never shrinks.

**N18 [P3] Licence credits sit in the Libraries filter column** ("draw.io Floorplan: JGraph Ltd,
Apache License 2.0") (`20`). *Fix:* move them to an About item in the main menu.

**N19 [P3] A job opens with a Device already selected** (`C-1-12` in `02`), so the right panel
starts on a camera instead of the Sheet. *Fix:* open with nothing selected.

**N20 [P3] Double-click enters Viewport mode on the Patching Sheet,** which has no plan (`41`).
*Fix:* ignore it on schedule Sheets.

---

## Where it still falls short of Rayon

- **No selection bar.** Rayon shows "Selecting Rectangle | Edit" right-aligned above the dock
  (`rayon-live-shots/12`). Plot has only the right panel.
- **No AutoCAD key set and no shortcut sheet.** Rayon ships Default and ACAD sets and a shortcut
  list on `Alt Q`. Plot has single letters that clash with AutoCAD (`M`) and no list.
- **Snap tells you nothing.** Rayon draws a purple marker for the snap kind and magenta smart
  guides while dragging. Plot snapped the room's corners with no marker saying where.
- **Properties are thinner.** No Status row, no Anchor, no Transform, Device X,Y read-only.
- **Tags and dimensions are not screen-aware.** Rayon keeps annotation text readable at any zoom;
  Plot shows paper-true 8pt text that vanishes at fit.
- **Edit modes.** Rayon's view editing has a blue frame, a dimmed outside and an "Editing … Done"
  bar. Plot's Viewport mode has the frame but a broken one where the plan image covers it (`44`),
  and title block mode has neither.
- **Ahead of Rayon:** the phone. Rayon has no phone layout at all (`rayon-live-shots/31`); Plot's
  five-stop bar and drawers work.

## What is working

- **The chrome is Rayon-grade.** The dock, its caret menus with keys, the command bar with typed
  Distance / Angle / Thickness pills, Once/Loop, and Done (`11`, `13`, `15`) match the measured
  Rayon parts. This was the biggest ask, and it landed.
- **Walls, Openings and Dimensions feel like CAD.** "Drew a room of 4 Walls", the door swing picked
  by the pointer, a Dimension bar that says "No Drawing Scale, so paper inches" with a Calibrate
  button next to it (`15`). That last one is exactly the right kind of help.
- **The schedule is a real table** and closes on Esc, and the phone drawers are real content with
  labels.

## Persona red flags

**Isaiah at the desk.** He opens the Patching Schedule to check a port and lands on a new Sheet he
didn't make; it goes out with the set. He selects a box and presses `M` to move it, and gets a red
error about Markers. He draws a room and it comes out crooked because a camera was nearby.

**Isaiah on site.** The plan opens small again. The camera he needs is an 11px dot with its tag
crossed by a wall line.

**Alex (power user).** No Move key, no shortcut list, and the tag layout changes every time he
zooms, so he can't learn where anything is.

## Recommended order of work

1. N1 and N3: stop the schedule adding Sheets, and fix the AutoCAD keys. Small and high value.
2. N2 and N4: axis-first Wall snap with visible markers, and stored, haloed tags that avoid Walls.
3. N6: rewrite DESIGN.md from the tokens before any more building.
4. N5 and N7: the phone "Fit plan" plus big hit targets, and the Patching page tidy-up.
5. The P2 and P3 list in one polish pass, then re-run this critique.

Questions skipped: this ran as a subagent for the planning chat, which asks Isaiah itself.

## Method notes

- Drivers were throwaway scripts in the session scratchpad, not committed. The server ran on port
  5481 against a throwaway copy of the scratch jobs folder and was stopped by PID. No OneDrive path
  was touched. No app code was changed.
- `impeccable context` ran through `sh` (the launcher is not executable in the repo).
- The issued PDF was rendered with PyMuPDF for `35`–`39`.
- `impeccable critique-storage` persistence and the in-page overlay were skipped. The deliverable
  is this file.
