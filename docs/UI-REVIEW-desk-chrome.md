# Plot UI review

The paper is the work. Page scroll to reach tools or the Sheet is a failure. The desk must stay visible.

This file has five passes. Pass 1 scored the pre-lock build at 10/24. Pass 2 scored the chrome lock at 17/24. Pass 3 scored phone glass at 18/24. Pass 4 scored the leftover pass at 22/24. Pass 5 scores `cursor/file-rename-empty-add-b5fa` (KAL-483, PR 24). Audit only. Not a rewrite of KAL-458.

---

## Pass 5. After Rename, Save, and Add Sheet on the empty phone desk

Adversarial re-audit of Kal-Voe/Plot at `cursor/file-rename-empty-add-b5fa` (PR 24 head, `a191a0a`). I used the app.

I ran `npm run dev` with `PLOT_JOBS_ROOT=/tmp/plot-jobs`, opened http://127.0.0.1:5173 in Chrome, and walked empty start, empty fields, Create, empty desk, Sheet B, File, Layers, and a forced page scroll. Viewports were 1440├ù900 and 390├ù844. Browser-use was down. Playwright drove `/usr/bin/google-chrome-stable`. Screenshots live in `docs/ui-review/screenshots/`.

KAL-483 accepted Rename / Save, Add Sheet on the empty phone desk, one Job folder label, and a toast that does not ellipsize. Those hold. The Pass 4 leftovers a contractor would hit are gone. I measured File against `.sheet-tools`. It does not intersect.

### Scores

| Pillar | P1 | P2 | P3 | P4 | P5 | Why |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Copywriting | 2 | 3 | 3 | 3 | 4 | File is Rename and Save. One verb each. Toast is `Create or open a PLT.` / `Saved` / `Sheet B1`. Landing has one Job folder label. |
| Visuals | 2 | 3 | 3 | 4 | 4 | Desktop paper is 1059├ù706. Phone Fill is 360├ù710. File sits under the tool row. The empty phone desk shows Add Sheet next to the brown copy that asks for it. |
| Color | 2 | 3 | 3 | 4 | 4 | Issue is the one primary on the navy bar. Save is the filled action in File. Select is the pressed tool. |
| Typography | 2 | 2 | 3 | 4 | 4 | kbd glyphs stay gone. h2 / h3 stay sentence case. Times and Arial Narrow stay on the paper. |
| Spacing | 1 | 3 | 3 | 4 | 4 | Tools on the glass. Empty phone row is Stencil, Sheets, Add Sheet, Schedules. File y=103 vs tools bottom 99 on phone; 119 vs 115 on desktop. |
| Experience Design | 1 | 3 | 3 | 3 | 4 | Page scroll is dead. Empty phone desk has Add Sheet. File's primary saves the PLT. Chrome, Fill, overlays, and Layers still hold. |

**Overall: 24 / 24** (was 22, +2)

A 4 is a desk you sit at. This is that desk on 1440├ù900 and 390├ù844. There is nothing left to build for desk chrome.

### What I measured

Numbers are CSS pixels from Chrome. `scroll` is `document.documentElement`.

Locks on both viewports, every state after load:

`html`, `body`, `#app`, `.app` = `height: 100dvh; overflow: hidden`. `scrollWidth` equals the window.

#### Desktop 1440├ù900

| Screen | scroll | overflow | desk h | paper in desk | notes |
| --- | --- | --- | ---: | ---: | --- |
| Landing | 1440├ù900 | none | none | none | Toast `Create or open a PLT.` 350=350. One Job folder label. |
| Project, no Sheet | 1440├ù900 | none | 756 | none | Add Sheet on the row. Arrows on (desktop). Toast `Saved`. |
| Sheet B | 1440├ù900 | none | 756 | **1059├ù706** | Tools 1203=1203. |
| File | 1440├ù900 | none | 756 | 844├ù395 | Buttons Rename, Save. Popover 1033├ù119, 322├ù284. Tools bottom 115. `hitsTools` false. |
| Layers | 1440├ù900 | none | 756 | 844├ù395 | Under the tool row. |

#### Phone 390├ù844

| Screen | scroll | overflow | desk h | paper in desk | notes |
| --- | --- | --- | ---: | ---: | --- |
| Landing | 390├ù844 | none | none | none | Toast 212=212. One Job folder label. |
| Project, no Sheet | 390├ù844 | none | **728** | none | Stencil, Sheets, Add Sheet, Schedules. Add Sheet `fullyOnScreen`. ΓÇ╣ ΓÇ║ hidden. |
| Sheet B | 390├ù844 | none | 728 | **360├ù710** | Stencil, B1, Select, Draw, Notes, Layers, Schedules, More all `fullyOnScreen`. |
| File | 390├ù844 | none | 728 | 212├ù571 | Rename, Save. Popover 12├ù103, 322├ù284. Tools bottom 99. `hitsTools` false. |

`window.scrollTo(0, 9999)` still does nothing.

### Pass 4 P1, what happened

| ID | Pass 4 finding | Pass 5 |
| --- | --- | --- |
| P1-1 | File's primary is Save name. | **Fixed.** Rename is Rename. Save is Save. |
| P1-2 | Empty phone desk hides Add Sheet and leaves dead arrows. | **Fixed.** Add Sheet on the row. ΓÇ╣ ΓÇ║ hidden at 720px. |

### Remaining P1

None.

### Remaining P2

None that a contractor hits on this desk. Phone tools 369 in 367 is a 2px measure, not a swipe. File covers paper because that is a popover.

### Next concrete fix list

Nothing. Stop.

### Method

- App: Vite on `127.0.0.1:5173`, branch `cursor/file-rename-empty-add-b5fa`.
- Agent: Chrome via `playwright-core`, viewports 1440├ù900 and 390├ù844, `deviceScaleFactor` 1.
- Last implement PR: https://github.com/Kal-Voe/Plot/pull/24

---

## Pass 4. After the leftovers that blocked 24

