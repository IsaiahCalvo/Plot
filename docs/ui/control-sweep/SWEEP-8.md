# Control sweep 8 and flash hunt (2026-11-09)

Isaiah's rule, 2026-10-06: every control does what it says. No dead buttons. And since 10-21: no flash or jump anywhere.

Items 14 to 16 of the Nov 9 polish plan. Sweep 7 stopped short on an Oct 20 build; about 60 merges landed after it.

## How it was checked

All eight parts of the sweep (`node scripts/control-sweep.mjs --shard 1/8` … `8/8 --site <frozen copy> --out <dir outside the repo>`, then `--merge 8`), three parts at a time on 4 CPUs, 25 to 75 minutes a part. One frozen copy of the test site, built from the PR #33 branch at 786ef765, at 1440 x 900 in Chromium. No part needed `--resume`; no try broke.

Every try: `sweep-8-run.md`.

## Coverage

4,912 tries over 227 surfaces: 4,423 did what they say, 270 were left out where a surface says so, 56 were refused with words that say why, 90 changed the job where the desk does not show it (Layer and arrowhead picks, as in sweeps 1 to 7).

## What was dead or wrong

| Control | Where | Expected | What happened | Fixed? |
| --- | --- | --- | --- | --- |
| Work in this view | An added view's right-click menu | Viewport mode starts in that view | Nothing. The row kept the frame node the right-click landed on; the menu's own pick draws the Sheet again, so its double-click went to a node off the page | Yes (`enlarged-plan-menu.ts`: the frame is looked up by the view's id when the row is pressed) |
| Tap cell | Intercom and Paging Schedule | Words that are not a wattage are refused with a reason | "Sweep 3" was dropped and nothing was said ("5" becomes "5 W @ 70 V") | Passed to "Make input fields accept only valid input" |

## Checked and not a bug

- **Issue, then Cancel** (41 tries) leaves the job and the paper as they were.
- **A pick that is already on** (On, twice; A to Z on a list already in order; Faded on a faded underlay; the open Sheet's own row).
- **"Same as its Typical" / "Same as its Type"** in a Cable or Typical cell (12 `nottaken`): the cell shows the Typical's own value, not those words. The runner looks for the words.
- **Bill of Materials, Manufacturer and Part Number** on a counted row: typing is refused and the status line says why.
- **Break** read as wrong: Break takes two points since Nov 2 and the check gave one. The check now types `@` for the second (`control-sweep-r5-modify.mjs`).

## Flash and jump hunt

On the same build, then again on the build with the fixes:

| Tool | What it ran | Result |
| --- | --- | --- |
| `flash-sweep.mjs` | 47 chrome controls on each of 18 Sheets, and on 4 with a Schedule open | 0 full paints, 0 replayed fades |
| `perf/slow-sweep.mjs` | 95 controls (dock too) on each of 19 Sheets | 0 full paints |
| `errors/error-hunt.mjs` | every Sheet, pane, panel button and schedule column | no page or console errors |
| `errors/jump-film.mjs` | 50 filmed steps | nothing abrupt that should move |
| `check-*-walk.mjs` (six), `flash-fixes-walk.mjs`, riser / schedule / wall films | the Oct 21 and 22 fixes | all pass, 0 flashes |
| `flash-film-sweep.mjs` (new) | 2,160 filmed presses: 17 Sheet kinds, 4 left panes, a picked Device, an open Schedule | one real flash, below |

`flash-film-sweep.mjs` presses every control outside the desk and films each press. `flash-still-diff.py` counts a flash only where the screen ends as it began: pixels that are the same before and after the press but differ in a frame between. A menu fading in or a pane sliding is left out by that rule.

### Found and fixed

- **The Menu button rebuilt the whole app when any left panel was open**, and the desk blinked (5,928 px in the film). The rail opens a panel in place, so the last skeleton was behind the screen and `menuPaint` refused. Edits the screen already shows now pass (`caughtUp`). After: 0 full paints with each of the ten panels open, 9 px in the film.
- **A tooltip came back 700 ms after a press** on a button that draws itself again (Pan and other dock tools, Undo, Redo). It now stays away until the pointer leaves and comes back (`tooltip.ts`).

### Seen and left

- **Arming Place marker with a left panel open slides the paper** to bring the Viewport into view, and Esc slides it back. Both glide. It is the desk's own rule (`startCamera`: "Placing a Marker needs the Viewport on screen").
- **The dock goes from two rows to one** when a wide left panel (Libraries) narrows the desk. It changes form in one frame mid-slide.
- Fold headers in the right panel, the pane slide, the toast and the Saved / Saving chip all move as they are meant to; the film flags them and a person rules them out.

## Speed (item 16)

Arming a tool and the Delete confirm no longer rebuild the screen: 230 arm and Esc presses on B01, C01, G02, L01 and A02 were all in-place patches, 32 to 96 ms by Event Timing with three sweep parts running beside them. Delete's confirm opens in 56 ms. Steps file: `scripts/perf/steps-arm-delete.mjs`.

"Snap settings" read 1,000 ms in `slow-sweep.mjs`. It is the runner: the menu is on screen 20 ms after the click (measured per frame).

## What is left

- The two "seen and left" items above, if Isaiah wants them changed.
- The film sweep does not press inside the desk (drags, handles). Those belong to "Fix drag and scale feel".
