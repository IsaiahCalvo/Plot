import { resizeArrowCursor } from "../src/sheet/arrow-cursor.ts";
import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet } from "../src/document/index.ts";
import { MIN_ZOOM } from "../src/document/drawing-geometry.ts";
import { defaultStroke, shapeBox, type Shape } from "../src/document/shapes.ts";
import { svgForShape } from "../src/sheet/draw-ui.ts";
import { renderResizeHandlesHtml } from "../src/sheet/select-ui.ts";
import { kitFactor } from "../src/sheet/handle-kit.ts";
import { PX_PER_IN } from "../src/sheet/camera.ts";
import {
  adaptiveHandleSpec,
  boxHandles,
  clampInverseScale,
  handleAxesOf,
  handleModeFor,
  handleScreenSize,
  handleSize,
  handlesForShape,
  EDGE_BAR_PX,
  HANDLE_PX,
  ROTATE_R_PX,
} from "../src/sheet/handles.ts";
import { cursorForHandle, resizeAnchor, resizeScale, resizedBox } from "../src/sheet/handle-drag.ts";
import { handleToleranceIn, hitStrokeUnits, pickToleranceIn, topShapeUnderPointer } from "../src/sheet/hit.ts";

const ZOOMS = [0.04, 1, 8];

function line(a: { xIn: number; yIn: number }, b: { xIn: number; yIn: number }, id = "s1"): Shape {
  return { id, layerId: "shapes", geom: { kind: "line", a, b, mid: null }, stroke: defaultStroke() };
}

function rect(xIn: number, yIn: number, widthIn: number, heightIn: number, id = "r1"): Shape {
  return {
    id,
    layerId: "shapes",
    geom: { kind: "rectangle", a: { xIn, yIn }, b: { xIn: xIn + widthIn, yIn: yIn + heightIn } },
    stroke: defaultStroke(),
  };
}

describe("handle sizing", () => {
  it("holds spec screen size at Fit sheet, 100% and 400%", () => {
    for (const zoom of [0.25, 1, 4]) {
      expect(handleScreenSize(HANDLE_PX, zoom)).toBeCloseTo(11, 6);
      expect(handleScreenSize(EDGE_BAR_PX.length, zoom)).toBeCloseTo(24, 6);
      expect(handleScreenSize(EDGE_BAR_PX.thickness, zoom)).toBeCloseTo(6, 6);
      expect(handleScreenSize(ROTATE_R_PX, zoom) * 2).toBeCloseTo(11, 6);
    }
  });

  it("converts a screen-pixel size into user units that the camera will shrink back", () => {
    expect(handleSize(HANDLE_PX, 1)).toBeCloseTo(HANDLE_PX, 6);
    expect(handleSize(HANDLE_PX, 0.25)).toBeCloseTo(HANDLE_PX / 0.25, 6);
    expect(handleSize(HANDLE_PX, 4)).toBeCloseTo(HANDLE_PX / 4, 6);
  });

  it("still caps inverse scale at three, for anything that reads the clamp", () => {
    expect(clampInverseScale(MIN_ZOOM)).toBe(3);
    expect(clampInverseScale(0.001)).toBe(3);
  });
});

