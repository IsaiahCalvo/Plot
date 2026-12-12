# Fix round 5: door typicals

Fixes the six defects in `doors-reaudit-5.md`. Each was fixed where it comes from, and I checked which other typicals share that code. Positions are in page points, read from the PDFs with PyMuPDF `get_drawings`.

## The fixes
1. **Mirrored resistor zigzags (B3, both assemblies, and D2).**
   - Cause: `zig()` in `wiring-assembly.ts` put its first tooth on the wrong side of the run.
   - Galaxy page 127: the vertical 1K runs 603.07 to 610.95 with its first vertex at (669.83, 603.72), right of the lead. The horizontal one, from the left end, starts up (672.28, 612.74) and ends down (678.85, 615.90). Six teeth, each 1.3125 pt apart, starting half a step in, 1.58 pt off the run. Plot already had that vertex pattern; only the side was wrong.
   - Fix: flip the tooth side. Every vertex now lands on Galaxy's.
   - Shared code: `zig()` is used only by the GRI 6644-1 assembly (B3 and D2). The SE-011 resistor in `symbols.ts` (A5) is a different symbol, and it is unchanged.
2. **G1 42" extension line gap.**
   - Cause: `heightDimension()` always leaves 2.5 pt between the bubble and the extension line. SE-011's A1 does that (85.0 to 99.88, bubble edge 102.37), but G1 starts the line 0.25 pt off the bubble (164.50, edge 164.25).
   - Fix: a new `dim.gap` (default 2.5), set to 0.25 on G1's reader. The line now starts on the bubble.
   - Shared code: every other typical keeps the 2.5 pt default and is unchanged.
3. **D2 exit conduit bend.**
   - Cause: the `from` conduit (box to floor contact) in `door-elevation.ts` was a polyline with a square corner.
   - Fix: it is now a path with a quarter arc of the bubble's radius (3.37 pt), as Galaxy page 129 draws it (873.0, 155.25, then to 869.62, 158.62).
   - Shared code: only D2 uses `elevation.from`.
4. **A1 exit bubble 1 (A1, A1W, A1 42x96, A1-OSDP).**
   - Cause: the door contact used the generic `frameHead` place, 7.875 in in from the latch, 1 in above the head. SE-011 page 81 centres it at (220.5, 90.22): 9 in in from the latch jamb, and 0.3 in under the head.
   - Fix: a new `elevation.fromLatchIn`. A1's contact uses `fromLatchIn: 9` and a mount 0.3 in under the frame top. Its conduit and the conduit marker move with it.
   - Result: bubble (220.5, 90.22), conduit at 220.5. The A1-OSDP door is narrower, so its contact keeps the same 9 in from its own latch.
   - Shared code: other door contacts (B3, D5, G5, G1, `doorContact()`) keep their own places. `test/typical-gen-heights.test.ts` now expects A1's contact at 95.7 in, not 97.
5. **G1 pull-bar end cap (exit view).**
   - Cause: the bar was two open polylines, starting at the glass rail.
   - Fix: one closed, white-filled outline. It goes from 1.97 pt under the head (91.97) down the hinge stile, bends with radii of 3.75 and 2.41 pt (measured from SE-011), and ends in a cap 3.24 pt short of the latch edge (204.61). The white fill breaks the glass rail around the bar, as SE-011 does.
   - The glass top rail was 4.8 in under the head (93.6). SE-011 has it at 6 in (94.5) on both G1 views, so it now sits there.
   - Shared code: the bar trim is used only by G1. The glass leaf is also used by G5 (an EDC preset with no Schneider page), so G5's top rail drops by the same 6 in mark. Nothing else in G5 moves.
6. **B3 "1/2" Conduit" leader.**
   - Cause: Galaxy B3's `callout.many.stub` was 6.75 pt. Galaxy page 127 draws the stub from 640.12 to 648.00 (7.88 pt; a second line to 646.87 lies under it).
   - Fix: `stub: 7.88`. The words did not move.
   - Shared code: D2 spreads `GALAXY_DOOR` but sets its own `callout`, so it is unchanged.

## Checks
- **Prim diff, old code against new, every door typical.**
  - a5, b4, d5 and t1 are identical.
  - A1, A1W, A1 42x96 and A1-OSDP: only the contact's bubble, its conduit and the conduit-marker leader change (5 prims each).
  - B3: the two zigzags of each assembly, and the leader stub.
  - D2: the two zigzags, and the floor contact's conduit.
  - G1: the two glass top rails, the extension line, and the bar.
  - G5: its two glass top rails only.
- **400 dpi pixel diff, old against new**, using a scratch copy of `review.mjs` with only the dpi and the output folder changed.
  - b4, d5 and t1: no pixel changed.
  - Every changed area is one of the fixes above. No other area changed.
- **400 dpi overlay against Schneider.** The bubble, the zigzags, the bend, the extension line, the leader and the bar now overlay Schneider's lines within the regions' usual alignment.
- **Review set.** `scripts/typical-gen/review.mjs` was rerun with `SCHNEIDER_DIR`. Only the A1, A1-OSDP, B3, D2, G1 and G5 renders changed. The SVG-only changes in other A1 and G1 regions come from each SVG carrying the whole drawing. As in round 4, the three `cam-550` renders and the manifest that the run rewrote were left as committed.
- `npx tsc -p tsconfig.json --noEmit`: clean.
- `npx vitest run --maxWorkers=2 --exclude "**/*walk*"`: 114 files and 1451 tests pass (17 skipped). The three dev-server suites need `node_modules` in the worktree, so they were run with it linked.