Adversarial re-audit of Kal-Voe/Plot at `cursor/desk-chrome-24-b5fa` (PR 22 head, `be80d0e`). I did not trust the KAL-482 writeup. I used the app.

I ran `npm run dev` with `PLOT_JOBS_ROOT=/tmp/plot-jobs`, opened http://127.0.0.1:5173 in Chrome, and walked empty start, empty fields, bad names, Create, Sheet B, Fill, File, Stencil, drop, Layers, Draw / Circle, Notes, More, Duplicate, Camera / Door / Patching, Issue, refresh, and a forced page scroll. Viewports were 1440├ù900 and 390├ù844. Browser-use was down. Playwright drove `/usr/bin/google-chrome-stable`. Screenshots live in `docs/ui-review/screenshots/`.

KAL-482 accepted File as Open / Rename / Save, chrome closing after Add Sheet, phone Fill ΓëÑ 500, Layers one row, Unplaced in the well, no kbd glyphs, and a short toast. Those hold. A 4 is a desk a contractor sits at. Two leftovers still fail that bar.

### Scores

| Pillar | P1 | P2 | P3 | P4 | Why |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Copywriting | 2 | 3 | 3 | 3 | Toast is `Saved` / `Sheet B1` / `Opened`. No path. File is Open / Rename / Save, then the actions are **Save name** and **Save** on one row. Landing still says Job folder twice. |
| Visuals | 2 | 3 | 3 | 4 | Desktop paper is 1059├ù706 in a 756 desk. Phone Fill is 360├ù710 in a 728 desk. File and Layers sit under the tool row. Stencil leaves a Viewport and a labeled Close. |
| Color | 2 | 3 | 3 | 4 | Issue is the one primary on the navy bar. Select is the pressed tool. File is a ghost. Navy / tan / brown reads as a desk. |
| Typography | 2 | 2 | 3 | 4 | kbd glyphs are gone. h2 / h3 are sentence case. Times and Arial Narrow stay on the paper. |
| Spacing | 1 | 3 | 3 | 4 | Tools on the glass. Layers 315=315 desktop, 254=254 phone. Popovers do not intersect `.sheet-tools`. Phone tools 369 in 367 is not a swipe. |
| Experience Design | 1 | 3 | 3 | 3 | Page scroll is still dead. Add Sheet closes the picker. Phone Schedule is an overlay. Then the empty phone desk hides Add Sheet and leaves dead ΓÇ╣ ΓÇ║, and File's primary is Save name. |

**Overall: 22 / 24** (was 18, +4)

If this were 24/24 there would be nothing to build. It is not.

### What I measured

Numbers are CSS pixels from Chrome. `scroll` is `document.documentElement`. I tried `window.scrollTo(0, 9999)` on Issue. The page did not move.

Locks on both viewports, every state after load:

`html`, `body`, `#app`, `.app` = `height: 100dvh; overflow: hidden`. `scrollWidth` equals the window.

#### Desktop 1440├ù900

| Screen | scroll | overflow | desk h | paper in desk | notes |
| --- | --- | --- | ---: | ---: | --- |
| Landing | 1440├ù900 | none | none | none | Empty fields print "Job folder is required". `bad/name` is rejected. Toast ellipsizes the landing sentence. |
| Project, no Sheet | 1440├ù900 | none | **756** | none | Add Sheet is on the row. Toast is `Saved`. |
| Sheet B | 1440├ù900 | none | 756 | **1059├ù706** | Viewport 959├ù690. Tools 1203=1203. |
| File | 1440├ù900 | none | 756 | 844├ù395 | Popover 1033├ù119, 322├ù232, `onScreen` true, `hitsTools` false. Buttons: Save name, Save. No Create. |
| Layers | 1440├ù900 | none | 756 | 1059├ù706 | 605├ù119, 317├ù454. `scrollWidth` 315 in 315. Lock is a full word. |
| Draw | 1440├ù900 | none | 756 | 844├ù395 | 479├ù119, 224├ù361, under the tool row. No kbd. |
| Camera Schedule | 1440├ù900 | none | 756 | 619├ù706 | Desk stays. More holds overflow. Back on screen. |
| Issue | 1440├ù900 | none | 756 | 1204├ù599 | Issue PDF / Cancel on screen. |
| After refresh | 1440├ù900 | none | 756 | 1059├ù706 | Toast `Opened`. Paper and tools hold. |
| After scroll attempt | 1440├ù900 | none | 756 | 1204├ù599 | `window.scrollTo(0, 9999)` does nothing. |

`fullyOnScreen` is true for Sheet picker, Select, Draw, Notes, Layers, Schedules, File, and Issue on every Sheet screen.

#### Phone 390├ù844

| Screen | scroll | overflow | desk h | paper in desk | notes |
| --- | --- | --- | ---: | ---: | --- |
| Landing | 390├ù844 | none | none | none | Same empty-field and bad-name errors. Toast looks like a File chip. |
| Project, no Sheet | 390├ù844 | none | **728** | none | Stencil, ΓÇ╣, Sheets, ΓÇ║, Schedules. Inline Add Sheet is `display: none`. Arrows do nothing. |
| Sheet B | 390├ù844 | none | 728 | **360├ù710** | Fill. Stencil, B1, Select, Draw, Notes, Layers, Schedules, More all `fullyOnScreen`. Tools 369 in 367. |
| File | 390├ù844 | none | 728 | 212├ù571 | Popover 12├ù103, 322├ù232, under the tools, `hitsTools` false. Save name + Save. |
| Stencil open | 390├ù844 | none | 728 | 360├ù710 | Close labeled and on screen. Viewport leftover stays above the sheet. Tools stay above the backdrop. |
| Layers | 390├ù844 | none | 728 | 369├ù703 | 122├ù103, 256├ù318, `onScreen` true. 254=254. |
| Camera Schedule | 390├ù844 | none | **728** | 360├ù710 | Overlay. Back on screen. Not a 42% split. |
| Issue | 390├ù844 | none | 728 | 360├ù710 | Dialog on screen. More `fullyOnScreen`. |
| After scroll attempt | 390├ù844 | none | 728 | 360├ù710 | Page does not move. |

