# Plot UI review

Adversarial layout audit of Kal-Voe/Plot at `cursor/stencil-fit-zoom-drop-c6c1` (PR 16 head, `f507892`). Isaiah is the only day-one user. He already said the thing is scrollable and he is forced to move around. The goal is a desk. The paper is the work. Chrome must not force page scroll or hide the Sheet.

This is an audit, not a rewrite of KAL-458 and not a redesign implementation. I ran `npm run dev`, opened http://127.0.0.1:5173 in Chrome, created a Project, added Section B, skipped a useful Underlay (file picker did not stick in the harness), dropped Devices, opened Notes, hit the tool families, opened Layers, opened Camera / Door / Patching Schedules, duplicated a Sheet, and opened Print. I measured `document.documentElement` scroll and client boxes, desk height, paper visible size, zoom, toolbar wrap rows, and every nested scroller. Viewports were 1440├ù900 and 390├ù844.

Browser-use MCP was down. Playwright drove Google Chrome. Screenshots live in `docs/ui-review/screenshots/`. Raw boxes are in `docs/ui-review/measures.json`.

## Scores

| Pillar | Score | Why |
| --- | ---: | --- |
| Copywriting | 2 | Trade words are right (Sheet, Underlay, Issue, PLT). Then they get used as chrome. The banner is a save log. The header shows a jobs-root path. The hint under the desk is a novel of desktop shortcuts, including on a phone. |
| Visuals | 2 | The paper is a postage stamp in a sea of beige rails and button rows. Nothing in the layout says "this rectangle is the work." |
| Color | 2 | Navy header and tan rails are coherent. Every button is the same accent, so nothing is primary. The green banner is a status strip, not a success. |
| Typography | 2 | Almost every label is 0.78rem uppercase. Segoe in chrome, Times in Notes, Arial Narrow in Patching. Keyboard glyphs sit inside the tool buttons. |
| Spacing | 1 | This is the break. Tools wrap to three rows. Layers show 3 of 12. Sections are a 54px window on a 371px list. The desk gets what is left, which is not enough. |
| Experience Design | 1 | Isaiah's complaint is the product. Empty Project and every phone screen force document scroll. Schedules unmount the desk. To reach a Block on a phone you scroll the Sheet off the screen. |

**Overall: 10 / 24**

A 4 would be a desk you sit at. A 1 is a form that happens to contain a tiny Sheet. Plot is closer to the form.

## What I measured

Numbers are CSS pixels from Chrome. `scrollWidth` / `scrollHeight` / `clientWidth` / `clientHeight` are `document.documentElement`. Desk usable means the desk box is on screen and at least 160px tall.

### Desktop 1440├ù900

| Screen | scroll | overflow | desk h | paper in desk | zoom | notes |
| --- | --- | --- | ---: | --- | ---: | --- |
| Landing | 1440├ù900 | none | none | none | ΓÇö | Fits. No desk yet. |
| Project, no Sheet | 1440├ù1143 | Y | 352 | none | ΓÇö | Desk starts at y=767. 219px of it is below the fold. |
| Sheet B | 1440├ù900 | none | 384 | 501├ù334 | 0.145 | Page lock works. Paper is a stamp. Tools wrap 3 rows. |
| Circle tool | 1440├ù900 | none | 354 | 501├ù329 | 0.145 | Extra construction row steals 30px more. |
| Notes | 1440├ù900 | none | 358 | 501├ù333 | 0.145 | Notes tools join the wrap. |
| Camera Schedule | 1440├ù900 | none | **none** | none | ΓÇö | Desk unmounted. |
| Patching Schedule | 1440├ù900 | none | **none** | none | ΓÇö | Table wrap is 873px, table is 928px. Horizontal scroll. |
| Print | 1440├ù900 | none | 384 | 740├ù378 | 0.513 | Issue / Cancel stay on screen. Dialog is 648px tall. |

Chrome above the desk on Sheet B: **471px**. Below it: 45px of hint. Two left rails take **504px** (drawer 288 + stencil 216). The stage is 936px. The desk is 901├ù384.