describe("which handles a Shape gets", () => {
  it("gives a line two endpoints, and draw.io's ghost on its middle once the line has room for it", () => {
    const shape = line({ xIn: 1, yIn: 1 }, { xIn: 5, yIn: 3 });
    for (const zoom of ZOOMS) {
      const handles = handlesForShape({ shape, box: shapeBox(shape), zoom });
      // Under 33 px the dot would cover the whole line, and no press could pick it up to move it (KAL-1001).
      const long = Math.hypot(4, 2) * 96 * Math.max(zoom, MIN_ZOOM) >= 33;
      expect(handles.map((handle) => handle.id)).toEqual(long ? ["m0", "p1", "p2"] : ["p1", "p2"]);
      if (long) expect(handles[0]).toMatchObject({ xIn: 3, yIn: 2, shape: "ghost" });
    }
    expect(handleModeFor(shape)).toBe("ends");
  });

  it("gives a roomy rectangle Survey's set: four corners, four edge pills, the rotate handle and the pin", () => {
    const shape = rect(1, 1, 4, 3);
    const box = shapeBox(shape);
    const handles = boxHandles({ box, zoom: 1 });
    expect(handles.map((handle) => handle.id)).toEqual(["mt", "mr", "mb", "ml", "tl", "tr", "br", "bl", "mtr", "pin"]);
    const rotate = handles.find((handle) => handle.shape === "rotate")!;
    // Survey: the rotate handle hangs below the bottom middle, outside the body.
    expect(rotate.xIn).toBeCloseTo(box.xIn + box.widthIn / 2, 9);
    expect(rotate.yIn).toBeGreaterThan(box.yIn + box.heightIn);
    // The pin starts in the middle (Visio).
    expect(handles.find((handle) => handle.id === "pin")).toMatchObject({ xIn: box.xIn + box.widthIn / 2, yIn: box.yIn + box.heightIn / 2 });
  });

  it("puts the pin where he left it, and keeps it on a small box too (handles v3: it stays out of sight until the rotate handle)", () => {
    const box = { xIn: 0, yIn: 0, widthIn: 4, heightIn: 2 };
    const moved = boxHandles({ box, zoom: 1, pin: { fx: 0, fy: 1 } }).find((handle) => handle.id === "pin");
    expect(moved).toMatchObject({ xIn: 0, yIn: 2 });
    const small = { xIn: 0, yIn: 0, widthIn: 0.25, heightIn: 0.25 };
    // Visio: the pin is reachable on any shape; pin-show.ts keeps it hidden, and
    // pressless, until the pointer rests on the rotate handle, so it never blocks the body.
    expect(boxHandles({ box: small, zoom: 1, pin: { fx: 1, fy: 1 } }).find((handle) => handle.id === "pin")).toMatchObject({ xIn: 0.25, yIn: 0.25 });
  });

  it("gives a Text box Survey's rotate handle, and a Callout none (KAL-1001)", () => {
    const text: Shape = {
      id: "t1",
      layerId: "shapes",
      geom: { kind: "text", origin: { xIn: 1, yIn: 1 }, widthIn: 3, heightIn: 1, text: "Note" } as Shape["geom"],
      stroke: defaultStroke(),
    };
    const handles = handlesForShape({ shape: text, box: shapeBox(text), zoom: 1 });
    expect(handles.filter((handle) => handle.id === "mtr")).toHaveLength(1);
    expect(handles.filter((handle) => handle.shape === "square")).toHaveLength(4);
    const callout: Shape = { ...text, geom: { kind: "callout", tip: { xIn: 6, yIn: 6 }, origin: { xIn: 1, yIn: 1 }, widthIn: 3, heightIn: 1, text: "Note" } as Shape["geom"] };
    expect(handlesForShape({ shape: callout, box: shapeBox(callout), zoom: 1 }).some((handle) => handle.id === "mtr")).toBe(false);
  });

  it("culls to corners, then to one grabber, as the box shrinks on screen", () => {
    const roomy = { xIn: 0, yIn: 0, widthIn: 4, heightIn: 3 };
    const tight = { xIn: 0, yIn: 0, widthIn: 0.25, heightIn: 0.25 };
    const tiny = { xIn: 0, yIn: 0, widthIn: 0.05, heightIn: 0.05 };
    expect(adaptiveHandleSpec({ box: roomy, zoom: 1 })).toBe("all");
    expect(adaptiveHandleSpec({ box: tight, zoom: 1 })).toBe("corners");
    expect(adaptiveHandleSpec({ box: tiny, zoom: 1 })).toBe("single");
    // Survey keeps the rotate handle on its stem in the last tier (SVGSelectionOverlay.jsx).
    // The pin rides along too (handles v3), hidden until the rotate handle shows it.
    expect(boxHandles({ box: tiny, zoom: 1 }).map((handle) => handle.id)).toEqual(["br", "mtr", "pin"]);
    expect(boxHandles({ box: tiny, zoom: 1, rotation: false }).map((handle) => handle.id)).toEqual(["br"]);
  });

  it("culls the same box differently at different zooms", () => {
    const box = { xIn: 0, yIn: 0, widthIn: 0.6, heightIn: 0.6 };
    expect(adaptiveHandleSpec({ box, zoom: 0.04 })).toBe("single");
    expect(adaptiveHandleSpec({ box, zoom: 1 })).toBe("all");
  });

  it("culls a Cloud like any box, as Survey's tiers do (handles v2)", () => {
    const cloud: Shape = {
      id: "c1",
      layerId: "shapes",
      geom: { kind: "cloud", a: { xIn: 0, yIn: 0 }, b: { xIn: 0.05, yIn: 0.05 } },
      stroke: defaultStroke(),
    };
    // Picked, a Cloud shows a grip on each corner; in box mode, all four box corners.
    const grips = handlesForShape({ shape: cloud, box: shapeBox(cloud), zoom: 1 });
    expect(grips.filter((handle) => handle.shape === "vertex")).toHaveLength(4);
    // Small on screen, the box keeps only its bottom right grabber.
    const handles = handlesForShape({ shape: cloud, box: shapeBox(cloud), zoom: 0.5, boxMode: true });
    expect(handles.filter((handle) => handle.shape === "square").map((handle) => handle.id)).toEqual(["br"]);
  });

  it("knows an edge bar drives one axis and a corner drives both", () => {
    expect(handleAxesOf("mt")).toEqual({ x: false, y: true });
    expect(handleAxesOf("ml")).toEqual({ x: true, y: false });
    expect(handleAxesOf("br")).toEqual({ x: true, y: true });
  });
});

