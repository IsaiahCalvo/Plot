import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { setPlanLineSource, snapPoint } from "../src/document/snap.ts";
import { setSnapKindOn } from "../src/document/snap-curves.ts";
import type { Sheet } from "../src/document/sheet.ts";
import type { Underlay } from "../src/document/underlay.ts";
import { indexPlanVectors, planLinesNear, planVectorsFromOps, type PdfOps } from "../src/document/underlay-vectors.ts";

const OPS: PdfOps = { save: 10, restore: 11, transform: 12, constructPath: 91, paintFormXObjectBegin: 74, paintFormXObjectEnd: 75, endPath: 28 };
const STROKE = 20;
// A 100 x 50 point page, y up in PDF space; the view flips it to y down.
const VIEW = [1, 0, 0, -1, 0, 50];
const SIZE = { width: 100, height: 50 };

function path(paint: number, ...data: number[]): unknown[] {
  return [paint, [Float32Array.from(data)], null];
}

function underlayAt(widthIn: number, extra: Partial<Underlay> = {}): Underlay {
  return {
    source: { kind: "pdf", fileName: "a.pdf", mimeType: "application/pdf", bytesBase64: "x", page: 1, pageCount: 1, width: 100, height: 50, unit: "pdfUser" },
    placement: { xIn: 1, yIn: 2, widthIn, heightIn: widthIn / 2 },
    pageScales: [],
    layerId: "layer-underlay",
    ...extra,
  };
}

