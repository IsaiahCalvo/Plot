# Plot architecture audit notes

Auditor only. This branch (`audit/architecture`) holds notes. No product code. No PR.

Nightly: `claude/gallant-brahmagupta-12ilw6` measured at `85c5d4a9b`; tip later `59c57b9b1` (KAL-908 layout).
Evidence: `qa-evidence` folder `evidence/audit-arch/`. Heap `.heapsnapshot` files stay local (too large for git).
Made-up data only. No sign-in. No hosting setting changes.

## Pass 1 — map, measure, file (2026-12-07)

### Covered

- Module structure (`src/main.ts` 9,989 lines; `src/document/model.ts` 5,609; 270 madge cycles)
- First-load and bundle (live Kalvoe + Vercel HTML, 87 hashed files)
- Dual hosts and CDN cache headers
- Big Hospital applyAction / parsePlot (500 Devices, 60 Sheets)
- Nightly as a runtime flag; Labor statically imported
- `.plt` parse drops unknown keys; 50 full Undo snapshots
- CI comments still say 542 vs 1,313 test files; quick job is edited tests only
- Tracked `clickup-rebuilds/` + `.scratch/` (18 MB)
- Issue PDF fonts: #694 closed (glyphs); leftover pipeline cost filed; #733 comment only
- `.kvjob` packer already filed as #748 — not duplicated
- Survey cloned to `/tmp/suite-audit/Survey`. Walkthru (`IsaiahCalvo/Walkthu` and `Walkthru`) 404 with this token

### Issues filed (one problem each, label `audit`)