describe("dragging a box handle", () => {
  const box = { xIn: 2, yIn: 2, widthIn: 4, heightIn: 2 };

  it("anchors the drag on the opposite corner", () => {
    expect(resizeAnchor("br", box)).toEqual({ xIn: 2, yIn: 2 });
    expect(resizeAnchor("tl", box)).toEqual({ xIn: 6, yIn: 4 });
    expect(resizeAnchor("mt", box)).toEqual({ xIn: 4, yIn: 4 });
  });

  it("doubles the box when the far corner goes twice as far out", () => {
    const grown = resizedBox({ box, handle: "br", pointer: { xIn: 10, yIn: 6 } });
    expect(grown).toEqual({ xIn: 2, yIn: 2, widthIn: 8, heightIn: 4 });
  });

  it("moves only one axis from an edge bar", () => {
    const taller = resizedBox({ box, handle: "mb", pointer: { xIn: 99, yIn: 6 } });
    expect(taller.widthIn).toBeCloseTo(4, 6);
    expect(taller.heightIn).toBeCloseTo(4, 6);
  });

  it("locks the aspect ratio when Shift is held on a corner", () => {
    const free = resizedBox({ box, handle: "br", pointer: { xIn: 10, yIn: 4.5 } });
    expect(free.widthIn / free.heightIn).not.toBeCloseTo(2, 6);
    const locked = resizedBox({ box, handle: "br", pointer: { xIn: 10, yIn: 4.5 }, shiftKey: true });
    expect(locked.widthIn / locked.heightIn).toBeCloseTo(2, 6);
  });

  it("never lets a box collapse to nothing", () => {
    const flat = resizedBox({ box, handle: "br", pointer: { xIn: 2, yIn: 2 } });
    expect(flat.widthIn).toBeGreaterThan(0);
    expect(flat.heightIn).toBeGreaterThan(0);
  });

  it("scales negative when the pointer crosses the anchor", () => {
    const scale = resizeScale({ box, handle: "br", pointer: { xIn: 0, yIn: 2 } });
    expect(scale.scaleX).toBeLessThan(0);
  });

  it("turns the cursor with the Shape, so a rotated corner points the right way", () => {
    // Survey's own turned arrow, with the browser's nearest one behind it.
    expect(cursorForHandle("br", 0)).toBe(resizeArrowCursor(45, "nwse-resize"));
    expect(cursorForHandle("br", 90)).toBe(resizeArrowCursor(135, "nesw-resize"));
    expect(cursorForHandle("mr", 30)).toContain(encodeURIComponent("rotate(30 15 15)"));
    expect(cursorForHandle("mtr", 0)).toBe("pointer");
  });
});

