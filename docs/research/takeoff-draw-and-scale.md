# Takeoff draw tools and scale

Primary source: [IsaiahCalvo/takeoff](https://github.com/IsaiahCalvo/takeoff), default branch `main`, commit `4b74006` (`4b74006ae7291822bc9c5a3d300284c567400c4b`, 2026-07-28, “Add exact dimension input and label controls”).

`main` is the live app. Other branches are ticket slices on the same measurement product. This note does not invent tools that are not in `main`.

Plot words used here come from Plot `CONTEXT.md`. Takeoff’s own words stay quoted when they are Takeoff’s.

| Takeoff word | What it is in takeoff | Plot analog |
|---|---|---|
| Document / Page | A PDF or image loaded into the viewer. Images are one-page documents. | Underlay |
| Viewer | Canvas that owns page display, zoom, pan, and screen-to-page mapping | The Viewport’s view of the Underlay, not the Sheet |
| Calibration / page scale | Pixels per inch that turns page pixels into feet, inches, and so on | Drawing Scale, except takeoff writes it as a page calibration, not a title-block field |
| Measurement / run | A user-drawn path, circle, or arc with a length | Not a Plot Device. Takeoff is measuring, not dropping Blocks |

Takeoff has no Sheet, no title block, and no Viewport-as-window-in-a-frame. Its page is the Underlay. Its scale is a calibration of that Underlay.

---

## 1. Drawing tools

The left rail is labeled `Drawing tools`. The live buttons are Pan, Select, Calibrate, Measure (Line / Freehand), Circle, Arc, and Erase.

```37:76:index.html
<nav id="leftRail" class="left-rail" aria-label="Document tools">
  <div class="toolbar tools-center" aria-label="Drawing tools">
    <button id="btn-pan" ... aria-label="Pan" ...
    <button id="btn-selection" ... aria-label="Select" ...
    <button id="btn-calibrate" ... aria-label="Calibrate" ...
    ...
    <button id="btn-measure" ... aria-label="Measure" ...
    ...
    <button id="btn-circle" ... aria-label="Circle" ...
    <button id="btn-arc" ... aria-label="Arc" ...
    <button id="btn-erase" ... aria-label="Erase" ...
```

Draw-mode menus on Measure / Circle / Arc:

```123:128:index.html
<div id="measureModeMenu" ... aria-label="Measure mode">
  <button ... data-value="line">Line</button>
  <button ... data-value="freehand">Freehand</button>
</div>
<div id="circleModeMenu" ... aria-label="Circle mode">... Radius ... Diameter ... 2 point ... 3 point ...</div>
<div id="arcModeMenu" ... aria-label="Arc mode">... 3 point ... Center, start, end ...</div>
```

The code’s closed set of draw modes is Line, Freehand, four Circle constructions, and two Arc constructions. Nothing else.

```1:21:src/app/measurement-workflows.js
  const LINE_DRAW_MODE = 'line';
  const FREEHAND_DRAW_MODE = 'freehand';
  const CIRCLE_RADIUS_DRAW_MODE = 'circle-radius';
  const CIRCLE_DIAMETER_DRAW_MODE = 'circle-diameter';
  const CIRCLE_2P_DRAW_MODE = 'circle-2p';
  const CIRCLE_3P_DRAW_MODE = 'circle-3p';
  const ARC_3P_DRAW_MODE = 'arc-3p';
  const ARC_CENTER_DRAW_MODE = 'arc-center';
  ...
  const DRAW_MODES = new Set([
    LINE_DRAW_MODE,
    FREEHAND_DRAW_MODE,
    ...
  ]);
```

Hotkeys: `m` Measure, `e` Circle, `a` Arc, `c` Calibrate, `v` Select, `p` Pan (`src/app/input-controller.js:59-67`).

### What exists

#### Line

Polyline of clicks. First click starts `{ type: 'measure', points: [point] }`. Later clicks append vertices. Shift snaps the next point to 15° increments from the previous point (`Math.PI / 12`).

```1214:1228:src/main.js
    const previous = state.inProgress?.points?.[state.inProgress.points.length - 1] || null;
    ...
    if (!state.inProgress) {
      state.inProgress = { type: 'measure', page: drawInfo.page, points: [drawInfo.point], ... };
      ...
    } else {
      state.inProgress = pointerWorkflow.appendPointToDraft({
        inProgress: state.inProgress,
        point: drawInfo.point,
      });
      ...
    }
```

```1703:1715:src/main.js
function snapAngle(from, to, page = currentPage()) {
  ...
  const step = Math.PI / 12; // 15 degrees
  const snapped = Math.round(angle / step) * step;
```

Finish:

- Enter when the draft has at least two points (`src/app/input-controller.js:52-54`).
- Double-click when `inProgress.points.length >= 2` (`src/main.js:1463-1465`).
- Self-close snap back onto the start after four or more points (`src/main.js:1226`).

After the first point, typing digits sets a typed length. Enter then places the second point at that real-world length in the cursor direction and finishes. Needs a page scale.

```45:81:src/app/line-dimension-input.js
      return {
        title: 'Line · Length',
        step: 'Type length · Enter to set',
        metricText: `L ${draft.dimensionInput} ${unitLabel()} · Enter to set`,
      };
    ...
      draft.points.push(point);
      finishMeasurement();
```

Status if you type a length with no scale: `Set a page scale and enter a positive length.`

Saved object: `drawType: 'line'`, `points[]`, `lengthPx`, `lengthInches` (`src/app/measurement-commands.js:384-403`).

Alt held at the first click flips Line ↔ Freehand (`src/app/measurement-workflows.js:43-48`).

#### Freehand

Not a hold-to-drag pencil in the usual sense. First click starts a `freehandDraft` with `rawPoints` and `anchorPoints`. After that, **mousemove streams points** whenever the cursor has moved far enough (`1.5` page px, or `2.5 / zoom`). Extra clicks also append if the new point is more than `0.5` px from the last one.

```1194:1212:src/main.js
    if (activeDrawMode === 'freehand') {
      const draft = state.freehandDraft;
      ...
      if (draft) {
        measurementWorkflows.applyFreehandDraftClick({ draft, point: drawInfo.point, distancePx });
        const raw = draft.rawPoints || []; draft.previewSegments = raw.length > 2 ? buildFreehandSegments(raw, 8) : [];
        ...
        return;
      }
      ...
      state.freehandDraft = { page: drawInfo.page, rawPoints: [drawInfo.point], anchorPoints: [drawInfo.point], previewSegments: [], ... };
```

```1269:1284:src/main.js
  if (state.freehandDraft && state.mode === 'measure') {
    ...
    if (!last || distancePx(last, previewPoint) >= Math.max(1.5, 2.5 / state.zoom)) {
      raw.push({ ...previewPoint });
      state.freehandDraft.previewSegments = raw.length > 2 ? buildFreehandSegments(raw, 8) : [];
```

Finish: Enter (`finish-measurement` on the freehand draft), or self-close snap with four or more points. Double-click finish is wired only for Line (`inProgress`), not Freehand.

On finish, raw points are fit to **cubic Bézier segments** (`geometry.fitCurve`, error `8`). That is an internal smoother, not a spline tool.

```352:363:src/app/measurements.js
  function buildFreehandSegments(rawPoints, error = 8) {
    ...
    return geometry.fitCurve(points, error).map(curve => ({
      type: 'cubic',
      from: curve[0],
      c1: curve[1],
      c2: curve[2],
      to: curve[3],
    }));
  }
```

Saved object: `drawType: 'freehand'`, `points` (anchors from the cubics), `segments`, `lengthPx`, `lengthInches`. Rejected if fewer than two raw points or polyline length `< 2` (`src/app/measurement-commands.js:406-446`).

Context menu can convert Line ↔ Freehand (`Convert to Line` / `Convert to Freehand` in `index.html:233-234`).

#### Circle

Four click constructions. Click count is 2 or 3. Cursor preview updates after each click. Radius and Diameter also accept a typed dimension after the center click.

| Menu copy | `data-value` | Clicks | What the clicks mean |
|---|---|---|---|
| Radius | `circle-radius` | 2 | Center, then a point on the rim. Optional: type radius, Enter. |
| Diameter | `circle-diameter` | 2 | Center, then a point whose distance is the **diameter** (radius is half that). Optional: type diameter, Enter. |
| 2 point | `circle-2p` | 2 | Two opposite points on the diameter. |
| 3 point | `circle-3p` | 3 | Three points on the circle. |

Prompt copy from the tool:

```22:29:src/app/circle-arc-tool.js
  const PROMPTS = {
    'circle-radius': { title: 'Circle · Radius', steps: ['Pick center point', 'Pick radius point'] },
    'circle-diameter': { title: 'Circle · Diameter', steps: ['Pick center point', 'Pick diameter length'] },
    'circle-2p': { title: 'Circle · 2-point', steps: ['Pick first diameter point', 'Pick opposite diameter point'] },
    'circle-3p': { title: 'Circle · 3-point', steps: ['Pick first point on circle', 'Pick second point on circle', 'Pick third point on circle'] },
    'arc-3p': { title: 'Arc · 3-point', steps: ['Pick start point', 'Pick second point on arc', 'Pick end point'] },
    'arc-center': { title: 'Arc · Center', steps: ['Pick center point', 'Pick start point', 'Pick end point'] },
  };
```

Clicks stay on one Underlay page: `Finish this shape on the same page.`

Circle length stored on the run is **circumference**, not radius (`src/app/measurement-commands.js:469-483`). Canvas label is `R <length>` or `D <length>`, or `no scale`.

Typed radius/diameter after the first click: `Type radius · Enter to set` / `Type diameter · Enter to set`. Needs a page scale: `Set a page scale and enter a positive radius.` (or `diameter`).

#### Arc

| Menu copy | `data-value` | Clicks | What the clicks mean |
|---|---|---|---|
| 3 point | `arc-3p` | 3 | Start, a point on the arc, end. |
| Center, start, end | `arc-center` | 3 | Center, start, end. |

Length stored is arc length. Canvas label is `L <length> | <deg> deg | <rad> rad`, or angle only if unscaled.

The 2026-06-26 plan says tangent-circle and extra AutoCAD arc variants were deferred. They are still absent on `main`.

#### Erase

Not a trim. Click a run, the whole measurement is deleted (`src/main.js:1229-1238`).

### What does not exist

Searched `main` source, HTML, and tests. These are **not** drawing tools:

| Asked tool | In takeoff? | What exists instead |
|---|---|---|
| Rectangle | No | `rect` is only SVG chrome (handles, labels, PDF page glyphs). No `drawMode` / button / menu for a rectangle. |
| Spline | No word, no tool | Freehand internally fits cubics. User never places spline controls. |
| Trim | No tool | Erase deletes a whole run. Context menu can add/remove anchors, merge, unmerge, continue a path. None of that is CAD trim. |
| Line weight | No user control | Path Settings has **Line fill**, **Line border**, **Line style** (`Solid` / `Dashed` / `Dotted`). Stroke width is hardcoded in the renderer (`opts.width \|\| 2`; selected runs draw at width `4`). Path templates only store color, dash style, and anchors (`src/app/path-style-renderer.js:1-14`, `src/app/path-templates.js:5-6`, `index.html:322-331`). |

---

## 2. How SCALE works

Takeoff’s product copy: “Upload a PDF or image, calibrate the scale against a known dimension, then trace your takeoff measurements.” (`index.html` home deck).

Scale is **Calibration**: “The page scale that converts pixels into real units such as feet.” (`CONTEXT.md:11`).

### Two-point calibrate

1. Click Calibrate (`c`).
2. First click starts `{ type: 'calib', page, points: [point] }`.
3. Second click appends the second point and opens the modal.
4. Both points must be on the same Underlay page: `Finish calibration on the same page.`

```1161:1178:src/main.js
  } else if (state.mode === 'calibrate') {
    ...
    if (state.inProgress && rawInfo.page !== state.inProgress.page) { showStatus('Finish calibration on the same page.', 2200); ... }
    ...
    if (!state.inProgress) {
      state.inProgress = { type: 'calib', page: drawInfo.page, points: [drawInfo.point] };
    } else {
      state.inProgress = pointerWorkflow.appendPointToDraft({ inProgress: state.inProgress, point: drawInfo.point });
      openCalibModal();
    }
```

Math: pixel distance of those two points, divided by the typed real length converted to inches.

```88:98:src/calibration-utils.js
  function computePxPerInch(points, realLength, unit, distancePx) {
    ...
    const px = distancePx(points[0], points[1]);
    ...
    const inches = value * unitFactor;
    return px / inches;
  }
```

Units: `in`, `ft`, `yd`, `cm`, `m` (`UNIT_TO_INCH` in `src/calibration-utils.js:2` and `src/app/units.js:2`).

### There are no architectural scale labels

No `1/8" = 1'-0"`, no `1/4"`, no `1:50`, no preset scale chips in the live modal. Searched `src/` and `index.html`. The only “labels” are:

1. The typed number plus a unit dropdown.
2. HUD / status strings that report the computed px-per-unit.
3. Copied-source summaries from other already-calibrated pages.

HUD:

```45:48:src/app/units.js
  function scaleHudText({ pxPerInch, unit }) {
    if (!pxPerInch) return '—';
    return `1 ${unitLabel(unit)} = ${(unitToInch(unit) * pxPerInch).toFixed(2)} px`;
  }
```

Status helper:

```47:61:src/calibration-utils.js
  function formatScaleStatus(pxPerInch, unit) {
    ...
        text: 'No page scale',
        title: 'Measurements on this page will be marked unscaled until you calibrate.',
    ...
      text: `Page scale: 1 ${unitLabel} = ${(pxPerInch * inchFactor).toFixed(2)} px`,
      title: 'Current page is calibrated.',
```

Copied-source badge text looks like `10 ft = 123.45 px` or `Saved scale` (`src/app/calibration-workflow.js:65-70`).

### Exact UI copy (Set scale modal)

From `index.html:244-289`:

- Title: `Set scale`
- Body: `How long is the line you just drew, in real-world units?`
- Value placeholder: `e.g. 10`
- Units: `ft`, `yd`, `in`, `m`, `cm`
- Source (hidden until another page already has a scale): display starts as `New calibration`. Copied sources use `Pages 1-3:` (or `Page 4:`) plus a scale badge and a page-count badge. Helper: `Uses the scale from this page.` / `Uses the scale from these pages.`
- Apply label: `Apply`
- Apply options (exact strings):
  - `Apply to the current page` (`data-scope="this"`)
  - `Apply to all pages` (`data-scope="all"`)
  - `Apply to a selected group of pages` (`data-scope="custom"`)
- Custom range placeholder: `e.g. 1, 3, 5-7`
- Buttons: `Cancel`, `Set Scale` (or `Match Scale` when copying another page’s scale)

```13:17:src/app/calibration-workflow.js
  function scopeLabel(scope) {
    if (scope === 'all') return 'Apply to all pages';
    if (scope === 'custom') return 'Apply to a selected group of pages';
    return 'Apply to the current page';
  }
```

Empty custom range alert: `Enter at least one valid page number (e.g. "1, 3, 5-7").`

Success toasts:

- New: `Scale set on N page(s): {value} {unit} reference`
- Match: `Scale matched on N page(s) from {Page / Pages …}.`

Reset control next to zoom: button `Reset`, title `Reset calibration for the current page only`. Confirm:

```9:11:src/app/calibration-controller.js
    return `Reset calibration for page ${page}? ${affectedCount} run${affectedCount === 1 ? '' : 's'} on this page will be marked unscaled and excluded from totals. You can undo this.`;
```

After reset: `Page ${p} calibration cleared. Undo is available.`

Page-range parser: commas and `a-b` ranges, clamped to `1…max` (`src/calibration-utils.js:64-86`).

### Data model

Per document in memory / snapshot (`src/app/state.js:239-241`, `src/app/document-store.js:73-75`):

```js
pxPerInch: null,            // current Underlay page’s scale, synced from pageScales[page]
pageScales: {},             // { [pageNumber]: pxPerInch }
pageScaleReferences: {},    // { [pageNumber]: { value, unit, distancePx } }
unit: 'ft',                 // display unit for lengths, not the scale itself
```

`syncCurrentPageScale` copies `pageScales[page]` into `pxPerInch` when you change pages (`src/app/state.js:407-409`).

Each run stores geometry in **page pixels** plus a cached real length:

```384:402:src/app/measurement-commands.js
      drawType: 'line',
      shape: measurementModel.createShapeMetadata('line'),
      points: clonedPoints,
      lengthInches: pxPerInch ? lengthPx / pxPerInch : null,
      lengthPx,
      page,
```

Same pattern for freehand, circle, and arc. Unscaled means `lengthInches === null`. Sidebar then shows the word `unscaled` (`src/app/sidebar-controller.js:70-92`).

Apply writes the same `pxPerInch` onto every target page and stores the reference used to make it:

```246:255:src/calibration-utils.js
  function applyScaleToPages({ measurements, pageScales, pageScaleReferences, pages, pxPerInch, reference, measureLengthPx }) {
    const referenceCopy = cloneScaleReference(reference);
    for (const page of pages || []) {
      pageScales[page] = pxPerInch;
      ...
      recomputeLengthsForPage(measurements, pageScales, page, measureLengthPx);
    }
  }
```

Display unit (`feet (ft)` and so on) is a separate footer control. Changing `ft` → `in` reformats numbers. It does not recalibrate.

---

## 3. What happens to existing drawings when scale changes

Geometry does not move. Points, cubic segments, circle center/radius, and arc geometry stay in Underlay page pixels. Only the cached real length is rewritten.

```266:272:src/calibration-utils.js
  function recomputeLengthsForPage(measurements, pageScales, page, measureLengthPx) {
    const scale = pageScales[page] || null;
    for (const measurement of measurements || []) {
      if (measurementPage(measurement) !== page) continue;
      measurement.lengthPx = measureLengthPx(measurement);
      measurement.lengthInches = scale ? (measurement.lengthPx / scale) : null;
    }
  }
```

Reset deletes that page’s scale and nulls `lengthInches` for every run on that page. Pixel geometry stays. Those runs drop out of totals.

```258:263:src/calibration-utils.js
  function clearPageScale(...) {
    delete pageScales[page];
    ...
    for (const measurement of measurements || []) {
      if (measurementPage(measurement) === page) measurement.lengthInches = null;
    }
  }
```

Canvas labels flip to `no scale` when `pxPerInch` is missing (`src/app/circle-arc-tool.js:163`).

Paste is the one path that **can** resize geometry, and only when the source Underlay page and the destination page have different calibrations. Modal copy:

- Title: `Paste run`
- Body: `This run came from a page with a different calibration. Choose how it should land on this page.`
- `Keep visual size` — same page pixels, new `lengthInches` from the destination scale
- `Keep measured length` — scale the geometry around the paste point so `lengthInches` stays the same (`src/app/measurement-commands.js:1746-1793`, `index.html:293-302`)

That paste choice is takeoff-quantity logic. It is not how a live Drawing Scale edit behaves.

---

## 4. Not a Plot concern

Takeoff is a takeoff. Plot authors contractor Sheets. These takeoff features should stay out of Plot.

### Quantities and totals

- Sidebar headings `This Page Total`, `Categories Total`, `Grand Total`
- Summed run lengths (`#totalLen` + unit)
- `N runs` and an average-length chip
- Unscaled runs excluded from totals (see Reset copy)
- Path groups with `Group Run Count` / `Group Total`

### Export of measured lengths

Export menu: `Excel`, `Copy summary`, `CSV`. Columns include Page, Name, Type, Length, Unit, Scaled, Path, Category, Group Run Count, Group Total, Note, Photo Count, Video Count (`src/export-utils.js:5-22`).

### Path / category takeoff model

Path dock, path templates (`geometry: 'line' | 'freehand'`), Path Settings apply scopes (`Current run`, `Current page`, `Same Path across document`, `Future template default`), category visibility, hide path / hide category. These bucket measured cable-style runs. They are not Plot Categories or Series.

### Run details

Notes, photos, and videos on a run (`src/app/run-details.js`). Field-photo takeoff, not Sheet authoring.

### Measurement lock, merge, continue, length-tag edit

Lock a run so it cannot be edited. Merge / unmerge paths. Continue Path. Drag or type a length tag to resize a measured run. All of that exists to protect or adjust quantities.

### Pricing

No price, cost, unit-price, or BOM fields in `main`. Do not import a pricing story from takeoff. There is nothing to steal.

### Count tools

No click-to-count Device tool. A “run” is a drawn measurement, not a Block drop. `runCount` is “how many measurements,” not “how many cameras.” Plot Devices and Schedules live elsewhere.

### Calibration itself as a product verb

Plot already has Drawing Scale as a title-block field. Steal the **Underlay calibration mechanic** (two points on the plan, apply to pages). Do not steal takeoff’s identity as “Calibrate, then measure everything.”

---

## Steal for Plot

1. **Underlay calibration by two points.** User draws a known dimension on the architect plan, types the real length, gets `pxPerInch`. That is how an Underlay becomes usable inside a Viewport. Copy the modal question: “How long is the line you just drew, in real-world units?”

2. **Apply that calibration to this page / all pages / a typed page range.** Exact takeoff copy is usable: `Apply to the current page`, `Apply to all pages`, `Apply to a selected group of pages`, range `e.g. 1, 3, 5-7`. In Plot those pages are Underlay pages, not Sheets.

3. **Keep geometry in Underlay pixels when Drawing Scale changes.** Recompute displayed real-world numbers. Do not move Devices, Markers, or drafted geometry on the plan. Reset → numbers become unknown; the drawing stays put.

4. **CAD click constructions for Circle and Arc**, with on-cursor step prompts (`Pick center point`, `Pick third point on circle`, …). Radius / diameter / 2-point / 3-point circle. 3-point arc and center-start-end arc.

5. **Line as click-vertices**, Enter or double-click to finish, Shift = 15° snap. Typed length after the first point once the Underlay has a scale.

6. **Freehand as click-to-start, then stream points, then cubic fit.** Useful if Plot ever wants a cloud or irregular outline. Not a spline tool.

7. **Match scale from another already-calibrated Underlay page** (`New calibration` vs `Match Scale` / `Uses the scale from this page.`). Useful on multi-page architect PDFs.

8. **Honest empty state.** `No page scale` / `no scale` / `unscaled` until the Underlay is calibrated. Do not pretend Drawing Scale is known.

9. **Stay on one page while a gesture is open.** `Finish this shape on the same page.` / `Finish calibration on the same page.`

## Do not steal

1. **Quantities.** Page totals, grand totals, averages, group run counts, unscaled-excluded-from-totals.

2. **Export of measured lengths** (Excel / CSV / copy summary of runs).

3. **Path templates, path dock, path categories, hide-path, hide-category.** Takeoff cable organization, not Plot Blocks / Categories / Series.

4. **Run details** (notes, photos, videos).

5. **Measurement lock, merge/unmerge, continue-path, length-tag resize.** Quantity-editing tools.

6. **Pricing.** Takeoff does not have it. Plot should not grow it from this repo.

7. **Count / click-to-tally tools.** Takeoff has none. Plot’s Device drop is a different product.

8. **Rectangle, spline, trim, and user line weight.** They are not in takeoff. If Plot needs them, that is a Plot decision, not a takeoff steal.

9. **Calibrate as the main verb of the app.** Plot’s job is authoring a Sheet with a title block and a Viewport. Calibration is how the Underlay is sized inside that Viewport, then Drawing Scale can be written on the Sheet.

10. **Paste “keep visual size / keep measured length.”** That dialog exists because takeoff cares about length staying true across differently calibrated pages. Plot should not resize Devices to preserve a takeoff length.

---

## Source files

| File | Why |
|---|---|
| `CONTEXT.md` | Takeoff domain words |
| `index.html` | Toolbar, menus, Set scale modal, paste modal, Path Settings, totals |
| `src/app/tool-mode-menu.js` | Measure / Circle / Arc split buttons |
| `src/app/measurement-workflows.js` | Draw-mode set, freehand click helper |
| `src/app/circle-arc-tool.js` | Circle / arc gestures and prompts |
| `src/app/line-dimension-input.js` | Typed line length |
| `src/app/input-controller.js` | Finish / hotkeys |
| `src/main.js` | Click, mousemove, double-click, calibrate, reset |
| `src/calibration-utils.js` | `pxPerInch`, apply/reset, recompute |
| `src/app/calibration-controller.js` | Modal wiring, Reset confirm |
| `src/app/calibration-workflow.js` | Scope labels, page range, match-source options |
| `src/app/units.js` | HUD scale text |
| `src/app/state.js` / `document-store.js` | `pageScales`, `pageScaleReferences` |
| `src/app/measurement-commands.js` | Run data model, paste resize |
| `src/app/measurements.js` | Freehand cubic fit |
| `src/app/path-style-renderer.js` / `path-settings.js` / `path-templates.js` | Style without line weight |
| `src/export-utils.js` | Quantity export columns |
| `docs/superpowers/plans/2026-06-26-circle-arc-tool.md` | Deferred extra CAD modes |
