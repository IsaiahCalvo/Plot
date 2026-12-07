# Plot architecture audit notes

Auditor only. This branch (`audit/architecture`) holds notes. No product code. No PR.

Nightly: `claude/gallant-brahmagupta-12ilw6` at `85c5d4a9b`.
Evidence: `qa-evidence` commit `a52d6c696`, folder `evidence/audit-arch/`.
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

Already open, commented only:

- [#694](https://github.com/IsaiahCalvo/Plot/issues/694) (closed glyphs) — remaining pipeline cost
- [#733](https://github.com/IsaiahCalvo/Plot/issues/733) (open overflow) — wrap table vs real font widths
- [#748](https://github.com/IsaiahCalvo/Plot/issues/748) — `.kvjob` three packers; no second issue

Sister Survey issues: [2116](https://github.com/IsaiahCalvo/Survey/issues/2116) two hosts, [2117](https://github.com/IsaiahCalvo/Survey/issues/2117) home JS, [2118](https://github.com/IsaiahCalvo/Survey/issues/2118) CDN HTML.

### Evidence URLs

https://github.com/IsaiahCalvo/Plot/blob/qa-evidence/evidence/audit-arch/MEASUREMENTS.md

### Next

- Dead-code scan (knip / unused exports)
- Line-level suite copies in `src/suite/` vs Survey (Walkthru still blocked)
- Whether `xlsx` is only Labor/patching (to fold into #765/#770)
- Re-measure desk paint on Big Hospital in a browser if Playwright browsers exist
- Confirm no other open [Audit-Arch] besides 748 + this pass

## Key numbers (do not round in issues)

- First HTML graph: 4.16 MB / 1.39 MB gzip; print chunk 2,557 KB / 797 KB gzip
- Full JS/CSS graph: 17.51 MB / 5.34 MB gzip
- applyAction dropDevice: 737 ms; 50 drops 36,856 ms; parsePlot 772 ms
- HISTORY_LIMIT 50 × 905 KB stringify ≈ 45 MB JSON-sized Undo
- Tests: 1,313 files; CI text still 542
- clickup-rebuilds 633 / 5.6 MB; .scratch 198 / 13 MB