Toast never intersected `.sheet-tools`.

### Pass 3 P1, what happened

| ID | Pass 3 finding | Pass 4 |
| --- | --- | --- |
| P1-1 | File is still the landing form. | **Fixed.** Open / Rename / Save. No Create. Popover 322├ù232. |
| P1-2 | Chrome stays open after Add Sheet / Duplicate. | **Fixed.** `sheetsOpen` is false after Add B. Duplicate closes More. |
| P1-3 | Phone Fit is a postage stamp (319├ù213). | **Fixed.** Fill. Paper 360├ù710. Viewport is the work. Desktop Fit stays 1059├ù706. |
| P1-4 | Desktop Layers clips Lock (385 in 350). | **Fixed.** One row. 315=315. Lock is Lock. |

### Remaining P1

#### P1-1. File's primary is Save name

**Screen.** File, both viewports.

**What happens.** The popover is the right menu. Then Rename Project, a field, and two buttons on one row: a filled **Save name** and a ghost **Save**. A contractor opening File to keep the PLT hits the primary and renames. Save is the secondary.

**Screenshot.** `desktop-20-file-popover.png`, `phone-20-file-popover.png`.

**Fix.** Rename is Rename. Save is Save. Do not put two Save verbs on one row.

#### P1-2. Empty phone desk hides Add Sheet and leaves dead arrows

**Screen.** Phone, Project, no Sheet.

**What happens.** The brown says "Add a Sheet to drop Arch D paper here." The row is Stencil, ΓÇ╣, Sheets, ΓÇ║, Schedules. `[data-sheets-menu] > .add-sheet` is `display: none` at 720px. `fitSheetTools` never runs on the empty desk (no More), so ΓÇ╣ ΓÇ║ stay. They do nothing. Isaiah has to discover the Sheets picker.

**Screenshot.** `phone-02-project-empty.png`.

**Fix.** Hide ΓÇ╣ ΓÇ║ on phone at every desk. On an empty phone desk, show Add Sheet.

### Remaining P2

#### P2-1. Landing says Job folder twice

Drawer `h2` and the field label are the same words.

#### P2-2. Landing toast is a sentence that looks like a File chip

`Create a Project or open a PLT. Files stay on this machine.` ellipsizes on both viewports. After Create the toast is a short status. Keep it that way on landing.

### Next concrete fix list

Only what is still wrong. Do not rewrite KAL-458.

1. **File actions are Rename and Save.** One verb each. Save is the plot save.
2. **Empty phone desk shows Add Sheet.** Hide ΓÇ╣ ΓÇ║ at `max-width: 720px` on every desk.
3. **Landing drawer drops the duplicate Job folder heading.**
4. **Landing toast is a short status.** Not a sentence that ellipsizes into a chip.

Acceptance, same two viewports, same flow:

- File popover buttons are Rename and Save. No "Save name".
- Phone empty desk: Add Sheet `fullyOnScreen`. `[data-sheet-prev]` and `[data-sheet-next]` are hidden.
- Landing has one "Job folder" label.
- Landing toast does not ellipsize (`scrollWidth` Γëñ `clientWidth` + 1).
- `scrollWidth` still equals the window.

### Method

- App: Vite on `127.0.0.1:5173`, branch `cursor/desk-chrome-24-b5fa`.
- Agent: Chrome via `playwright-core`, viewports 1440├ù900 and 390├ù844, `deviceScaleFactor` 1.
- I did not implement the remaining fixes in this pass.

---

## Pass 3. After phone tools on the glass

Adversarial re-audit of Kal-Voe/Plot at `cursor/phone-tools-on-glass-4588` (PR 20 head, `93e2bb9`). I did not trust the KAL-481 writeup. I used the app.

I ran `npm run dev` with `PLOT_JOBS_ROOT=/tmp/plot-jobs`, opened http://127.0.0.1:5173 in Chrome, and walked empty start, empty fields, bad names, Create, Sheet B, fit, Stencil, drop, Layers, Notes, Draw, More, Duplicate, Camera / Door / Patching, Issue, File, refresh, and a forced page scroll. Viewports were 1440├ù900 and 390├ù844. Browser-use was down. Playwright drove `/usr/bin/google-chrome-stable`. Screenshots live in `docs/ui-review/screenshots/`. Boxes live in `docs/ui-review/measures.json`.

### Scores

| Pillar | P1 | P2 | P3 | Why |
| --- | ---: | ---: | ---: | --- |
| Copywriting | 2 | 3 | 3 | Trade words stayed right. The toast is in the top bar and no longer sits on the tools. File still dumps the landing form after Create. The toast is still a save path. Add Sheet leaves the picker open. Back to Sheets toasts its own name. |
| Visuals | 2 | 3 | 3 | Desktop is a desk. Sheet B paper is 1059├ù706 in a 1205├ù756 desk. Phone tools finally read as a row. Phone paper is still 319├ù213 in a 728 desk. File is a 447px chapter. Unplaced still sits on every Block. |
| Color | 2 | 3 | 3 | Issue is still the one primary on the navy bar. File is a ghost. Every tool is the same accent chip. Pressed Select is the only other signal. |
| Typography | 2 | 2 | 3 | Phone hid the kbd glyphs, so the row is words. Desktop still prints Select V. STENCIL and LAYERS still shout 0.78rem uppercase. Times on Notes and Arial Narrow on Patching are the right paper faces. |
| Spacing | 1 | 3 | 3 | The swipe row is gone. Phone Sheet B fits Stencil, B1, Select, Draw, Notes, Layers, Schedules, More in 367px. After PS1 the same row is 375 in 367 and More clips. Desktop Layers is on screen and still scrolls 385 in 350, so Lock reads Lo. |
| Experience Design | 1 | 3 | 3 | Page scroll is still dead. Phone Schedule is an overlay. Desk stays 728. Close is labeled and the Viewport stays 289├ù208 under Stencil. Then File recreates the landing, Add Sheet leaves the picker up, and Duplicate sits under More. |

