# Bughunt 24: bughunt 23's left list, then a two-floor office from scratch

Run 2026-10-13 on `claude/gallant-brahmagupta-12ilw6`. Part 1 acts on bughunt 23's "Left" list. Part 2 builds a small new job the way Isaiah would and tries to break today's features: the rail's group and library Typicals, Search by tag, PDF layers and page labels, Layer Don't print, Isolate and Match, and Hatch. Each ruling is made by Claude, dated in `docs/spec/v2/typicals-decisions.md` ("Bughunt 24"), and Isaiah may overrule it.

How: `plot` (headless) built the job on a throwaway jobs root inside the worktree (deleted after). The desk ran on the Vite dev server on 127.0.0.1 in Chromium at 1440 x 900 and 390 x 844 through Playwright (`scripts/bughunt-24-desk.mjs`, steps in `scripts/bughunt-24-steps.mjs` and `-steps2.mjs`, one step per run). The issued set (20 pages) was read with `pdftotext` and PyMuPDF (page labels, bookmarks, PDF layers); every page was drawn with `pdftoppm` and looked at, C01 up close.

Tests: `test/bughunt-24.test.ts` (6). Each fails before its fix and passes after.

## Part 1: bughunt 23's left list

### 1. D2's notes read "Door Operation" on L01 (Low)
- Now: a door Typical's operation heading comes from its wiring's own notes when they name an operation, else from its kind. The issued L01 heads D2's notes "Gate Operation"; A1 to A10, B5, C1, C2 and D1 keep "Door Operation" (`typical-gen-input.ts notesOf`).
- Checked: a job with D2 and A9 issued from `plot`: L01 prints "Gate Operation" over D2 and "Door Operation" over A9. The Sample School holds no D2; the rebuild proof is in Gates.

### 2. The intercom's Typical list hid A9 (Low)
- The rail's "From the EDC library" row (added today) did not solve it. It offers library Typicals of the Device's kinds, and an intercom's kind is "intercom", which the library has none of; A9 and D2 are door Typicals. An intercom whose Block names A9 (every new job) already saw every door Typical through that default, but an older job's IC, whose Block names none, saw nothing.
- Now: an intercom's list also offers the door Typicals an intercom runs (their wiring holds an intercom part: A9 and D2), before the job holds them. Other door Typicals stay off it; a pick of an intercom and a camera gets neither (`rail-typical.ts intercomDoorTypical, allIntercoms`, `typical-fields.ts`).

### 3. A mezzanine below grade (Low)
- Left alone, as asked.

## Part 2: the Two Story Office

Job "Two Story Office" (`scripts/bughunt-24-job.ts`, plans from `scripts/bughunt-22-plans.mjs` levels 1 and 2, "Not a real building" on each): MDF (110) on the first floor, IDF 2 (210) on the second with a backbone "N1, (2) A1" to the MDF; the entry intercom (A9) at Vestibule 100, card reader doors 101 and 110 and stair door S2A on ACP-1-01 (AC42) in the MDF; three CD43 domes and two WAPs on the first floor, two domes and two WAPs on the second.

### Found and fixed

1. **Search picked a Device the plan hides, and said nothing (Low).** With Cameras isolated on B01, Ctrl K "wap101" opened B01 and picked WAP-1-01 in the rail, but the plan showed nothing and nothing said why. Now the status line says "WAP-1-01 is on the WAPs Layer, hidden on B01. Show WAPs in the Layers panel to see it." The same words show for any Show me that lands on a hidden Device (`find-commands.ts hiddenDeviceWords`, `main.ts showDevice`).
2. **A copy of an isolated Sheet lost its way back (Medium).** Duplicate Sheet on an isolated B01 copied the hidden Layers but not the isolation: the copy hid every Layer but Cameras, with no "Isolated" bar, no Unisolate, and no Issue warning, so its doors, panel, intercom and WAPs would have left the issued plan unnoticed. Now the copy is isolated the same way (`duplicate.ts cloneSheetForDuplicate`).
3. **Deleting the only isolated Layer left the Sheet hidden (Low).** Isolate a Layer of his own, then delete that Layer: every other Layer stayed hidden and the bar went away, with nothing to Unisolate. Now the Sheet unisolates, every Layer's Hide back as it was before (`layer-actions.ts deleteLayer`).
4. **The Legend named network Typicals by their heading (Low).** A02's Typicals list read "Installation and Wiring Detail, Wi-Fi Access Point, Ceiling (Grid and Hard Lid), CAT6" for W1, where A6 and N1 read what they are. J, W, U and M Typicals all printed their detail heading first ("Elevation Detail, IDF Rack, Two-Post", "Detail, Wireless Lock Gateway ..."). Now "Installation and Wiring Detail", "Elevation Detail", "Layout and Wiring" and "Detail" count as stock headings for every kind; a title he typed still leads (`front-data.ts typicalIndexTitle`).

