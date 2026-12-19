# Bughunt 11: the test site's first visit

Run 2026-10-04 on `claude/gallant-brahmagupta-12ilw6`, after Schneider fidelity round 5. Isaiah has only seen a white page on the hosted test site (a file was missing from the upload), so this hunt looks at his first real visit. Nothing here repeats BUGHUNT-8 to 10 or Schneider fidelity round 5, or goes against a dated ruling in `typicals-decisions.md`.

How: `npm run site:build`, `dist-site` served with `python3 -m http.server` on 127.0.0.1 (stopped after), Chromium at 1440 x 900 through Playwright, one browser at a time, with `scripts/bughunt-11-look.mjs` (opens `?reset` and runs a steps file). Slow loads were tried at 10 Mbit/s. Broken uploads were copies of `dist-site` with one file deleted: the entry script, `main`, the big shared chunk, `pdfjs`, the main stylesheet, the paper fonts, the pdf.js worker, and each sample in `seed/`. The issued Sample School set was read page by page with `pdftoppm -r 100` (from `plot job issue` on the built seed, the same print code). The jobs root was a throwaway folder under the worktree, deleted after.

## Fixed

Tests: `test/bughunt-11.test.ts` (7).

### 1. Any missing file left a blank page (High)
- Steps: delete any one script or the stylesheet from `dist-site/assets`, open the site. Even `pdfjs` and the stylesheet blanked it: the entry imports them up front, and Vite throws when a stylesheet fails to preload.
- Was: a white page and nothing else, the very thing Isaiah saw.
- Now: a small script inside `site.html` (no other file needed) watches for a script or stylesheet that fails, and for an error while Plot starts. Before the app runs, the page says **Plot didn't load**, "A file it needs is missing, or the connection dropped. Reload the page to try again. If you see this again, the site is missing a file.", names the file ("Missing: assets/tool-settings-….js") and has a **Reload** button. An error while starting says **Plot stopped while it was starting**. Once the app runs, a part that fails and that no step catches shows a banner at the top: "Part of Plot didn't load, so that step stopped. Reload the page to try again. Your jobs stay saved in this browser." with **Reload**. Checked on every broken copy listed above.