describe("hit tolerance in screen pixels", () => {
  it("keeps a hairline grabbable when it is a fraction of a pixel wide", () => {
    const hairline = 0.004;
    for (const zoom of ZOOMS) {
      const screenPx = pickToleranceIn(zoom, hairline) * PX_PER_IN * zoom * 2;
      expect(screenPx).toBeGreaterThanOrEqual(13.9);
    }
  });

  it("widens the target for a heavy stroke rather than shrinking to the floor", () => {
    expect(hitStrokeUnits(1, 0.5)).toBeGreaterThan(hitStrokeUnits(1, 0.004));
  });

  it("grows the tolerance in inches as he zooms out", () => {
    expect(pickToleranceIn(0.04, 0.015)).toBeGreaterThan(pickToleranceIn(8, 0.015));
  });

  it("picks the Shape painted last when two lie under the pointer", () => {
    const shapes = [line({ xIn: 0, yIn: 2 }, { xIn: 8, yIn: 2 }, "under"), line({ xIn: 0, yIn: 2 }, { xIn: 8, yIn: 2 }, "over")];
    const hit = topShapeUnderPointer({ shapes, point: { xIn: 4, yIn: 2 }, zoom: 1 });
    expect(hit?.id).toBe("over");
  });

  it("misses a Shape the pointer is nowhere near", () => {
    const shapes = [line({ xIn: 0, yIn: 2 }, { xIn: 8, yIn: 2 })];
    expect(topShapeUnderPointer({ shapes, point: { xIn: 4, yIn: 5 }, zoom: 1 })).toBeNull();
  });

  it("gives a small handle a grab radius no tighter than ten screen pixels", () => {
    for (const zoom of ZOOMS) {
      expect(handleToleranceIn(zoom, 6) * PX_PER_IN * zoom).toBeGreaterThanOrEqual(6.9);
    }
  });
});

describe("a closed Shape has a middle you can click when it is filled or picked", () => {
  it("paints a transparent fill on a filled or picked rectangle, and none on a hollow one or a line", () => {
    const hollow = rect(1, 1, 4, 3);
    const box: Shape = { ...hollow, fill: { kind: "solid", color: "#cccccc" } };
    const stroke = line({ xIn: 0, yIn: 0 }, { xIn: 2, yIn: 2 });
    expect(svgForShape(box, PX_PER_IN, false, 0.25)).toContain('fill="transparent"');
    expect(svgForShape(hollow, PX_PER_IN, true, 0.25)).toContain('fill="transparent"');
    expect(svgForShape(hollow, PX_PER_IN, false, 0.25)).not.toContain('fill="transparent"');
    expect(svgForShape(stroke, PX_PER_IN, false, 0.25)).toContain('fill="none"');
  });
});

describe("a selected Device gets four corner handles", () => {
  it("emits 8 screen-px corners at Fit sheet, 100% and 400%", () => {
    let document = applyAction({
      document: createProject({ name: "Handle Job" }),
      action: { type: "createSheet", section: "B", name: "Sheet B1", buildingFloor: 1 },
    });
    document = applyAction({
      document,
      action: { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 8, yIn: 6 },
    });
    const device = document.devices[0];
    if (!device) {
      throw new Error("Need a dropped Device");
    }
    document = applyAction({
      document,
      action: { type: "selectItems", sheetId: "B1", items: [{ kind: "device", id: device.id }] },
    });
    const sheet = findSheet(document, "B1");
    if (!sheet) {
      throw new Error("Need Sheet B1");
    }
    for (const zoom of [1, 4]) {
      const html = renderResizeHandlesHtml({ document, sheet, pxPerIn: PX_PER_IN, zoom });
      // Four round corners resize it; the rotate handle turns it about the pin.
      expect(new Set(html.match(/data-resize-handle="[a-z]+"/g) ?? []).size).toBe(4);
      expect(html.match(/class="handle handle-square kit-dot"/g) ?? []).toHaveLength(4);
      expect(html).toContain('data-handle="tl"');
      expect(html).toContain('data-resize-handle="nw"');
      expect(html).toMatch(/data-handle="mtr" data-handle-group/);
      const dot = html.match(/class="handle handle-square kit-dot" data-handle="tl"[^>]*\scx="([^"]+)"[^>]*\sr="([^"]+)"/);
      const r = Number(dot?.[2]);
      // Survey's zoom rule: the dot is one size on screen until the zoom-out cap (handle-kit.ts kitFactor).
      expect(r * 2 * zoom).toBeCloseTo(11 * kitFactor(zoom), 5);
      // The whole dot sits outside the 1/4 in glyph, so the symbol stays in sight.
      const glyphLeft = (8 - 0.125) * PX_PER_IN;
      expect(Number(dot?.[1]) + r).toBeLessThan(glyphLeft);
    }
  });

});
