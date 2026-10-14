# Bughunt 25: bughunt 24's left list, then a one-storey school wing from scratch

Run 2026-10-13 on `claude/gallant-brahmagupta-12ilw6`. Part 1 acts on bughunt 24's "Left" list. Part 2 builds a different kind of job from hunt 24's office, the way Isaiah would, issues it and reads every page against the Schneider guide (`docs/design/schneider-guide/`). Each ruling is made by Claude, dated in `docs/spec/v2/typicals-decisions.md` ("Bughunt 25"), and Isaiah may overrule it.

How: `plot` (headless) built the job on a throwaway jobs root inside the worktree (deleted after). The desk ran on the Vite dev server on 127.0.0.1 in Chromium at 1440 x 900 and 390 x 844 through Playwright (`scripts/bughunt-25-desk.mjs`, steps in `scripts/bughunt-25-steps.mjs`, one step per run). The issued set (20 pages, 21 with a second plan Sheet) was read with `pdftotext` and PyMuPDF, and every page was drawn with `pdftoppm` and looked at; C01 and H02 up close.

Tests: `test/bughunt-25.test.ts` (6). Each fails before its fix and passes after.

## Part 1: bughunt 24's left list

### 1. A Device that prints on no plan (Medium)
- Now: Issue lists them, one row per Sheet and Layer, by tag, with Show me on the first: "B01 hides the WAPs Layer, so WAP-1-01, WAP-1-02, WAP-1-03, WAP-1-04, WAP-1-05 and 3 more print on no plan, yet the schedules and the Bill of Materials list them. Show WAPs on B01 to print them." A Don't print Layer reads "The Cameras Layer is set to Don't print, so C-1-01 prints on no plan, ... Turn printing back on for Cameras to print it." The same rows reach `plot job issue` (`issue-checks.ts offPlan`, `print-ui.ts`).
- A Layer hidden only by an Isolate is left to the isolation warning; its words are unchanged (`test/layers-v2.test.ts`).
- Checked on the desk: WAPs hidden on B01, Issue shows the row; Show me opens B01, picks WAP-1-01 and the status line says it is on a hidden Layer (bughunt 24's words).

### 2. Search by tag with spaces (Low)
- Now: a space reads like a dash. "wap 1 01", "cr 1 02" and "ic102" each find their Device on the desk (`find-search.ts tagRank`).
- Not fixed, on purpose: "c 1 05" still draws a Circle. C is Circle's short name, and Space after a short name runs it, as AutoCAD's command line does. Type "c105" or "c-1-05". Ruled.

### 3. `plot job issue --out` with a full path (Low)
- Now refused: "Give --out a file name, like Set.pdf, not a full path. The PDF goes in the job folder." A Windows path (`C:\...`) too (`commands-job.ts`).

### 4. A mezzanine below grade
- Left alone, as asked.

## Part 2: the North Wing

Job "Elm Street Elementary North Wing" (`scripts/bughunt-25-job.ts`, plan from `scripts/bughunt-25-plan.mjs`, "Not a real building" on it): one storey at 1/8" = 1'-0", a corridor between classrooms, MDF (120) at the west end and IDF 1 (140) at the east; the entry intercom (A9) at Vestibule 100; a vehicle slide gate (D2) on the fence; card reader doors 101, 110E and 120 on ACP-1-01 (AC42) in the MDF; three corridor domes and one at the vestibule; an outdoor pole camera in the lot (N12); a WAP in the library and each classroom; two old analog cameras and an old WAP in the corridor marked Remove, and the vestibule dome later marked Existing.

### Found and fixed

1. **Old Devices to remove printed a whole detail page (Medium).** The two analog cameras marked Remove kept their Block's Typical, the generic mini-dome (numbered N13 in this job). The set printed O02 "Camera Type N13 Detail" and a Legend row for it, though EDC installs nothing there, and their bubbles read "A1 | N13", as if a new cable were going in. Now a Typical that only Existing or Remove Devices name prints no detail and no Legend row, and their bubbles print "--" in both halves. The set went from 21 pages to 20 (`detail-sheets.ts typicalsInSet`, `tag-bubble.ts bubbleTextOf`).
2. **H02's Power Budget ran past the frame (Medium).** An AC42 with three doors and the intercom's relay row widened the right column; the panel views kept 47 percent of the page, so the Power Budget and its footnote crossed the frame by about an inch. Now the views give up width, down to 40 percent, first (`panel-layout/pages.ts`).
3. **The cover crowded its Systems line under the name (Low).** With no site, address or submittal, the Systems line sat 3 pt under the 36 pt name, and its wrapped second piece ("Network") hung 39 pt lower, the loose pitch. SE-011 leaves a blank line under the name and sets those lines 1.2 times apart. Now the first line under the name keeps that blank line, and a wrapped line keeps its own pitch (`front-layout-cover.ts`). The Sample School has a site line, so its cover is unchanged.

### Tried and held up

- **Snap and polar tracking:** both on by default (their buttons pressed); Line on the 0° guide shows "Set another point or type a distance", and a typed 40 makes a Line 40'-0" long at the Sheet's scale (4.091 in on Arch D at 3/64" on 11x17). F10 turns polar off and on. Plot's Line is one segment (Polyline chains), so a second typed length starts nothing; that is the tool as built, not a bug.
- **Fillet / TTR / Hatch:** a Rectangle, F with P (Whole Polyline) and radius 5 rounds all four corners; TTR radius 6 touches the Line and the Rectangle's side exactly (a 6'-0" Circle); H shows the area on hover and fills the rounded Rectangle ("Hatched the area"). Five Ctrl Z take all of it off, five Ctrl Shift Z put it back, a reload keeps it.
- **Rail:** the gate intercom shows D2 by hand, Cable A7,E1, Switch SW-IDF 1 port 4; the pole camera shows Verkada CD63-E and N12; a camera to remove shows its Typical list as any camera.
- **Two Sheets, rename, reopen:** Search "add a sheet" makes B02; renaming the Project from Search's "Project name" renames the PLT ("Elm Street North Wing.plt"), and a reload reopens it.
- **Phone width (390 x 844):** A01, B01, C01, G02, H02 and L01 with no sideways scroll; the gate found by Search with its card; the Issue dialog whole.
- **The issued set:** A02's Legend lists A6, A9, D2, N1, N12, W1 and the Device Status marks; C01 draws both closets on one floor, "(1) A1, (1) L on to MDF (120)" for door 110E homed to the IDF; G02 and G03 count incoming cables right ("(8) A1, (2) A7, (1) L" at the IDF); G04 gives every cable a length and termination, the gate's relay pair "at the door"; G05 buys 17 Devices; G06 lists the three to remove; I01 has the gate as its own controller; L01 draws A6, A9 and D2 with "Gate Operation"; N01 marks C-1-04 "(Existing)"; O01 and T01 their details.

## Left, with a recommendation

1. **Two library Typicals share N1 (Medium).** `lib-camera-n1` (Interior Fixed Mini-Dome, the generic C Block's) and `lib-camera-vk-n1` (Verkada Fixed Dome) are both N1. A job with both gives the second the next free number (N13 here), which is another library Typical's code, so O01's N12 note "gets the NetWay pole switch (N13)" names the wrong Typical in this job. Recommend: give the generic mini-dome its own library number.
2. **"c 1 05" draws a Circle (Low).** Ruled as AutoCAD's Space. Recommend: leave it; if Isaiah types spaced camera tags often, offer the tag in the list before Space runs the short name.
3. **An empty plan Sheet issues with no word (Low).** B02 added and left blank prints a blank plan page; Issue warns only when a plan Sheet has Devices and no floor plan. Recommend: warn "B02 is empty" with Show me, or leave a new blank Sheet out of the set until something is on it.
4. **An Existing Device keeps its switch port (Low).** Marking C-1-04 Existing after Land all left port 2 of SW-MDF unlisted on D01, a gap between ports 1 and 3. Recommend: free the port when a Device stops being EDC's work, or leave the gap and say why on D01.
5. **The riser's patch panel count leaves out intercoms (Low).** C01's MDF patch panel reads "(2) A1" while SW-MDF lands four Devices; the intercoms' cables draw on the door side of the closet instead. Recommend: check against Schneider's risers whether an intercom's PoE cable counts at the patch panel.
6. **A mezzanine below grade (Low, from bughunt 23).** Still refused; leave it until a job has one.

## Overlaps

Other helpers ran beside this hunt. Shared: `docs/spec/v2/typicals-decisions.md` (appended). `test/layers-v2.test.ts` pins the isolation warning's words; this hunt left them.

## Gates

Run on the branch with every fix, in the shared heavy slots:

- `npx tsc --noEmit`: clean.
- `npx vitest run --maxWorkers=1`: 403 files, 4,123 passed, 3 skipped, none failed. `test/bughunt-25.test.ts` (6) passes.
- `npm run test:walk` (throwaway jobs root): 97 steps, 0 failures.
- `npm run test:rail`: passed at 1366 x 768, 33 states, none scrolls.
- `npm run test:rebuild`: 25 of 25 pages match.
- `npm run site:build`: built (37 files, 13.82 MB).
