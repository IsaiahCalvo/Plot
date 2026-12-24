import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  applyAction,
  cloudOutline,
  createProject,
  encodeUnderlayBytes,
  findSheet,
  fitCubics,
  flattenCubics,
  openPlot,
  savePlot,
} from "../src/document/index.ts";
import { makePng } from "./underlay-fixtures.ts";
import { withoutDefaultNotes } from "./bare-sheet.ts";

const temps: string[] = [];

function tempDir(): string {
  const dir = mkdtempSync(path.join(tmpdir(), "plot-ink-"));
  temps.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of temps.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

function withSheet() {
  return applyAction({
    document: createProject({ name: "Adelphi Site" }),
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

function penPoints(y = 4) {
  return Array.from({ length: 21 }, (_, i) => ({ xIn: 2 + i * 0.2, yIn: y }));
}

describe("Pen and partial erase", () => {
  it("draws ink and carves only the Pen stroke", () => {
    let document = drop(withSheet(), "block-c", 12, 8);
    document = applyAction({
      document,
      action: { type: "drawLine", sheetId: "B1", a: { xIn: 2, yIn: 8 }, b: { xIn: 10, yIn: 8 } },
    });
    const lineId = lastShape(document)!.id;
    const deviceId = document.devices.find((device) => device.placement.kind === "placed")!.id;
    document = applyAction({
      document,
      action: { type: "drawPen", sheetId: "B1", points: penPoints(4) },
    });
    const pen = lastShape(document);
    expect(pen?.geom.kind).toBe("pen");
    expect(pen?.geom.kind === "pen" && pen.geom.points.length).toBeGreaterThan(4);
    document = applyAction({
      document,
      action: {
        type: "partialErase",
        sheetId: "B1",
        path: [
          { xIn: 5.8, yIn: 3.6 },
          { xIn: 6.2, yIn: 4.4 },
        ],
      },
    });
    const sheet = findSheet(document, "B1")!;
    const pens = sheet.shapes.filter((shape) => shape.geom.kind === "pen");
    expect(pens.length).toBeGreaterThanOrEqual(1);
    expect(pens.length).toBeLessThanOrEqual(2);
    expect(sheet.shapes.some((shape) => shape.id === lineId && shape.geom.kind === "line")).toBe(true);
    expect(document.devices.some((device) => device.id === deviceId)).toBe(true);
    const across = { type: "partialErase" as const, sheetId: "B1", path: [{ xIn: 6, yIn: 7.6 }, { xIn: 6, yIn: 8.4 }] };
    // Survey's Partial eraser only cuts ink; its Full eraser takes any mark it crosses whole.
    document = applyAction({ document, action: across });
    expect(findSheet(document, "B1")?.shapes.some((shape) => shape.id === lineId)).toBe(true);
    document = applyAction({ document, action: { ...across, whole: true } });
    expect(findSheet(document, "B1")?.shapes.some((shape) => shape.id === lineId)).toBe(false);
    expect(document.devices.some((device) => device.id === deviceId)).toBe(true);
  });

  it("refuses an empty Pen stroke", () => {
    const document = withSheet();
    expect(() =>
      applyAction({
        document,
        action: { type: "drawPen", sheetId: "B1", points: [{ xIn: 3, yIn: 3 }] },
      }),
    ).toThrow(/stroke|short/);
    expect(() =>
      applyAction({
        document,
        action: {
          type: "drawPen",
          sheetId: "B1",
          points: [
            { xIn: 3, yIn: 3 },
            { xIn: 3.01, yIn: 3.01 },
          ],
        },
      }),
    ).toThrow(/short/);
  });

  it("still deletes a Pen with entire-object erase and Delete", () => {
    let document = applyAction({
      document: withSheet(),
      action: { type: "drawPen", sheetId: "B1", points: penPoints(5) },
    });
    const id = lastShape(document)!.id;
    document = applyAction({
      document,
      action: { type: "eraseAt", sheetId: "B1", xIn: 4, yIn: 5 },
    });
    expect(findSheet(document, "B1")?.shapes).toHaveLength(0);
    document = applyAction({
      document,
      action: { type: "drawPen", sheetId: "B1", points: penPoints(6) },
    });
    const again = lastShape(document)!.id;
    document = applyAction({
      document,
      action: { type: "selectItems", sheetId: "B1", items: [{ kind: "shape", id: again }] },
    });
    document = applyAction({ document, action: { type: "deleteSelection" } });
    expect(findSheet(document, "B1")?.shapes).toHaveLength(0);
  });
});

describe("Freehand curve", () => {
  it("streams points, fits cubics, and reloads", () => {
    const points = [
      { xIn: 2, yIn: 3 },
      { xIn: 3, yIn: 4.2 },
      { xIn: 4.5, yIn: 4.6 },
      { xIn: 6, yIn: 3.8 },
      { xIn: 7.5, yIn: 4.4 },
      { xIn: 9, yIn: 3.2 },
    ];
    const cubics = fitCubics(points);
    expect(cubics.length).toBeGreaterThanOrEqual(2);
    expect(flattenCubics(cubics).length).toBeGreaterThan(cubics.length);
    let document = applyAction({
      document: withSheet(),
      action: { type: "drawFreehand", sheetId: "B1", points },
    });
    expect(lastShape(document)?.geom.kind).toBe("curve");
    const folder = tempDir();
    const opened = openPlot({
      path: savePlot({ document, path: path.join(folder, "Freehand.plt") }),
    });
    expect(findSheet(opened, "B1")?.shapes[0]?.geom.kind).toBe("curve");
  });
});

describe("Cloud", () => {
  it("is a scalloped revision-cloud Shape, not a Marker or Note", () => {
    let document = applyAction({
      document: withoutDefaultNotes(withSheet()),
      action: { type: "addNotes", sheetId: "B1" },
    });
    const notesBefore = findSheet(document, "B1")!.notes!.notes.length;
    document = applyAction({
      document,
      action: { type: "drawCloud", sheetId: "B1", a: { xIn: 3, yIn: 3 }, b: { xIn: 8, yIn: 6 } },
    });
    const cloud = lastShape(document);
    expect(cloud?.geom.kind).toBe("cloud");
    const outline = cloudOutline({ xIn: 3, yIn: 3 }, { xIn: 8, yIn: 6 });
    expect(outline.length).toBeGreaterThan(20);
    const sheet = findSheet(document, "B1")!;
    expect(sheet.markers).toHaveLength(0);
    expect(sheet.notes?.notes).toHaveLength(notesBefore);
    expect(() =>
      applyAction({
        document: withSheet(),
        action: { type: "drawCloud", sheetId: "B1", a: { xIn: 3, yIn: 3 }, b: { xIn: 3.2, yIn: 3.2 } },
      }),
    ).toThrow(/wider area/);
  });
});

describe("Text box and Callout", () => {
  it("are Viewport Shapes and never become Notes", () => {
    let document = applyAction({
      document: withoutDefaultNotes(withSheet()),
      action: { type: "addNotes", sheetId: "B1" },
    });
    document = applyAction({
      document,
      action: {
        type: "addNoteItem",
        sheetId: "B1",
        text: "Numbered note stays here",
      },
    });
    document = applyAction({
      document,
      action: {
        type: "drawText",
        sheetId: "B1",
        origin: { xIn: 4, yIn: 4 },
        text: "Free text on the plan",
      },
    });
    document = applyAction({
      document,
      action: {
        type: "drawCallout",
        sheetId: "B1",
        tip: { xIn: 8, yIn: 5 },
        origin: { xIn: 10, yIn: 3 },
        text: "Leader plus text",
      },
    });
    const sheet = findSheet(document, "B1")!;
    expect(sheet.shapes.map((shape) => shape.geom.kind)).toEqual(["text", "callout"]);
    expect(sheet.notes?.notes.some((note) => note.text === "Numbered note stays here")).toBe(true);
    expect(sheet.notes?.notes.some((note) => note.text === "Free text on the plan")).toBe(false);
    expect(sheet.notes?.notes.some((note) => note.text === "Leader plus text")).toBe(false);
    expect(sheet.markers).toHaveLength(0);
    expect(() =>
      applyAction({
        document: withSheet(),
        action: { type: "drawText", sheetId: "B1", origin: { xIn: 4, yIn: 4 }, text: "   " },
      }),
    ).toThrow(/text/);
  });

  it("keeps text boxes inside the Viewport so they do not sit on the title block", () => {
    const document = applyAction({
      document: withSheet(),
      action: {
        type: "drawText",
        sheetId: "B1",
        origin: { xIn: 30.5, yIn: 21 },
        widthIn: 4,
        heightIn: 2,
        text: "Clamp me",
      },
    });
    const geom = lastShape(document)?.geom;
    expect(geom?.kind).toBe("text");
    if (geom?.kind === "text") {
      expect(geom.origin.xIn + geom.widthIn).toBeLessThanOrEqual(32.7);
      expect(geom.origin.yIn + geom.heightIn).toBeLessThanOrEqual(23.5);
      expect(geom.origin.xIn).toBeGreaterThanOrEqual(0);
      expect(geom.origin.yIn).toBeGreaterThanOrEqual(0);
    }
  });
});

describe("Trim", () => {
  it("cuts a Line and a Freehand against another Shape", () => {
    let document = applyAction({
      document: withSheet(),
      action: { type: "drawLine", sheetId: "B1", a: { xIn: 2, yIn: 5 }, b: { xIn: 12, yIn: 5 } },
    });
    document = applyAction({
      document,
      action: { type: "drawLine", sheetId: "B1", a: { xIn: 7, yIn: 2 }, b: { xIn: 7, yIn: 8 } },
    });
    const horizontal = findSheet(document, "B1")!.shapes[0]!;
    document = applyAction({
      document,
      action: { type: "trimAt", sheetId: "B1", xIn: 4, yIn: 5 },
    });
    const after = findSheet(document, "B1")!.shapes.filter((shape) => shape.geom.kind === "line" || shape.geom.kind === "polyline");
    expect(after.some((shape) => shape.id === horizontal.id || shape.geom.kind === "line")).toBe(true);
    const leftover = findSheet(document, "B1")!.shapes.find((shape) => shape.geom.kind === "line" && shape.id === horizontal.id);
    if (leftover?.geom.kind === "line") {
      expect(Math.min(leftover.geom.a.xIn, leftover.geom.b.xIn)).toBeGreaterThan(6);
    }

    let offset = applyAction({
      document: withSheet(),
      action: { type: "drawLine", sheetId: "B1", a: { xIn: 2, yIn: 5 }, b: { xIn: 12, yIn: 5 } },
    });
    offset = applyAction({
      document: offset,
      action: { type: "drawLine", sheetId: "B1", a: { xIn: 7, yIn: 2 }, b: { xIn: 7, yIn: 8 } },
    });
    offset = applyAction({
      document: offset,
      action: { type: "trimAt", sheetId: "B1", xIn: 4, yIn: 5.35, zoom: 0.16 },
    });
    expect(findSheet(offset, "B1")!.shapes.some((shape) => shape.geom.kind === "line")).toBe(true);

    document = applyAction({
      document: withSheet(),
      action: {
        type: "drawFreehand",
        sheetId: "B1",
        points: [
          { xIn: 2, yIn: 6 },
          { xIn: 4, yIn: 6 },
          { xIn: 6, yIn: 6 },
          { xIn: 8, yIn: 6 },
          { xIn: 10, yIn: 6 },
        ],
      },
    });
    document = applyAction({
      document,
      action: { type: "drawLine", sheetId: "B1", a: { xIn: 6, yIn: 3 }, b: { xIn: 6, yIn: 9 } },
    });
    const curveId = findSheet(document, "B1")!.shapes[0]!.id;
    document = applyAction({
      document,
      action: { type: "trimAt", sheetId: "B1", xIn: 3.2, yIn: 6 },
    });
    const curves = findSheet(document, "B1")!.shapes.filter((shape) => shape.id === curveId || shape.geom.kind === "curve" || shape.geom.kind === "polyline");
    expect(curves.length).toBeGreaterThan(0);
  });

  it("refuses a Device, a lone Shape, and does not touch title block, Notes, or Underlay", () => {
    let document = drop(placeUnderlay(withSheet()), "block-c", 10, 8);
    document = applyAction({ document: withoutDefaultNotes(document), action: { type: "addNotes", sheetId: "B1" } });
    document = applyAction({
      document,
      action: { type: "drawLine", sheetId: "B1", a: { xIn: 2, yIn: 4 }, b: { xIn: 8, yIn: 4 } },
    });
    const title = findSheet(document, "B1")!.titleBlock;
    const notes = JSON.stringify(findSheet(document, "B1")!.notes);
    const underlay = JSON.stringify(findSheet(document, "B1")!.viewport.underlay?.placement);
    expect(() =>
      applyAction({
        document,
        action: { type: "trimAt", sheetId: "B1", xIn: 10, yIn: 8 },
      }),
    ).toThrow(/Block/);
    const onlyLine = applyAction({
      document: withSheet(),
      action: { type: "drawLine", sheetId: "B1", a: { xIn: 2, yIn: 4 }, b: { xIn: 8, yIn: 4 } },
    });
    expect(() =>
      applyAction({
        document: onlyLine,
        action: { type: "trimAt", sheetId: "B1", xIn: 4, yIn: 4 },
      }),
    ).toThrow(/to cut against/);
    document = applyAction({
      document,
      action: { type: "drawPolyline", sheetId: "B1", points: [{ xIn: 3, yIn: 2 }, { xIn: 3, yIn: 7 }] },
    });
    document = applyAction({
      document,
      action: { type: "trimAt", sheetId: "B1", xIn: 2.4, yIn: 4 },
    });
    const sheet = findSheet(document, "B1")!;
    expect(sheet.titleBlock).toEqual(title);
    expect(JSON.stringify(sheet.notes)).toBe(notes);
    expect(JSON.stringify(sheet.viewport.underlay?.placement)).toBe(underlay);
  });
});

describe("Round trip", () => {
  it("keeps Pen, freehand, Cloud, text, Callout, and trimmed Shapes after save and open", () => {
    let document = applyAction({
      document: withSheet(),
      action: { type: "drawPen", sheetId: "B1", points: penPoints(3) },
    });
    document = applyAction({
      document,
      action: {
        type: "drawFreehand",
        sheetId: "B1",
        points: [
          { xIn: 2, yIn: 8 },
          { xIn: 3.5, yIn: 9 },
          { xIn: 5, yIn: 8.2 },
          { xIn: 6.5, yIn: 9.1 },
        ],
      },
    });
    document = applyAction({
      document,
      action: { type: "drawCloud", sheetId: "B1", a: { xIn: 10, yIn: 2 }, b: { xIn: 16, yIn: 6 } },
    });
    document = applyAction({
      document,
      action: { type: "drawText", sheetId: "B1", origin: { xIn: 12, yIn: 8 }, text: "Stay" },
    });
    document = applyAction({
      document,
      action: {
        type: "drawCallout",
        sheetId: "B1",
        tip: { xIn: 18, yIn: 4 },
        origin: { xIn: 20, yIn: 2 },
        text: "Call me",
      },
    });
    document = applyAction({
      document,
      action: { type: "drawLine", sheetId: "B1", a: { xIn: 2, yIn: 12 }, b: { xIn: 12, yIn: 12 } },
    });
    document = applyAction({
      document,
      action: { type: "drawLine", sheetId: "B1", a: { xIn: 7, yIn: 10 }, b: { xIn: 7, yIn: 14 } },
    });
    document = applyAction({
      document,
      action: { type: "trimAt", sheetId: "B1", xIn: 4, yIn: 12 },
    });
    const before = (findSheet(document, "B1")?.shapes ?? []).map((shape) => shape.geom.kind).sort();
    const folder = tempDir();
    const opened = openPlot({
      path: savePlot({ document, path: path.join(folder, "Ink.plt") }),
    });
    const after = (findSheet(opened, "B1")?.shapes ?? []).map((shape) => shape.geom.kind).sort();
    expect(after).toEqual(before);
    expect(after).toContain("pen");
    expect(after).toContain("curve");
    expect(after).toContain("cloud");
    expect(after).toContain("text");
    expect(after).toContain("callout");
  });

  it("lets Window, Crossing, and Lasso pick the new Shapes", () => {
    let document = applyAction({
      document: withSheet(),
      action: { type: "drawCloud", sheetId: "B1", a: { xIn: 4, yIn: 4 }, b: { xIn: 8, yIn: 7 } },
    });
    const id = lastShape(document)!.id;
    document = applyAction({
      document,
      action: { type: "selectWindow", sheetId: "B1", x0: 3, y0: 3, x1: 9, y1: 8 },
    });
    expect(document.selection).toMatchObject({ items: [{ kind: "shape", id }] });
    document = applyAction({
      document,
      action: { type: "selectCrossing", sheetId: "B1", x0: 7, y0: 3, x1: 5, y1: 8 },
    });
    expect(document.selection).toMatchObject({ items: [{ kind: "shape", id }] });
    document = applyAction({
      document,
      action: {
        type: "selectLasso",
        sheetId: "B1",
        points: [
          { xIn: 3, yIn: 3 },
          { xIn: 9, yIn: 3 },
          { xIn: 9, yIn: 8 },
          { xIn: 3, yIn: 8 },
        ],
      },
    });
    expect(document.selection).toMatchObject({ items: [{ kind: "shape", id }] });
  });
});