describe("floor plan lines", () => {
  afterEach(() => {
    setPlanLineSource(null);
    setSnapKindOn("plan", true);
  });

  it("reads lines, closes paths, flips to the page's top left and skips clip paths and tiny strokes", () => {
    const vec = planVectorsFromOps(
      {
        fnArray: [OPS.constructPath, OPS.constructPath, OPS.constructPath, OPS.constructPath],
        argsArray: [
          path(STROKE, 0, 10, 40, 1, 90, 40), // a wall along the top: y 40 up is 10 down
          path(STROKE, 0, 10, 10, 1, 30, 10, 1, 30, 20, 3), // an open triangle, closed by the path
          path(OPS.endPath, 0, 0, 0, 1, 100, 50), // a clip path: no line
          path(STROKE, 0, 50, 25, 1, 51, 25), // one point long: glyph noise
        ],
      },
      OPS,
      VIEW,
      SIZE,
    );
    expect(vec.count).toBe(4);
    expect(Array.from(vec.seg.slice(0, 4))).toEqual([10, 10, 90, 10]);
    expect(Array.from(vec.straight)).toEqual([1, 1, 1, 1]);
  });

  it("follows save, transform and restore, and drops a line drawn twice", () => {
    const vec = planVectorsFromOps(
      {
        fnArray: [OPS.save, OPS.transform, OPS.constructPath, OPS.restore, OPS.constructPath, OPS.constructPath],
        argsArray: [null, [1, 0, 0, 1, 20, 0], path(STROKE, 0, 0, 0, 1, 10, 0), null, path(STROKE, 0, 0, 0, 1, 10, 0), path(STROKE, 0, 10, 0, 1, 0, 0)],
      },
      OPS,
      VIEW,
      SIZE,
    );
    expect(vec.count).toBe(2);
    expect(Array.from(vec.seg)).toEqual([20, 50, 30, 50, 0, 50, 10, 50]);
  });

  it("cuts a curve into pieces to slide on, with its ends as the only points", () => {
    const vec = planVectorsFromOps({ fnArray: [OPS.constructPath], argsArray: [path(STROKE, 0, 10, 10, 2, 10, 30, 30, 40, 40, 40)] }, OPS, VIEW, SIZE);
    expect(vec.count).toBe(8);
    expect(Array.from(vec.straight).every((s) => s === 0)).toBe(true);
    expect(Array.from(vec.curveEnds)).toEqual([10, 40, 40, 10]);
  });

  it("maps the pieces near the pointer to the Viewport through the plan's placement and crop", () => {
    const vec = indexPlanVectors([10, 10, 90, 10], [1], [], SIZE);
    // The 100-point page placed 20 in wide at (1, 2): 0.2 in a point.
    const near = planLinesNear(vec, underlayAt(20), { xIn: 3.05, yIn: 4.02 }, 0.1)!;
    expect(near.endpoints).toEqual([{ xIn: 3, yIn: 4 }, { xIn: 19, yIn: 4 }]);
    expect(near.midpoints).toEqual([{ xIn: 11, yIn: 4 }]);
    expect(planLinesNear(vec, underlayAt(20), { xIn: 3.05, yIn: 6 }, 0.1)!.segments).toHaveLength(0);
    // Cropped to the page's right half: the left end is hidden and gives no snap.
    const cropped = planLinesNear(vec, underlayAt(20, { clip: { x0: 50, y0: 0, x1: 100, y1: 50 } }), { xIn: 11.2, yIn: 4 }, 0.5)!;
    expect(cropped.endpoints).toEqual([{ xIn: 19, yIn: 4 }]);
    expect(planLinesNear(vec, underlayAt(20, { clip: { x0: 50, y0: 0, x1: 100, y1: 50 } }), { xIn: 3, yIn: 4 }, 0.1)).toBeNull();
  });

  it("snaps to a plan corner and to where a plan wall meets a drawn line", () => {
    const vec = indexPlanVectors([10, 10, 90, 10, 90, 10, 90, 40], [1, 1], [], SIZE);
    const underlay = underlayAt(20);
    const sheet = { id: "B1", shapes: [], layerStates: [], viewport: { drawingScale: null, underlay } } as unknown as Sheet;
    setPlanLineSource(() => ({ vectors: vec, underlay }));
    expect(snapPoint({ cursor: { xIn: 18.95, yIn: 4.04 }, sheet, devices: [], zoom: 1 })).toMatchObject({ kind: "endpoint", point: { xIn: 19, yIn: 4 } });
    expect(snapPoint({ cursor: { xIn: 8, yIn: 4.05 }, sheet, devices: [], zoom: 1 })).toMatchObject({ kind: "nearest", point: { xIn: 8, yIn: 4 } });
    // The switch in the Snap menu turns it off.
    setSnapKindOn("plan", false);
    expect(snapPoint({ cursor: { xIn: 18.95, yIn: 4.04 }, sheet, devices: [], zoom: 1 })).toBeNull();
    setSnapKindOn("plan", true);
    // A hidden floor plan Layer gives nothing to snap to.
    const hidden = { ...sheet, layerStates: [{ layerId: "layer-underlay", hidden: true, locked: false }] } as unknown as Sheet;
    expect(snapPoint({ cursor: { xIn: 18.95, yIn: 4.04 }, sheet: hidden, devices: [], zoom: 1 })).toBeNull();
  });

  it("reads the demo plan's walls with the app's own pdf.js", async () => {
    const pdfjs = (await import(/* @vite-ignore */ "pdfjs-dist/legacy/build/pdf.mjs")) as typeof import("pdfjs-dist");
    const pdf = await pdfjs.getDocument({ data: new Uint8Array(readFileSync("scripts/demo/demo-floor-plan.pdf")), isEvalSupported: false }).promise;
    try {
      const page = await pdf.getPage(1);
      const view = page.getViewport({ scale: 1 });
      const vec = planVectorsFromOps(await page.getOperatorList(), pdfjs.OPS, view.transform, view);
      expect(vec.count).toBeGreaterThan(200);
      // The outer wall the demo draws along its top, from (432, 366).
      const found = Array.from({ length: vec.count }, (_, i) => Array.from(vec.seg.slice(i * 4, i * 4 + 4))).some(([x0, y0]) => Math.abs(x0! - 432) < 0.5 && Math.abs(y0! - 366.03) < 0.5);
      expect(found).toBe(true);
    } finally {
      await pdf.destroy();
    }
  });
});
