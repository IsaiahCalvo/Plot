# Plot architecture audit measurements

Taken 2026-12-07 on Nightly branch `claude/gallant-brahmagupta-12ilw6` at `85c5d4a9b`, plus the live sites. Made-up data only. No sign-in.

## Live hosts

| Address | Server | Home HTML | Cache-Control | Build |
| --- | --- | ---: | --- | --- |
| https://plot.kalvoe.com/ | Cloudflare (`cf-cache-status: DYNAMIC`) | 7,032 B | `no-cache` | hashed scripts such as `site-CMWCH5vc.js`, `print-DOSzAx4t.js` |
| https://plot-taupe-eight.vercel.app/ | Vercel (`x-vercel-cache: HIT`) | 10,491 B | `public, max-age=0, must-revalidate` | different hashes (`site-w4t8ZBo0.js`, `print-DG_ClYML.js`); `last-modified: Thu, 03 Dec 2026 13:07:45 GMT`; production deploy SHA `8f44aae` |

Asking Vercel for Cloudflare's `print-DOSzAx4t.js` returns HTTP 404.

Hashed `/assets/*` on Cloudflare: `Cache-Control: public, max-age=31536000, immutable` (from `public/_headers`).
Hashed `/assets/*` on Vercel: `Cache-Control: public, max-age=0, must-revalidate` (`vercel.json` has no headers; `_headers` is a Cloudflare Pages file).

Raw headers: `headers-kalvoe-home.txt`, `headers-vercel-home.txt`.
Home HTML: `home-kalvoe.html`, `home-vercel.html`.

Vercel production deploys for project `plot` (Hobby team `isaiahcalvo123-5536`): latest ready production is `dpl_BFtdtvRBbPDsAtrQEbLSsmBQmVgC`, git SHA `8f44aae` (2026-12-03). Web Analytics is not enabled, so this pass has no Vercel pageview count.

## First visit download (plot.kalvoe.com)

The boot copy in `site.html` already says: "The first visit downloads about 5 MB".

HTML listed 27 files (modulepreload + CSS + boot scripts):

- 4.16 MB uncompressed / 1.39 MB gzip-6
- Largest HTML-preloaded file: `assets/print-DOSzAx4t.js` **2,557 KB** / **797 KB gzip** (Issue PDF writer and Latin paper fonts). `src/main.ts` statically imports `./document/print.ts`.

Crawling every hashed JS/CSS the site graph names (87 files):

- **17.51 MB** uncompressed / **5.34 MB** gzip-6
- After first screen (not in the HTML preload list): `art-bundle-D75WUQJ6.js` 6,484 KB / 1,468 KB gzip; `heic-decode-DXEbNNxu.js` 1,994 KB / 700 KB gzip; `fill-style-bind-CLEhnOOv.js` 1,427 KB / 453 KB gzip; `context-menu-bind-DWN2Z9gY.js` 1,047 KB / 298 KB gzip; `main-BwGFVIey.js` 817 KB / 244 KB gzip; `fontkit.es-cWruE0Rr.js` 697 KB / 322 KB gzip; `xlsx-DwRHmDrW.js` 481 KB / 154 KB gzip.

First visit also fetches sample jobs (only when the browser has no jobs yet):

- `seed/sample-school.json` 698 KB, `Cache-Control: no-cache`, `cf-cache-status: DYNAMIC`
- `seed/sample-two-story.json` 215 KB, same

Files: `first-load-assets.json`, `crawled-assets.json`, `crawled-assets.tsv`.

Repo fonts for Issue PDF Japanese/emoji (not the first HTML preload; used when a PDF has those characters):

- `src/document/paper-fonts/unicode/JP.ttf.deflate` 3.2 MB
- `src/document/paper-fonts/unicode/Emoji.ttf.deflate` 568 KB

## Big job (made-up "Big Hospital")

Built with `scripts/perf/make-scale-jobs.ts`: 500 Devices, 60 Sheets, 1,199,381 byte `.plt` (v2 shared `files` table).

| Step | Time on this VM |
| --- | ---: |
| `parsePlot` | 772 ms each (5 runs after warmup) |
| `serializePlot` | 6.6 ms each |
| `JSON.stringify` of the document (undo snapshot) | 7.2 ms, 905 KB |
| `applyAction` `renameProject` | 715 ms |
| 50 `dropDevice` in a row | 36,856 ms (**737 ms each**) |
| Building the job (`make-scale-jobs.ts`) | about 156 s wall clock |