Nested scrollers on Sheet B:

- `aside.stencil` 215├ù803, content 966
- `section.section-index` 899├ù52, content 371
- `section.layers-panel` 899├ù68, content 178 (12 layers, 3 visible)
- `div.desk` 899├ù382, content 1221├ù1054 (the infinite desk, this one is allowed)

### Phone 390├ù844

| Screen | scroll | overflow | desk h | paper in desk | zoom | notes |
| --- | --- | --- | ---: | --- | ---: | --- |
| Landing | 390├ù844 | none | none | none | ΓÇö | Top bar is 89px. Banner is 59px. Print wraps under the title. |
| Project, no Sheet | 390├ù**2608** | Y | 354 | none | ΓÇö | Desk at y=2236. Not on screen. |
| Sheet B | 390├ù**2260** | Y | 490 | 311├ù207 | **0.090** | Page scroll. Paper is 207px tall. Tools wrap 3 rows. |
| Notes | 390├ù2371 | Y | 490 | 311├ù207 | 0.090 | Tools wrap **4 rows** (322px). |
| Camera Schedule | 390├ù1999 | Y | **none** | none | ΓÇö | Desk gone. Table wrap overflows X (352 vs 333). |
| Patching Schedule | 390├ù2007 | Y | **none** | none | ΓÇö | Table is **768├ù187** inside a **333├ù187** wrap. Two-axis hunt. |
| Print | 390├ù2276 | Y | 490 | 352├ù355 | 0.304 | Dialog 356├ù741, content 925. Footer covers Margins. |
| Scrolled to bottom | 390├ù2276 | Y | 490 | offscreen | 0.304 | Desk at y=ΓêÆ1007. You are in Job folder. |

Phone `@media (max-width: 720px)` sets `.app.has-sheet { height: auto; overflow: visible }`. That is the bug. The page becomes 2.2ΓÇô2.6 viewports tall. The code then `scrollIntoView`s the desk, which hides the tool strip above it.

## P0. Forced scroll or paper hidden

### P0-1. Phone unlocks the page and buries the Sheet

**Screen.** Phone, every state after Create Project.

**What happens.** Document is 2260ΓÇô2608px on an 844px window. After Create, the desk sits at y=2236 under Job folder, Stencil, rename, schedules, and the full Section index. After Add Sheet the desk is pulled to the top by `scrollIntoView`, which hides the tool strip (sheet-tools top = ΓêÆ281). Scroll to the Stencil and the desk goes to y=ΓêÆ1007.

**Screenshot.** `docs/ui-review/screenshots/phone-02-project-empty-desk.png`, `phone-03-sheet-b.png`, `phone-18-scrolled-to-bottom.png`.

**Fix.** Delete the phone override that sets `.app.has-sheet { height: auto; overflow: visible }`. Pin `html, body, #app, .app` to `height: 100dvh; overflow: hidden` at every width. Stage fills the leftover viewport. Stencil and Job folder become overlay drawers, not document siblings. Stop calling `scrollIntoView` on the desk.

### P0-2. Empty Project on desktop is taller than the window

**Screen.** Desktop, Project open, no Sheet.

**What happens.** `scrollHeight` 1143 vs `clientHeight` 900. Project head (121) + schedule nav (38) + the full Section index (458) + empty slots EΓÇôZ sit above the desk. The desk is 352px and starts at y=767, so 219px of it is off the bottom. Isaiah has to scroll just to see the empty desk.

**Screenshot.** `docs/ui-review/screenshots/desktop-02-project-empty-desk.png` and `desktop-02-project-empty-desk-full.png`.

**Fix.** Once a Project is open, `.app` is `height: 100vh; overflow: hidden` even with no Sheet. Collapse the Section index to a one-line picker (current letter + Add Sheet). Empty slots EΓÇôZ do not belong on the stage. The empty desk fills the rest.

### P0-3. Fit-paper zoom makes Arch D a postage stamp

**Screen.** Desktop Sheet B. Phone Sheet B.

