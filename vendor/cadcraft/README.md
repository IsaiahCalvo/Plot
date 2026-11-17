# CADCraft curve geometry (ported)

Plot's curve fillet, tangent circles, Tangent and Quadrant snaps, and a Callout's extra arrows port single algorithms, with their tests, from [CADCraft](https://github.com/storytold/cadcraft) (v0.6.2), MIT OR Apache-2.0, Copyright (c) 2026 the ArtCraft Team and the CADCraft contributors. Plot uses it under MIT (see `LICENSE`). No CADCraft code ships as-is: each piece below was rewritten in TypeScript in Plot's paper inches, and each ported file starts with a header line naming its source.

| Plot file | CADCraft source |
|---|---|
| `src/document/callout-arrows.ts` | `crates/engine/src/cmd/mleader_edit.rs` (`add_leaders`, `remove_leaders`, `nearest_leader`) |
| `src/document/curve-geom.ts` | `crates/geom/src/intersect.rs` (`line_line_infinite`, `line_circle`, `circle_circle`), `crates/geom/src/curve.rs` (`Circle::tangent_points`, `Circle::common_tangents`) |
| `src/document/curve-tangent.ts` | `crates/engine/src/cmd/curves.rs` (`TanObj`, `ttr`) |
| `src/document/curve-ttt.ts` | `crates/engine/src/cmd/curves.rs` (`ttt`, `solve3`) |
| `src/document/fillet-curves.ts` | `crates/engine/src/cmd/modify2.rs` (`fillet_curves`, `trim_for_fillet`) |
| `src/document/fillet-polyline-all.ts` | `crates/engine/src/cmd/modify2.rs` (`fillet_polyline`) |
| `src/document/snap-curves.ts` | `crates/engine/src/snap.rs` (Quadrant, Tangent, deferred tangent, `resolve_deferred`) |

Tests ported with them: `test/curve-geom.test.ts`, `test/fillet-curves.test.ts`, `test/curve-actions.test.ts`, `test/snap-curves.test.ts`.