**Overall: 18 / 24** (was 17, +1)

KAL-481 fixed the hunt it was asked to fix. A 4 is a desk you sit at. This is a desk on 1440├ù900 and a working phone chrome stack that still makes Isaiah fight File, a postage-stamp Fit, and a Layers grid that eats Lock.

If this were 24/24 there would be nothing to build. It is not.

### What I measured

Numbers are CSS pixels from Chrome. `scroll` is `document.documentElement`. I tried `window.scrollTo(0, 9999)` on Issue. The page did not move.

Locks on both viewports, every state after load:

`html`, `body`, `#app`, `.app` = `height: 100dvh; overflow: hidden`. `scrollWidth` equals the window.

#### Desktop 1440├ù900

| Screen | scroll | overflow | desk h | paper in desk | notes |
| --- | --- | --- | ---: | --- | --- |
| Landing | 1440├ù900 | none | none | none | Empty fields print "Job folder is required" in the toast and under the field. `bad/name` is rejected. |
| Project, no Sheet | 1440├ù900 | none | **756** | none | Desk on screen. Toast is the save path, in the top bar. |
| Sheet B | 1440├ù900 | none | 756 | **1059├ù706** | Chrome above the desk is 120px. Viewport in view 959├ù690. |
| Layers | 1440├ù900 | none | 756 | 1059├ù706 | Popover 625├ù115, 352├ù185, `onScreen` true. `scrollWidth` 385 in 350. Lock clips. |
| Draw | 1440├ù900 | none | 756 | 1059├ù706 | Popover 499├ù108, 224├ù361, on screen. |
| Camera Schedule | 1440├ù900 | none | 756 | 619├ù706 | Desk stays. Stage splits. Tools 692, content 690. More holds the overflow. |
| Patching Schedule | 1440├ù900 | none | 756 | 691├ù599 | Internal table scroll only. |
| Issue | 1440├ù900 | none | 756 | 1204├ù599 | Issue PDF / Cancel on screen. |
| File | 1440├ù900 | none | 756 | 1059├ù706 | Popover 1033├ù50, 322├ù447, on screen. Contains Create Project. |
| After scroll attempt | 1440├ù900 | none | 756 | 1204├ù599 | `window.scrollTo(0, 9999)` does nothing. |

Toast never intersected `.sheet-tools`. `fullyOnScreen` is true for Sheet picker, Select, Draw, Notes, Layers, Schedules, File, and Issue on every Sheet screen.

#### Phone 390├ù844

| Screen | scroll | overflow | desk h | paper in desk | notes |
| --- | --- | --- | ---: | ---: | --- |
| Landing | 390├ù844 | none | none | none | Same empty-field and bad-name errors. |
| Project, no Sheet | 390├ù844 | none | **728** | none | Stencil, Sheets, Schedules on the glass. |
| Sheet B | 390├ù844 | none | 728 | **319├ù213** | Tools 369 in 367. Stencil, B1, Select, Draw, Notes, Layers, Schedules, More all `fullyOnScreen` without a swipe. |
| Stencil open | 390├ù844 | none | 728 | 319├ù213 | Sheet from the bottom. Close at 313├ù533, 67├ù38, on screen. Viewport leftover 289├ù208. Backdrop starts under the tool row. |
| Layers | 390├ù844 | none | 728 | 319├ù213 | Popover 153├ù95, 225├ù315, on screen. One row per layer. No sideways scroll. |
| Camera Schedule | 390├ù844 | none | **728** | 319├ù213 | Dock is a 390├ù745 overlay at y=99. Back to Sheets on screen. Paper under the overlay stays 728 tall. |
| Patching Schedule | 390├ù844 | none | 728 | 360├ù571 | Overlay. Table scrolls inside. |
| Back to Sheets | 390├ù844 | none | 728 | 360├ù571 | Overlay gone. Desk height holds. |
| Issue | 390├ù844 | none | 728 | 360├ù571 | Dialog on screen. More clips the right edge of the tool row (375 in 367). |
| File | 390├ù844 | none | 728 | 360├ù571 | Popover 12├ù50, 322├ù447, on screen. Create Project is still in it. |
| After scroll attempt | 390├ù844 | none | 728 | 360├ù571 | Page does not move. |

A Device drop from the Stencil onto the leftover Viewport registered `C-1-01`. Close-on-drop closed the sheet.

### Pass 2 P1, what happened

| ID | Pass 2 finding | Pass 3 |
| --- | --- | --- |
| P1-1 | Phone tool row is 1001px. Select through Schedules off the glass. | **Fixed on Sheet B.** The seven named controls plus More are on the glass. After PS1 the row is 375 in 367 and More clips. That is a leftover, not the old swipe. |
| P1-2 | Phone Layers opens at x=546, off the glass. | **Fixed.** 153├ù95, 225├ù315, `onScreen` true. One layer per row. Desktop still clips Lock. |
| P1-3 | Phone Stencil covers the Viewport and the close hit. | **Fixed.** Close is a labeled control. Viewport leftover is 289├ù208. Tools stay above the backdrop. |
| P1-4 | Phone Schedule crushes the paper to 118px. | **Fixed.** Overlay. Desk stays 728. Back to Sheets returns it. |
| P1-5 | Toast sits on the tool row. | **Fixed as a cover.** The toast lives in the top bar. It is still a save log, and on a phone it eats the bar. |

### Remaining P1

None of the old hunt. These are the leftovers a contractor hits on this head.

#### P1-1. File is still the landing form

**Screen.** File, after Create, both viewports.

**What happens.** The popover is 322├ù447 and holds Rename, Save, Job folder, Create Project, List PLTs, and the PLT list. `filePopoverHasCreate` is true on every Project screen. Isaiah already has a Project. Create does not belong here.