**What happens.** Fit zoom is `desk.clientHeight` minus padding, then scale 36├ù24in. Chrome eats the height first, so zoom collapses.

- Desktop: desk 384px, paper visible **501├ù334**, zoom **0.145**. 471px of chrome sits above the desk (topbar 58 + banner 39 + leftover project head 22 + schedule nav 38 + section index 54 + sheet-tools 142 + layers 70).
- Phone: desk 490px (58vh), paper visible **311├ù207**, zoom **0.090**. Title block type is not readable.

A Device drop lands as a speck. Notes on the paper are not a working frame at that scale.

**Screenshot.** `docs/ui-review/screenshots/desktop-03-sheet-b.png`, `desktop-05-circle-tools.png`, `phone-03-sheet-b.png`.

**Fix.** Give the desk the leftover viewport, not a leftover after six stacks. Target: desk `flex: 1; min-height: 0` inside a column that is already `100dvh` minus one top bar and one tool row. Fit zoom should see ΓëÑ560px of height on 1440├ù900. That is zoom Γëê 0.23 instead of 0.145, and the paper stops looking like a thumbnail. Do not lower `min-height` on `.desk` as a workaround. Raise the desk by removing chrome.

### P0-4. Schedules unmount the desk

**Screen.** Camera Schedule, Door Schedule, Patching Schedule. Desktop and phone.

**What happens.** `render()` swaps `desk` for `renderScheduleHtml`. `deskUsable` is false. The infinite-desk model is gone. On desktop the Patching table is 928px in an 873px wrap (horizontal scroll). On phone the Patching table is **768├ù187** in a **333├ù187** wrap, and the page is still 2007px tall. Isaiah leaves paper space to type into a spreadsheet that still needs two-axis hunting.

**Screenshot.** `docs/ui-review/screenshots/desktop-12-camera-schedule.png`, `desktop-14-patching-schedule.png`, `phone-14-patching-schedule.png`.

**Fix.** Keep `.desk` mounted. Open Camera / Door as a docked panel over the right half of the stage, or keep them on their Arch D Patching Sheets (PS1 already does this). The table may scroll inside the panel. The page must not. "Show on Sheets" is the right instinct. Make it the default, not a side door.

### P0-5. Phone chrome stack hides tools when the desk is in view

**Screen.** Phone Sheet B after `scrollIntoView`.

**What happens.** The desk is at y=0. The tool strip, Layers, topbar, and banner are at negative y (`sheet-tools` top ΓêÆ281, `layers` top ΓêÆ65, `topbar` top ΓêÆ425). To press Line or Add Notes, Isaiah scrolls the paper away. To press a Block, he scrolls 787px of Stencil and loses the paper. That is the "forced to move around" report, measured.

**Screenshot.** `docs/ui-review/screenshots/phone-03-sheet-b.png`, `phone-06-notes.png`.

**Fix.** One pinned tool row above the desk. Stencil is a left or bottom overlay that covers the desk temporarily and closes on drop. Job folder is a File dialog. Nothing in that overlay is in document flow.

## P1. Hunt chrome

### P1-1. Toolbars wrap into a second and third row

**Screen.** Desktop Sheet B, Circle, Notes. Phone Notes.

**What happens.** `.sheet-tools` and `.desk-tools` are `flex-wrap: wrap`. On 1440├ù900 the strip is 142px (3 rows). Circle construction adds a fourth visual row and the desk drops from 384 to 354. On phone Notes the strip is **322px / 4 rows**. Select, Erase, Trim, twelve draw tools, Group, Ungroup, floor, Duplicate, Notes, and Delete all live in one wrapping box.

**Screenshot.** `docs/ui-review/screenshots/desktop-05-circle-tools.png`, `phone-06-notes.png`.

**Fix.** `flex-wrap: nowrap; overflow-x: auto` on `.sheet-tools`, `.desk-tools`, `.draw-tools`. Or a single overflow menu ("Draw") that holds Line through Callout. Construction options (Radius / Diameter) appear only as a compact select, not four new buttons. Never let a tool choice steal desk height.