| # | Severity | Title |
| --- | --- | --- |
| [765](https://github.com/IsaiahCalvo/Plot/issues/765) | high | First visit downloads the Issue PDF writer (2.6 MB) before anyone prints |
| [766](https://github.com/IsaiahCalvo/Plot/issues/766) | high | plot.kalvoe.com and the Vercel address serve different builds |
| [767](https://github.com/IsaiahCalvo/Plot/issues/767) | high | Vercel serves hashed Plot files with no cache |
| [768](https://github.com/IsaiahCalvo/Plot/issues/768) | high | Dropping one device on a 500-device job takes 737 ms |
| [769](https://github.com/IsaiahCalvo/Plot/issues/769) | medium | Desk and job model each live in one giant file (270 cycles) |
| [770](https://github.com/IsaiahCalvo/Plot/issues/770) | medium | Nightly Labor is compiled into every visit |
| [771](https://github.com/IsaiahCalvo/Plot/issues/771) | medium | Saving a .plt throws away unknown fields and keeps 50 full Undo copies |
| [772](https://github.com/IsaiahCalvo/Plot/issues/772) | medium | PR checks still say 542 tests and skip untouched files |
| [773](https://github.com/IsaiahCalvo/Plot/issues/773) | low | clickup-rebuilds and .scratch are 18 MB the app never loads |
| [774](https://github.com/IsaiahCalvo/Plot/issues/774) | medium | Issue PDF still loads fontkit and a 3.2 MB Japanese face |
| [775](https://github.com/IsaiahCalvo/Plot/issues/775) | high | The desk loads the spreadsheet engine (2.5 MB) before any schedule is open |
| [789](https://github.com/IsaiahCalvo/Plot/issues/789) | high | 30-minute session grows 480k DOM nodes and 21k listeners |

Already open, commented only:

- [#694](https://github.com/IsaiahCalvo/Plot/issues/694) (closed glyphs) — remaining pipeline cost
- [#733](https://github.com/IsaiahCalvo/Plot/issues/733) (open overflow) — wrap table vs real font widths
- [#748](https://github.com/IsaiahCalvo/Plot/issues/748) — `.kvjob` three packers; no second issue

Sister Survey issues: [2116](https://github.com/IsaiahCalvo/Survey/issues/2116) two hosts, [2117](https://github.com/IsaiahCalvo/Survey/issues/2117) home JS, [2118](https://github.com/IsaiahCalvo/Survey/issues/2118) CDN HTML.

### Evidence URLs

https://github.com/IsaiahCalvo/Plot/blob/qa-evidence/evidence/audit-arch/MEASUREMENTS.md

## Pass 2 — more first-load (2026-12-07)

- `xlsx` is also patching/schedules, not Labor-only. Do not fold it into #770.
- Heuristic unused-file scan was too noisy (agent CLI modules). No dead-code issue filed.
- HTML also preloads pdfjs (394 KB) and contracts (586 KB). Comment on #765.
- Filed #775: jspreadsheet-ce via schedule-grid on main.ts boot (2.47 MB / 751 KB gzip).
- Walkthru still unreadable. `src/suite/` is 12 files (~1.9k lines); no second kvjob issue (#748 stands).

### Next (if another session)

- Line-level suite copies vs Survey `_shared/suite/`
- knip once a config exists
- Dual `pdfjs` chunks (394 KB + a 59 B stub) if they both parse

## Pass 3 — incremental sync, headed Chrome, memory, savings (2026-12-07)

Host: Vite `127.0.0.1:5173` with `PLOT_JOBS_ROOT=/tmp/plot-scale-jobs`, headed Google Chrome, 1440×900, `DISPLAY=:1`. Test host for live remains `plot.kalvoe.com`. `plot-taupe-eight.vercel.app` is frozen on purpose (comment on #766). Walkthru skipped.

### Incremental `syncStep` prototype (notes only, for #768)

`applyAction` always ends in `syncStep`. `previewAction` is core only. `applyActionHoldingPages` already skips sheet layout (`pagesHeld` / `drawnHeld`). Each `*InStep` already identity-early-outs, but `dropDevice` allocates a new `devices[]`, so every pass that keys on `devices` runs.

**Prototype:** give `syncStep` a dirty set from the action, not from object identity.

- `dropDevice` / `removeDevice` / tag edits: dirty `devices`, `links`, `runs`, `counters`, and only the schedule/patching sheets whose kinds include that block. Skip risers, walls, details, diagram, customPages, pathways, photos unless those identities actually changed.
- `moveDevices` that only changes placement already has `onlyPlacesMoved`; keep that.
- For the dirty schedule sheet, append or rewrite one row instead of `withSetScheduleSheets` over the whole set.
- Existence proof: `applyActionHoldingPages` is the skip-layout path drag frames already use. Wire a device drop to the same skip for unchanged families.
- `applyActionsInOneSync` already batches walk import (#672). Do not replace that.

Measured on this VM (`node --experimental-strip-types`, evidence `sync-step-bench.json`):

| | 500 devices / 60 sheets | 2,000 devices / 78 sheets |
| --- | ---: | ---: |
| `parsePlot` | 1,159 ms | 11,614 ms |
| `previewAction` drop (core) | 0.8 ms | 2.5 ms |
| `applyActionHoldingPages` drop | 2.1 ms | 7.2 ms |
| `applyAction` drop (full `syncStep`) | **714.6 ms** | **14,122.5 ms** |
| layout (`full − holding`) | 712.5 ms (99.8%) | 14,115.4 ms (99.95%) |
| follow-on (`holding − preview`) | 1.3 ms | 4.6 ms |
| `applyAction` `moveDevices` | 723.1 ms | 13,155 ms |
| `applyAction` `renameProject` | 112.6 ms | 1,256.3 ms |
| Huge Hospital build (`applyActionsInOneSync` 1,500 extras) | — | 16,605 ms |

Layout is the drop. Conservative estimate (still rebuild 15% of layout, e.g. one full schedule scan): **109 ms** at 500 (**6.6×**), **2,125 ms** at 2,000 (**6.7×**). Best estimate (same skip as holding pages, plus ~20 ms to append one row): **~22 ms** at 500 (**~32×**), **~27 ms** at 2,000 (**~520×**). Recommend the dirty-flag + append-row path; the 15% leftover is only if schedules still walk every device on every drop.

Building 2,000 devices with one sync at the end is already cheap (16.6 s vs ~7 hours of 14 s drops). Interactive drops are the remaining cost.

### Headed Chrome timings (Big Hospital, 1440×900)

First drop click hit the sheet-tab **+** and opened Add a Page. Retry used plan inches via `viewportMapper` and landed Camera **C-1-72**.

| Interaction | What to believe | Over 300 ms? |
| --- | --- | --- |
| Open job | 24,375 ms to `[data-viewport]` on cold Vite (hosted open was 2,235 ms in PERF.md). 490 device nodes on screen. | yes — video 1 |
| Pan (middle-drag) | 43 fps, frame p50 16.7 ms, p95 49.9 ms, max 83.2 ms; 12/42 frames over 33 ms | gesture length, some stutter |
| Zoom (wheel) | 57 fps, p50 16.7 ms, p95 33.3 ms, max 33.4 ms. No 3000% jump. | no freeze |
| Device drop (retry) | two-frame paint **1,872 ms**, longest longtask **1,269 ms**, wall 4,392 ms | yes — video 2 |
| Undo | two-frame paint **32 ms** (wall 457 ms includes a 400 ms wait) | no |
| Door schedule open | **647 ms** click to table, 66–71 rows (jspreadsheet) | yes |
| Issue PDF | **9,435 ms** confirm to download, `Big Hospital Rev 0.pdf` 1,364,431 B, 60 pages. Dialog shows “Putting the plans in…”. | yes — video 1 |

Videos: `/opt/cursor/artifacts/headed-big-hospital-over-300ms.mp4`, `/opt/cursor/artifacts/headed-device-drop-retry.mp4`. JSON: `headed-timings.json`, `headed-drop-retry.json`.

### Memory (30-minute scripted session)

Headless Chrome CDP `Performance.getMetrics` + `HeapProfiler.collectGarbage`, Big Hospital, loop of pan/zoom, drop+undo, open Door schedule. Samples every 30 s. File: `memory-session.json`.

30 minutes, 207 loops, 43 samples after `HeapProfiler.collectGarbage` each time (`memory-session.json`).

| | t=0.12 min open | t=30.27 min end | delta |
| --- | ---: | ---: | ---: |
| JS heap (after GC) | 174 MB | 214 MB | +26 MB (script flag used 30 MB; not a JS-heap leak by that bar) |
| DOM nodes | **13,283** | **493,263** | **+479,980** (~16k/min) |
| event listeners | **1,095** | **21,925** | **+20,830** |
| documents | 2 | 8 | first schedule open |

Heap after GC is almost flat. Nodes and listeners grow linearly for the whole half hour (schedule open/close + drop/undo in a loop). That is a live-tree leak, not retained JS. Filed as a new audit issue.

### Ranked savings (KB, ms, CDN requests, effort)

Effort: S hours, M a day, L a few days. CDN request counts are first-visit extras on `plot.kalvoe.com` (Cloudflare already year-caches `/assets/*`).

| Rank | Saving | KB (raw / gzip) | ms | CDN req | Effort | Issue |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Dynamic-import Issue PDF writer + Latin fonts | 2,557 / 797 | first visit parse | −1 huge JS | M | #765 |
| 2 | Dynamic-import jspreadsheet until a schedule opens | 2,470 / 751 | 647 ms schedule still paid later; boot CPU | −1 huge JS | M | #775 |
| 3 | Dirty-flag `syncStep` (skip layout on drop) | — | **715 → ~22–109 ms** at 500; **14.1 s → ~27–2,125 ms** at 2,000 | 0 | L | #768 |
| 3b | Stop DOM node/listener growth on a long desk session | RAM (nodes 13k→493k in 30 min) | session stays usable | 0 | M | #789 |
| 4 | Stop preloading pdfjs + contracts on HTML | 394 + 586 | first visit | −2 | S | comment on #765 |
| 5 | Keep fontkit + 3.2 MB JP off the first graph (comes with #765) | 697 / 322 + 3,200 JP when used | Issue PDF 9.4 s on 60 pages (separate) | 0 on first visit if print deferred | M | #774 |
| 6 | Smaller undo snapshots / fewer than 50 full documents | ~45 MB JSON-sized undo at 500; parse 11.6 s at 2,000 | undo paint already 32 ms | 0 | M | #771 |
| 7 | Nightly Labor not in the default graph | smaller than print/spreadsheet | boot | −1 if split | S | #770 |
| 8 | Drop tracked `clickup-rebuilds/` + `.scratch/` | 18 MB repo, not runtime | clone/CI | 0 | S | #773 |
| 9 | CI comment 542 vs 1,313; quick job skips untouched tests | 0 | CI minutes | 0 | S | #772 |
| 10 | Vercel `max-age=0` | 0 on Kalvoe (already immutable) | repeat visits on frozen host only | many on taupe | S, **do not touch hosting** | #767 |

Do not spend fixer time syncing `plot-taupe-eight`. It is frozen. Testers use `plot.kalvoe.com`. Dual-host leftover is still a bookmark trap (#766) but not a Kalvoe speed problem.

Skip Walkthru (other auditor). Sister Survey hosts: #2116–#2118.

### Closed arch/perf recheck (do not reopen)

| Issue | Recheck | Stay closed? |
| --- | --- | --- |
| #672 640-device import ~5 min | `planWalkImport` with Camera+Door picks: **714 ms**, 640 devices, 46 sheets. `applyActionsInOneSync` is on the path. | yes |
| #692 no busy sign, 3.9 s freeze | `walk-review.ts` sets `aria-busy` and “Importing N devices…” with a spinner before `onImport`. Import itself is 714 ms now. | yes |
| #694 emoji/JP `??` | `test/issue-pdf-unicode-694.test.ts` 3/3 pass. `unicodeFaceUnits` + Noto faces remain. Pipeline cost is #774, already filed. | yes |
| #641 PDF dropped shapes/tables | `print.ts` calls `drawShapes`. `tester-641-issue-shapes-tables.test.ts` 3/3 pass. | yes |
| #615 Ctrl+wheel 3000% | `wheel.ts` caps one event at `exp(0.625) ≈ 1.87×`. Headed zoom 57 fps, no jump. | yes |

Nothing closed was still broken enough to reopen. New facts go on the open #768 / #765 / #775 / #766 comments. DOM node leak: [#789](https://github.com/IsaiahCalvo/Plot/issues/789).

## Pass 4 — harness, heap, fair open (2026-12-07)

Auditor only. Production `vite build` of `85c5d4a9b` at `127.0.0.1:4173` (static dist + `/api` → Vite). No product edits. No PRs. Taupe frozen.

### #789 harness is not the leak

40 idle waits on production: Nodes **15,154 → 15,154**, listeners **1,179 → 1,179**. Pan +7 nodes. Door Schedule open/close is the 30-minute curve: **+526,611** nodes and **+19,944** listeners in 40 loops (attached count falls; the growth is detached). Drop+Undo still leaks ~600 detached nodes per drop with no Playwright locators.

### Heap snapshot (8 schedule open/closes)

`detachedness` marks 45,188 nodes. Largest groups: table 21,074, SVG 9,502, device-marks 5,358. **21 detached `table.jss_worksheet`** and 21 `div.jss_contextmenu`.

Root-cause component: `src/sheet/schedule-grid.ts` `dropGrid` → `jspreadsheet.destroy(host, false)`. jspreadsheet-ce `destroy` only runs `destroyEvents` when the second argument is true. Secondary: `src/main.ts` full paint (`stashScheduleGrid(); app.innerHTML = fillSlots(paint)`), which leaves detached SVG / device bubbles / stencil / sheet tabs when the schedule dock is a mode-flip.

### Fair open

Production Big Hospital: **4,027 ms** wall (417 + 2,725), 491 devices. `plot.kalvoe.com?nightly=1` Sample School: **2,202 ms**, 46 devices, Sign in present but the desk is usable. Cold Vite 24.4 s is not the number.

### Watch

Nightly tip moved `85c5d4a9b` → `59c57b9b1` (KAL-908 layout: job tabs, docked rail, Cmd+0). Touches `src/main.ts` (+100) and chrome, not `schedule-grid.ts`. Rechecked on a worktree production build of `59c57b9b1`: idle still 0 nodes; 8 Door Schedule loops still **+88,216 nodes / +2,693 listeners** (was +136,770 / +4,614 on `85c5d4a9b`). Still leaking; #789 stays open. One Door Schedule open is a **patch** (`__plotPaints` full 8→8, patch 2→3); Escape did not close it. Boot already ran 8 full paints. #765–#775 unchanged by this commit (no print/bundle/`syncStep`/CI/host edits).

3-hour watch (05:33–08:34 UTC, 10-minute polls): no further Nightly commits after `59c57b9b1`. One fetch auth blip at 06:03 recovered on retry. Idle probe: `__plotPaints` on one Door Schedule open (`watch-probe-paints.json`).

## Pass 5 — second 3-hour watch + seven probes (2026-12-07 08:36 UTC)

Auditor only. Nightly production dist of `59c57b9b1` at `127.0.0.1:4175`. Vite `:5173` for `/api`. Taupe frozen. No sign-in. No PRs. Watch polls Nightly **and** `main` (there is no `origin/master`; `main` is stale at `2671aee1f`). Re-run Door Schedule leak only if `schedule-grid.ts` blob moves off `71a078c42`.

### Watch (08:36 UTC → 11:36 UTC)

Start 08:36:10 UTC: nightly=`59c57b9b1`, main=`2671aee1f`, schedule-grid=`71a078c42`. End 11:38 UTC: **same three SHAs**. No `schedule-grid.ts` change, so no Door Schedule re-run. #789 stays open. Polls: 08:36, 08:46, 09:11, 09:21, 09:33, 10:13, 10:14, 10:23, 10:24, 11:07, 11:08, 11:17, 11:38 (gaps are VM freeze during compaction, not missed Nightly commits). Log: `watch-pass5.log`.

### 1. Drop + Undo (~600 nodes/drop)

With Door Schedule already live (`scheduleCards: 1`, 1,025 `<td>`): 12 drops on B1 = **+120 nodes / +16 listeners** (~10 detached/drop, attached flat). That is not the ~600/drop number.

The ~600/drop is **Undo after drop** and **sheet switch**, same `src/main.ts` full paint as #789’s secondary cause (`stashScheduleGrid(); app.innerHTML = fillSlots(paint)`). B6 → B1: **+12,050 nodes**, one extra full paint (full 8→9). Commented on #789 (`7476548485`). Did not file a second leak issue.

### 2. Bundle size (production `vite build` of Nightly, `bundle-sizes.json`)

Desk HTML modulepreloads **14.9 MB** (35 files). Lazy graph **11.9 MB**. No AI chunk.

| Chunk | KB | preload |
| --- | ---: | --- |
| art-bundle | 6,484 | yes |
| JP.ttf.deflate | 3,242 | no |
| plot_dwg_bg.wasm | 3,103 | no |
| set-check (Issue PDF) | 2,564 | yes (#765) |
| fill-style-bind | 2,000 | yes |
| heic-decode | 1,994 | no |
| context-menu-bind (jspreadsheet) | 1,050 | yes (#775) |
| pdf.worker | 1,022 | no |
| index (main) | 861 | yes |
| fontkit | 694 | no |
| xlsx | 481 | no |

Lazy-load candidates that are still on the first graph: art-bundle, set-check, fill-style, jspreadsheet. Already filed as #765 / #775 / #798. No new bundle issue.

### 3. Supabase on Big Hospital open

Unsigned production open: **0** Supabase requests, **0** bytes (`prod-bh-network-network.json`). Jobs are local `.plt` via `/api/plots/open` (1,009 KB). Signed-in would add `getSession` plus two parallel RPCs (`plot_my_projects`, `plot_list_jobs`) from `startSuite` — not N+1. No live query plans (no sign-in). Survey SQL `plot_list_jobs` is `order by updated_at desc` with only `plot_jobs_project_idx` on `project_id`; missing `(updated_at)` index is a signed-in list cost, not this open. No issue filed.

### 4. Realtime / channels (`channels-probe.json`)

**0** websockets. **0** Supabase realtime keys. One exclusive Web Lock `plot-job:Big Hospital/Big Hospital.plt` while the job is open; **held=[]** after Home (`save-guard.closed()` → `jobLock.release()`). `BroadcastChannel("plot-job-lock")` is one per tab, not enumerable. No leak on job switch. No issue filed.

### 5. Throttled phone cold start

`https://plot.kalvoe.com/?nightly=1`, Playwright 4× CPU, Slow 4G, no sign-in. Sample School, 46 devices. **19,083 ms** to `[data-viewport]`, load 8,205 ms, wall 21,584 ms, 9.4 MB by then. Filed [#797](https://github.com/IsaiahCalvo/Plot/issues/797). Desktop same URL: **1,913 ms** to viewport, 21.0 MB.

### 6. Long-session memory (mixed, 5-min samples)

`memory-mixed.json`. 2,793 loops in 33 min (pan, drop, Undo, Door Schedule, Escape, sheet tab). GC before each sample. Chrome crawled after ~2M nodes, so the 20-min tick landed at 33 min.

| t (min) | Nodes | listeners | JS heap | attached | detached est. |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 0.01 | 15,242 | 1,182 | 114 MB | 8,560 | 6,682 |
| 5.03 | 677,677 | 36,054 | 145 MB | 4,373 | 673,304 |
| 10.05 | 1,301,033 | 69,885 | 151 MB | 5,194 | 1,295,839 |
| 15.06 | 1,922,693 | 103,510 | 167 MB | 4,914 | 1,917,779 |
| 33.19 | 2,240,389 | 120,964 | 163 MB | 4,900 | 2,235,489 |

Same #789 curve, faster because the mixed loop opens Door Schedule every six steps. Comment `7477633222`. Did not close #789.

### 7. Hosting / storage on every open

Local production Big Hospital: **37.1 MB / 62 req / 5,489 ms** to viewport. `/api/vendor-art` **19,229 KB** every cold page + art-bundle **6,484 KB**. `.plt` open is 1,009 KB. Filed [#798](https://github.com/IsaiahCalvo/Plot/issues/798).

Kalvoe unsigned Sample School: **21.0 MB / 70 req**. art-bundle 6,484 KB, print 2,557 KB, seed `sample-school.json` 698 KB `no-cache`. Hosted `/api/vendor-art` is empty (demo has no local vendor-art dump). HAR listed `pdf.worker` five times (1,022 KB each) — treat as one worker URL until a unique-URL recount; not a second issue.

### Issues this pass

| # | Action |
| --- | --- |
| [789](https://github.com/IsaiahCalvo/Plot/issues/789) | comments only (drop+undo, mixed 30-min). Stays open. |
| [797](https://github.com/IsaiahCalvo/Plot/issues/797) | filed — throttled phone 19 s |
| [798](https://github.com/IsaiahCalvo/Plot/issues/798) | filed — vendor-art 19 MB + art-bundle 6.5 MB |

No supabase/realtime issue. No second leak issue. No product PR.

## Pass 6 — third 3-hour watch + seven probes (2026-12-07 11:40 UTC)

Auditor only. Re-run #789 only if `schedule-grid.ts` or `src/main.ts` change. Watch **11:40:28–14:42 UTC**. SHAs unchanged the whole time: nightly=`59c57b9b1`, main=`2671aee1f`, schedule-grid=`71a078c42`, main.ts=`66cab36d1`. No Door Schedule re-run. Local patch copy at `/tmp/plot-patch-789` (detached, not pushed). Log: `watch-pass6.log`.

### 1. #789 fix sketch (comment, not a PR)

Local Nightly copy: `jspreadsheet.destroy(..., true)` at three sites + one extra `sheetPaint` attempt before `app.innerHTML`. Served at `127.0.0.1:4176`.

| Arm | Unpatched | Patched | Cut |
| --- | ---: | ---: | ---: |
| Door Schedule 8 loops Δ Nodes | +88,216 | **+32,485** | 63% |
| Door Schedule 8 loops Δ listeners | +2,693 | **+1,016** | 62% |
| Drop+Undo 12 loops Δ Nodes | ~600/drop | **+5,497** (~458/drop) | ~24% |
| Drop+Undo 12 loops Δ listeners | +482 / 20 | **+27** | almost flat |

Not zero. Comment `7481006876` on #789. Stays open.

### 2. Vendor-art strategy

19,703,453 B on disk, gzip 4,014,516 B. Big Hospital uses **0** makers (100% wasted). Sample School uses one stencil `hpe-aruba/AP-635` (**23,667 B**; gzip 6,119 B). Lazy-by-manufacturer would still send 6.3 MB Aruba. Ranked saving: skip fetch when unused (−19.7 MB) > gzip API (−15.7 MB) > lazy-by-model (24 KB vs 6.3 MB). Comment on #798.

### 3. Phone 19 s breakdown

This run **19,463 ms** to viewport. pdfjs last byte **18,876 ms**. Top three cuts: defer print+pdfjs (#765), defer jspreadsheet (#775), defer fill-style. HTML parse 405 ms. Long tasks 3,340 ms. Comment on #797.

### 4. `.plt` format

Big Hospital 1,355,013 B. `parsePlot` **1,845 ms**, `JSON.parse` **5 ms**, `serializePlot` **12 ms**. Gzip 463,339 B (0.342), brotli 427,776 B. `writeFileAtomic` holds: abort `.tmp` does not change the target. Tab close mid-POST does not truncate. Filed [#809](https://github.com/IsaiahCalvo/Plot/issues/809).

### 5. Hosting cost (21 MB/open, 20 opens/user/month)

| Users | GB/month | at $0.085/GB |
| ---: | ---: | ---: |
| 10 | 4.1 | $0.35 |
| 100 | 41 | $3.49 |
| 1,000 | 410 | $34.86 |

Hashed `/assets/*` on Kalvoe: `public, max-age=31536000, immutable`, `cf-cache-status: HIT`, `content-encoding: br` (art-bundle 185 ms, print 131 ms). HTML and `seed/sample-school.json` (698 KB): `Cache-Control: no-cache`, `DYNAMIC`. Geist woff2: immutable, CF MISS this fetch (already compressed). Taupe HTML still `max-age=0`. No new issue (#767 / #798 cover headers and payload).

### 6. Build and CI

Local patched tree: `vite build` **12.1 s**, `tsc --noEmit` **6.9 s**. Last successful GitHub quick job (2026-12-02, run 46883610550): npm ci 4 s, typecheck+build **33 s** (slowest), changed tests 27 s, wall ~81 s. Full 4-shard suite skipped on that PR (draft). Workflow comment still: full suite ~27 CPU min / ~24 billed min. Recent Nightly PR checks (7 Dec) fail in **4 s** with 0 steps and no logs visible to this token — not filed. Local vitest `--shard=1/4` on the patched tree: **517 s** wall (329 files, 2,255 tests). One Playwright file `viewport-owns-walk.test.ts` took **115 s**. 18 failures on that shard are not a Nightly finding — the tree had the #789 throwaway patch.

### 7. Dependencies

`npm audit`: 2 high (vite 8.2.2, source-map-js), 2 moderate (vitest 4.1.11). All `fixAvailable`. No unused runtime deps. Two PDF stacks and two table stacks are both used. Filed [#808](https://github.com/IsaiahCalvo/Plot/issues/808).

### Issues this pass

| # | Action |
| --- | --- |
| [789](https://github.com/IsaiahCalvo/Plot/issues/789) | patch sketch + measured 63% node cut. Stays open. |
| [797](https://github.com/IsaiahCalvo/Plot/issues/797) | phone breakdown comment |
| [798](https://github.com/IsaiahCalvo/Plot/issues/798) | vendor-art strategy comment |
| [808](https://github.com/IsaiahCalvo/Plot/issues/808) | filed — npm audit highs |
| [809](https://github.com/IsaiahCalvo/Plot/issues/809) | filed — parsePlot 1.8 s |

## Pass 7 — fourth 3-hour watch + seven probes (2026-12-07 14:43 UTC)

Auditor only. Nightly `plot.kalvoe.com/?nightly=1`. Local copies for patch sketches only. No product PR. Watch **14:43:50 UTC** for 3 hours. SHAs at start (and first poll 14:53:52): nightly=`59c57b9b1`, main=`2671aee1f`, schedule-grid=`71a078c42`, main.ts=`66cab36d1`. Log: `watch-pass7.log`.

### 1. #789 remaining 37% (heap + flatten sketch)

20 Door Schedule open/close loops on the Pass 6 patch (`destroy(..., true)` + extra `sheetPaint`) at `127.0.0.1:4176`:

| | open | loop 20 | delta |
| --- | ---: | ---: | ---: |
| Nodes | 9,076 | 104,255 | **+95,179** |
| listeners | 1,104 | 5,237 | **+4,133** |
| full paints | 8 | 15 | **+7** |
| patch paints | 0 | 33 | +33 |
| attached | 3,716 | 3,717 | flat |

Heap after 20 (`heap-pass7-after20.heapsnapshot`, local only): 9,152,020 snapshot nodes, **37,141 detached**. Named detached: SVGPathElement 1,563, SVGSVGElement 1,310, SVGUseElement 786 (desk clones from the 7 full `innerHTML` paints). **21** `table.jss_worksheet` still parked (idle `prepareScheduleGrid` of every schedule kind, not 1/loop). Sample retainers: object property `[9363]` ×21, `<div class="jss_content">` ×21. BFS walker followed sibling `<col>` nodes, not GC roots.

Full-paint why: `sheet switch: the chrome changed shape` inserting `<aside class="schedule-dock">`. `schedulePaint` already cuts the dock, but `onlyScheduleDiffers` misses when chrome + `scheduleView` change in one paint, and `chromeEdits` on the rest returns null. Extra `sheetPaint` then compares chrome *with* the dock still in it and fails.

**Flatten sketch** (local only, second patch on `/tmp/plot-patch-789`): try `schedulePaint` whenever focus+sheet match; if rest chrome shape differs, still insert/remove the dock and keep the desk.

| | Pass 6 patch 20 loops | Flatten 20 loops |
| --- | ---: | ---: |
| Δ Nodes | +95,179 | **+38,919** |
| Δ listeners | +4,133 | **+766** |
| extra full paints | +7 | **0** |
| loop 10 → 20 Nodes | 72,091 → 104,255 | **47,995 → 47,995 (flat)** |
| loop 10 → 20 listeners | 3,316 → 5,237 | **1,870 → 1,870 (flat)** |

The leftover +38,919 is warmup: first dock open plus idle prep of all schedule kinds. After that the 20-loop run is flat. Park() of one spare is correct; flattening is stopping `app.innerHTML`. Comment on #789. Stays open.

### 2. Big-project scale (5,000 devices / 200 sheets)

Made-up Giant Hospital cloned from Big Hospital (`make-giant.py`). On-disk 5,602,960 B, 5,000 devices, 200 authored sheets; `parsePlot` expands to **268** sheets.

| Step | Time | Notes |
| --- | ---: | --- |
| JSON.parse | 21 ms | 5.6 MB |
| parsePlot | **82,795–86,069 ms** | ~16.6 ms/device; superlinear vs 1.8 s at 501 (#809) |
| serializePlot | 62.3 ms | 6,113,200 B |
| writeFileAtomic | 38.2 ms | save is fine |
| desk open | **206,420 ms** | 518 DOM devices (current sheet), 273 tabs, heap 175 MB |
| scroll (8 wheel) | 258 ms | ok |
| search | 476 ms | ok |
| Door Schedule | **77,032 ms** | 17,870 `td`, 1 jss, heap **609 MB** |
| kvjob | **241,281 ms** | 62,297,254 B, 268 pages, 5,000 items |
| door xlsx | **177,040 ms** | 53,039 B, 1,189 rows |
| Issue PDF pages 1–5 | **133,899 ms** | 579,644 B; warnings dump is huge |

Where it breaks: **open** (parsePlot 86 s + first paint of 273 tabs) and **Door Schedule** (77 s / 609 MB). Save is 100 ms. Scroll and search stay under 0.5 s once open. Full-set Issue PDF was not run; kvjob already rendered all 268 pages inside 241 s.

### 3. Rendering cost (Big Hospital pan/zoom)

| CPU | gesture wall | long tasks ≥50 ms | longTaskMs | max |
| ---: | ---: | ---: | ---: | ---: |
| 1× | 1,362 ms | 7 | 1,520 | **862 ms** |
| 6× | 1,609 ms | 18 | 9,301 | **3,858 ms** |

6× open itself took ~110 s before gestures. Dominant samples: minified `index-Bkt3EGX5.js` `fv` (sheet-tabs HTML) and neighboring paint/HTML templates; then jspreadsheet `context-menu-bind` (`paintSelectionBar`, `letSyncGrow`) and `fill-style-bind` MutationObserver. No source map on the Nightly dist.

### 4. Data model / incremental save vs #809

Big Hospital 1,355,013 B: `files` 532 KB (39%), `devices` 262 KB (19%), `sections` 86 KB, `issues` 82 KB. Schedules are generated; `scheduleCopies` is empty lists. Devices repeat block and series. `writePlot` always `serializePlot` then atomic rename. A device move is ~80 bytes of placement; the 532 KB files table is rewritten unchanged. Incremental save of devices-only would be 19% of bytes; skipping unchanged files 61%. Save of Giant is already 62+38 ms — open/`parsePlot` is the stall, not disk write. Comment on #809.

### 5. Agent / API surface

25 WebMCP `plot_*` tools, 256 CLI commands, 45 `registerCommand` ids, desk tools select/pan/draw/edit. `plot_run_command` covers model actions. Gaps vs a human: pointer draw, marquee/grips, live jspreadsheet typing, title-block type, stencil drop, undo of a live drag, appearance/snap/polar while drawing, print-preview nudges, hosted sign-in. Notes only; not filed.

### 6. Cheaper/faster stack (lazy / workers)

Ranked effort vs win (`lazy-rank.json`): (1) stop preloading print+pdfjs (−3.5 MB, phone last-byte 18.9 s) #765/#797; (2) skip `/api/vendor-art` until a typical names a maker (−19.7 MB) #798; (3) stop preloading art-bundle + fill-style (−8.5 MB) #765/#797; (4) stop preloading jspreadsheet (−1.05 MB) #775; (5) pdfjs worker already separate; (6) sprite vendor-art after lazy-by-model is 24 KB vs 6.3 MB, high effort. Comments on those issues. No new issue.

### 7. Re-check #789, #797, #798, #808, #809

Nightly moved three times:

1. **16:14 UTC** `59c57b9b1` → `67739a4e4` (KAL-911 Microsoft 365, PR #815). `schedule-grid.ts` unchanged. Index +2.3 KB. 8 Door Schedule loops: +38,246 nodes / +1,142 listeners / +1 extra full paint.
2. **16:34 UTC** `67739a4e4` → `338688eb1` (Fix Grok audit regressions, PR #816). **`park()` / `prepareScheduleGrid` removed**; close calls `destroy()`. `jspreadsheet.destroy` still `false`. 20 loops: **+50,707 nodes / +2,947 listeners / +6 full paints**. First open cheaper (loop-1 +752 nodes). Loop 10→20 still grows. Flatten sketch still needed.
3. **~17:44 UTC** `338688eb1` → `8092e8708` (Microsoft 365 workbook sync / Visio export / Teams tabs, PR #817). `schedule-grid.ts` and `model.ts` unchanged. `src/main.ts` gained Teams/Visio/Excel-sync imports and a save/import modal; paint/`schedulePaint` path not edited. `@microsoft/teams-js` 2.60.0 added. 20 Door Schedule loops on a local build: **+26,457 nodes / +1,504 listeners / +3 full paints**. Loop-1 +752 nodes. Loop 10→20 **35,612 → 35,637** (nearly flat). `lastWhy` still bindKey adding `"door"`. Index chunk 885,499 → **667,435 B**; HTML preload graph **+261 KB** (`src-8HEAzrLy.js` 202 KB holds Teams/Visio/OneDrive). `npm audit` still 2 high / 2 moderate.

Comments on #789, #797, #798, #808, #809.

### Issues this pass

| # | Action |
| --- | --- |
| [789](https://github.com/IsaiahCalvo/Plot/issues/789) | remaining 37% + flatten sketch (flat loop 10–20). Stays open. |
| [812](https://github.com/IsaiahCalvo/Plot/issues/812) | filed — 5,000-device open 206 s / parsePlot 86 s |
| [813](https://github.com/IsaiahCalvo/Plot/issues/813) | filed — 862 ms / 3.9 s pan/zoom long tasks |
| [809](https://github.com/IsaiahCalvo/Plot/issues/809) | Giant parsePlot 86 s + incremental-save comment |
| [765](https://github.com/IsaiahCalvo/Plot/issues/765) / [775](https://github.com/IsaiahCalvo/Plot/issues/775) / [797](https://github.com/IsaiahCalvo/Plot/issues/797) / [798](https://github.com/IsaiahCalvo/Plot/issues/798) | lazy-rank comments |
| [808](https://github.com/IsaiahCalvo/Plot/issues/808) | re-checked after `jsuites` and `@microsoft/teams-js`; still 2 high / 2 moderate |

## Key numbers (do not round in issues)

- First HTML graph: 4.16 MB / 1.39 MB gzip; print chunk 2,557 KB / 797 KB gzip
- Full JS/CSS graph: 17.51 MB / 5.34 MB gzip
- applyAction dropDevice: 714.6 ms at 500; **14,122.5 ms** at 2,000; layout is 99.8%+ of that
- Headed drop: 1,872 ms to two frames, 1,269 ms longtask
- parsePlot: 1,159 ms at 500; **11,614 ms** at 2,000
- Walk import 640: 714 ms (closed #672)
- Issue PDF 60 pages: 9,435 ms, 1.36 MB
- HISTORY_LIMIT 50 × 905 KB stringify ≈ 45 MB JSON-sized Undo
- Tests: 1,313 files; CI text still 542
- clickup-rebuilds 633 / 5.6 MB; .scratch 198 / 13 MB
- Fair open: production Big Hospital **4,027 ms** wall (417 load + 2,725 to viewport), 491 devices. Kalvoe `?nightly=1` Sample School **2,202 ms**, 46 devices, desk usable without signing in. Cold Vite 24.4 s is not the number.
- #789: idle 40 loops on production **0** node growth. Door Schedule open/close **+526,611** nodes / **+19,944** listeners in 40 loops. Heap: 21 detached `table.jss_worksheet`. Root cause `schedule-grid.ts` `jspreadsheet.destroy(host, false)` plus `main.ts` full `innerHTML` paint. Mixed 33 min: **15,242 → 2,240,389** nodes / **1,182 → 120,964** listeners. Drop-only with grid live: ~10 nodes/drop.
- Bundle (Nightly dist): HTML preload **14.9 MB**; art-bundle 6,484 KB; index 861 KB. No AI chunk.
- Unsigned Big Hospital open: **0** Supabase, **0** websockets, Web Lock released on Home.
- Local production open: **37.1 MB**, vendor-art **19,229 KB**, 5,489 ms to viewport.
- Kalvoe `?nightly=1` desktop: **1,913 ms** / 21.0 MB. Phone 4× CPU Slow 4G: **19,083 ms** / 9.4 MB (#797); this watch **19,463 ms**, pdfjs last byte 18,876 ms.
- parsePlot Big Hospital **1,845 ms** vs JSON.parse **5 ms** (#809). Gzip 463 KB / brotli 428 KB of 1.35 MB.
- #789 local patch: Door Schedule 8 loops +88,216 → **+32,485** nodes. Not flat.
- vendor-art 19.7 MB disk / 4.0 MB gzip; Big Hospital uses 0 bytes; Sample School one stencil 24 KB (#798).
- Local `vite build` 12.1 s, `tsc --noEmit` 6.9 s. GitHub quick job typecheck+build 33 s.
- npm audit: 2 high, 2 moderate (#808). Unchanged after `jsuites` and `@microsoft/teams-js`.
- #817 (`8092e8708`) Door Schedule 20 loops: +26,457 nodes / +1,504 listeners / +3 full paints; loop 10→20 nearly flat. Flatten sketch still the remaining innerHTML miss.
- #789 flatten sketch: 20 loops +38,919 nodes / +766 listeners / **0 extra full paints**; loop 10→20 **flat**. Heap remaining: 21 parked worksheets + SVG clones from earlier full paints.
- Giant Hospital 5,000 devices / 268 sheets: parsePlot **86 s**, desk open **206 s**, Door Schedule **77 s / 609 MB**, kvjob **241 s / 62.3 MB**, door xlsx **177 s / 1,189 rows**, Issue PDF 5 pages **134 s**.
- Pan/zoom Big Hospital: 862 ms long task at 1×, 3,858 ms at 6×; `fv` sheet-tabs HTML dominates.

## Pass 8 — parsePlot inner times, incremental save, pan/zoom sketch (2026-12-07)

Watch 17:48:29–20:48:29 UTC. Nightly stayed `8092e8708`. main stayed `2671aee1f`. `schedule-grid.ts` and `src/main.ts` unchanged. Leak and bundle not re-run. No issue closes.

### 1. Where the 86 s parsePlot goes (Giant, watches off)

JSON.parse 21 ms. Lock-copy parse (skip schedule/wall sheets) **2,028 ms** (detail sheets 1,514). Then:

| Step | ms | What |
| --- | ---: | --- |
| `withSetScheduleSheets` | **19,477** | almost all `av` **19,441** = `cableRunsOf` / `runsOfDevice` (4,479 runs, 5,000 devices) |
| `withWallFieldSheets` | **68,498** | `enclosureRiders` **67,318**; closetGear 12 closets **1,129** |
| `guestSchedules` | **64,594** | packing who rides G01 |
| `enclosureScheduleRows` | **32,870** | 1,809 enclosure rows; **not cached** (second call 32,479) |
| `enclosureScheduleRowCount` | **1,238** | same 1,809, no Panel Type sheets |
| `setScheduleLayout` av | 1.9 | after table exists (1 page) |
| door `tableData` / `gridViewOf` | 306 / 3.7 | 1,189 rows; not the 77 s |

`enclosureBlockHeightIn` calls `enclosureScheduleRows` **twice** (length, then height). 32.9 + 32.5 ≈ **65 s**, matching `guestSchedules`.

Server `/api/plots/open` **99,336 ms** (watches still on) + 5,833,091 B JSON.

### Ranked parsePlot fixes (comment on #812)

1. `enclosureBlockHeightIn`: one `enclosureScheduleRowCount` (1.2 s), never two full row builds. **~64 s**.
2. Do not build AV cells / `cableRunsOf` to decide whether K has a row (`avDevices().length`). **~19 s**.
3. `watchScheduleReads(false)` during parsePlot (CLI already does). **~10 s** on the 100 s watched path.
4. Memoize `enclosureScheduleRows` for callers that still need drawings. **~32 s** per extra call.
5. Persist `layoutStamp` + skip `withSet`/`withWall` on re-open (#809 sketch). **~86 s → ~2 s** on the second open.
6. Speed `runsOfDevice` only after (2). Residual of the AV slice.

### Desk open 206 s → this watch 127 s

Giant.plt has `scheduleView: "door"`, so open lands on Door Schedule. 1440×900, 4173 + Vite API:

- HTML load 437 ms
- `/api/plots/open` **99,336 ms** / 5.8 MB
- then **27.6 s** to `[data-viewport]` (first paints include the door grid)
- 268 tabs, 8 full paints, vendor-art still 19.7 MB / 580 ms (#798)

Original 206 s is parse + Door Schedule stacked. Save remains ~100 ms.

### Door Schedule 77 s

Node table **305 ms**, grid view **3 ms**, 1,189 × 14. The 77 s / 609 MB is jspreadsheet `create` of ~17k `td`. Virtualize or window rows. **~76 s**.

### 2. Incremental save (#809)

Sketch: `evidence/audit-arch/incremental-save-sketch.md`. Keep version 2 + atomic full rewrite. Add parsed `layoutStamp` so re-open skips layout. Do not bump to version 3. WAL sidecar optional. Save of Giant is already 100 ms.

### 3. Pan/zoom #813 local sketch

Original 862 ms / 3.9 s mixed **open** long tasks into the gesture (array never cleared). After idle clear, Nightly `index-Bkt3EGX5.js` at 1440×900:

| CPU | max long task | long tasks | notes |
| ---: | ---: | ---: | --- |
| 1× Nightly | **0** | 0 | under 50 ms |
| 6× Nightly | **182** | 1 | fill-style-bind / clientWidth |
| 1× sketch | **0** | 0 | skip kit cull + selection-bar on camera; memoize tabs |
| 6× sketch | **190** | 1 | no material 6× win |

Sketch is local `/tmp/plot-patch-813`, not pushed. 1× goal holds on Nightly once measured after idle. 6× leftover ~180 ms is fill-style-bind, not sheet tabs (`fv` 8 samples).

### 4. Nightly move

None. #789 #797 #798 #808 #809 #812 #813 stay open. None close.

### Issues this pass

| # | Action |
| --- | --- |
| [812](https://github.com/IsaiahCalvo/Plot/issues/812) | [inner breakdown + ranked fixes](https://github.com/IsaiahCalvo/Plot/issues/812#issuecomment-7491546598) |
| [809](https://github.com/IsaiahCalvo/Plot/issues/809) | [incremental-save sketch](https://github.com/IsaiahCalvo/Plot/issues/809#issuecomment-7491546590) |
| [813](https://github.com/IsaiahCalvo/Plot/issues/813) | [cleaned timings + local sketch](https://github.com/IsaiahCalvo/Plot/issues/813#issuecomment-7491546557) |

## Pass 9 — Nightly moved 131 commits (2026-12-10)

Watch 02:33:23–05:33:23 UTC. Nightly is `f31cd0019` (#881 Save status). `main` still `2671aee1f`. `schedule-grid.ts` unchanged (`020906392`). `src/main.ts` moved (`56f6090c1` → `0361c7441`). Pass 8 watch was cut off; this pass re-ran leak and bundle because Nightly moved.

### Leak (Door Schedule 20 loops, Big Hospital, Vite 5173)

| | open | loop-1 (closed) | loop-10 | loop-20 | Δ open→20 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Nodes | 15,515 | 14,254 | 17,410 | 18,990 | **+3,475** |
| Listeners | 1,193 | 1,181 | 1,448 | 1,708 | **+515** |
| Full paints | 8 | 8 | 8 | 8 | **0** |
| Attached | 8,704 | 7,818 | 7,818 | 7,818 | live tree flat after close |

Was +26,457 nodes / +3 full paints on `8092e8708`. `jspreadsheet.destroy(..., false)` is still in `schedule-grid.ts`. Detached estimate 6,436 → 11,172. #789 stays closed.

### Bundle (`vite build` of `f31cd0019`)

Preload **15.11 MB** (was 14.9). `art-bundle-DpGW5IxB.js` **6,484.5 KB** still preloaded. Index `index-BRmYmEPr.js` **664.5 KB** (was 861). `context-menu-bind` 1,113 KB still preloaded (#775). npm audit still **2 high** (vite, source-map-js) / **2 moderate** (vitest, @vitest/mocker). #798 #808 #775 stay open.

### parsePlot on current Nightly

`enclosureBlockHeightIn` still calls `enclosureScheduleRows` twice. Ranked #812 fixes 1–6 not in Nightly.

| Job | JSON.parse | parsePlot (watches off) | sheets after parse |
| --- | ---: | ---: | ---: |
| Giant clone, 5,000 devices | 9.4 ms | **78,993 ms** | 258 |
| Big Hospital, 500 devices | 3.5 ms | **914 ms** | 60 |

Giant is still ~80 s. Big Hospital is faster on this VM than the 1,845 ms in #809 (machine or other Nightly work); it is not the enclosure skip. #812 #809 stay open. Incremental-save sketch on #809 unchanged.

### Pan/zoom #813

Not re-gestured this pass. 1× already 0 long tasks after idle on Pass 8. No close.

### Which issues close

None. #789 already Done; this leak is smaller, not a reopen. #797 #798 #808 #809 #812 #813 stay open.

### Issues this pass

| # | Action |
| --- | --- |
| [812](https://github.com/IsaiahCalvo/Plot/issues/812) | [parse still 79 s; ranked skips not in Nightly](https://github.com/IsaiahCalvo/Plot/issues/812#issuecomment-7573245199) |
| [809](https://github.com/IsaiahCalvo/Plot/issues/809) | [Big Hospital 914 ms; stamp sketch stands](https://github.com/IsaiahCalvo/Plot/issues/809#issuecomment-7573245151) |
| [789](https://github.com/IsaiahCalvo/Plot/issues/789) | [20 loops +3.5k nodes / 0 extra full paints; stays closed](https://github.com/IsaiahCalvo/Plot/issues/789#issuecomment-7573245149) |
| [798](https://github.com/IsaiahCalvo/Plot/issues/798) | [preload 15.11 MB; art-bundle 6.5 MB](https://github.com/IsaiahCalvo/Plot/issues/798#issuecomment-7573245140) |
| [808](https://github.com/IsaiahCalvo/Plot/issues/808) | [still 2 high / 2 moderate](https://github.com/IsaiahCalvo/Plot/issues/808#issuecomment-7573245405) |