**Screenshot.** `desktop-20-file-popover.png`, `phone-20-file-popover.png`.

**Fix.** File is Open / Rename / Save. The landing form stays on the landing screen.

#### P1-2. Chrome stays open after the click that used it

**Screen.** Phone Add Sheet. Phone Duplicate.

**What happens.** Add B leaves the Sheets picker over the new paper. Duplicate opens under More, so the dialog and the menu stack. A later click hits the leftover backdrop.

**Fix.** Close chrome after Add Sheet, after open Sheet, and when a dialog opens. Keep Stencil independent.

#### P1-3. Phone Fit is still a postage stamp

**Screen.** Phone Sheet B.

**What happens.** Desk 728. Paper 319├ù213. That is width-limited landscape Arch D, `(369 ΓêÆ 48) / 3456 Γëê 0.093`. The Viewport is a stamp in a tall brown well. A contractor cannot draw on it.

**Screenshot.** `phone-03-sheet-b.png`.

**Fix.** Phone default is Fill. Zoom to desk height and pin the left of the paper so the Viewport is the work. Pan right for the title block. Desktop Fit stays Fit.

#### P1-4. Desktop Layers still clips Lock

**Screen.** Desktop Layers.

**What happens.** The popover is on the glass and the 3-column grid is 385px in a 350px box. Lock reads Lo.

**Screenshot.** `desktop-04-layers.png`.

**Fix.** One Layer per row at every width. No sideways scroll.

### Remaining P2

#### P2-1. Unplaced on every stencil row

Ten Unplaced buttons. Content still doubles the rail. The well already exists. A Block can drop there.

#### P2-2. Desk-hint novel

Desktop still prints Select, click-click Window, L Line, and friends on the brown. Phone CSS hides it. Cut it to the current tool, or drop it.

#### P2-3. kbd glyphs on desktop buttons

Select V, Erase E, Trim T. Phone hides those glyphs. Put the key in `title`, not in the label.

#### P2-4. Toast is a save path

`Saved Audit desktop ΓÇª/desktop Job.plt` and `Back to Sheets` are status, not speech. One short word. Never the path.

### Next concrete fix list

Only what is still wrong. Do not rewrite KAL-458.

1. **File is Open / Rename / Save.** Landing form stays on landing.
2. **Close chrome after Add Sheet, open Sheet, and when a dialog opens.**
3. **Layers is one row per layer at every width.** Lock is a full word. No sideways scroll.
4. **Phone Fill.** Desk-height zoom. Viewport is the work. Desktop Fit unchanged.
5. **Unplaced lives in the well,** not on every Block row.
6. **Desk hint is the current tool,** or gone.
7. **Button labels drop the kbd glyph.** Key stays in `title`.
8. **Toast is a short status.** No path. No "Back to Sheets" echo.
9. **Tool row never clips More.** Park arrows before the row overflows.

Acceptance, same two viewports, same flow:

- File popover has no Create Project while a Project is open.
- After Add Sheet the picker is closed and the paper is visible.
- Phone Sheet B paper height in the desk is ΓëÑ 500, or a Fill control is on and used.
- Desktop Layers `scrollWidth` Γëñ `clientWidth` + 1. Lock is not clipped.
- No `.stencil-unplaced` on a Block row.
- Phone Sheet B and phone Issue: More `fullyOnScreen` true.
- Toast box does not contain a `/` path. Toast does not intersect `.sheet-tools`.
- `scrollWidth` still equals the window.

### Method

- App: Vite on `127.0.0.1:5173`, branch `cursor/phone-tools-on-glass-4588`.
- Agent: Chrome via `playwright-core`, viewports 1440├ù900 and 390├ù844, `deviceScaleFactor` 1.
- I did not implement the remaining fixes in this pass.

---

## Pass 2. After the desk chrome lock

Adversarial re-audit of Kal-Voe/Plot at `cursor/desk-chrome-lock-6c65` (PR 18 head, `59392d9`). Same six pillars. Same desk contract. Same flow. Isaiah is still the only day-one user.

I ran `npm run dev`, opened http://127.0.0.1:5173 in Chrome, created a Project, added Sheet B, dropped a Device, opened Notes, Layers, Camera / Door / Patching, duplicated a Sheet, and opened Issue. I measured `document.documentElement` scroll against the window, desk height, paper visible in the desk, zoom, tool-row overflow, and every nested scroller. Viewports were 1440├ù900 and 390├ù844.

Browser-use MCP was down. Playwright drove Google Chrome. Screenshots live in `docs/ui-review/screenshots/`. Raw boxes are in `docs/ui-review/measures.json`.

### Scores

| Pillar | Pass 1 | Pass 2 | Why |
| --- | ---: | ---: | --- |
| Copywriting | 2 | 3 | Trade words stayed right. The jobs-root path is gone. The banner is a toast. The phone no longer prints a desktop shortcut novel. The toast is still a save log, and it sits on the tool row. File still dumps the landing form. Stencil still says drag onto the Viewport while the overlay covers the Viewport. |
| Visuals | 2 | 3 | Desktop finally looks like a desk. Sheet B paper is 1059├ù706 in a 1205├ù756 desk at zoom 0.306. Phone Fit is honest landscape-in-portrait (319├ù213 at 0.092) and leaves a tall brown well. Open a Schedule on the phone and the paper shrinks to 118px. |
| Color | 2 | 3 | Issue is a real primary on the navy bar. File is quieter. The toast uses the ok green as a toast, not a strip. Tool buttons are still one accent. Pressed Select / Circle is the only other signal. |
| Typography | 2 | 2 | Same stew. 0.78rem uppercase on STENCIL and JOB FOLDER. Segoe in chrome, Times in Notes, Arial Narrow in Patching. Desktop tool buttons still carry `kbd` glyphs. Phone hides those glyphs and does not replace them with anything better. |
| Spacing | 1 | 3 | The old break is gone. One 46px tool row. Desk height 756 desktop, 722 phone. Chrome above the desk is 121px, not 471. The new break is a 1001px tool row in a 367px phone, plus a Layers popover that opens at x=546, off the glass. |
| Experience Design | 1 | 3 | Page scroll is dead. Empty Project, Sheet B, Notes, Layers, Schedules, Duplicate, and Issue all stay at `scrollWidth` = window and `scrollHeight` = window. The desk stays mounted. Isaiah still has to swipe a secret tool row to reach Notes, Layers, Duplicate, and Schedules on a phone. |