### P1-2. Two left rails stay open while drawing

**Screen.** Every desktop Project screen.

**What happens.** `.layout.has-stencil` is `15ΓÇô18rem` Job folder plus `11ΓÇô13.5rem` Stencil. Measured 288 + 216 = **504px** of 1440. Job folder still has Create Project, List PLTs, and the PLT list after the Project is open. The contract is "Top bar: tools. Left rail: Blocks. No command line." The Job folder is a second command line.

**Screenshot.** `docs/ui-review/screenshots/desktop-03-sheet-b.png`.

**Fix.** After a Project is open, hide `.drawer`. Open / Create / Rename live under a File control in the top bar. One stencil rail, ~12rem, `overflow-y: auto`.

### P1-3. Layers is a 70px strip that hides 9 of 12 layers

**Screen.** Desktop Sheet B. Phone Sheet B.

**What happens.** 12 default layers. The panel is `max-height: 4.4rem` (70px measured, 68px client). Content is 178px desktop, 423px phone. Cameras, Doors, Motions fit. ACP, Intercoms, Switches, WAPs, Notes, Markers, Underlay, Shapes require a nested scroll in a strip that already stole 70px from the desk.

**Screenshot.** `docs/ui-review/screenshots/desktop-03-sheet-b.png`, `desktop-04-layers-scrolled.png`.

**Fix.** A Layers button that opens a popover. The popover may scroll. The strip goes away. Desk gains ~70px. That is ~0.03 of zoom, which is not the whole postage-stamp fix, but it is the right shape.

### P1-4. Section index is a nested scroller on the stage

**Screen.** Desktop and phone, any Project with a Sheet.

**What happens.** `.app.has-sheet .section-index` is `max-height: 3.4rem` (54px). Content is 371ΓÇô565px. The current sheet (`B1 ┬╖ Sheet B1`) is a full-width button inside that window. Add Sheet, unused letters, and other named sections are behind a 52px scroll. Isaiah hunts his own Sheet list.

**Screenshot.** `docs/ui-review/screenshots/desktop-03-sheet-b.png` (the `B1 ┬╖ Sheet B1` bar under the schedule buttons).

**Fix.** Replace the on-stage index with a Sheet popover: current id, prev/next, Add. Unused letters do not appear on the desk.

### P1-5. Jobs-root path and the banner eat the header

**Screen.** Every screen.

**What happens.** Topbar is 58px desktop, **89px** phone because Print wraps under Plot and `/home/ubuntu/Plot-jobs` sits on the right. Banner is another 39px (59px on phone landing). After save it prints `Saved Auditjob/UI Audit.plt`. After a drop it prints `Dropped C-1-01`. That is a log, pinned.

**Screenshot.** `docs/ui-review/screenshots/phone-01-landing.png`, `desktop-01-landing.png`.

**Fix.** Top bar is Plot, current sheet, Print. Drop `.jobs-root` from the chrome. Banner becomes a toast that clears, or a single status in the top bar that does not grow the page.

### P1-6. Phone Print dialog puts fields under the sticky footer

**Screen.** Phone Print.

**What happens.** Dialog is 356├ù741, content 925. Sticky footer (Issue PDF / Cancel) is at y=705ΓÇô776. Margins / Header / Footer inputs sit under it. Issue and Cancel are visible, which is the one thing this dialog got right. The Patching table style fields are not.

**Screenshot.** `docs/ui-review/screenshots/phone-16-print-dialog.png`.

**Fix.** Keep the sticky footer. Add `padding-bottom` on the form equal to the footer height. Move Patching table style to an Advanced disclosure. Whole issued set / page range / Issue is the first screen.

### P1-7. Stencil on phone is a 787px chapter of the page

**Screen.** Phone after Create, and after Add Sheet.

**What happens.** `.stencil { max-height: none; overflow: visible }`. Ten Blocks, each with an Unplaced button, in a 2-column grid, then the Unplaced well, then the Job folder. 787ΓÇô803px of page. Not a rail. Not a drawer. A chapter.

