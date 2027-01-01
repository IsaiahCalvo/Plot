import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { openJob } from "../src/agent/session.ts";
import { applyAction } from "../src/document/model.ts";
import type { Sheet } from "../src/document/sheet.ts";
import type { TextGeom } from "../src/document/shapes.ts";
import { textBackgroundOf } from "../src/document/text-background.ts";
import { boxText, diagramProducts, EMPTY_BOXES, EMPTY_NOTE, NETWORK_LABEL } from "../src/document/system-diagram.ts";
import { systemDiagramSteps } from "../src/document/system-diagram-steps.ts";

/**
 * Riser decision 9: Plot does not generate the system diagram (Schneider's
 * SEC-D01). It seeds a starter Sheet once, from plain Shapes he arranges by hand.
 */

let root = "";
const JOB = "Maple School";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}

const texts = (sheet: Sheet): TextGeom[] => sheet.shapes.flatMap((shape) => (shape.geom.kind === "text" ? [shape.geom] : []));
const diagramSheet = (): Sheet => {
  const doc = openJob(root, JOB).document;
  return doc.sections.find((section) => section.letter === "C")!.sheets.find((sheet) => sheet.name === "System Diagram")!;
};

beforeEach(async () => {
  root = mkdtempSync(path.join(tmpdir(), "plot-diagram-"));
  await ok("job", "new", JOB, "--name", "Maple Street School");
  await ok("sheet", "add", JOB, "--section", "B", "--name", "First Floor", "--floor", "1");
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("system diagram starter Sheet", () => {
  it("puts one box per product with its count, each joined to the network bar", async () => {
    for (const at of ["4,4", "6,4", "8,4"]) await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", at, "--model", "Verkada CD43 dome camera");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "10,4", "--model", "Verkada CB52 bullet camera");
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "12,4");
    const step = await ok("sheet", "diagram", JOB);
    expect(step.label).toBe("Add system diagram");
    const sheet = diagramSheet();
    expect(sheet.id).toBe("C1");
    expect(sheet.kind).toBe("plan");
    const words = texts(sheet).map((geom) => geom.text);
    expect(words).toContain("Verkada CD43 dome camera (3)");
    expect(words).toContain("Verkada CB52 bullet camera (1)");
    expect(words).toContain(NETWORK_LABEL);
    expect(words).toContain("SYSTEM DIAGRAM");
    expect(words).not.toContain(EMPTY_NOTE);
    const lines = sheet.shapes.filter((shape) => shape.geom.kind === "line");
    const products = words.filter((text) => /\(\d+\)$/.test(text));
    // The bar, plus one line per box.
    expect(lines).toHaveLength(products.length + 1);
    const bar = lines.find((shape) => shape.stroke.weightIn > 0.1)!;
    expect(bar.geom.kind === "line" && bar.geom.a.yIn === bar.geom.b.yIn).toBe(true);
    // The ACP sits above the bar; cameras sit below it.
    const barY = bar.geom.kind === "line" ? bar.geom.a.yIn : 0;
    const acp = texts(sheet).find((geom) => geom.text.endsWith("(1)") && !geom.text.startsWith("Verkada"))!;
    const dome = texts(sheet).find((geom) => geom.text.startsWith("Verkada CD43"))!;
    expect(acp.origin.yIn + acp.heightIn).toBeLessThan(barY);
    expect(dome.origin.yIn).toBeGreaterThan(barY);
  });

  it("is plain Shapes he can move, retype and delete", async () => {
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "4,4", "--model", "Verkada CD43 dome camera");
    await ok("sheet", "diagram", JOB);
    const job = openJob(root, JOB);
    const sheet = diagramSheet();
    const box = sheet.shapes.find((shape) => shape.geom.kind === "text" && shape.geom.text.startsWith("Verkada"))!;
    let doc = applyAction({ document: job.document, action: { type: "moveShapes", sheetId: sheet.id, shapeIds: [box.id], dxIn: 2, dyIn: 1 } });
    doc = applyAction({ document: doc, action: { type: "editShapeText", sheetId: sheet.id, shapeId: box.id, text: "Verkada CD43 (lobby)" } });
    const moved = doc.sections.flatMap((s) => s.sheets).find((s) => s.id === sheet.id)!.shapes.find((s) => s.id === box.id)!;
    expect(moved.geom.kind === "text" && moved.geom.text).toBe("Verkada CD43 (lobby)");
    expect(moved.geom.kind === "text" && moved.geom.origin.xIn).toBeCloseTo((box.geom as TextGeom).origin.xIn + 2);
    // Adding a Device later does not touch the diagram: he owns it.
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "6,4", "--model", "Verkada CD43 dome camera");
    expect(texts(diagramSheet()).map((geom) => geom.text)).toContain("Verkada CD43 dome camera (1)");
  });

  it("seeds labeled boxes and a note on a job with no Devices", async () => {
    await ok("sheet", "diagram", JOB);
    const sheet = diagramSheet();
    const geoms = texts(sheet);
    for (const item of EMPTY_BOXES) expect(geoms.map((geom) => geom.text)).toContain(item.label);
    const note = geoms.find((geom) => geom.text === EMPTY_NOTE)!;
    expect(textBackgroundOf(note)).toBe("none");
    expect(textBackgroundOf(geoms.find((geom) => geom.text === "Server")!)).toBe("border");
  });

  it("stays ahead of the Patching Schedule when added to Section D, and takes a name", async () => {
    const job = openJob(root, JOB);
    const { id, actions } = systemDiagramSteps(job.document, { section: "D", name: "Security Systems Diagram" });
    let doc = job.document;
    for (const action of actions) doc = applyAction({ document: doc, action });
    const sheet = doc.sections.find((s) => s.letter === "D")!.sheets[0]!;
    expect(sheet.id).toBe(id);
    expect(sheet.titleBlock.drawingTitle).toBe("Security Systems Diagram");
  });

  it("counts by model, then Typical, then Category, and leaves furniture out", () => {
    const job = { stencil: { categories: [{ id: "cameras", name: "Cameras", ip: true, defaultSeriesId: "s", seriesIds: [] }, { id: "furniture", name: "Furniture", ip: false, defaultSeriesId: "s", seriesIds: [] }], series: [], blocks: [{ id: "c", name: "C", categoryId: "cameras", seriesId: "s", ip: null, defaultWidthIn: 1, defaultHeightIn: 1, figure: "camera" }, { id: "t", name: "Table", categoryId: "furniture", seriesId: "s", ip: null, defaultWidthIn: 1, defaultHeightIn: 1, figure: "table" }] }, typicals: [] } as never;
    const device = (blockId: string, model?: string) => ({ blockId, typical: null, ...(model ? { fields: { model } } : {}) });
    const products = diagramProducts({ ...(job as object), devices: [device("c"), device("c"), device("c", "Axis P3265"), device("t")] } as never);
    expect(products.map(boxText)).toEqual(["Axis P3265 (1)", "Cameras (2)"]);
  });
});

describe("system diagram words on Arch D", () => {
  it("sets the boxes and the network label larger than a plain Text box", async () => {
    const { seedSystemDiagram, DIAGRAM_TEXT_PT } = await import("../src/document/system-diagram.ts");
    const { createProject, applyAction } = await import("../src/document/model.ts");
    const { findSheet } = await import("../src/document/sheet.ts");
    const { SHAPE_TEXT_PT } = await import("../src/document/print-text.ts");
    const doc = applyAction({ document: createProject({ name: "D" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
    const sheet = seedSystemDiagram(findSheet(doc, "B1")!, doc);
    const sized = sheet.shapes.filter((s) => s.geom.kind === "text" && (s.geom as { sizePt?: number }).sizePt === DIAGRAM_TEXT_PT);
    expect(DIAGRAM_TEXT_PT).toBeGreaterThan(SHAPE_TEXT_PT);
    expect(sized.length).toBeGreaterThan(1);
  });
});