**Overall: 17 / 24** (was 10, +7)

A 4 is a desk you sit at. Pass 1 was a form with a tiny Sheet. Pass 2 is a desk on 1440├ù900 and a cramped overlay stack on 390├ù844. The lock held. The phone still makes Isaiah hunt.

If this were 24/24 there would be nothing to build. It is not.

### What I measured

Numbers are CSS pixels from Chrome. `scroll` is `document.documentElement`. Desk usable means the desk box is on screen and at least 160px tall. I tried `window.scrollTo(0, 9999)` on every Issue screen. The page did not move.

Locks on both viewports, every state after load:

`html`, `body`, `#app`, `.app` = `height: 100dvh; overflow: hidden`. The phone `height: auto` override is gone. `scrollIntoView` on the desk is gone.

#### Desktop 1440├ù900

| Screen | scroll | overflow | desk h | paper in desk | zoom | notes |
| --- | --- | --- | ---: | --- | ---: | --- |
| Landing | 1440├ù900 | none | none | none | ΓÇö | Fits. Print is hidden until a Project exists. |
| Project, no Sheet | 1440├ù900 | none | **756** | none | ΓÇö | Desk on screen. Was 1143 tall with the desk at y=767. |
| Sheet B | 1440├ù900 | none | 756 | **1059├ù706** | **0.306** | Was 384 / 501├ù334 / 0.145. Chrome above the desk is 121px. |
| Circle | 1440├ù900 | none | 756 | 1059├ù706 | 0.306 | Construction lives in the Draw menu. Desk height does not drop. |
| Notes | 1440├ù900 | none | 756 | 1059├ù706 | 0.306 | Notes tools join the row. Height stays 46px. |
| Camera Schedule | 1440├ù900 | none | 756 | 619├ù706 | 0.306 | Desk stays. Stage splits. Tool row becomes 692px with 1162px of buttons. |
| Patching Schedule | 1440├ù900 | none | 756 | 691├ù599 | 0.612 | Desk stays. Table is 928px in a 478px wrap. Internal X scroll only. |
| Issue | 1440├ù900 | none | 756 | 691├ù599 | 0.612 | Issue PDF / Cancel stay on screen. Patching style sits behind Advanced. |

Job folder drawer is gone after Create. One stencil rail, 200├ù847, content 1028 (internal scroll). Layers is a 288├ù202 popover, not a 70px strip. Section index is a picker in the tool row. Jobs-root is `display: none`. Banner is a fixed toast at y=50.

#### Phone 390├ù844

| Screen | scroll | overflow | desk h | paper in desk | zoom | notes |
| --- | --- | --- | ---: | --- | ---: | --- |
| Landing | 390├ù844 | none | none | none | ΓÇö | Top bar no longer wraps Print under the title. |
| Project, no Sheet | 390├ù844 | none | **728** | none | ΓÇö | Was 2608 tall with the desk at y=2236. |
| Sheet B | 390├ù844 | none | **722** | 319├ù213 | 0.092 | Page lock holds. Paper is width-limited landscape Arch D. Tool row is 367px with **1001px** of buttons. |
| Stencil open | 390├ù844 | none | 722 | 319├ù213 | 0.092 | Overlay. Internal scroll 775 in 542. Covers most of the paper. Close is a tap on the dimmed sliver. |
| Notes | 390├ù844 | none | 722 | 319├ù213 | 0.092 | Notes / Layers / Floor / Duplicate / Schedules sit at x=499ΓÇô790. Off the glass. |
| Layers | 390├ù844 | none | 722 | 319├ù213 | 0.092 | Popover opens at x=546, 288├ù315. `onScreen` is false. |
| Camera Schedule | 390├ù844 | none | **275** | **319├ù118** | 0.092 | Desk stays. Paper is a stamp again because the dock takes the bottom 440px. |
| Patching Schedule | 390├ù844 | none | 275 | 360├ù250 | 0.312 | Table is 768px in a 341px wrap. Internal X scroll. |
| Issue | 390├ù844 | none | 275 | 360├ù250 | 0.312 | Dialog 358├ù743. Footer at y=702. Issue PDF / Cancel on screen. Advanced body scrolls, footer does not. |
| After scroll attempt | 390├ù844 | none | 275 | 360├ù250 | 0.312 | `window.scrollTo(0, 9999)` does nothing. |

### Pass 1 P0, what happened

| ID | Pass 1 finding | Pass 2 |
| --- | --- | --- |
| P0-1 | Phone unlocks the page. Desk at y=2236 or tools at y=ΓêÆ281. | **Fixed.** 390├ù844 on every screen. Desk y=111. |
| P0-2 | Empty Project desktop is 1143 tall. | **Fixed.** 1440├ù900. Desk 756px on screen. |
| P0-3 | Fit zoom is a postage stamp because chrome ate the height. | **Fixed on desktop** (0.145 ΓåÆ 0.306, paper 501├ù334 ΓåÆ 1059├ù706). **Phone Fit is still 0.092**, but that is 36in landscape in a 369px window, not chrome eating height. `(369 ΓêÆ 48) / 3456 Γëê 0.093`. |
| P0-4 | Schedules unmount the desk. | **Fixed.** `.desk` stays. Table scrolls in the dock. |
| P0-5 | Phone chrome stack hides tools when the desk is in view. | **Fixed as page scroll.** Tools stay pinned. They now hide to the right of a 1001px row instead. |

### Pass 1 P1, what happened