**Screenshot.** `docs/ui-review/screenshots/phone-02-project-empty-desk.png`, `phone-18-scrolled-to-bottom.png`.

**Fix.** Same as P0-1. Overlay. Internal scroll. Close on drop.

## P2. Polish

### P2-1. Print is enabled on the landing screen

Print sits in the top bar with no Project. It is disabled, but it still wraps the phone header. Hide it until a Project is open.

### P2-2. Desktop shortcut novel on a phone

`desk-hint` lists Ctrl+G, click-click Window, L Line. Phone CSS hides `kbd` on buttons and leaves the novel. Delete the hint on `max-width: 720px`, or replace it with one line: "Tap a Block, then tap the Viewport."

### P2-3. Unplaced on every stencil row

Each Block is a 2-column row: the Block, then Unplaced. That doubles stencil height. Unplaced belongs on a modifier (Alt/long-press) or a single well action, not ten extra buttons.

### P2-4. Duplicate dialog is fine on desktop

Building floor, Bring Devices, Duplicate, Cancel all fit. No finding other than it sits on top of an already crushed desk. Keep it a small modal.

## Recommended chrome architecture

### Must stay pinned (no page scroll, ever)

- `html, body, #app, .app`: `height: 100dvh; overflow: hidden`. Phone included.
- Top bar, Γëñ48px: Plot, current Sheet id, Print.
- One tool row, Γëñ40px: Select, Erase, Trim, Draw (menu), Notes, Layers, Duplicate, floor. `flex-wrap: nowrap`. Horizontal scroll inside the row is allowed.
- Desk: `flex: 1; min-height: 0; overflow: auto`. This is the only place the paper pans and zooms.
- Left stencil rail on desktop, ~12rem, `overflow-y: auto`.

### May scroll internally

- Stencil catalog
- Layers popover
- Sheet picker popover
- Schedule table inside a docked panel, or the table on the Arch D Patching Sheet
- Print dialog body, with Issue / Cancel sticky

### Must never scroll the page

- Opening or adding a Sheet
- Choosing a tool
- Adding Notes
- Opening Layers
- Opening a Schedule
- Opening Print or Duplicate
- Dropping a Block
- Phone width

### Must not stay on stage while drawing

- Job folder / Create Project / List PLTs
- Rename Project
- Unused section letters EΓÇôZ
- The save-path banner
- The jobs-root path
- The keyboard-shortcut novel

## Top 8 fixes, in order

1. Pin the app to `100dvh` / `overflow: hidden` at every width. Remove the phone `height: auto` override. Stop `scrollIntoView` on the desk.
2. Hide the Job folder drawer after a Project is open. One stencil rail.
3. Collapse sheet-tools to one non-wrapping row. Draw tools go in a menu or a horizontal scroller.
4. Pull Layers and the Section index off the stage and into popovers.
5. Keep the desk mounted when a Schedule is open. Table scrolls inside a panel or on the Patching Sheet.
6. Kill the jobs-root path and the pinned banner. Status is a toast or a top-bar slot.
7. Phone Stencil is an overlay, not a 787px page chapter.
8. Print dialog: padding under the sticky footer, Patching style behind Advanced.

Do these and fit-paper zoom stops being a postage stamp, because the desk finally gets the height the camera already knows how to use.

## Method

- App: Vite on `127.0.0.1:5173`, branch `cursor/stencil-fit-zoom-drop-c6c1`.
- Agent: Chrome via `playwright-core`, viewports 1440├ù900 and 390├ù844, `deviceScaleFactor` 1.
- Flow: Create Project, Add Sheet B, Notes, tools (Select / Line / Circle / Pen / Cloud / Text / Erase / Trim), drop Devices, Unplaced, Duplicate Sheet, Camera / Door / Patching Schedules, Show on Sheets, Print.
- I did not implement the redesign. One-line CSS was not required to prove the phone `height: auto` finding. The computed boxes are the proof.
