import { describe, expect, it } from "vitest";
import { MIN_ZOOM } from "../src/document/drawing-geometry.ts";
import { defaultStroke, shapeBox, type Shape } from "../src/document/shapes.ts";
import { PX_PER_IN } from "../src/sheet/camera.ts";
import {
  adaptiveHandleSpec,
  boxHandles,
  clampInverseScale,
  handleAxesOf,
  handleModeFor,
  handleSize,
  handlesForShape,
  HANDLE_PX,
  MAX_INVERSE_SCALE,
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
  it("uses the square root of the inverse scale, not the inverse scale itself", () => {
    expect(handleSize(HANDLE_PX, 1)).toBeCloseTo(HANDLE_PX, 6);
    expect(handleSize(HANDLE_PX, 0.5)).toBeCloseTo(HANDLE_PX * Math.SQRT2, 6);
    expect(handleSize(HANDLE_PX, 4)).toBeCloseTo(HANDLE_PX / 2, 6);
  });

  it("caps the growth at the square root of three, however far out he zooms", () => {
    expect(clampInverseScale(MIN_ZOOM)).toBe(MAX_INVERSE_SCALE);
    expect(clampInverseScale(0.001)).toBe(MAX_INVERSE_SCALE);
    const capped = HANDLE_PX * Math.sqrt(MAX_INVERSE_SCALE);
    expect(handleSize(HANDLE_PX, 0.04)).toBeCloseTo(capped, 6);
    expect(handleSize(HANDLE_PX, 0.2)).toBeCloseTo(capped, 6);
  });

  it("never lets a handle grow past three times its size on paper", () => {
    for (const zoom of ZOOMS) {
      expect(handleSize(HANDLE_PX, zoom)).toBeLessThanOrEqual(HANDLE_PX * MAX_INVERSE_SCALE);
    }
  });
});

describe("which handles a Shape gets", () => {
  it("gives a line two endpoints and one bend diamond, at every zoom", () => {
    const shape = line({ xIn: 1, yIn: 1 }, { xIn: 5, yIn: 3 });
    for (const zoom of ZOOMS) {
      const handles = handlesForShape({ shape, box: shapeBox(shape), zoom });
      expect(handles.map((handle) => handle.id)).toEqual(["p1", "p2", "bend"]);
      expect(handles[2]).toMatchObject({ xIn: 3, yIn: 2, shape: "diamond" });
    }
    expect(handleModeFor(shape)).toBe("ends");
  });

  it("gives a roomy rectangle four corners, four edge bars and a rotate arm", () => {
    const shape = rect(1, 1, 4, 3);
    const handles = boxHandles({ box: shapeBox(shape), zoom: 1 });
    expect(handles.map((handle) => handle.id)).toEqual(["tl", "tr", "br", "bl", "mt", "mb", "ml", "mr", "mtr"]);
    const rotate = handles.at(-1)!;
    expect(rotate.shape).toBe("rotate");
    expect(rotate.yIn).toBeLessThan(1);
    expect(rotate.xIn).toBeCloseTo(3, 6);
  });

  it("culls to corners, then to one grabber, as the box shrinks on screen", () => {
    const roomy = { xIn: 0, yIn: 0, widthIn: 4, heightIn: 3 };
    const tight = { xIn: 0, yIn: 0, widthIn: 0.25, heightIn: 0.25 };
    const tiny = { xIn: 0, yIn: 0, widthIn: 0.05, heightIn: 0.05 };
    expect(adaptiveHandleSpec({ box: roomy, zoom: 1 })).toBe("all");
    expect(adaptiveHandleSpec({ box: tight, zoom: 1 })).toBe("corners");
    expect(adaptiveHandleSpec({ box: tiny, zoom: 1 })).toBe("single");
    expect(boxHandles({ box: tiny, zoom: 1 }).map((handle) => handle.id)).toEqual(["br"]);
  });

  it("culls the same box differently at different zooms", () => {
    const box = { xIn: 0, yIn: 0, widthIn: 0.6, heightIn: 0.6 };
    expect(adaptiveHandleSpec({ box, zoom: 0.04 })).toBe("single");
    expect(adaptiveHandleSpec({ box, zoom: 1 })).toBe("all");
  });

  it("keeps every handle on a Cloud, however small it gets", () => {
    const cloud: Shape = {
      id: "c1",
      layerId: "shapes",
      geom: { kind: "cloud", a: { xIn: 0, yIn: 0 }, b: { xIn: 0.05, yIn: 0.05 } },
      stroke: defaultStroke(),
    };
    const handles = handlesForShape({ shape: cloud, box: shapeBox(cloud), zoom: 1 });
    expect(handles.length).toBe(9);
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
    expect(cursorForHandle("br", 0)).toBe("nwse-resize");
    expect(cursorForHandle("br", 90)).toBe("nesw-resize");
    expect(cursorForHandle("mtr", 0)).toBe("crosshair");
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
