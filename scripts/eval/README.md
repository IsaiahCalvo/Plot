# Plot's scores

One score out of 100 per area, read off the built site in a real browser. Run it before and after a change, fix the
lowest line, run it again.

```
npm run site:build
CHROME=<chromium> SITE=dist-site node scripts/eval/run.mjs            # every area, about 10 minutes
CHROME=<chromium> SITE=dist-site node scripts/eval/run.mjs look speed # some of them
```

`OUT=scores.json` keeps the numbers.

| Area | What it checks |
| --- | --- |
| `files-in` | Every kind of file opens; odd PDF pages; bad files refused in plain words |
| `files-out` | PDF, PowerPoint, Visio, Excel, CAD and job files hold every page and mark, and open again |
| `drawing` | Each tool draws, undoes, redoes, and is there after a reload; two windows; no internet |
| `shapes` | A box, an oval or a cloud settles on a square and lets go; a pen held still turns a sketch into a clean shape; an arrow's head keeps its share |
| `plan` | Zoom, fit and Escape inside a Viewport; the page's own fit; the highlighter over dark lines |
| `layouts` | Every page layout: a page, a word and a mark come into view, and what he reads stays put; a Schedule and the Calibrate card stand along the window's foot, not the page's; pages in a split stand level and hold still when another pane is pressed |
| `keys` | Everything can be reached with keys alone, and shows its ring; a menu takes the keys and gives them back; a Block set down with the keys shows its own symbol |
| `windows` | Every button's window fits the screen and shuts |
| `odd` | Faults found by hand once: Back, half-typed words, a quick stroke, Undo in a hurry, a full disk, a part that won't load, a file late after a release, photos, memory; a half drawn line left for another tool, Home or a reload; a press while Home still loads; a window closed with no question, right after a mark or in the middle of a word; a list button pressed twice; Enter on a button with a tool in hand; Escape in a list over a picked mark; a notice or Home's last word on top of page tabs and tools; a dimmed tool that does not say why; a refused edit that says it worked; a read-only job whose Devices can't be picked, whose menus offer what is refused or whose Schedules won't open; a panel opened under a Schedule that fills the canvas; a notice half under an open panel in a small window; the browser's own translation; a browser that saves nothing |
| `online` | Signed in, against a stand-in server (`server.mjs`): share, Undo after it, Send to Survey and Walkthru, access taken away, a reload while the job is still going up, and a server that is slow, down or broken |
| `much` | Too much: 200 files, names of 120 letters, 50 more pages, 14 open jobs. Nothing sticks out, lies on another word or reads "1 files"; Home answers at once |
| `states` | Hover, press and cursor on one of each kind of button, in every window and menu, in light and dark; a press that slides off does nothing; each of them switched off: no frame it never had, no color, words he can still read. A hover the eye can't tell from the ground counts as none. About 3 minutes |
| `look` | Contrast, cut words, no white box behind a symbol in dark, sizes, places and motion, in light and dark, and Windows contrast themes still tell on from off; each row, field and box on a page Plot draws answers the pointer, a picked row stays easy to read, and a right-click never shows the browser's own menu |
| `narrow` | A narrow window: on Home every button in reach, every name with room to read; in a job the side panels, the search and the scale card clear of the tools, and nothing he needs under a panel or cut by a split |
| `actions` | Every action the command search lists (about 260) is run: it works, its window fits, nothing is cut off, no words from the code, one kind of tick box, no button on a line of its own, Escape shuts it |
| `steady` | Home's small pictures never lay the list out again; at rest no screen works more than 15 ms a second; handles, buttons and bars keep one size in every frame of a zoom; the bar over a pick goes with it while a panel opens or shuts |
| `aids` | Helper lines keep one width in every frame of a zoom; a zoom works with the pointer on the bar over a pick; every kind of mark lights up under the pointer; words typed again stand without the frame and handles; a value typed in a small card is kept by a click away; a closet's window has its rows on one line; a plan is sharp again when the screen changes |
| `marks` | A page with 1,500 drawn marks: how long it stands still when it opens, while a mark is drawn, picked, moved, deleted or undone, and in a zoom; after a run of edits it looks as a fresh paint draws it |
| `clash` | Every tool and a pick of each kind, with and without a side panel, in three window sizes: nothing lies over a button or a grabber, the mouse says what a grabber is, a list says its value, Fit page centers the page. `SIZE=1440`, `1180` or `920` runs one size: run the three side by side |
| `fingers` | Two fingers on the plan, by real touches: with each tool on, with a menu open, from a Device. They zoom and change nothing else, and one finger still pans, picks and shuts a menu. A finger held on a row, a tile or a tab opens its menu, with the browser's own right-click kept away, as on an iPad. |
| `wander` | Plot used in random order, 50 steps a run. After each step the window is whole and the keys work; at the end Undo back to the first moment gives the job as it was opened, Redo gives every step back, and a fresh start paints the same. `EDITS=1` works mostly on the job itself. `SEED=7` brings one run back, `LOG=1` names its steps |
| `drags` | Every list he can put in another order (Projects, Layers, Pages, page tabs, job tabs, Legend rows, Abbreviations), filmed frame by frame: the row lifts, the others make room, it lands with no jump, the order is kept and Escape puts it back |
| `presses` | One press changes one thing: with both side panels open Snap and Lock view move no bar, rows that come or go in the Properties panel take the others along in a glide, going into a plan and out glides the bars, and no ordinary press builds the whole page again |
| `snap` | Nothing jumps: every button on Home, in the tools and on the rails is pressed and what else moves is filmed; rows glide when one is added, removed or undone, a window glides to its new height when an error shows, a wire clicked in the wiring diagram leaves the picture where it was, and a dropped row goes to its new place and never back to the old one first |
| `motion` | Every menu and window, frame by frame: its time, its curve, its slide, coming and going |
| `slow` | The same work on a computer four times slower: page turns, picks, drags, undo, panels |
| `big` | A very big job, 1,500 Devices on 27 pages: opening it, a pick, a drag, Undo, a page turn and each long Schedule |
| `speed` | Waits in milliseconds and frames that came late. Runs alone, after the rest |

A line that falls short names what it saw. Speed depends on the computer: compare runs on the same one.

Switches for any area: `ONLY=<words>` runs the lines whose name has them, `TRANSLATE=§` runs it with a stand-in for the browser's own "Translate this page" on (`translated.mjs`), and `KEEPS_NOTHING=1` in a browser that lets the site save nothing.