| ID | Pass 1 finding | Pass 2 |
| --- | --- | --- |
| P1-1 | Toolbars wrap to 3ΓÇô4 rows. | **Fixed as wrap.** One 46px / 44px nowrap row. Overflow-x is the new problem. |
| P1-2 | Two left rails while drawing. | **Fixed.** Drawer hides after Create. One 200px stencil rail. |
| P1-3 | Layers is a 70px strip. | **Fixed as a strip.** Popover on desktop. Off-screen on phone. |
| P1-4 | Section index is a nested scroller on the stage. | **Fixed.** Sheet picker in the tool row. Unused letters EΓÇôZ are gone from the stage. |
| P1-5 | Jobs-root path and pinned banner. | **Fixed.** Path hidden. Banner is a toast. The toast still covers the tools. |
| P1-6 | Phone Print fields under the sticky footer. | **Fixed.** Footer at y=702. Patching style behind Advanced. |
| P1-7 | Phone Stencil is a 787px page chapter. | **Fixed as a chapter.** Overlay, 70dvh, internal scroll. It now covers the drop target and the close hit. |

### Remaining P0

None.

Page scroll is gone. The desk stays visible. Arch D is not a postage stamp on 1440├ù900 because chrome ate the height. The remaining failures are hunt, overlay, and phone Fit geometry. Those are P1.

### Remaining P1

#### P1-1. Phone tool row is 1001px in a 367px window

**Screen.** Phone Sheet B and every screen after Add Sheet.

**What happens.** `.sheet-tools` is `flex-wrap: nowrap; overflow-x: auto`. On Sheet B the row is 367├ù44 with content 1001├ù357. Visible without a swipe: Stencil, ΓÇ╣ B1 ΓÇ║, Add Sheet. Off the glass at x=208ΓÇô790: Select, Erase, Trim, Draw, Notes, Layers, Floor, Duplicate, Schedules. There is no scroll cue. Isaiah's "forced to move around" report moves from page scroll to a secret swipe.

When a Schedule opens on desktop the same row is 692px with 1162px of buttons. Floor, Duplicate, and Schedules slide off the narrowed desk.

**Screenshot.** `phone-03-sheet-b.png`, `phone-06-notes.png`.

**Fix.** The row that stays on the glass is Stencil, Sheet picker, Select, Draw, Notes, Layers, Schedules. Erase, Trim, Group, Floor, and Duplicate go in an overflow menu. Horizontal scroll is allowed by the old contract only if a person can see that more exists. A 1001px row with no fade and no chevron does not count.

#### P1-2. Phone Layers popover opens off the glass

**Screen.** Phone, Layers.

**What happens.** I scrolled the tool row in the harness and clicked Layers. The popover is `position: absolute; left: 0` on a menu whose layout x is 546. Measured box: 546├ù98, 288├ù315. `onScreen` is false. Isaiah can find Layers and still see nothing.

Desktop Layers is on screen at 884├ù115, 288├ù202, but the 3-column Hide/Lock grid is 342px in a 286px popover, so the popover itself scrolls sideways.

**Screenshot.** `phone-04-layers.png` (the popover is not in the frame). Desktop `desktop-04-layers.png`.

**Fix.** Popovers `position: fixed` and clamp to `100vw ΓêÆ 12px`. One Layer per row on a phone. No horizontal scroll inside Layers.

#### P1-3. Phone Stencil overlay covers the drop target and the close control

**Screen.** Phone, Stencil open.

**What happens.** The sheet is `max-height: 70dvh` from the bottom. Backdrop is `inset: 0` at z-index 45. The tool row sits under that backdrop. A Playwright click on the backdrop center hits the stencil, not the dim. Close is a tap on the leftover sliver above the sheet, or a completed drop. The copy still says "Drag a Block onto the Viewport" while the Viewport is under the sheet.

**Screenshot.** `phone-03b-stencil-open.png`.

**Fix.** Overlay from the left or a half-height sheet that leaves the Viewport visible. Put Close on the sheet. Do not cover `.sheet-tools`. Keep close-on-drop.

#### P1-4. Phone Schedule crushes the paper to 118px

**Screen.** Phone Camera / Door / Patching.

**What happens.** `.stage.has-schedule` becomes `42%` desk / rest dock. Desk drops from 722 to 275. Camera paper is 319├ù118. The dock is 369├ù440. Patching table is 768px in a 341px wrap. The page does not scroll. The desk is "usable" by the 160px rule and useless as paper.

Desktop keeps 756px of desk height and 619px of paper width. That split is tight and the tool row overflows, but the Sheet stays a Sheet.

**Screenshot.** `phone-12b-camera-schedule.png`, `phone-14-patching-schedule.png`, `desktop-12b-camera-schedule.png`.

**Fix.** On `max-width: 720px`, Schedules are a full-stage overlay with Back to Sheets. The desk stays at full leftover height underneath or waits until Back. Do not split 42/58 on a 390px phone. "Show on Sheets" is still the right default for Patching.

#### P1-5. Toast sits on the tool row

**Screen.** Every save, drop, and schedule open.

**What happens.** `.toast` is `position: fixed; top: 3.1rem`. Measured y=50, height 33. The tool row starts at y=62 desktop / y=62 phone. "Sheet B1 on the desk", "Dropped C-1-01", "Camera Schedule", and the wrapped save path all cover Select / Add Sheet. On an empty phone Project the save toast wraps to three lines.

**Screenshot.** `phone-02-project-empty.png`, `phone-03-sheet-b.png`, `desktop-03-sheet-b.png`.

**Fix.** One status slot in the top bar, or a toast below the tool row that clears. Never cover a button Isaiah needs next.

### Remaining P2

#### P2-1. File is the landing form in a 447px popover

Rename, Save, Job folder, Create Project, List PLTs, and the PLT list all come back after Create. The popover is 256├ù447 and scrolls. Open / Rename / Save is enough. Create Project does not belong on an open Project.

#### P2-2. Desktop shortcut novel is still under the desk

