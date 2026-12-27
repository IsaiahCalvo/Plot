# Whole set view

**For Isaiah, in short:**

- One more way to look at the job: every Sheet laid out on one canvas, stacked like the pages of a PDF. Scroll down through the set, or zoom out and see it all at once.
- Each page is the real Sheet: title block, plan, every view, tags. An edit on one page shows on every page that shows it, in the same step.
- You work right on the page. Click a Device and it is picked; drag it and it moves. Double-click a plan to work inside it (only the plan moves, the pages hold still), and double-click a riser box or a detail to open it, as on a single Sheet.
- The page in the middle of the screen is the current page. The Sheet tabs, the title block and the right panel follow it as you scroll. Click a Sheet in the tabs or the Sheets pane and the canvas goes to that page.
- Two layouts: **One column** (a PDF in continuous scroll) and **Grid** (every page at once in rows, like pages on a canvas in Figma or Rayon). The grid opens with the whole set in view.
- Turn it on from the view button in the bottom strip (beside the zoom), or the command "Whole set". "One view" goes back. Plot keeps your choice per job in this browser.
- Plot is a desktop app. Under 768 px wide the whole set falls back to one view.

## The job

Show every Sheet of the job as a page on one canvas with one camera, and let him do everything he does on a single Sheet right there, without a separate "editing" step. It is a view mode, not a new document: nothing about it is saved in the PLT.

## How others do it

| App | What it does | What Plot takes |
|---|---|---|
| **Bluebeam Revu** | Page Display: Single Page, **Continuous** (pages stacked, one scroll), Continuous Facing (two across). The page in view is the current page; the page box and thumbnails follow the scroll. Page Up and Page Down go a page at a time. Markups work on any page in continuous mode. | Continuous scroll, the current page following the view, Page Up / Page Down, editing on any page. |
| **Adobe Acrobat** | Single Page Continuous is the default. Zoom keeps the point under the cursor. The page number box follows the page that fills most of the window. | "Most of the window" picks the current page. |
| **Figma** | Frames sit on one infinite canvas; the frame name is drawn above each frame; the selected frame's name turns blue. Shift+1 zooms to fit everything. | The name above each page, blue on the current page; the grid as an overview that opens fitted. |
| **Rayon** (the chrome contract) | Pages are frames placed on the model canvas; the Page panel lists them, and clicking one goes there. | The Sheets pane and the tabs are the page list; 28 px controls, 12 px type, Lucide icons. |

## One canvas, one camera, Plot's camera

There is no new zoom. The board's camera is the desk's camera: the same zoom range (`camera.ts`), but the board goes out to 1% (`BOARD_MIN_ZOOM`) so a set of 100 Sheets fits the window, the same wheel rule (`wheel.ts`, from Survey: a wheel or two fingers pan, a pinch or Ctrl+wheel zooms about the cursor), the same zoom readout and stepper in the bottom strip. A middle-button drag or Space+drag pans. Page Up and Page Down go to the next or previous page, Home and End to the first and last.

The board is in paper pixels (96 per inch at 100%). Every page keeps its own paper size; a 36 x 24 in canvas prints on 11x17 (`paper-tokens.ts`), so pages line up.

- **One column**: pages centered in one column, 1 in apart, in set order.
- **Grid**: pages in rows by Section, in the order a set is bound: A, B, C and on. Short Sections share a row, and a Section breaks across rows only when it is longer than a row (UI audit 8: one row each put L to T below the fold). The pages stand in the same columns on every row. Each Section's name ("G · Wall Layouts and Rack Elevations") stands on a line over its first page's own name, at every zoom down to about 2%; when page names no longer fit, it takes their place (`sectionNameAt`). Until 2026-12-24 a bare letter sat in a margin beside the row at the zoom the grid opens at; Isaiah could not tell what the letters meant (KAL-1002). How many go across is picked so the pages show largest in the window left between the page tabs and the dock (`sectionAcross`). It opens with every page in view, clear of the tabs and the dock; a set too big to fit even at 1% starts at its first page.