`applyAction` always runs `syncStep` (`src/document/model.ts`): schedules, risers, walls, patching, page numbers, and the rest of the set, even for one new Device.

Older desk paint numbers (already in-repo, `docs/ui/build-v3/scale-perf/PERF.md`, 500 Devices): drag-release 206 ms, Ctrl+A 178 ms, undo 193 ms, open 2,235 ms. Those are "after" a paint pass; they do not include today's 737 ms `applyAction`.

File: `big-hospital-bench.json`.

## Module size (this checkout)

| Area | Files | Lines / disk |
| --- | ---: | --- |
| `src/` | 2,022 | ~383k lines, 57 MB |
| `src/main.ts` | 1 | 9,989 lines, ~261 import lines |
| `src/document/model.ts` | 1 | 5,609 lines; `PlotAction` union; `applyActionCore` has 234 `case "` arms |
| `test/**/*.test.ts` | 1,313 | CI comments still say 542 |
| `clickup-rebuilds/` | 633 tracked | 5.6 MB, not imported by the app |
| `.scratch/` | 198 tracked | 13 MB |
| `vendor-art/` | — | 19 MB on disk, loaded only via `/api/vendor-art` |
| Madge circular imports in `src/**/*.ts` | 270 chains | mostly `document/` |

`isNightly()`: 11 call sites in `src/`. Labor sources under `src/document/labor/` are statically imported from `src/main.ts` and `src/agent/commands.ts`.

## Sister apps

Survey cloned to `/tmp/suite-audit/Survey`. Walkthru (`IsaiahCalvo/Walkthu` and `Walkthru`) is not readable with this run's GitHub token, so Walkthru paths come from `docs/suite/SUITE-RULES.md` and Survey's suite URL list only.

Suite colour/motion tokens, shared-auth cookie chunking, and job transfer clients are parallel copies, not one package.

## Pass 3 — 2026-12-07

Nightly still `85c5d4a9b`. Vite + headed Chrome 1440×900. Made-up Big Hospital / Huge Hospital only.

### syncStep bench (`sync-step-bench.json`)

Node v22.23.5. Huge Hospital: 2,000 devices, 78 sheets, built with `applyActionsInOneSync` in 16,605 ms.

| | 500 / 60 sheets | 2,000 / 78 sheets |
| --- | ---: | ---: |
| parsePlot | 1,159.4 ms | 11,613.9 ms |
| previewAction drop | 0.8 ms | 2.5 ms |
| applyActionHoldingPages drop | 2.1 ms | 7.2 ms |
| applyAction drop | 714.6 ms | 14,122.5 ms |
| layout share of drop | 99.8% | 99.95% |
| applyAction moveDevices | 723.1 ms | 13,155 ms |
| applyAction renameProject | 112.6 ms | 1,256.3 ms |

Conservative incremental (15% of layout kept): 109 ms / 2,124.5 ms (~6.6×). Best (holding pages + 20 ms append): ~22 / ~27 ms.

### Headed timings (`headed-timings.json`, `headed-drop-retry.json`)

| Step | ms |
| --- | ---: |
| open (cold Vite) | 24,375 |
| pan fps | 43 (p95 frame 49.9, max 83.2) |
| zoom fps | 57 (p95 33.3) |
| drop retry paint / longtask | 1,872 / 1,269 |
| undo paint | 32 |
| door schedule open | 647 |
| Issue PDF confirm→download | 9,435 (file 1,364,431 B, 60 pages) |

First drop click opened Add a Page (hit the tab +). Retry landed C-1-72.

### Walk import recheck (`walk-import-bench.json`)

`walk-large.kvjob`, Camera=Verkada CD43, Door=CR: planWalkImport **714 ms**, 640 devices, 16 plans, 30 extra sheets, 46 sheets after. Closed #672 stays closed.

### Memory

`memory-session.json`. 30 minutes, 207 loops, 43 samples, GC before each sample.

| | open | 30 min | delta |
| --- | ---: | ---: | ---: |
| JSHeapUsedSize | 182.5 MB | 213.7 MB | +31 MB raw / +26 MB on 3-sample averages |
| Nodes | 13,283 | 493,263 | +479,980 |
| JSEventListeners | 1,095 | 21,925 | +20,830 |
| Documents | 2 | 8 | +6 (first schedule) |

