# Fix round 6: door typicals

Fixes the one defect and the two closest watch items in `doors-reaudit-6.md`. Overlays are in `audit/doors-fixes-6/` (red = source only, blue = Plot only, black = both), at 400 dpi.

## 1. Stubs to unused terminals (B4, G1, and the same bug elsewhere)
- **Cause.** `drawDevice()` (`wiring-devices.ts`) drew a `pinStub` from the box top to every terminal circle. On a part with `showAllTerminals`, the unused terminals got a stub too, so they looked wired.
- **Fix.** A `DeviceSlot` now carries `wired`: the terminals a conductor, jumper or resistor lands on (`usedTerminals`). It is set only when the part shows every terminal. An unused terminal keeps its open circle and its name, and gets no stub. The open-circle shape is unchanged (the terminal ruling).
- **Who else had it.** Every `showAllTerminals` part was checked against its source:
  - SE-011's 10-terminal reader block (A1, A1 42x96, B4, G1). SE-011 page 81 draws no line to terminals 10 to 5; Plot drew a 1.1 pt stub to each. Fixed (`a1-reader-overlay.png`).
  - HID Signo strip on A1W: 4 unused terminals lose their stub (device swap, same rule).
  - Turnstile controller (T1): 550 Madison's Gunnebo card draws nothing to Invalid, Enter Disable or Exit Disable. 5 unused terminals lose their stub.
  - Galaxy's 8-pin reader (B3, D2): every terminal is wired. No change.
- **AV.** `drawAvDevice()` (`av-wiring-devices.ts`) had the same bug on the UTI1 strips. Bogen's UTI1 drawings put no wire on an unused screw, so the AV slot gets `wired` too. V4 loses the stubs on N.C. and GND STRT. V10 loses them on N.C., GND STRT, NTR and PAGE ONLY + and −. The siren's N and GND keep theirs (the jumper lands there). Nothing else in the AV typicals changed.
- **Result.** `b4-ds160-overlay.png` and `g1-strips-overlay.png`: a line crosses into the DS160 strips only where a conductor lands, as on SE-011's B4 and G1 pages.

## 2. D2 head conduit markers (0.93 pt)
- Galaxy page 129 centres the two exit-view markers at y 81.0 (x 867.38 and 873.0). Plot had y 80.10.
- Fix: D2's `callout.many.below` goes from 8.1 to 9 pt (`door-galaxy-d2.ts`). The markers are now at y 81.00, and the leaders end on them (`d2-head-markers-overlay.png`).
- The leaders' meeting point (y 64.85 against 65.25) and the markers' x (0.22 pt) were not changed; both are well under tolerance.

## 3. A1 entry conduit (0.84 pt)
- SE-011 page 81 centres bubble 2 (the reader), its conduit, the conduit marker and the 42" dimension at x 105.75 / 85.0 / 90.0. Plot had 106.59 / 85.84 / 90.84.
- Cause: the reader used the default wall offset, 7.875 in outside the frame. SE-011 puts it 9 in outside (12 in from the latch edge, at A1's 0.735 pt per inch).
- Fix: A1's reader carries `elevation: { fromLatchIn: -12 }` (`door-a1.ts`). Now 105.75, 85.0, 90.0, and the callout stub ends at 126.0 like SE-011's (`a1-entry-conduit-overlay.png`).
- `withWiegandReader` and `DOOR_A1_OSDP` now keep the reader's `elevation` when they swap the device, so A1W and A1-OSDP stay a copy of the reproduction with only the device changed. G1 and B4 set their own `fromCenterIn`, so they are unchanged.

## Nothing else moved
- **Primitive diff** of all 96 typicals (13 door jobs, every camera typical, all AV typicals), before and after:
  - Removed `pinStub` lines only: A1 6, A1 42x96 6, A1W 4, B4 12, G1 14, T1 5, V4 2, V10 5.
  - A1, A1 42x96, A1W and A1-OSDP: 14 prims each, all the reader's bubble, digit, conduit, marker, leader, callout and dimension, shifted 0.84 pt left.
  - D2: 4 prims, the two markers and their two leaders.
  - No camera typical changed.
- **400 dpi pixel diff** of every review SVG that the rebuild changed, before against after: the changed pixels are only at the removed stubs, the A1 reader column (bubble 2 to the junction box, marker leader, 42" dimension) and D2's two markers. a1-door-contact, a1-hinge, a1-key-list, a1-lock-rex, a1-home-runs-label-boxes, b4-elevations, b4-push-maglock, d2-wiring, g1-elevations, v4-elevation and v10-rack changed only in SVG text (each SVG carries the whole drawing); their pixels are identical.

## Rebuild and checks
- `scripts/typical-gen/review.mjs` with `SCHNEIDER_DIR`. As in earlier rounds, the three `cam-550` renders and `manifest.json` that the run rewrote (no Bogen PDFs here, so it dropped those AV entries) were left as committed.
- `npx tsc -p tsconfig.json --noEmit`: clean.
- `npx vitest run --maxWorkers=1 --exclude "**/*walk*"`: 116 files, 1485 tests, all pass.
