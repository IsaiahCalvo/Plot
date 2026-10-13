# Object snap and polar tracking (ported)

`src/document/snap-tracking.ts` and `test/snap-tracking.test.ts` are a TypeScript port of CADCraft's tracking model:

- `crates/engine/src/snap/tracking.rs` (acquire by resting, at most seven points, horizontal and vertical or polar guides, crossings first, then a guide crossing an object, then sliding along a guide, direct distance along a guide)
- its tests `crates/engine/tests/snap_tracking.rs` and `crates/engine/tests/temp_tracking.rs`

Source: [storytold/cadcraft](https://github.com/storytold/cadcraft) v0.6.2, read from a local clone on 2026-10-13. Licensed MIT OR Apache-2.0; Plot takes it under MIT.

Copyright (c) 2026 the ArtCraft Team and the CADCraft contributors.

Not ported: Extension, Parallel and Apparent Intersection paths, the `TT` and `TK` temporary tracking points, PolarSnap steps, polar angles relative to the last segment, and Shift-to-acquire. Plot keeps its own units (paper inches), words and snap rules. Why and how: `docs/research/tracking.md`.

## MIT License

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