Each page has its name above it (Figma's frame label): `B01 · First Floor Plan`, 12 px, gray; blue on the current page. Clicking the name makes that page current. The names live in a layer of their own over the board, so moving them never makes the browser draw the pages again.

## One desk, many pictures

The split view already answers how to show many Sheets with one working desk (`../split-view/DESIGN.md`): the desk is one instance with module state and fifty global lookups, so there is still exactly one desk.

- **The current page is the real desk.** The desk region is shrunk with four insets to the part of the current page that is on screen, and its camera is pinned so its paper lands exactly where the page is on the board (same zoom, same top left). Every tool, mode, double-click and key works there unchanged: picking, dragging, drawing, Viewport mode's two cameras, Title block mode, slice 2's double-click on a page Plot draws.
- **Every other page is a picture** (see Pictures below). When the browser can't make pictures, a page falls back to a live view: the same paper the desk draws (`renderPaperHtml`) inside its own shadow root.
- **Click another page to work on it.** A press on a page draws that one page live, to find the Device under the press, and makes it the current page: the desk moves onto it and the Device is picked in the same click. Nothing on screen moves.
- **One press drags or draws.** A drag that starts on a Device on another page makes that page current and drags the Device in the same press (Viewport mode on the plan under the press, as a double-click gives). With a tool armed, a press on another page makes it current and starts drawing there. The desk is pinned exactly where the page was, so the press lands on the same point (`src/shell/press-handoff.ts`).
- **The canvas moves, the desk waits.** While the board pans or zooms, the desk is hidden and the current page shows as its picture (or live, when he has just changed it and the picture is behind); 140 ms after the camera rests, the desk is pinned onto it again. The two draw the same paper, so the swap does not show.
- **The current page follows the view.** When the camera rests and another page fills more of the window than the current one (Acrobat's rule), that page becomes current: the tabs, the title block and the right panel follow. Not while a mode, a drag or a tool is in progress.
- **The page list.** The Sheet tabs and the Sheets pane are the page list. Picking a Sheet there brings its page to the top of the window at the zoom you have.

## Viewport mode, Title block mode, generated pages

- Double-click a plan on the current page: Viewport mode as on a single Sheet. The board is frozen with the sheet camera (AGENTS.md: two cameras); the wheel moves only that view's plan. Esc goes back.
- Title block mode works the same way; the board pans for it.
- On a page Plot draws (riser, wall layout, panel layout, detail, schedule), one double-click opens what is under the pointer (slice 2's rule), because the desk is on that page.

## What moves the desk's camera

Anything that used to move the desk's camera (a zoom step, Zoom to selection, a reveal after a pick from a table, Ctrl+1) still runs on the desk; the board then follows, so the page stays under the desk. Fit sheet (Ctrl+0) in the whole set fits the current page in the window and moves the board to it. It glides there in 220 ms, as a single page does (KAL-1020). Closer than the sharpest picture the current page draws itself; its picture stays until its plan is drawn, so a zoom never starts on a white page.

## Turning it on and off

- The view button in the bottom strip (Lucide `columns-2`, the split button) opens: One view, Split left and right, Split top and bottom, Split in four, **Whole set: one column**, **Whole set: grid**. The whole set and a split never show at once: picking one ends the other. The button turns blue while either is on.
- Commands: **Whole set**, **Whole set: one column**, **Whole set: grid**, **One view**, **Next page**, **Previous page**.
- Entering keeps the current page exactly where the desk showed it, then you zoom out. Leaving fits the current page on the single desk.
- Per job, per browser: `localStorage["plot.wholeSet.v1:<job path>"]` holds `{ on, arrange }`. Every read and write is in `try/catch`; blocked storage starts in one view.

## Performance

The Sample School has 21 Sheets. Target: 60 frames a second while panning and zooming at 1440 x 900.

- Pages are not laid out or painted during a pan or a zoom: each frame draws the pictures on one canvas the size of the window.
- An edit draws again only the pictures whose Page changed.
- `scripts/perf/whole-set-lag.mjs` measures a real job: how long until every Sheet shows, frame times while it zooms, pans and opens the left rail, and whether the rails move or are built again.
- `scripts/whole-set-look.mjs` measures frame times while it scrolls the set and zooms out on the built site.

## Pictures

2026-12-24, KAL-1004. Every page used to be a live page: on a 73 Sheet job the browser laid out and painted all of them on the one thread that also answers the mouse. A zoom froze for minutes, plans came in one by one, and each frame of the left rail opening moved them all.

- **Workers draw them.** `set-picture-worker.ts` makes the Page's PDF with the same code that prints it, on the desk's own paper (the whole drawing canvas, not the 11x17 print; layers set to Don't print show), and turns it into a picture. Up to four workers, one fewer than the computer has cores.
- **One small picture of every Sheet, sharper ones for what is on screen.** 512 px wide for all; 1024 to 3840 px for the Sheets in view, let go again past 180 MB.
- **They are there before he asks.** Four seconds after a job opens, the workers start on its pictures off to the side. With the whole set off they wait until the mouse and keys have rested for 1.5 seconds: drawing during a zoom right after opening cost a 0.3 second stall, now 0.05. They are kept in this browser (IndexedDB `plot-set-pictures`, the last 30 jobs), so the next time every Sheet shows at once, and each is then checked against the job.
- **An edit is cheap.** A plan's file goes to a worker once; after that only the job's changed fields go. Each Page has a mark made from what it draws: same mark, same picture.
- **The desk takes over without a blink.** From 360 px wide the current page is the real desk; smaller, it stays a picture. While the desk draws its floor plan the picture stands in (`ws-desk-wait`), and once he picks or draws, the desk shows over it (`ws-desk-over`).

## Files

- `src/shell/whole-set-layout.ts`: pure. Page rectangles for each arrangement, which pages are near the view, which page is current, the camera to show a page, storage. Tested in `test/whole-set.test.ts`.
- `src/sheet/set-pictures.ts`, `set-picture-worker.ts`, `set-picture-job.ts`, `set-picture-store.ts`: the pictures, the worker that draws them, what the job sends it, and where they are kept.
- `src/shell/whole-set-paint.ts`: the board's canvas.
- `src/sheet/set-page.ts`: a page's place on the board; it takes presses, and draws itself live when it must.
- `src/shell/whole-set.ts`: the board, its camera and gestures, pinning the desk, the commands.
- `src/sheet/desk.ts`: a pin hook, so the board can place the desk's paper (`setDeskPin`). No other change.
- `src/shell/split-view.ts`: the whole set rows in the view menu; a split ends the whole set.
- `src/styles/whole-set.css`.
