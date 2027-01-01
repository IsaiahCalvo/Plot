import { describe, expect, it } from "vitest";
import { applyAction, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { pageDxf } from "../src/document/dxf-page.ts";
import { readDxf } from "../src/document/dxf-read.ts";
import { pathPoints } from "../src/document/dxf-geom.ts";
import { dxfFileCounts, dxfPreviewFacts, dxfToPage } from "../src/document/dxf-preview-facts.ts";
import { defaultStroke, type Shape } from "../src/document/shapes.ts";
import { defaultLayers, LAYER_SHAPES } from "../src/document/layers.ts";
import { findSheet, viewportBoxInches } from "../src/document/sheet.ts";
import { makePng } from "./underlay-fixtures.ts";

/** The DXF preview's words (Rayon "Fit and Finish", Oct '26): what the file leaves out and changes, its counts, and its frame. */

const act = (doc: PlotDocument, ...actions: PlotAction[]): PlotDocument => actions.reduce((d, action) => applyAction({ document: d, action }), doc);
const p = (xIn: number, yIn: number) => ({ xIn, yIn });
const stroke = defaultStroke({ color: "#c2410c", weightIn: 0.02 });

const SHAPES: Shape[] = [
  { id: "s-line", layerId: LAYER_SHAPES, stroke: { ...stroke, opacity: 0.5 }, geom: { kind: "line", a: p(2, 2), b: p(6, 2), mid: null } },
  { id: "s-cloud", layerId: LAYER_SHAPES, stroke, border: "cloud", geom: { kind: "rectangle", a: p(2, 4), b: p(4, 6) } },
  { id: "s-bold", layerId: LAYER_SHAPES, stroke, geom: { kind: "text", origin: p(12, 2), widthIn: 2, heightIn: 0.5, text: "Room 101" } },
  { id: "s-plain", layerId: LAYER_SHAPES, stroke, geom: { kind: "text", origin: p(12, 4), widthIn: 2, heightIn: 0.5, text: "Note", weight: "regular", background: "none", face: "regular", family: "calibri" } },
  { id: "s-pic", layerId: LAYER_SHAPES, stroke, geom: { kind: "image", a: p(8, 8), b: p(9, 9), mimeType: "image/png", bytesBase64: "", widthPx: 1, heightPx: 1 } },
  { id: "s-wipe", layerId: LAYER_SHAPES, stroke, wipeout: true, fill: { kind: "solid", color: "#ffffff" }, geom: { kind: "rectangle", a: p(10, 8), b: p(11, 9) } },
];

function job(scaled: boolean, fadeShapes = false): PlotDocument {
  let doc = newProjectDocument({ name: "Preview Test" });
  const png = Buffer.from(makePng({ width: 40, height: 30, r: 200, g: 200, b: 200 })).toString("base64");
  doc = act(doc, { type: "placeUnderlay", sheetId: "B1", fileName: "plan.png", mimeType: "image/png", bytesBase64: png, sourceWidth: 40, sourceHeight: 30 } as PlotAction);
  if (scaled) doc = act(doc, { type: "calibrateDrawingScale", sheetId: "B1", a: p(2, 2), b: p(6, 2), length: `14'-8"`, apply: { kind: "thisPage" } });
  doc = act(doc, { type: "dropDevice", sheetId: "B1", blockId: "block-vk-cd43", xIn: 4, yIn: 12 }, { type: "dropDevice", sheetId: "B1", blockId: "block-wap", xIn: 9, yIn: 12 });
  const shapesLayer = doc.layers.find((one) => one.id === LAYER_SHAPES) ?? defaultLayers().find((one) => one.id === LAYER_SHAPES)!;
  const layers = fadeShapes ? [...doc.layers.filter((one) => one.id !== LAYER_SHAPES), { ...shapesLayer, opacity: 0.4 }] : doc.layers;
  return {
    ...doc,
    layers,
    sections: doc.sections.map((section) => ({ ...section, sheets: section.sheets.map((sheet) => (sheet.id === "B1" ? { ...sheet, shapes: [...sheet.shapes, ...SHAPES] } : sheet)) })),
  };
}

describe("DXF preview facts", () => {
  it("counts the file's layers, entities and blocks", () => {
    const dxf = pageDxf(job(true), "B1");
    const counts = dxfFileCounts(dxf.text);
    expect(counts.layers).toBe(dxf.report.layers);
    expect(counts.blocks).toBe(2);
    // Every Shape drawn is at least one entity, plus two Blocks and the note.
    expect(counts.entities).toBeGreaterThanOrEqual(dxf.report.shapes + dxf.report.devices + 1);
  });

  it("lists what the file leaves out, worked out from the Page", () => {
    const doc = job(true);
    const facts = dxfPreviewFacts(doc, "B1", pageDxf(doc, "B1"));
    expect(facts.leftOut).toEqual(["The floor plan under your work. Send its file along.", "1 picture.", "1 Wipeout.", "The title block, Notes, Markers and view cones."]);
  });

  it("lists what comes out different in CAD", () => {
    const doc = job(true, true);
    const changed = dxfPreviewFacts(doc, "B1", pageDxf(doc, "B1")).changed.join("\n");
    expect(changed).toContain("1 see-through fill or line comes out solid.");
    expect(changed).toMatch(/is faded here, but CAD draws it at full strength/);
    expect(changed).toContain("1 text box comes out in Arial");
    expect(changed).toContain("1 text box is bold here and regular in CAD.");
    expect(changed).toContain("The white box behind 1 text box is left out");
    expect(changed).toContain("1 curve or cloud becomes short straight lines.");
  });

  it("says nothing changes on a Page of plain lines", () => {
    let doc = newProjectDocument({ name: "Plain" });
    doc = { ...doc, sections: doc.sections.map((section) => ({ ...section, sheets: section.sheets.map((sheet) => (sheet.id === "B1" ? { ...sheet, shapes: [SHAPES[1]!].map((s) => ({ ...s, border: undefined })) } : sheet)) })) };
    const facts = dxfPreviewFacts(doc, "B1", pageDxf(doc, "B1"));
    expect(facts.changed).toEqual([]);
    expect(facts.leftOut).toEqual(["The title block, Notes, Markers and view cones."]);
    expect(facts.units).toBe("Inches on the paper, since this Page has no Drawing Scale.");
  });

  it("states real units with the scale", () => {
    const doc = job(true);
    const facts = dxfPreviewFacts(doc, "B1", pageDxf(doc, "B1"));
    expect(facts.units).toMatch(/^Feet and inches at .+ = 1'-0"\. One unit is one inch of the building\.$/);
  });

  for (const scaled of [true, false]) {
    it(`puts the read-back file back on the Page where Plot drew it (${scaled ? "real" : "paper"} units)`, () => {
      const doc = job(scaled);
      const sheet = findSheet(doc, "B1")!;
      const view = viewportBoxInches(sheet);
      const toPage = dxfToPage(sheet);
      const points = readDxf(new TextEncoder().encode(pageDxf(doc, "B1").text)).paths.flatMap((path) => pathPoints(path)).map((pt) => toPage(pt.x, pt.y));
      // The line from (2, 2) to (6, 2), in Viewport inches.
      for (const want of [p(view.x + 2, view.y + 2), p(view.x + 6, view.y + 2)]) {
        expect(points.some((got) => Math.hypot(got.xIn - want.xIn, got.yIn - want.yIn) < 1e-3)).toBe(true);
      }
    });
  }
});
