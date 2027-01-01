# Snap tracking and polar tracking

Plot has AutoCAD's object snap tracking (F11) and polar tracking (F10) since 2026-10-13. Isaiah approved the feature; the ruling is in `docs/spec/v2/typicals-decisions.md` under "Snap tracking and polar tracking".

## What you see

- **Pick up a point.** Rest the pointer on a snap point (an end, a middle, a center, a crossing, a foot) for 0.4 s. A small violet `+` marks it. Rest on it again to let it go. Plot keeps the last seven; the oldest goes first. They go when the tool ends or changes.
- **Guides.** Each picked-up point sends dotted guides across and up and down (square to the page, or to the building when the Sheet has one). With polar tracking on, the point you are drawing from sends guides every 15°, or the angle picked in the Snap menu.
- **Where the pointer lands,** in this order: where two guides cross, then where a guide crosses a drawn line or circle, then a Device when Devices snap last, then anywhere along the nearest guide. A real snap under the pointer always wins over tracking. A Wall never tracks to a Device.
- **Tooltip.** A dark label beside the point says why it is there: `Endpoint: 3'-4" at 90°`, `Polar: 12'-0" at 30°`, `Endpoint at 270°, Endpoint at 180°` at a crossing, `Intersection: Midpoint at 0°` where a guide meets a line. Lengths read in feet and inches on a scaled Sheet and paper inches otherwise. AutoCAD writes the angle after "<"; Plot says "at" (UI audit 25).
- **Type a length on a guide** (direct distance entry). The point lands that far along the guide from where the guide starts: from the picked-up point, not from the last point. This works before the first point too: the Distance pill shows as soon as the pointer is on a guide.
- **Toggles.** Two buttons sit next to the magnet in the bottom strip, with tooltips: the crosshair is snap tracking (F11), the compass is polar tracking (F10). The Snap menu has both, plus the polar angle (90°, 45°, 30°, 22.5°, 15°, 10°, 5°), From the last line, and Step along guides with its step. They are kept per user with his tool paint, not in the job. F10 and F11 used to open the Notes and Schedules panels; Alt 8 and Alt 4 still do.

## Next to Rayon and CADCraft

Rayon's smart guides (`src/sheet/smart-guides.ts`) line up a shape you drag with the shapes around it. Tracking does the same job for a point while a tool asks for one, the AutoCAD way, and the two never run at once. CADCraft, the open-source stand-in, does it the same way as AutoCAD; Plot takes its order of preference and its numbers (0.4 s, seven points) and draws the guides with Plot's snap violet and a dark tooltip like Plot's other tips.

## Where it works

- Every click drawing tool. Polar guides start from the last point of the line-like tools (Line, Polyline, Wall, Pathway, Polygon, Arrow, Divider, Match line). Rectangle, Circle, Arc, Cloud, Text and the other box tools use guides from picked-up points only: a polar guide from a rectangle's corner would only pull it to odd shapes.
- Move, Copy, Rotate, Scale, Mirror and Array: before the base point (to pick up points) and for the second point, with polar guides from the base point.
- With a segment locked square (within 5°) or held at 15° steps with Shift, only points on that lock count: the lock stops where a guide from a picked-up point crosses it. This is how the last Wall of a room comes back square to a corner it has not touched. A locked segment shows no polar guide or tooltip, since its own length and angle pills already say the same, but a length typed there still follows the lock.

## How it is built

- `src/document/snap-tracking.ts`: the model, ported from CADCraft's `crates/engine/src/snap/tracking.rs` (storytold/cadcraft, MIT OR Apache-2.0; `vendor/cadcraft-snap-tracking/README.md`). Pure functions over plain data: the `Tracker` (acquire, let go, at most seven), the guides, and `track` (crossings, then objects, then sliding). Angles are a drafter's degrees, counter-clockwise from east with y up; the paper runs y down.
- `test/snap-tracking.test.ts`: CADCraft's `snap_tracking.rs` and `temp_tracking.rs` tests that apply, driven on plain data, plus Plot's rules (drawn lines before Devices, the locked axis).
- `src/sheet/tracking-ui.ts`: the desk side. One tracker for whatever tool asks, the dwell timer (it sends the last pointer move again after 0.4 s, since a resting pointer sends nothing), and the guides, marks and tooltip. `draw-ui.ts` `resolveDrawPoint` and `edit-command.ts` `snapped` call it after the snaps; `snap.ts` is untouched.
- Settings: `objectTrack`, `polarTrack` and `polarDeg` in `src/document/tool-settings.ts`; toggles in `src/shell/tracking-toggles.ts`.
- Sizes: crossings count within the snap aperture (16 screen px); the pointer slides onto a guide within 6 screen px.