### Tried and held up

- **Layers (Alt 2):** Don't print on WAPs from the row, Ctrl Z, Ctrl Shift Z: the PLT, the button's pressed state and the toast ("WAPs stays on the desk and won't print") agree each time. Pressed three times fast, it ends where three presses should. Isolate Cameras from the row's menu: the "Isolated: Cameras" bar, saved; after a reload the bar is still there on B01 and absent on B02; Unisolate, Ctrl Z, and the isolation is back.
- **Match Layer:** WAP-1-01 picked, Search "match layer", a click on C-1-01: WAP-1-01 moves to Cameras; one Ctrl Z puts it back on WAPs.
- **Hatch (H):** "rec" draws a rectangle on B01's plan, H shows the area on hover, a click fills it (ANSI31 on Shapes). Ctrl Z, Ctrl Shift Z, a reload, B02 and back: it stays. A hatch then Ctrl Z, Ctrl Shift Z, Ctrl Z in one burst ends with no hatch on disk or desk. With Shapes hidden by an isolation, H over the hidden rectangle shows no area and fills nothing ("Click inside an area that lines, walls or arcs close on every side.").
- **Search by tag:** "c201" and "C-2-02" from B01 open B02 and pick the dome; "ic101" picks the intercom; "IDF 2" picks the closet's tag.
- **Rail, two domes picked (Shift):** one "Typical and cable" section with a 2, "Same as the Block: N1", the job's Typicals, then "From the EDC library" N7 to S2. N14 from the library goes on both and into the job ("N14 added to this job and set"); one Ctrl Z takes it off both and out of the job.
- **Issue on the desk:** "Layers are isolated on B01, so only Cameras prints there." with Show me, which opens B01 with its bar; the Typical numbers note (A6, A9).
- **Phone width (390 x 844):** a dome found by Search (its card rises; Typical and Cable fit), H armed with its prompt and Done; B01, B02, C01, I01 and L01: no sideways scroll.
- **The issued set (20 pages):** page labels A01 to T01; bookmarks "B01 First Floor Plan" and the rest, number then title; PDF layers Cameras, Doors, ACP, Intercoms, WAPs, Notes, Underlay, Shapes, all on. With WAPs set not to print and Doors hidden on B02, the next issue drops the WAPs layer from the PDF and both from the plans, while G05 still buys four W1s and three A6s, as ruled today. C01 bands the 2nd Floor over the 1st, "IDF 2 (210) Backbone: (1) N1, (2) A1; (1) L on to MDF (110)", the stair door's L riding the backbone to ACP-1-01. G04 lists every cable with its tag, terminations and estimate; I01 lists the three doors on ACP-1-01 and the intercom as its own controller; L01 draws A6 and A9; O01 and T01 their details.

## Left, with a recommendation

1. **A Device that prints on no plan (Medium).** A Device on a Layer hidden on its Sheet, or set not to print, is left off the issued plan while every schedule and the Bill of Materials still list it. Issue warns only for an isolation. An installer reading G04 then finds no WAP-1-01 on B01. Recommend: Issue lists the Devices that print on no plan, by tag and Sheet, with Show me; the Don't print ruling stays as it is.
2. **Search by tag with spaces (Low).** "wap 2 01" finds nothing; "wap201" and "WAP-2-01" do. Recommend: read a space in a tag search like a dash.
3. **`plot job issue --out` with a full path (Low, command line only).** An absolute `--out` lands inside the job folder under that whole path ("Two Story Office/home/user/..."), because `plot` keeps every file it writes under the jobs root. Recommend: refuse a full path with words ("Give a file name; the PDF goes in the job folder").
4. **A mezzanine below grade (Low, from bughunt 23).** Still refused; leave it until a job has one.

## Overlaps

Other helpers ran beside this hunt. Shared: `docs/spec/v2/typicals-decisions.md` (appended). `test/layers-v2.test.ts` pins the isolation warning's words; this hunt left them.

## Gates

Run on the branch with every fix, in the shared heavy slots:

- `npx tsc --noEmit`: clean.
- `npx vitest run --maxWorkers=1`: 401 files, 4,113 passed, 3 skipped, none failed. `test/bughunt-24.test.ts` (6) passes.
- `npm run test:walk` (throwaway jobs root): 97 steps, 0 failures.
- `npm run test:rail`: passed at 1366 x 768, 33 states, none scrolls.
- `npm run test:rebuild`: 25 of 25 pages match.
- `npm run site:build`: built (37 files, 13.82 MB).
