import { describe, expect, it } from "vitest";
import { applyAction, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { dxfLayerName, dxfNum, dxfText, mtextContents, nearestAci } from "../src/document/dxf-out.ts";
import { plainMText } from "../src/document/dxf-text.ts";
import { canExportDxf, pageDxf } from "../src/document/dxf-page.ts";
import { defaultStroke, type Shape } from "../src/document/shapes.ts";
import { LAYER_DOORS, LAYER_SHAPES } from "../src/document/layers.ts";
import { sheetPlanScale } from "../src/document/view-cone-resolve.ts";
import { viewportBoxInches } from "../src/document/sheet.ts";
import { makePng } from "./underlay-fixtures.ts";

/** Export a Page as DXF (KAL-749): the file's structure, its layers, its entities, and its units. */

const act = (doc: PlotDocument, ...actions: PlotAction[]): PlotDocument => actions.reduce((d, action) => applyAction({ document: d, action }), doc);
const p = (xIn: number, yIn: number) => ({ xIn, yIn });
const stroke = defaultStroke({ color: "#c2410c", weightIn: 0.02 });

const SHAPES: Shape[] = [
  { id: "s-line", layerId: LAYER_SHAPES, stroke: { ...stroke, dash: [0.08, 0.05] }, geom: { kind: "line", a: p(2, 2), b: p(6, 2), mid: null } },
  { id: "s-rect", layerId: LAYER_SHAPES, stroke, geom: { kind: "rectangle", a: p(2, 4), b: p(4, 6) } },
  { id: "s-circle", layerId: LAYER_SHAPES, stroke, geom: { kind: "circle", cx: 8, cy: 8, r: 1, construction: "radius" } },
  { id: "s-arc", layerId: LAYER_SHAPES, stroke, geom: { kind: "arc", cx: 10, cy: 4, r: 1, startRad: 0, endRad: Math.PI / 2, construction: "cse" } },
  { id: "s-text", layerId: LAYER_SHAPES, stroke, geom: { kind: "text", origin: p(12, 2), widthIn: 2, heightIn: 0.5, text: "Room 101\nCafé {east}" } },
  { id: "s-arrow", layerId: LAYER_SHAPES, stroke, geom: { kind: "arrow", a: p(2, 9), b: p(5, 9), mid: null, heads: { start: false, end: true, sizeIn: 0.18 } } },
];

/** A small job: a floor plan picture at 1/8" = 1'-0", six Shapes and two Blocks, the Doors Layer hidden. */
function job(scaled: boolean): PlotDocument {
  let doc = newProjectDocument({ name: "Dxf Test" });
  const png = Buffer.from(makePng({ width: 40, height: 30, r: 200, g: 200, b: 200 })).toString("base64");
  doc = act(doc, { type: "placeUnderlay", sheetId: "B1", fileName: "plan.png", mimeType: "image/png", bytesBase64: png, sourceWidth: 40, sourceHeight: 30 } as PlotAction);
  if (scaled) doc = act(doc, { type: "calibrateDrawingScale", sheetId: "B1", a: p(2, 2), b: p(6, 2), length: `14'-8"`, apply: { kind: "thisPage" } });
  doc = act(doc, { type: "dropDevice", sheetId: "B1", blockId: "block-vk-cd43", xIn: 4, yIn: 12 }, { type: "dropDevice", sheetId: "B1", blockId: "block-wap", xIn: 9, yIn: 12 });
  doc = act(doc, { type: "setSheetLayerHidden", sheetId: "B1", layerId: LAYER_DOORS, hidden: true });
  return {
    ...doc,
    sections: doc.sections.map((section) => ({ ...section, sheets: section.sheets.map((sheet) => (sheet.id === "B1" ? { ...sheet, shapes: [...sheet.shapes, ...SHAPES] } : sheet)) })),
  };
}

/** The file as (code, value) pairs. */
function groups(text: string): [number, string][] {
  const lines = text.split("\r\n");
  const out: [number, string][] = [];
  for (let i = 0; i + 1 < lines.length; i += 2) out.push([Number(lines[i]!.trim()), lines[i + 1]!]);
  return out;
}

/** The records of one section, each as its (code, value) pairs from its 0 group to the next. */
function section(pairs: [number, string][], name: string): [number, string][][] {
  const start = pairs.findIndex(([c, v], i) => c === 2 && v === name && pairs[i - 1]?.[1] === "SECTION");
  const records: [number, string][][] = [];
  for (let i = start + 1; i < pairs.length && pairs[i]![1] !== "ENDSEC"; i += 1) {
    if (pairs[i]![0] === 0) records.push([]);
    records.at(-1)?.push(pairs[i]!);
  }
  return records;
}

const value = (record: [number, string][], code: number): string | undefined => record.find(([c]) => c === code)?.[1];

describe("DXF writing basics", () => {
  it("writes numbers and words the way R2000 reads them", () => {
    expect(dxfNum(1)).toBe("1.0");
    expect(dxfNum(-0.0000001)).toBe("0.0");
    expect(dxfNum(2.5)).toBe("2.5");
    expect(dxfText("Café")).toBe("Caf\\U+00E9");
    expect(dxfLayerName('Cameras: "new" / IP')).toBe("Cameras_ _new_ _ IP");
    expect(nearestAci("#ff0000")).toBe(1);
    expect(nearestAci("#131313")).toBe(7);
  });
});

describe("tabs and carets in words", () => {
  it("keeps cells copied from Excel apart, and a caret as a caret", () => {
    expect(mtextContents("Tag\tType\nC-1\t5^2")).toBe("Tag^IType\\PC-1^I5^ 2");
    expect(plainMText("Tag^IType\\PC-1^I5^ 2")).toEqual(["Tag    Type", "C-1    5^2"]);
    expect(dxfText("Tag\tType")).toBe("Tag Type");
  });
});

describe("a Page as DXF", () => {
  it.skipIf(!process.env.DXF_OUT)("writes sample files for a reader to check", async () => {
    const { writeFileSync } = await import("node:fs");
    writeFileSync(`${process.env.DXF_OUT}/scaled.dxf`, pageDxf(job(true), "B1").text);
    writeFileSync(`${process.env.DXF_OUT}/paper.dxf`, pageDxf(job(false), "B1").text);
  });

  it("has the five sections in order and ends with EOF", () => {
    const { text } = pageDxf(job(true), "B1");
    const pairs = groups(text);
    const sections = pairs.filter(([c, v], i) => c === 2 && pairs[i - 1]?.[1] === "SECTION").map(([, v]) => v);
    expect(sections).toEqual(["HEADER", "CLASSES", "TABLES", "BLOCKS", "ENTITIES", "OBJECTS"]);
    expect(pairs.at(-1)).toEqual([0, "EOF"]);
    expect(pairs.find(([c, v], i) => c === 1 && pairs[i - 1]?.[1] === "$ACADVER")?.[1]).toBe("AC1015");
    expect(pairs.find(([, v], i) => pairs[i - 1]?.[1] === "$INSUNITS")?.[1]).toBe("1");
    // Every handle is its own, and the seed is past them all.
    const body = pairs.slice(pairs.findIndex(([, v]) => v === "CLASSES"));
    const handles = body.filter(([c]) => c === 5 || c === 105).map(([, v]) => parseInt(v, 16));
    expect(new Set(handles).size).toBe(handles.length);
    const seed = parseInt(pairs.find(([, v], i) => pairs[i - 1]?.[1] === "$HANDSEED")![1], 16);
    expect(seed).toBeGreaterThan(Math.max(...handles.filter((h) => h > 0)));
  });

  it("makes one layer per Plot Layer, with the hidden ones off", () => {
    const doc = job(true);
    const { text, report } = pageDxf(doc, "B1");
    const layers = section(groups(text), "TABLES").filter((r) => r[0]![1] === "LAYER" && value(r, 100) === "AcDbSymbolTableRecord");
    const names = layers.map((r) => value(r, 2));
    expect(names).toContain("0");
    expect(names).toContain("Doors");
    expect(names).toContain("Plot export note");
    expect(new Set(names.map((n) => n!.toUpperCase())).size).toBe(names.length);
    for (const layer of doc.layers) expect(names).toContain(dxfLayerName(layer.name));
    expect(Number(value(layers.find((r) => value(r, 2) === "Doors")!, 62))).toBeLessThan(0);
    expect(Number(value(layers.find((r) => value(r, 2) === "Annotations")!, 62))).toBeGreaterThan(0);
    expect(report.layers).toBe(layers.length);
  });

  it("writes each Shape as its entity and each Block as an insert with its Tag", () => {
    const { text, report } = pageDxf(job(true), "B1");
    const entities = section(groups(text), "ENTITIES");
    const count = (type: string) => entities.filter((r) => r[0]![1] === type).length;
    expect(entities.filter((r) => r[0]![1] === "CIRCLE" && value(r, 8) === "Annotations").length).toBe(1);
    // The plan prints split bubbles here: each tag's ring is a CIRCLE on the Tags layer.
    expect(entities.filter((r) => r[0]![1] === "CIRCLE" && value(r, 8) === "Tags").length).toBe(2);
    expect(count("ARC")).toBe(1);
    expect(count("LWPOLYLINE")).toBeGreaterThanOrEqual(3);
    expect(count("SOLID")).toBe(1);
    expect(count("MTEXT")).toBe(2);
    expect(count("INSERT")).toBe(2);
    expect(entities.filter((r) => r[0]![1] === "ATTRIB" && value(r, 2) === "TAG").map((r) => value(r, 1)).sort()).toEqual(["C-1-01", "WAP-1-01"]);
    expect(entities.find((r) => r[0]![1] === "MTEXT" && value(r, 8) === "Annotations")!.find(([c]) => c === 1)![1]).toBe("Room 101\\PCaf\\U+00E9 \\{east\\}");
    expect(entities.find((r) => r[0]![1] === "LWPOLYLINE" && value(r, 6))).toBeTruthy();
    expect(report).toMatchObject({ units: "real", scale: `1/8" = 1'-0"`, shapes: 6, devices: 2 });
    expect(report.leftOut[0]).toMatch(/floor plan/);
    const blocks = section(groups(text), "BLOCKS").filter((r) => r[0]![1] === "BLOCK").map((r) => value(r, 2));
    expect(blocks.length).toBe(4);
  });

  it("writes real inches at the Drawing Scale, with up as up", () => {
    const doc = job(true);
    const sheet = doc.sections.flatMap((s) => s.sheets).find((s) => s.id === "B1")!;
    const k = sheetPlanScale(sheet)!;
    const h = viewportBoxInches(sheet).h;
    const entities = section(groups(pageDxf(doc, "B1").text), "ENTITIES");
    const circle = entities.find((r) => r[0]![1] === "CIRCLE" && value(r, 8) === "Annotations")!;
    expect(Number(value(circle, 10))).toBeCloseTo(8 / k, 3);
    expect(Number(value(circle, 20))).toBeCloseTo((h - 8) / k, 3);
    expect(Number(value(circle, 40))).toBeCloseTo(1 / k, 3);
    // 1/8" = 1'-0" on 11x17: one paper inch on the printed sheet is 8 ft, 96 in.
    expect((24 / 11) / k).toBeCloseTo(96, 3);
    const line = entities.find((r) => r[0]![1] === "LWPOLYLINE" && value(r, 6))!;
    const ys = line.filter(([c]) => c === 20).map(([, v]) => Number(v));
    expect(ys[0]).toBeCloseTo((h - 2) / k, 3);
  });

  it("writes paper inches when the Page has no scale", () => {
    const doc = job(false);
    const sheet = doc.sections.flatMap((s) => s.sheets).find((s) => s.id === "B1")!;
    const view = viewportBoxInches(sheet);
    const { text, report } = pageDxf(doc, "B1");
    expect(report.units).toBe("paper");
    const circle = section(groups(text), "ENTITIES").find((r) => r[0]![1] === "CIRCLE" && value(r, 8) === "Annotations")!;
    expect(Number(value(circle, 10))).toBeCloseTo(view.x + 8, 4);
    expect(Number(value(circle, 20))).toBeCloseTo(sheet.template.paper.heightIn - (view.y + 8), 4);
    expect(groups(text).find(([, v], i) => groups(text)[i - 1]?.[1] === "$LUNITS")?.[1]).toBe("2");
  });

  it("keeps every byte plain ASCII, so the code page never garbles a word", () => {
    const doc = job(true);
    const { text, report } = pageDxf({ ...doc, project: { ...doc.project, name: "Café Annex" } }, "B1");
    expect(/^[\x20-\x7e\r\n]*$/.test(text)).toBe(true);
    expect(report.fileName).toBe("Café Annex B01.dxf");
  });

  it("offers the export on drawn Pages only", () => {
    const doc = job(true);
    const sheets = doc.sections.flatMap((s) => s.sheets);
    expect(canExportDxf(sheets.find((s) => s.id === "B1")!)).toBe(true);
    expect(() => pageDxf(doc, "Z9")).toThrow(/not in this job/);
  });
});