JS heap after GC is not a 30 MB+ leak by the script’s own bar. DOM nodes and listeners rise linearly the whole session.

## Pass 4 — 2026-12-07 (production build, #789 root cause)

Nightly still measured at `85c5d4a9b` for the leak isolation (workspace dist). Hosted Nightly later moved to `59c57b9b1` (KAL-908 layout). Production preview: `vite build` → `/workspace/dist` served at `127.0.0.1:4173` with `/api` proxied to Vite `:5173`. Heap snapshots kept local only (500–575 MB; not git).

### Fair open (not cold Vite)

| Host | Job | load ms | to viewport ms | wall ms | devices |
| --- | --- | ---: | ---: | ---: | ---: |
| production dist `127.0.0.1:4173` | Big Hospital | 417 | 2,725 | **4,027** | 491 |
| `https://plot.kalvoe.com/?nightly=1` (read-only, no sign-in wall) | Sample School | 470 | (home chrome already painted) | **2,202** | 46 |

Cold Vite Big Hospital open was 24,375 ms. Do not use that number. Hosted Sample School ~2.2 s matches old PERF.md ~2,235 ms order of magnitude; production Big Hospital (500 devices, local dist, no CDN) is **4.0 s**.

### #789 harness isolation (`leak-isolate.json`)

Clicks through `page.evaluate` / `mouse.wheel` / evaluated coordinates. GC before each sample. Production build.

| Arm | loops | Δ Nodes | Δ attached | Δ detached est. | Δ listeners |
| --- | ---: | ---: | ---: | ---: | ---: |
| idle (wait only) | 40 | **0** | 0 | 0 | **0** |
| pan (wheel on viewport) | 40 | 7 | 4 | 3 | 8 |
| drop + Undo (no locators) | 20 | 12,043 | 3 | 12,040 | 482 |
| Door Schedule open/close | 40 | **526,611** | −1,180 | 527,791 | **19,944** |
| Door Schedule + heap | 8 | 136,770 | 1 | 136,769 | 4,614 |

Idle proves the wait loop is not the leak. Pan is not the leak. Schedule open/close matches the original 30-minute curve (13k → 493k nodes, 1k → 22k listeners). Drop+Undo is a smaller second leak (~600 detached nodes per drop).

### Heap snapshot after 8 schedule open/closes (`heap-schedule-groups.json`)

Chrome `detachedness` field: **45,188** marked nodes (Performance Nodes − attached was 142,716; the extra is mostly unmarked descendants / text). Groups:

| Group | detached count |
| --- | ---: |
| table (`<td>`/`<tr>`/`<table>`) | **21,074** |
| SVG | 9,502 |
| device-marks / device-label | 5,358 |
| button | 2,552 |
| jspreadsheet-classed (`jss_*`) | 1,532 |
| stencil tiles | 708 |
| schedule chrome (`sc-card`) | 537 |
| sheet tabs | 477 |

Smoking gun: **21 detached `table.jss_worksheet`** and **21 `div.jss_contextmenu`** after 8 Door Schedule open/closes.

Root-cause component: `src/sheet/schedule-grid.ts` `dropGrid` → `jspreadsheet.destroy(host, false)`. jspreadsheet-ce only calls `destroyEvents` (document mouse/key listeners) when the second argument is true. Plot parks one grid per kind in `spares`, but worksheets still multiply. Secondary: `src/main.ts` full paint (`stashScheduleGrid(); app.innerHTML = fillSlots(paint)`), which detaches the previous desk (SVG plan, device bubbles, stencil, sheet tabs) when the schedule dock is a mode-flip.

## Pass 5 — 2026-12-07 (second watch, seven probes)

Nightly dist `59c57b9b1` at `127.0.0.1:4175`. Watch start 08:36 UTC. `schedule-grid.ts` blob `71a078c42` at start.

### Bundle (`bundle-sizes.json`)

Desk HTML preload **14,879,396 B** / 35 files. Lazy **11,943,575 B**. Top preload: art-bundle 6,484 KB, set-check 2,564 KB, fill-style 2,000 KB, jspreadsheet context-menu 1,050 KB, index 861 KB. No AI chunk.

### Drop with grid live (`drop-on-plan.json`)

12 drops on B1, schedule card already mounted: Δ nodes **+120**, Δ listeners **+16**, attached **0**. Sheet switch B6→B1 before those drops: +12,050 nodes, full paints 8→9.

