# W2 (Desk) — progress

Branch `v2/desk`, cut from the foundation commit `02aad24`. Nothing pushed.

## Where it stands

The desk is built. Graphite surface, cast-shadow paper, the spec's overscroll
margin, Survey's overlay scrollbars, and a camera that opens a Sheet at Fit sheet
once and then never moves on its own again.

## Commits

| SHA | What |
| --- | --- |
| `8f6f1df` | Move the Underlay and the Drawing Scale form into their own file |
| `f3ec9eb` | Add the overlay scrollbar math and its fade clock |
| `a109cfb` | Give the desk graphite, overlay bars, and a camera that stays put |
| `847d462` | Keep his camera when the desk re-renders |
| `979af56` | Put the Drawing Scale overlay on version 2 tokens |

## Files I own and touched

- `src/sheet/desk.ts` — the camera controller: Fit sheet, 100%, the preset steps,
  Ctrl/⌘+wheel about the cursor, pinch, Ctrl+0, Ctrl+1, Ctrl+= / Ctrl+-, pan by
  space-drag and middle mouse, per-sheet cameras, and publishing `camera`,
  `cameraApi` and `showScrollbars` through `src/shell/contracts.ts`.
- `src/sheet/camera.ts` — the arithmetic: `stepZoom`, `zoomPercent`,
  `overscrollMargin`, `contentExtent`, `fitWidthZoom`, `revealScroll`,
  `cursorReadout`.
- `src/sheet/scrollbars.ts` (new) — Survey's thumb math (`scrollbarAxis`,
  `scrollbarPlan`, `trackSizes`, `offsetFromThumbDrag`), the appear-and-fade clock
  (`createFadeClock`), and `bindScrollbars` to paint them.
- `src/sheet/desk-underlay.ts` (new) — the Underlay and the Drawing Scale form,
  moved out of W3's `desk-tools.ts`. See integration request 1.
- `src/styles/desk.css` — the desk, the paper, the rails, the calibrate overlay.
  On `tokens.css` only, no version 1 literals left.
- `test/camera.test.ts`, `test/scrollbars.test.ts`.

## Verification

`npx tsc --noEmit` clean · `npm test` 20 files, 238 tests passing ·
`npm run build` clean · `npm run test:audit` clean, every control at both widths.

Impeccable: `detect src/styles` no longer names `desk.css` at all — zero
anti-patterns, zero advisories on it. The 4 anti-patterns and 93 advisories the
detector still reports are in `chrome.css`, `base.css`, `panels.css`,
`responsive.css` and `title-block.css`, which belong to other builders.

Browser evidence, `node docs/ui/build-v2/w2/verify.mjs` with the dev server on
5402 — 18 checks, 0 failures at both 1440×900 and 390×844:

- Both rails sit inside the desk viewport (desktop `h 0,888,1428×12`,
  `v 1428,0,12×888`). On the phone at Fit the vertical axis does not overflow, so
  its rail is correctly off.
- The bars paint on a scroll and are gone 1.1s later.
- The horizontal thumb matches Survey's formula to the pixel at Fit, 100% and one
  step up, and shrinks as zoom grows: desktop 944 → 472 → 431px, phone 201 → 38 →
  36px, with the 36px minimum holding at the bottom.
- Double-clicking the title block never changes zoom. With W4's `hold` flip
  applied it changes nothing at all: `scroll 2916,1152 → 2916,1152`.

Screenshots: `desk-desktop.png`, `desk-phone.png` (both at Fit sheet with the bars
painted), `phone-stencil-open.png` (integration request 2).

## Open

- `npm run test:walk`: 108 steps and 0 failures at the foundation commit, 107
  steps and 2 failures here — *4 Marker* and *4 Delete prompt*, both on the
  phone. Root cause traced to the Stencil rail and the More popover painting over
  the desk rather than insetting it, which is integration request 2. The harness
  clicks a coordinate derived from the sheet; the spec's overscroll margin moved
  the paper a few pixels and the click now lands on the rail. Not fixable inside
  the desk's own files.
- Pinch-to-zoom is written against pointer events and unit-tested, but has not
  been exercised on real touch hardware.

## To pick this up again

```powershell
cd C:\Users\icalvo\Projects\Plot-w2-desk
$env:PLOT_JOBS_ROOT=(New-Item -ItemType Directory -Force "$env:TEMP\plot-w2-jobs").FullName
npx vite --host 127.0.0.1 --port 5402
node docs/ui/build-v2/w2/verify.mjs
```