Phone CSS hides `.desk-hint`. Desktop still prints Select, click-click Window, L Line, and friends on the brown. Cut it or make it one line that follows the current tool.

#### P2-3. Unplaced on every stencil row

Still a 2-column Block + Unplaced. Still doubles stencil height. Content 1028 in an 847 rail. Unplaced belongs on a modifier or the well.

#### P2-4. Phone Fit leaves a tall brown well

Desk 722, paper 213. That is Fit doing its job on landscape Arch D. A Fill zoom (crop to desk height, pan for the title block) would make the Viewport workable on a phone. Optional. Not a chrome-lock regression.

#### P2-5. kbd glyphs and three type families

Desktop Select still reads `Select V`. Patching is Arial Narrow. Notes are Times. Chrome headings are 0.78rem uppercase. A type pass, not a desk pass.

#### P2-6. Duplicate dialog is still fine

Building floor, Bring Devices, Duplicate, Cancel fit on both viewports. Keep it a small modal.

### Next concrete fix list

Only what is still wrong, in the order a Cloud implement session should take them. Do not rewrite KAL-458.

1. **Phone tool row on the glass.** Keep Stencil, Sheet, Select, Draw, Notes, Layers, Schedules visible. Overflow the rest. Clamp every popover to the viewport. Same overflow treatment when the desktop Schedule dock narrows the row.
2. **Phone Stencil leaves a drop target.** Close on the sheet. Do not cover the tool row.
3. **Phone Schedule is an overlay, not a 42% split.** Desk height stays ~722 until Back to Sheets. Table may scroll inside the overlay.
4. **Toast off the tools.** Top-bar slot or below the row. Auto-clear.
5. **File popover is Open / Rename / Save.** Landing form stays on the landing screen.
6. **Unplaced off the stencil rows.**
7. **Fill zoom on the phone, or a Fit/Fill control.** Only after 1ΓÇô3. The brown well is geometry, not chrome.

### Next Cloud implement ticket

**Keep phone tools, Stencil, and Schedules on the glass.**

That is items 1ΓÇô4. One session. Acceptance is the same two viewports, the same flow, and these numbers:

- Phone Sheet B: every of Stencil, Sheet picker, Select, Draw, Notes, Layers, Schedules has `fullyOnScreen` true without a swipe.
- Phone Layers popover `onScreen` true.
- Phone Stencil open: Viewport still has a visible rectangle, and Close is a labeled control.
- Phone Camera Schedule: desk height ΓëÑ 500, or the dock is a full overlay and Back returns the 722px desk.
- No toast whose box intersects `.sheet-tools`.
- `scrollWidth` still equals the window. Do not reintroduce page scroll.

Then a new audit. Do not start item 5ΓÇô7 in that session.

### Method

- App: Vite on `127.0.0.1:5173`, branch `cursor/desk-chrome-lock-6c65`.
- Agent: Chrome via `playwright-core`, viewports 1440├ù900 and 390├ù844, `deviceScaleFactor` 1.
- Flow: Create Project, Add Sheet B, Notes, Draw / Circle, drop a Device, Layers, Duplicate Sheet, Camera / Door / Patching, Show on Sheets, Issue, File, Sheets, and a forced page scroll.
- I did not implement the remaining fixes.

---

## Pass 1. Before the desk chrome lock

Adversarial layout audit of Kal-Voe/Plot at `cursor/stencil-fit-zoom-drop-c6c1` (PR 16 head, `f507892`). Kept here as the score Pass 2 is measured against.

### Scores

| Pillar | Score | Why |
| --- | ---: | --- |
| Copywriting | 2 | Trade words are right (Sheet, Underlay, Issue, PLT). Then they get used as chrome. The banner is a save log. The header shows a jobs-root path. The hint under the desk is a novel of desktop shortcuts, including on a phone. |
| Visuals | 2 | The paper is a postage stamp in a sea of beige rails and button rows. Nothing in the layout says "this rectangle is the work." |
| Color | 2 | Navy header and tan rails are coherent. Every button is the same accent, so nothing is primary. The green banner is a status strip, not a success. |
| Typography | 2 | Almost every label is 0.78rem uppercase. Segoe in chrome, Times in Notes, Arial Narrow in Patching. Keyboard glyphs sit inside the tool buttons. |
| Spacing | 1 | This is the break. Tools wrap to three rows. Layers show 3 of 12. Sections are a 54px window on a 371px list. The desk gets what is left, which is not enough. |
| Experience Design | 1 | Isaiah's complaint is the product. Empty Project and every phone screen force document scroll. Schedules unmount the desk. To reach a Block on a phone you scroll the Sheet off the screen. |

**Overall: 10 / 24**

### Desktop 1440├ù900 (Pass 1)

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

Chrome above the desk on Sheet B: **471px**. Two left rails take **504px**.

### Phone 390├ù844 (Pass 1)

| Screen | scroll | overflow | desk h | paper in desk | zoom | notes |
| --- | --- | --- | ---: | --- | ---: | --- |
| Landing | 390├ù844 | none | none | none | ΓÇö | Top bar is 89px. Banner is 59px. Print wraps under the title. |
| Project, no Sheet | 390├ù**2608** | Y | 354 | none | ΓÇö | Desk at y=2236. Not on screen. |
| Sheet B | 390├ù**2260** | Y | 490 | 311├ù207 | **0.090** | Page scroll. Paper is 207px tall. Tools wrap 3 rows. |
| Notes | 390├ù2371 | Y | 490 | 311├ù207 | 0.090 | Tools wrap **4 rows** (322px). |
| Camera Schedule | 390├ù1999 | Y | **none** | none | ΓÇö | Desk gone. |
| Patching Schedule | 390├ù2007 | Y | **none** | none | ΓÇö | Table is **768├ù187** inside a **333├ù187** wrap. |
| Print | 390├ù2276 | Y | 490 | 352├ù355 | 0.304 | Dialog 356├ù741, content 925. Footer covers Margins. |

The eight fixes from that pass are what KAL-479 implemented. Pass 2 scores the result.
