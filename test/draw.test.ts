import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  applyAction,
  constrainSegmentTo15,
  createProject,
  DEFAULT_WEIGHT_IN,
  encodeUnderlayBytes,
  findSheet,
  openPlot,
  savePlot,
  SHIFT_STEP_DEG,
  snapPoint,
  snapStraight,
  STRAIGHT_SNAP_PX,
} from "../src/document/index.ts";
import { makePng } from "./underlay-fixtures.ts";
import { withoutDefaultNotes } from "./bare-sheet.ts";

const temps: string[] = [];

function tempDir(): string {
  const dir = mkdtempSync(path.join(tmpdir(), "plot-draw-"));
  temps.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of temps.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

function withSheet() {
  // These tests read snap and pick geometry off a 1.1 in symbol.
  return applyAction({
    document: applyAction({ document: createProject({ name: "Adelphi Site" }), action: { type: "setSymbolStyle", symbolSizeIn: 1.1 } }),
    action: { type: "createSheet", section: "B", buildingFloor: 1 },
  });
}

function drop(document: ReturnType<typeof createProject>, blockId: string, xIn: number, yIn: number) {
  return applyAction({
    document,
    action: { type: "dropDevice", sheetId: "B1", blockId, xIn, yIn },
  });
}

function placeUnderlay(document: ReturnType<typeof createProject>) {
  return applyAction({
    document,
    action: {
      type: "placeUnderlay",
      sheetId: "B1",
      fileName: "earth.png",
      mimeType: "image/png",
      bytesBase64: encodeUnderlayBytes(makePng({ width: 48, height: 32, r: 20, g: 90, b: 180 })),
      sourceWidth: 48,
      sourceHeight: 32,
    },
  });
}

function lastShape(document: ReturnType<typeof createProject>) {
  return findSheet(document, "B1")?.shapes.at(-1);
}

describe("Line, Arrow, Polyline, and Polygon", () => {
  it("draws each and reloads them from a .plt", () => {
    let document = withSheet();
    document = applyAction({
      document,
      action: { type: "drawLine", sheetId: "B1", a: { xIn: 2, yIn: 2 }, b: { xIn: 6, yIn: 2 } },
    });
    document = applyAction({
      document,
      action: { type: "drawArrow", sheetId: "B1", a: { xIn: 2, yIn: 4 }, b: { xIn: 6, yIn: 4 } },
    });
    document = applyAction({
      document,
      action: {
        type: "drawPolyline",
        sheetId: "B1",
        points: [
          { xIn: 2, yIn: 6 },
          { xIn: 4, yIn: 7 },
          { xIn: 6, yIn: 6 },
        ],
      },
    });
    document = applyAction({
      document,
      action: {
        type: "drawPolygon",
        sheetId: "B1",
        points: [
          { xIn: 8, yIn: 2 },
          { xIn: 11, yIn: 2 },
          { xIn: 10, yIn: 5 },
        ],
      },
    });
    const folder = tempDir();
    const opened = openPlot({
      path: savePlot({ document, path: path.join(folder, "Adelphi Site.plt") }),
    });
    const shapes = findSheet(opened, "B1")?.shapes ?? [];
    expect(shapes.map((shape) => shape.geom.kind)).toEqual(["line", "arrow", "polyline", "polyline"]);
    expect(shapes[2]?.geom).toMatchObject({ kind: "polyline", closed: false });
    expect(shapes[3]?.geom).toMatchObject({ kind: "polyline", closed: true });
    expect(shapes[3]?.geom.kind === "polyline" && shapes[3].geom.points).toHaveLength(3);
  });

  it("refuses a zero-length Line and a point far off the canvas, and takes one past the Viewport's own box", () => {
    const document = withSheet();
    expect(() =>
      applyAction({
        document,
        action: { type: "drawLine", sheetId: "B1", a: { xIn: 3, yIn: 3 }, b: { xIn: 3, yIn: 3 } },
      }),
    ).toThrow(/different points/);
    expect(() =>
      applyAction({
        document,
        action: { type: "drawLine", sheetId: "B1", a: { xIn: 3, yIn: 3 }, b: { xIn: 999, yIn: 3 } },
      }),
    ).toThrow(/Viewport/);
    // Past the Viewport's own box is still the canvas: the frame crops it, nothing refuses it.
    const past = applyAction({ document, action: { type: "drawLine", sheetId: "B1", a: { xIn: 3, yIn: 3 }, b: { xIn: 40, yIn: -2 } } });
    expect(JSON.stringify(past)).toContain('"xIn":40');
  });

  it("treats Polygon as a closed polyline, not an n-gon", () => {
    const document = applyAction({
      document: withSheet(),
      action: {
        type: "drawPolygon",
        sheetId: "B1",
        points: [
          { xIn: 2, yIn: 2 },
          { xIn: 5, yIn: 2 },
          { xIn: 5, yIn: 4 },
          { xIn: 3, yIn: 5 },
        ],
      },
    });
    const shape = lastShape(document);
    expect(shape?.geom).toMatchObject({ kind: "polyline", closed: true });
    expect(shape?.geom.kind === "polyline" && shape.geom.points).toHaveLength(4);
    expect(() =>
      applyAction({
        document: withSheet(),
        action: { type: "drawPolygon", sheetId: "B1", points: [{ xIn: 2, yIn: 2 }, { xIn: 4, yIn: 2 }] },
      }),
    ).toThrow(/three points/);
  });
});

describe("Rectangle, Circle, and Arc constructions", () => {
  it("draws a Rectangle and every Circle construction", () => {
    let document = withSheet();
    document = applyAction({
      document,
      action: { type: "drawRectangle", sheetId: "B1", a: { xIn: 1, yIn: 1 }, b: { xIn: 4, yIn: 3 } },
    });
    document = applyAction({
      document,
      action: {
        type: "drawCircle",
        sheetId: "B1",
        construction: "radius",
        points: [
          { xIn: 8, yIn: 4 },
          { xIn: 10, yIn: 4 },
        ],
      },
    });
    document = applyAction({
      document,
      action: {
        type: "drawCircle",
        sheetId: "B1",
        construction: "diameter",
        points: [
          { xIn: 8, yIn: 8 },
          { xIn: 12, yIn: 8 },
        ],
      },
    });
    document = applyAction({
      document,
      action: {
        type: "drawCircle",
        sheetId: "B1",
        construction: "2point",
        points: [
          { xIn: 2, yIn: 8 },
          { xIn: 6, yIn: 8 },
        ],
      },
    });
    document = applyAction({
      document,
      action: {
        type: "drawCircle",
        sheetId: "B1",
        construction: "3point",
        points: [
          { xIn: 12, yIn: 2 },
          { xIn: 16, yIn: 2 },
          { xIn: 14, yIn: 6 },
        ],
      },
    });
    const folder = tempDir();
    const opened = openPlot({
      path: savePlot({ document, path: path.join(folder, "Circles.plt") }),
    });
    const shapes = findSheet(opened, "B1")?.shapes ?? [];
    expect(shapes[0]?.geom.kind).toBe("rectangle");
    expect(shapes[1]?.geom).toMatchObject({ kind: "circle", construction: "radius", r: 2 });
    expect(shapes[2]?.geom).toMatchObject({ kind: "circle", construction: "diameter", r: 2 });
    expect(shapes[3]?.geom).toMatchObject({ kind: "circle", construction: "2point", r: 2 });
    expect(shapes[4]?.geom.kind).toBe("circle");
    expect(shapes[4]?.geom.kind === "circle" && shapes[4].geom.r).toBeGreaterThan(1);
  });

  it("draws 3-point and center/start/end Arcs", () => {
    let document = withSheet();
    document = applyAction({
      document,
      action: {
        type: "drawArc",
        sheetId: "B1",
        construction: "3point",
        points: [
          { xIn: 4, yIn: 4 },
          { xIn: 6, yIn: 6 },
          { xIn: 8, yIn: 4 },
        ],
      },
    });
    document = applyAction({
      document,
      action: {
        type: "drawArc",
        sheetId: "B1",
        construction: "cse",
        points: [
          { xIn: 12, yIn: 6 },
          { xIn: 14, yIn: 6 },
          { xIn: 12, yIn: 8 },
        ],
      },
    });
    const folder = tempDir();
    const opened = openPlot({
      path: savePlot({ document, path: path.join(folder, "Arcs.plt") }),
    });
    const shapes = findSheet(opened, "B1")?.shapes ?? [];
    expect(shapes.map((shape) => shape.geom.kind)).toEqual(["arc", "arc"]);
    expect(shapes[0]?.geom).toMatchObject({ kind: "arc", construction: "3point" });
    expect(shapes[1]?.geom).toMatchObject({ kind: "arc", construction: "cse", r: 2 });
  });
});

describe("Shift 15°", () => {
  it("locks a segment to 15° increments when Shift is held", () => {
    const from = { xIn: 0, yIn: 0 };
    const raw = { xIn: 4, yIn: 0.4 };
    const free = constrainSegmentTo15(from, raw, false);
    expect(free).toEqual(raw);
    const locked = constrainSegmentTo15(from, raw, true);
    const deg = (Math.atan2(locked.yIn - from.yIn, locked.xIn - from.xIn) * 180) / Math.PI;
    expect(Math.abs(deg % SHIFT_STEP_DEG)).toBeLessThan(1e-9);
    expect(Math.hypot(locked.xIn, locked.yIn)).toBeCloseTo(Math.hypot(4, 0.4), 8);
  });
});

describe("Snap", () => {
  it("snaps to Shape and Device geometry, not Underlay pixels", () => {
    let document = drop(withSheet(), "block-c", 8, 6);
    document = applyAction({
      document,
      action: { type: "drawLine", sheetId: "B1", a: { xIn: 2, yIn: 2 }, b: { xIn: 6, yIn: 2 } },
    });
    document = applyAction({
      document,
      action: { type: "drawCircle", sheetId: "B1", construction: "radius", points: [{ xIn: 12, yIn: 4 }, { xIn: 14, yIn: 4 }] },
    });
    document = applyAction({
      document,
      action: { type: "drawLine", sheetId: "B1", a: { xIn: 4, yIn: 1 }, b: { xIn: 4, yIn: 5 } },
    });
    document = placeUnderlay(document);
    const sheet = findSheet(document, "B1")!;
    expect(snapPoint({ cursor: { xIn: 6.04, yIn: 2.03 }, sheet, devices: document.devices, zoom: 1 })?.kind).toBe(
      "endpoint",
    );
    expect(snapPoint({ cursor: { xIn: 4.02, yIn: 2.02 }, sheet, devices: document.devices, zoom: 1 })?.kind).toBe(
      "midpoint",
    );
    expect(snapPoint({ cursor: { xIn: 12.03, yIn: 4.02 }, sheet, devices: document.devices, zoom: 1 })?.kind).toBe(
      "center",
    );
    expect(snapPoint({ cursor: { xIn: 4.03, yIn: 2.02 }, sheet, devices: document.devices, zoom: 1 })?.kind).toMatch(
      /midpoint|intersection/,
    );
    expect(
      snapPoint({
        cursor: { xIn: 4.02, yIn: 3 },
        sheet,
        devices: document.devices,
        from: { xIn: 1, yIn: 3 },
        zoom: 1,
      })?.kind,
    ).toMatch(/perpendicular|nearest|midpoint/);
    expect(snapPoint({ cursor: { xIn: 3.2, yIn: 2.04 }, sheet, devices: document.devices, zoom: 1 })?.kind).toBe(
      "nearest",
    );
    const device = snapPoint({ cursor: { xIn: 8.03, yIn: 6.02 }, sheet, devices: document.devices, zoom: 1 });
    expect(device?.kind).toBe("center");
    expect(snapPoint({ cursor: { xIn: 20, yIn: 20 }, sheet, devices: document.devices, zoom: 1 })).toBeNull();
    expect(() =>
      snapPoint({ cursor: { xIn: 2, yIn: 2 }, sheet, devices: document.devices, includeUnderlay: true }),
    ).toThrow(/Underlay/);
  });

  it("keeps a Wall off Devices and on its square axis", () => {
    let document = drop(withSheet(), "block-c", 8, 6);
    document = applyAction({
      document,
      action: { type: "drawLine", sheetId: "B1", a: { xIn: 2, yIn: 2 }, b: { xIn: 2, yIn: 9 } },
    });
    const sheet = findSheet(document, "B1")!;
    const nearDevice = { xIn: 8.03, yIn: 6.02 };
    expect(snapPoint({ cursor: nearDevice, sheet, devices: document.devices, zoom: 1, deviceSnap: "none" })).toBeNull();
    expect(snapPoint({ cursor: nearDevice, sheet, devices: document.devices, zoom: 1, deviceSnap: "last" })?.kind).toBe("center");
    // Drawing west along y = 6 from x = 12: where the axis crosses the Line
    // counts; the Line's end at (2, 9) is off the axis and does not.
    const axis = { from: { xIn: 12, yIn: 6 }, angleRad: Math.PI };
    const onLine = snapPoint({ cursor: { xIn: 2.03, yIn: 6.02 }, sheet, devices: document.devices, zoom: 1, axis, deviceSnap: "none" });
    expect(onLine?.kind).toBe("intersection");
    expect(onLine?.point.yIn).toBeCloseTo(6, 9);
    const offAxis = snapPoint({ cursor: { xIn: 2.02, yIn: 8.98 }, sheet, devices: document.devices, zoom: 1, axis, deviceSnap: "none" });
    expect(offAxis).toBeNull();
  });
});

describe("Midpoint bend", () => {
  it("bends a Line and snaps straight inside about 10 px", () => {
    let document = applyAction({
      document: withSheet(),
      action: { type: "drawLine", sheetId: "B1", a: { xIn: 2, yIn: 4 }, b: { xIn: 10, yIn: 4 } },
    });
    const id = lastShape(document)!.id;
    document = applyAction({
      document,
      action: { type: "bendShape", sheetId: "B1", shapeId: id, mid: { xIn: 6, yIn: 7 } },
    });
    expect(lastShape(document)?.geom).toMatchObject({ kind: "line", mid: { xIn: 6, yIn: 7 } });
    const almost = snapStraight({ xIn: 2, yIn: 4 }, { xIn: 10, yIn: 4 }, { xIn: 6, yIn: 4.04 }, 1, STRAIGHT_SNAP_PX);
    expect(almost).toBeNull();
    document = applyAction({
      document,
      action: { type: "bendShape", sheetId: "B1", shapeId: id, mid: { xIn: 6, yIn: 4.04 }, zoom: 1 },
    });
    expect(lastShape(document)?.geom).toMatchObject({ kind: "line", mid: null });
  });
});

describe("Paper-unit stroke", () => {
  it("keeps line weight, dash, and arrowheads when Drawing Scale changes", () => {
    let document = placeUnderlay(withSheet());
    document = applyAction({
      document,
      action: {
        type: "drawArrow",
        sheetId: "B1",
        a: { xIn: 2, yIn: 2 },
        b: { xIn: 8, yIn: 2 },
        stroke: { weightIn: 0.03, dash: [0.1, 0.05] },
        heads: { end: true, sizeIn: 0.22 },
      },
    });
    const before = lastShape(document)!;
    expect(before.stroke.weightIn).toBe(0.03);
    expect(before.stroke.dash).toEqual([0.1, 0.05]);
    document = applyAction({
      document,
      action: {
        type: "calibrateDrawingScale",
        sheetId: "B1",
        a: { xIn: 1, yIn: 1 },
        b: { xIn: 5, yIn: 1 },
        length: "20'",
        apply: { kind: "thisPage" },
      },
    });
    const after = lastShape(document)!;
    expect(after.stroke.weightIn).toBe(0.03);
    expect(after.stroke.dash).toEqual([0.1, 0.05]);
    expect(after.geom.kind === "arrow" && after.geom.heads.sizeIn).toBe(0.22);
    expect(findSheet(document, "B1")?.template.paper).toEqual({ name: "Arch D", widthIn: 36, heightIn: 24 });
    expect(DEFAULT_WEIGHT_IN).toBe(0.015);
  });
});

describe("Pick and erase Shapes", () => {
  it("erases a Shape and still picks it with Window, Crossing, and Lasso", () => {
    let document = applyAction({
      document: withSheet(),
      action: { type: "drawLine", sheetId: "B1", a: { xIn: 3, yIn: 3 }, b: { xIn: 7, yIn: 3 } },
    });
    const id = lastShape(document)!.id;
    document = applyAction({
      document,
      action: { type: "selectWindow", sheetId: "B1", x0: 2, y0: 2, x1: 8, y1: 4 },
    });
    expect(document.selection).toMatchObject({ kind: "pick", items: [{ kind: "shape", id }] });
    document = applyAction({
      document,
      action: { type: "selectCrossing", sheetId: "B1", x0: 6, y0: 2, x1: 4, y1: 4 },
    });
    expect(document.selection).toMatchObject({ items: [{ kind: "shape", id }] });
    document = applyAction({
      document,
      action: {
        type: "selectLasso",
        sheetId: "B1",
        points: [
          { xIn: 2, yIn: 2 },
          { xIn: 8, yIn: 2 },
          { xIn: 8, yIn: 5 },
          { xIn: 2, yIn: 5 },
        ],
      },
    });
    expect(document.selection).toMatchObject({ items: [{ kind: "shape", id }] });
    document = applyAction({
      document,
      action: { type: "eraseAt", sheetId: "B1", xIn: 5, yIn: 3 },
    });
    expect(findSheet(document, "B1")?.shapes).toHaveLength(0);
  });

  it("does not turn title block, Notes, or Underlay into Shapes", () => {
    let document = placeUnderlay(withSheet());
    document = applyAction({ document: withoutDefaultNotes(document), action: { type: "addNotes", sheetId: "B1" } });
    document = applyAction({
      document,
      action: { type: "drawRectangle", sheetId: "B1", a: { xIn: 2, yIn: 2 }, b: { xIn: 4, yIn: 3 } },
    });
    const sheet = findSheet(document, "B1")!;
    expect(sheet.shapes).toHaveLength(1);
    expect(sheet.shapes[0]?.geom.kind).toBe("rectangle");
    expect(sheet.notes).not.toBeNull();
    expect(sheet.viewport.underlay).not.toBeNull();
    expect(sheet.titleBlock.projectName).toBe("Adelphi Site");
    expect(sheet.shapes.every((shape) => shape.layerId === "layer-shapes")).toBe(true);
  });
});

describe("Wall and Offset", () => {
  it("draws a wall as one Wall element one eighth of an inch thick on the Walls layer", () => {
    let document = withSheet();
    document = applyAction({
      document,
      action: { type: "drawWall", sheetId: "B1", a: { xIn: 2, yIn: 2 }, b: { xIn: 6, yIn: 2 } },
    });
    const shapes = findSheet(document, "B1")?.shapes ?? [];
    expect(shapes).toHaveLength(1);
    expect(shapes[0]!.layerId).toBe("layer-walls");
    expect(shapes[0]!.geom).toMatchObject({ kind: "wall", a: { xIn: 2, yIn: 2 }, b: { xIn: 6, yIn: 2 }, thicknessIn: 0.125 });
  });

  it("copies a line to the side of the click", () => {
    let document = withSheet();
    document = applyAction({
      document,
      action: { type: "drawLine", sheetId: "B1", a: { xIn: 2, yIn: 2 }, b: { xIn: 6, yIn: 2 } },
    });
    const id = findSheet(document, "B1")!.shapes[0]!.id;
    document = applyAction({
      document,
      action: { type: "offsetLine", sheetId: "B1", shapeId: id, through: { xIn: 4, yIn: 3 } },
    });
    const copy = findSheet(document, "B1")!.shapes[1]!;
    expect(copy.geom).toMatchObject({ kind: "line", a: { xIn: 2, yIn: 3 }, b: { xIn: 6, yIn: 3 } });
  });

  it("offsets a Wall to a parallel Wall of the same build, a typed distance from it", () => {
    let document = withSheet();
    document = applyAction({ document, action: { type: "drawWalls", sheetId: "B1", points: [{ xIn: 2, yIn: 2 }, { xIn: 6, yIn: 2 }], closed: false, thicknessIn: 0.2 } });
    const wall = findSheet(document, "B1")!.shapes[0]!;
    // It did nothing and said nothing: Offset took Lines, Polylines, Rectangles, Circles and Arcs only.
    document = applyAction({ document, action: { type: "offsetLine", sheetId: "B1", shapeId: wall.id, through: { xIn: 4, yIn: 5 }, distanceIn: 1.5 } });
    const shapes = findSheet(document, "B1")!.shapes;
    expect(shapes).toHaveLength(2);
    expect(shapes[1]!.geom).toMatchObject({ kind: "wall", a: { xIn: 2, yIn: 3.5 }, b: { xIn: 6, yIn: 3.5 }, thicknessIn: 0.2, openings: [] });
    expect(shapes[1]!.layerId).toBe(wall.layerId);
  });
});
