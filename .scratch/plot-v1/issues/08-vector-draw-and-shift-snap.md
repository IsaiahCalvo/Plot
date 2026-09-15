# 08: Vector draw, 15° Shift, and snap

**What to build:** Line, Arrow, Polyline, Polygon (closed polyline), Rectangle, Circle, and Arc. Holding Shift snaps a segment to 15°. Snap lands on our Shapes and Devices, not Underlay pixels. Line weight is in paper units. First hotkeys include V, L, A.

**Blocked by:** 05 Drop a Device from a Block.

**Status:** ready-for-agent

- [ ] Line, Arrow, Polyline, and Polygon (closed polyline, not an n-gon) draw and save in the `.plt`.
- [ ] Rectangle, Circle, and Arc (including Takeoff constructions) draw and save.
- [ ] Shift constrains Line, Arrow, Polyline, and Polygon segments to 15°.
- [ ] Snap: endpoint, midpoint, center, intersection, perpendicular, nearest. No Underlay raster snap.
- [ ] Line or Arrow midpoint handle bends and snaps straight when close.
- [ ] Line weight, dash, and arrowheads are in paper units and do not change when Drawing Scale changes.
- [ ] Tools sit on a top bar. No command line.

**Parent:** KAL-458. Contract: `docs/spec/plot-v1.md`. Glossary: `CONTEXT.md`.