### 2. A part that failed after start showed the browser's raw error (Medium)
- Steps: delete the paper fonts, then Issue; or delete the pdf.js worker and open B01.
- Was: the toast and the Issue box said "Failed to fetch dynamically imported module: http://…/assets/carlito-C-Qf5ZdV.js"; B01 printed "Setting up fake worker failed: …" over the plan.
- Now: they say "Part of Plot didn't load, so that step stopped. Reload the page to try again." (`src/shell/load-failure.ts`, used by every error toast, the Issue box, the floor plan and the schedule's import line).

### 3. The page was blank for 11 seconds on a first visit (Medium)
- Steps: open the site at 10 Mbit/s with nothing cached. It downloads about 13 MB.
- Was: white until Plot appeared at 11 s. After a white page last time, that reads as broken again.
- Now: "Loading Plot… This takes a few seconds the first time." shows at once, from the page itself. After 12 s a second line fades in: "Still loading. The first visit downloads about 13 MB, so a slow connection can take a minute." The app's first paint replaces it.

### 4. The sample school printed five empty schedule pages (Medium)
- Steps: Issue the Sample School.
- Was: K02 to K06 (LENS, paging zones, amplifiers, stations, clocks) each printed "No devices yet." The school has none of those systems; 24 pages, five of them blank tables.
- Now: the sample puts only the schedules it fills on Sheets: 19 pages, with K01 (the intercom) kept (`scripts/demo/make-site-jobs.ts`). A schedule still goes on Sheets from the Schedules pane as before.

### 5. The sample school opened with a cable to land (Low)
- Steps: open the Closets pane or Links on the sample.
- Was: the MDF card offered "Land 1 cable on SW-1-01", and Links said "46 cables (34 landed)". The main entry's intercom (A9) is a door, so the sample builder skipped its A1 run to the switch.
- Now: every data cable in both samples lands; no Land all button shows on the first look.

### 6. A missing or renamed sample said "That PLT is not in this demo" (Low)
- Steps: open the site with `seed/sample-school.json` missing, or rename the Sample School and open the site in a new tab after closing the old one.
- Was: the Projects page in red: "That PLT is not in this demo".
- Now: the site opens the Sample School when it is there, else the first job this browser keeps, else the Projects page with no error. The words, if they ever show: "That job is not saved in this browser. Open another, or make a New Project."

### 7. A taken name said "A PLT named Sample School.plt already exists in this job folder" (Low, words)
- Now: "Sample School.plt already exists in this job folder. Pick another name." on the site, the desk and `plot` (`plot-store.ts`, `demo-api.ts`). The Windows capitals case says why: "Windows counts names that differ only by capitals as the same file, so pick another name." "Job folder can't contain / or \" ends with a full stop.

## Left, with a recommendation

1. **Fixed (left item 1 below).** **The Issue box warns about the sample's own Typical numbers (Low).** Every Issue of the Sample School says "A Typicals skip numbers: A1, A5, A9. Renumber Typicals makes them A1, A2, A3." This is the ruled behavior (library numbers stay until he presses Renumber), so it stays. Recommend telling Isaiah when he first looks that the amber box is expected, or building the sample with A1, A5 and A9 renumbered if the coordinator prefers a quiet first Issue.
2. **Fixed (left item 2 below).** **The two-story sample has no A Sheets (Low).** It has no Cover, Legend or Drawing List, where a New Project and the one-story sample have A01 to A03. Recommend adding them so both samples issue a whole set.
3. **Fixed (left item 3 below).** **The sample's cameras are all Axis N1 (Low).** The Stencil leads with Verkada, and O01 shows N1 alone, so the new one-scale columns (Schneider fidelity round 5) never show on the test site. Recommend a few Verkada cameras (N14, N7) in the sample so O01 shows N1 beside them at one scale.
4. **Fixed (left item 4 below).** **The first visit downloads 13 MB (Low).** One shared chunk is 8.2 MB. The loading note now says so, but splitting that chunk (the Typicals library and drawing art could load when first opened) would cut the wait.
5. **The test site cannot save the issued PDF (by design).** The host blocks downloads, so Issue shows the pages on screen with "Preview only. The installed app saves this PDF to the job folder." Isaiah should know this before he looks.

## Left items, fixed (2026-10-04)

Tests: `test/sample-jobs.test.ts`, `test/art-after-first-screen.test.ts`.

### 1. The sample school's first Issue showed the skip box
- Was: "A Typicals skip numbers: A1, A5, A9. Renumber Typicals makes them A1, A2, A3." on every Issue of the sample.
- Now: both samples are built and then renumbered by the app's own Renumber Typicals (`renumberTypicalActions`, the same actions the Issue button runs), so they ship as A1, A2, A3 and N1, N2, and Issue shows no amber box. Each copy keeps its library link, so `libraryCodeOf` still reads A9 for the intercom (now A3) and N14 for the CD53 (now N2). The ruling stands: a job he makes keeps library numbers until he presses Renumber.

### 2. The two-story sample had no A Sheets
- Now: it has the Cover, Legend and Drawing List (A01 to A03) like the one-story sample; its Drawing List lists all 17 Sheets.

### 3. The sample's cameras were all Axis N1
- Now: the ground floor has 16 cameras: 5 Axis N1 domes, 5 Verkada CD53 domes, 3 CH53 multisensors over the cafeteria and gym, and 3 CB53 bullets outside. Upstairs adds CD53s and a CB53. O01 draws N1, N2 (CD53) and Q1 (CB53) in columns of different widths at one scale (Schneider fidelity round 5); O02 draws R1 (CH53). Every camera's cable still lands on its closet's switch.

### 4. The first visit downloaded 13 MB before the job showed
- What was in the 8.2 MB `tool-settings` chunk (source map read with `vite build --sourcemap`, kept out of git): 6.4 MB was drawing art, the Typical symbols and camera looks (4.3 MB), the lifted Schneider scenes (1.5 MB) and Verkada's board fronts (0.6 MB). The rest is the app.
- Now: the art is one module, `src/document/typical-gen/art-bundle.ts`. The desk, `plot` and the tests still bundle it (`art-now.ts`), so nothing changes there. The site build swaps in `art-now-site.ts` (`vite.site.config.ts`), and `art.ts` fetches the art from its own file (`assets/art-bundle-*.js`, 6.5 MB) once the app's scripts are in. The symbols, product stencils, scenes and board fronts fill their registries when it lands, and the app paints again.
- While it loads (about 5 s at 10 Mbit/s), a small note at the top says "Loading the drawings…" and a clear cover holds clicks and keys, so nothing can draw a Typical without its art; wheel zoom still works. A detail Sheet opened on reload says "Loading the drawings…" until then, plan bubbles keep their Typical codes, and Issue waits for the art. If the art file is missing, the cover goes and the page's Reload banner shows.
- Measured in Chromium at 10 Mbit/s, nothing cached: before, the job showed at 10.8 s after 11.1 MB; now it shows at 5.2 s after 4.8 MB, and the drawings are ready at 10.8 s. Every file stays in `dist-site`, so the site works from the same files. The loading note now says "about 5 MB".
- Tests: `test/art-after-first-screen.test.ts`.

## Checked and fine

- **First look:** Sample School opens on B01 with 43 Devices, the title block and the key plan; every Sheet tab opens.
- **Left rail, each pane once:** Sheets, Layers, Stencil, Schedules (counts match), Typicals, Closets, Links ("No problems" after fix 5), Notes, Markups, History, and the Menu.
- **Dock, each tool once (39):** each arms with its command bar words, takes two clicks on the plan, and leaves on Esc; no console errors.
- **New Project:** empty fields ("Type the job folder's name, for example Woodland Park Library."), a folder name with a slash, a taken name, then a real one opens on A01 to A03 and B01.
- **Issue on the sample:** 19 Arch D pages in under 2 s, shown on screen. L01 draws A1 beside A5 and A9 with every label, color and terminal; O01 draws N1 with both mounting views and its wiring; the rest match the earlier hunts.
- **Reload** keeps the open job and edits; **`?reset`** brings the samples back and drops `?reset` from the address, so a later reload keeps his work.
- **Phone width (390 px):** no sideways scroll.

## Tests

- `npx tsc --noEmit`: clean.
- `npx vitest run --maxWorkers=1 --exclude "**/*walk*"` after the last code change: 261 files passed, 3 skipped (env-gated); 3105 tests passed, 3 skipped, 0 failed.
- `npm run test:walk` (throwaway jobs root): 97 steps, 0 failures.
- `npm run site:build`: built (34 files, 12.95 MB).