### Network

| Host | to viewport | wall | bytes | req | Supabase |
| --- | ---: | ---: | ---: | ---: | ---: |
| local 4175 Big Hospital | 5,489 ms | 7,992 ms | 37,127,781 | 62 | 0 |
| kalvoe `?nightly=1` Sample School | 1,913 ms | 4,415 ms | 21,514,152 | 70 | 0 |
| kalvoe phone 4× CPU Slow 4G | **19,083 ms** | 21,584 ms | 9,643,471 | 64 | 0 |

Local largest: `/api/vendor-art` 19,229 KB, art-bundle 6,484 KB, `/api/plots/open` 1,009 KB.

### Channels (`channels-probe.json`)

0 websockets. Lock `plot-job:Big Hospital/Big Hospital.plt` exclusive while open; held=[] after Home.

### Mixed memory (`memory-mixed.json`)

2,793 loops, 33 min. Nodes 15,242 → 2,240,389. Listeners 1,182 → 120,964. JS heap 114 → 163 MB. Attached ~5k.

## Pass 6 — 2026-12-07 (third watch)

Watch start 11:40:28 UTC. Nightly `59c57b9b1`. Local patch dist at `127.0.0.1:4176`.

### #789 local patch (`leak-patch-schedule.json`, `leak-patch-drop.json`)

Door Schedule 8 loops: Δ nodes +32,485 / Δ listeners +1,016 (unpatched +88,216 / +2,693). Drop+Undo 12 loops: +5,497 nodes / +27 listeners.

### Vendor-art (`vendor-usage.json`)

19,703,453 B disk, gzip 4,014,516 B. Big Hospital usedBytes 0. Sample School: hpe-aruba/AP-635 only, stencil 23,667 B.

### Phone (`phone-breakdown.json`)

toUiMs 19,463. pdfjs end 18,876 ms. print-pdf end 12,904 ms. longTaskMs 3,340. dcl 8,274.

### `.plt` (`plt-format.json`)

parsePlotMs 1,845.4. jsonParseMs 5. serializeMs 12.1. bytes 1,355,013. gzip 463,339. br 427,776. Atomic save holds.

### CDN (`cdn-headers.json`)

Hashed JS: immutable + br + CF HIT. HTML/seed: no-cache DYNAMIC.

### Build

vite build 12.116 s. tsc --noEmit 6.906 s.

## Pass 7 — 2026-12-07 (fourth watch)

Watch start 14:43:50 UTC. Nightly still `59c57b9b1`. Local flatten sketch at `127.0.0.1:4176`.

### #789 20 loops (`leak-paints-20.json`, `leak-paints-20-flat.json`, `heap-pass7-after20.paths.json`)

Pass 6 patch: Δ nodes +95,179 / Δ listeners +4,133 / +7 full paints. Heap: 37,141 detached; SVGPath 1,563; 21 `jss_worksheet`. Flatten sketch: Δ +38,919 / +766 / **0 extra full paints**; nodes 47,995 at both loop 10 and loop 20.

### Giant Hospital (`giant-parse.json`, `giant-save.json`, `giant-scale.json`, `giant-export.json`)

parsePlot 82,795.9–86,068.7 ms. serialize 62.3 ms. save 38.2 ms. Desk open 206,420 ms. scroll 258. search 476. Door Schedule 77,032 ms / 17,870 td / heap 608,803,316 B. kvjob 241,281 ms / 62,297,254 B / 268 pages / 5,000 items. door xlsx 177,040 ms / 53,039 B / 1,189 rows. Issue PDF pages 1–5 133,899 ms / 579,644 B.

### Pan/zoom (`pan-zoom-cpu1.json`, `pan-zoom-cpu6.json`)

1×: wall 1,362 ms, 7 long tasks, max 862 ms, longTaskMs 1,520. 6×: wall 1,609 ms, 18 long tasks, max 3,858 ms, longTaskMs 9,301. Hot: `fv` sheet-tabs in `index-Bkt3EGX5.js`.

### Model (`plt-model.json`)

files 39%, devices 19%. Incremental device-move vs 1.35 MB full rewrite: ~80 bytes placement; files table 532 KB rewritten.

### Agent (`agent-surface.json`)

25 WebMCP, 256 CLI, 45 registerCommand. Gaps: pointer draw, marquee, live grid typing, title block type, stencil drop.

### Lazy (`lazy-rank.json`)

