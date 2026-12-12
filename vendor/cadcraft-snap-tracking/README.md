# Object snap and polar tracking (ported)

`src/document/snap-tracking.ts` and `test/snap-tracking.test.ts` are a TypeScript port of CADCraft's tracking model:

- `crates/engine/src/snap/tracking.rs` (acquire by resting, at most seven points, horizontal and vertical or polar guides, crossings first, then a guide crossing an object, then sliding along a guide, direct distance along a guide)
- its tests `crates/engine/tests/snap_tracking.rs` and `crates/engine/tests/temp_tracking.rs`

Ported on 2026-11-17 (KAL-749), with `test/snap-tracking-more.test.ts` and `test/snap-apparent.test.ts`:

- polar angles measured from the last line (`TrackConfig::relative_to`, POLARMODE bit 1): `trackConfig({ relative, lastDeg })` and `lastLineDeg`
- PolarSnap steps along a guide (`polar_snap`): `polarSnap`
- Shift-to-acquire (`Tracker::hover` with `shift_acquire`): `Tracker.acquireNow`. Plot takes only the key press, since Shift held also flips Ortho
- the Apparent Intersection running snap (`crates/engine/src/snap.rs`, `mode::APP` in `osnap_with_neighborhood`): `apparentHits` in `src/document/snap.ts`, lines only

Source: [storytold/cadcraft](https://github.com/storytold/cadcraft) v0.6.2, read from a local clone on 2026-10-13, and the current `main` (shallow clone) on 2026-11-17. Licensed MIT OR Apache-2.0; Plot takes it under MIT.

Copyright (c) 2026 the ArtCraft Team and the CADCraft contributors.

Extension, Parallel, and the `TT` and `TK` temporary tracking points were added on the same model in October and November 2026 (`src/document/snap-tracking.ts`, `src/sheet/snap-override.ts`).

Not ported: the extended Apparent Intersection that comes from resting on a line or circle to pick up its whole extension (`Acquired::Apparent`), arc and ellipse extension paths, additional polar angles (POLARADDANG), and grid and isometric snap. Plot keeps its own units (paper inches), words and snap rules. Why and how: `docs/research/tracking.md`.

## MIT License

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
