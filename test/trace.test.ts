import { describe, expect, it } from "vitest";
import { PDFDict, PDFDocument, PDFName, PDFRawStream } from "pdf-lib";
import { applyAction, createProject, parsePlot, renderIssuePdf, serializePlot } from "../src/document/index.ts";
import { encodeUnderlayBytes } from "../src/document/underlay.ts";
import type { Sheet } from "../src/document/sheet.ts";
import { planNeedsCasing } from "../src/document/underlay-display.ts";
import { axisFromEdge, axisWords, lockToAxis, normalizeAxisDeg, sheetAxisDeg, traceOf, underlayPrints } from "../src/document/trace.ts";
import { hatchLines, shapeFillSvg } from "../src/document/print-fill.ts";
import { buildEdgeField, snapAlongAxis } from "../src/document/trace-edges.ts";
import { segmentAxis } from "../src/sheet/draw-ui.ts";
import { makePng } from "./underlay-fixtures.ts";

type Doc = ReturnType<typeof createProject>;

function sheetOf(document: Doc): Sheet {
  return document.sections.find((section) => section.letter === "B")!.sheets[0]!;
}

function aerialJob(): Doc {
  const document = applyAction({ document: createProject({ name: "Aerial Job" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
  return applyAction({
    document,
    action: {
      type: "placeUnderlay", sheetId: "B1", fileName: "earth.png", mimeType: "image/png",
      bytesBase64: encodeUnderlayBytes(makePng({ width: 48, height: 32, r: 60, g: 90, b: 50 })), sourceWidth: 48, sourceHeight: 32, tone: "color",
    },
  });
}

const RING = [
  { xIn: 2, yIn: 2 },
  { xIn: 8, yIn: 2.5 },
  { xIn: 7.6, yIn: 7 },
  { xIn: 1.6, yIn: 6.5 },
];

async function imageCount(document: Doc): Promise<number> {
  const pdf = await PDFDocument.load(await renderIssuePdf(document), { updateMetadata: false });
  const xobjects = pdf.getPage(0).node.Resources()?.lookupMaybe(PDFName.of("XObject"), PDFDict);
  return [...(xobjects?.entries() ?? [])]
    .map(([, ref]) => pdf.context.lookup(ref))
    .filter((item) => item instanceof PDFRawStream && item.dict.get(PDFName.of("Subtype"))?.toString() === "/Image").length;
}

describe("the building axis", () => {
  it("folds any angle into 0 to under 90", () => {
    expect(normalizeAxisDeg(0)).toBe(0);
    expect(normalizeAxisDeg(90)).toBe(0);
    expect(normalizeAxisDeg(-10)).toBe(80);
    expect(normalizeAxisDeg(190)).toBe(10);
    expect(() => normalizeAxisDeg(Number.NaN)).toThrow("needs a number");
  });

  it("reads the axis off one edge, and refuses an edge with no length", () => {
    expect(axisFromEdge({ xIn: 0, yIn: 0 }, { xIn: 1, yIn: 1 })).toBeCloseTo(45, 6);
    expect(axisFromEdge({ xIn: 2, yIn: 2 }, { xIn: 2, yIn: 2 })).toBeNull();
    expect(axisFromEdge({ xIn: 0, yIn: 0 }, { xIn: 0, yIn: -3 })).toBe(0);
  });

  it("locks a segment to the axis and its square, and lets a steep lean go", () => {
    const from = { xIn: 0, yIn: 0 };
    const along = lockToAxis({ from, cursor: { xIn: 10, yIn: 1.5 }, axisDeg: 10, stepDeg: 90, lockDeg: 8 });
    expect((along! * 180) / Math.PI).toBeCloseTo(10, 6);
    const across = lockToAxis({ from, cursor: { xIn: -1, yIn: 10 }, axisDeg: 10, stepDeg: 90, lockDeg: 8 });
    expect((across! * 180) / Math.PI).toBeCloseTo(100, 6);
    expect(lockToAxis({ from, cursor: { xIn: 10, yIn: 10 }, axisDeg: 10, stepDeg: 90, lockDeg: 8 })).toBeNull();
    expect(lockToAxis({ from, cursor: from, axisDeg: 10, stepDeg: 90, lockDeg: 8 })).toBeNull();
  });

  it("drawing tools square to the axis when the Sheet has one", () => {
    const from = { xIn: 1, yIn: 1 };
    expect(segmentAxis(from, { xIn: 9, yIn: 2.5 }, false)).toBeNull();
    expect((segmentAxis(from, { xIn: 9, yIn: 2.5 }, false, 12)!.angleRad * 180) / Math.PI).toBeCloseTo(12, 6);
    expect((segmentAxis(from, { xIn: 9, yIn: 1.1 }, false)!.angleRad * 180) / Math.PI).toBeCloseTo(0, 6);
  });

  it("says the angle plainly", () => {
    expect(axisWords(null)).toBe("The page");
    expect(axisWords(12)).toBe("The building, 12°");
    expect(axisWords(85.5)).toBe("The building, 4.5°");
  });
});

describe("Trace on an aerial Underlay", () => {
  it("the first traced outline sets the axis once, in the same step", () => {
    let document = aerialJob();
    document = applyAction({ document, action: { type: "drawPolygon", sheetId: "B1", points: RING, traceAxisDeg: 4.76 } });
    expect(sheetAxisDeg(sheetOf(document))).toBeCloseTo(4.76, 2);
    document = applyAction({ document, action: { type: "drawPolygon", sheetId: "B1", points: RING, traceAxisDeg: 30 } });
    expect(sheetAxisDeg(sheetOf(document))).toBeCloseTo(4.76, 2);
    document = applyAction({ document, action: { type: "setUnderlayTrace", sheetId: "B1", trace: { axisDeg: null } } });
    expect(sheetAxisDeg(sheetOf(document))).toBeNull();
    expect(sheetOf(document).viewport.underlay!.trace).toBeUndefined();
  });

  it("keeps the axis and the print switch in the .plt, and an old job opens unchanged", () => {
    const old = aerialJob();
    const reopenedOld = parsePlot(serializePlot(old));
    expect(sheetOf(reopenedOld).viewport.underlay!.trace).toBeUndefined();
    expect(serializePlot(old)).not.toContain('"trace"');
    const traced = applyAction({ document: old, action: { type: "setUnderlayTrace", sheetId: "B1", trace: { axisDeg: 7, hideOnPrint: true } } });
    const reopened = parsePlot(serializePlot(traced));
    expect(traceOf(sheetOf(reopened).viewport.underlay)).toEqual({ axisDeg: 7, hideOnPrint: true });
  });

  it("hides the photo from the PDF only, and drops the white casing there", async () => {
    let document = aerialJob();
    document = applyAction({ document, action: { type: "drawPolygon", sheetId: "B1", points: RING } });
    expect(await imageCount(document)).toBeGreaterThan(0);
    document = applyAction({ document, action: { type: "setUnderlayTrace", sheetId: "B1", trace: { hideOnPrint: true } } });
    const sheet = sheetOf(document);
    expect(underlayPrints(sheet)).toBe(false);
    expect(planNeedsCasing(sheet)).toBe(true);
    expect(planNeedsCasing(sheet, true)).toBe(false);
    expect(await imageCount(document)).toBe(0);
  });

  it("refuses the trace switch on a Sheet with no Underlay", () => {
    const document = applyAction({ document: createProject({ name: "Bare" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
    expect(() => applyAction({ document, action: { type: "setUnderlayTrace", sheetId: "B1", trace: { hideOnPrint: true } } })).toThrow("Place a floor plan or photo first");
  });
});

describe("edge snap on the photo", () => {
  // 60 x 40 px: dark roof left of x = 30, light lot right of it.
  const width = 60;
  const height = 40;
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i += 1) {
    const v = i % width < 30 ? 40 : 200;
    rgba.set([v, v, v, 255], i * 4);
  }
  const field = buildEdgeField(rgba, width, height);
  const place = { xIn: 1, yIn: 1, widthIn: 6, heightIn: 4 };

  it("slides a corner along the side onto the roof's edge", () => {
    const point = { xIn: 1 + 2.7, yIn: 3 };
    const snapped = snapAlongAxis({ field, place, point, angleRad: 0, apertureIn: 0.5 });
    expect(snapped!.xIn).toBeGreaterThan(3.85);
    expect(snapped!.xIn).toBeLessThan(4.15);
    expect(snapped!.yIn).toBeCloseTo(3, 9);
  });

  it("finds nothing across a side that runs along the edge, or far from it", () => {
    expect(snapAlongAxis({ field, place, point: { xIn: 4, yIn: 3 }, angleRad: Math.PI / 2, apertureIn: 0.5 })).toBeNull();
    expect(snapAlongAxis({ field, place, point: { xIn: 2, yIn: 3 }, angleRad: 0, apertureIn: 0.3 })).toBeNull();
  });
});

describe("fill on a traced building", () => {
  it("sets, saves and clears a fill on a Polygon, and refuses an open Polyline", () => {
    let document = aerialJob();
    document = applyAction({ document, action: { type: "drawPolygon", sheetId: "B1", points: RING } });
    document = applyAction({ document, action: { type: "drawPolyline", sheetId: "B1", points: RING.slice(0, 2) } });
    const [ring, line] = sheetOf(document).shapes;
    expect(() => applyAction({ document, action: { type: "setShapeFill", sheetId: "B1", shapeIds: [line!.id], fill: "gray" } })).toThrow("Pick a Polygon");
    document = applyAction({ document, action: { type: "setShapeFill", sheetId: "B1", shapeIds: [ring!.id, line!.id], fill: "hatch" } });
    const reopened = parsePlot(serializePlot(document));
    const geom = sheetOf(reopened).shapes[0]!.geom;
    expect(geom.kind === "polyline" && geom.fill).toBe("hatch");
    expect(shapeFillSvg(sheetOf(reopened).shapes[0]!, 96)).toContain("clip-path");
    document = applyAction({ document, action: { type: "setShapeFill", sheetId: "B1", shapeIds: [ring!.id], fill: "none" } });
    const cleared = sheetOf(document).shapes[0]!.geom;
    expect(cleared.kind === "polyline" && "fill" in cleared).toBe(false);
  });

  it("hatches the ring's box with 45° lines", () => {
    const lines = hatchLines(RING, 0.5);
    expect(lines.length).toBeGreaterThan(20);
    for (const [a, b] of lines) {
      expect(a.xIn + a.yIn).toBeCloseTo(b.xIn + b.yIn, 9);
    }
  });

  it("prints the fill under the outline", async () => {
    let document = aerialJob();
    document = applyAction({ document, action: { type: "drawPolygon", sheetId: "B1", points: RING } });
    const id = sheetOf(document).shapes[0]!.id;
    const plain = (await renderIssuePdf(document)).length;
    document = applyAction({ document, action: { type: "setShapeFill", sheetId: "B1", shapeIds: [id], fill: "hatch" } });
    expect((await renderIssuePdf(document)).length).toBeGreaterThan(plain);
  });
});