print+pdfjs > vendor-art skip > art-bundle/fill-style > jspreadsheet preload > pdf worker > sprites.

### Nightly move `67739a4e4` (`leak-paints-67739.json`)

KAL-911 at 16:14 UTC. Unpatched 8 Door Schedule loops: Δ nodes +38,246 / Δ listeners +1,142 / +1 full paint. Index 884,117 B (+2.3 KB).

### Nightly move `338688eb1` (`leak-paints-338688.json`)

PR #816 removed `park()` / idle `prepareScheduleGrid`. 20 Door Schedule loops: Δ nodes +50,707 / Δ listeners +2,947 / +6 full paints. Loop-1 +752 nodes. Loop 10→20 43,640→59,867. destroy still `false`. npm audit still 2 high / 2 moderate.

### Nightly move `8092e8708` (`leak-paints-8092e.json`)

PR #817 Microsoft 365 workbook sync / Visio / Teams. schedule-grid and model.ts unchanged. 20 Door Schedule loops: Δ nodes +26,457 / Δ listeners +1,504 / +3 full paints. Loop-1 +752. Loop 10→20 35,612→35,637. lastWhy bindKey `"door"`. Index 667,435 B; preload graph +261 KB. npm audit still 2 high (vite, source-map-js) / 2 moderate (vitest, @vitest/mocker).

### Pass 8 parse inner (`parse-break-giant.json`, `parse-riders-giant.json`, `enclosure-rowcount-giant.json`, `giant-open-break.json`)

Lock-copy parse 2,028.1 ms. withSetScheduleSheets 19,476.8 ms (av/cableRunsOf 19,440.6). withWallFieldSheets 68,498 ms (enclosureRiders 67,318.2). guestSchedules 64,593.7 ms. enclosureScheduleRows 32,869.8 ms / 1,809 rows, second call 32,478.9 (no cache). enclosureScheduleRowCount 1,237.7 ms / 1,809. setScheduleLayout av 1.9 ms. cable 160.7 ms / 73 pages. bom 274.7 ms / 6 pages. closetGear 12 closets 1,128.6 ms. door tableData 305.5 ms, gridViewOf 3.7 ms, 1,189 rows.

Desk open Giant (4173): load 437 ms, `/api/plots/open` 99,336 ms / 5,833,091 B, viewportWait 126,539 ms, wall 126,976 ms. scheduleView door. 268 tabs, 8 full paints. vendor-art 19,690,022 B / 580 ms.

### Pass 8 pan/zoom cleaned (`pan-zoom-clean-cpu1.json`, `pan-zoom-clean-cpu6.json`, `pan-zoom-sketch-cpu1.json`, `pan-zoom-sketch-cpu6.json`)

Long-task array cleared after idle. Nightly `index-Bkt3EGX5.js` 1×: 0 long tasks. 6×: 1 long task 182 ms. Local sketch (skip kit cull, skip selection-bar on camera, memoize tabs) 1×: 0; 6×: 1 × 190 ms.

### Incremental save sketch (`incremental-save-sketch.md`)

Version 2 stays. layoutStamp to skip withSet/withWall on re-open. No version 3.

### Pass 9 Nightly `f31cd0019` (`leak-paints-f31cd.json`, `bundle-sizes-f31cd.json`, `parse-wall-giant-f31cd.json`, `parse-wall-big-f31cd.json`)

131 commits since `8092e8708`. schedule-grid unchanged; main.ts moved. Door Schedule 20 loops: Δ nodes +3,475 / Δ listeners +515 / **0 extra full paints**. Attached after close stays 7,818. Preload 15.11 MB; art-bundle 6,484.5 KB; index 664.5 KB. Giant clone parsePlot 78,993 ms (JSON.parse 9.4). Big Hospital parsePlot 914 ms (JSON.parse 3.5). npm audit still 2 high / 2 moderate.

## GitHub issues already covering Japanese PDF drawing

- [#694](https://github.com/IsaiahCalvo/Plot/issues/694) closed: blank Japanese/emoji in Issue PDF (Noto subsetter). Tests `test/issue-pdf-unicode-694.test.ts` pass on this branch.
- [#733](https://github.com/IsaiahCalvo/Plot/issues/733) still open: schedule column overflow. Wrap fix is in live branch via PR 735 / KAL-905; layout still uses hardcoded `unicodeFaceUnits` instead of the PDF font's own widths.