## Ported later

- **Extension and Parallel** (October 2026): rest on a line's end, or on a line after the first point. Snap menu rows of their own.
- **`TT` and `TK`**: AutoCAD's temporary track point and Tracking, typed or from the right-click menu (`src/sheet/snap-override.ts`).
- **From the last line** (2026-11-17, KAL-749): a Snap menu switch under the polar angles. With it on, polar guides from the point you draw from measure from the line you just drew, so 90° is square to an angled wall and 0° runs straight on. It counts when you draw from the end of that line, in the same run or as a new Line started on its end. Guides from picked-up points stay on the page's angles. The tooltip says so: `Polar: 12'-0" at 90° to the last line`. CADCraft's `TrackConfig::relative_to`.
- **Step along guides** (KAL-749): AutoCAD's PolarSnap. With it on, a point on a guide jumps to whole steps from where the guide starts, at least one step out. The steps are 6", 1', 2', 5' and 10' on a Page with a Drawing Scale, and 1/16" to 1" of paper on a Page without one (the same five choices; the menu shows the Page's units). A segment locked square counts as a polar guide here, so a Wall's length steps too; a corner of the run, a snap mark or a crossing still wins. CADCraft's `polar_snap`.
- **Press Shift on a snap point** (KAL-749): picks it up at once, without the 0.4 s rest; press Shift on it again to let it go. Only the press counts: moving with Shift held (for Ortho) picks nothing up, so the two jobs of Shift do not clash. Resting still works. CADCraft's Shift-to-acquire, which Plot does not make a setting.
- **Apparent intersection** (KAL-749): a snap mark, an X in a box. Where two drawn straight lines near the pointer would cross if they ran on (a corner left open, a wall that stops short of the next), the point lands there. When the pointer is nearer that spot than to any line end, it wins over Endpoint; else Tab reaches it. It reads Lines, Walls, Polylines, Rectangles and Zones, not the cut pieces of curves, Device boxes or the floor plan's lines. Type `APP` for one point. In plan view a crossing that only looks like one is a real one, which Intersection already takes. CADCraft's `mode::APP` in `snap.rs`.

## Not ported (yet)

The extended Apparent intersection (rest on a line to pick up its whole extension, for gaps wider than the snap reach), arc extension guides, extra polar angles, and tracking at every polar angle from picked-up points (the model has it as `trackPolar`; the desk does not offer it).

## Pictures

`docs/ui/tracking/`, made by `node scripts/tracking-look.mjs <dev server> docs/ui/tracking 1366 768` (and `390 844`; the `-1440` set is the first run at 1440 x 900): picking up a point, two guides crossing, a polar guide, a length typed on a guide, and the Snap menu. The Snap menu fits a 768 px window.

Checked by hand in the app on 2026-10-13, after the restart: Shift still holds a Line to 15° steps with no tracking tip; resting on a picked-up point again lets it go; Esc drops every picked-up point; F10 off and on hides and brings back the polar guide; Move picks up the polar guide from its base point, and a typed 1 moves the Line 1'-0" along it.

## Snap to the floor plan's lines (2026-11-17, KAL-749)

A CAD-made PDF plan carries its walls, doors and grid as lines. Plot now snaps to them as to its own marks: ends, middles, crossings (with each other and with what you drew), the foot from your last point, and nearest. Tracking picks them up too. A scanned plan has no lines, so nothing changes there. AutoCAD calls this PDFOSNAP; CADCraft and Open CAD Studio snap to an underlay the same way. Plot's code is its own (Open CAD Studio is GPL).

- `src/document/underlay-vectors.ts` reads the page's drawing operators (pdf.js `getOperatorList`) once, flattens them to straight pieces in the page's units, drops pieces under 3 points long (hatching and glyph strokes) and lines drawn twice, and puts them in a 256-cell grid. Curves give pieces to slide along and their two ends only. Hoboken's architect set (job 171, 99,000 drawn lines on page 1) reads in about 0.13 s and keeps 25,500 pieces; a pointer move looks at two or three.
- `src/sheet/underlay-vector-cache.ts` reads a page in the background when the desk paints it, and keeps the last six pages.
- `src/document/snap.ts` asks for the pieces in reach of the pointer only, so the plan never slows a move. The crop (Crop plan) hides its ends, and a hidden floor plan Layer gives nothing.
- The Snap menu has a "Floor plan lines" switch, on until you turn it off; it is kept with the snap marks you turned off.
- Tests: `test/underlay-vectors.test.ts`.

Most plans in the blind tests and ClickUp rebuilds are scans or pictures inside a PDF; snapping to their edges is a separate job (Trace already does it on a picture).
