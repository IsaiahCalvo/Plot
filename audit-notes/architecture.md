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
- #789: idle 40 loops on production **0** node growth. Door Schedule open/close **+526,611** nodes / **+19,944** listeners in 40 loops. Heap: 21 detached `table.jss_worksheet`. Root cause `schedule-grid.ts` `jspreadsheet.destroy(host, false)` plus `main.ts` full `innerHTML` paint.
