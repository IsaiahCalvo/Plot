import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { applyAction, parsePlot, serializePlot, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import type { Sheet } from "../src/document/sheet.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { madeContentOps, type PrintDocument } from "../src/document/print.ts";
import { pageMarks } from "../src/document/recipes/page-marks.ts";
import { buildDiagramModel, type DiagramHost, type DiagramNode } from "../src/document/system-page/diagram-model.ts";
import { diagramItemsForSheet, isSystemDiagramSheet } from "../src/document/system-page/diagram-sheets.ts";
import { isDiagramPage } from "../src/document/diagram-page.ts";

/** The System Diagram page Plot draws from the job, after Schneider's SE-011 SEC-D01. */

let school: PlotDocument;
const act = (document: PlotDocument, action: PlotAction): PlotDocument => applyAction({ document, action });
const sheets = (doc: PlotDocument): Sheet[] => doc.sections.flatMap((section) => section.sheets);
const diagram = (doc: PlotDocument): Sheet | undefined => sheets(doc).find(isSystemDiagramSheet);
const flat = (nodes: readonly DiagramNode[]): DiagramNode[] => nodes.flatMap((node) => [node, ...flat(node.children)]);

beforeAll(() => {
  school = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
}, 120_000);

describe("the System Diagram page", () => {
  it("sits in Section C right after the risers, marked as Plot's page", () => {
    const page = diagram(school)!;
    expect(page).toBeTruthy();
    const c = school.sections.find((section) => section.letter === "C")!.sheets;
    const at = c.indexOf(page);
    expect(c.slice(0, at).every((sheet) => sheet.kind === "riser")).toBe(true);
    expect(c.slice(at + 1).some((sheet) => sheet.kind === "riser")).toBe(false);
    expect(page.generated).toMatchObject({ recipe: "systemDiagram", key: "systemDiagram:1" });
    expect(page.titleBlock.drawingTitle).toMatch(/Diagram$/);
  });

  it("counts every Device of a system once, in one group", () => {
    const model = buildDiagramModel(school as unknown as DiagramHost);
    const ids = flat([...model.above, ...model.below, ...model.apart]).flatMap((node) => node.deviceIds);
    expect(ids.length).toBeGreaterThan(0);
    expect(new Set(ids).size).toBe(ids.length);
    // Field gear on the network hangs under the bar; what lands on a panel hangs under the panel on its own cable.
    expect(model.below.every((node) => node.link === "network")).toBe(true);
    expect(flat(model.below).filter((node) => !model.below.includes(node)).every((node) => node.link !== "network")).toBe(true);
  });

  it("draws the bar, a legend row per line kind it uses, and every group's name", () => {
    const page = diagram(school)!;
    const items = diagramItemsForSheet(school as unknown as DiagramHost, page);
    const words = items.flatMap((item) => (item.kind === "text" ? [item.text] : []));
    expect(words).toContain("Legend");
    expect(words).toContain("Physical Network Connection");
    expect(words.some((word) => word.startsWith("Local Area Network (LAN)"))).toBe(true);
    expect(items.filter((item) => item.kind === "figure").length).toBeGreaterThan(1);
    // Nothing is drawn outside the frame.
    const box = { w: 32.3, h: 22.9 };
    for (const item of items) {
      if (item.kind === "text" || item.kind === "figure") {
        const x = item.kind === "text" ? item.x : item.cx;
        const y = item.kind === "text" ? item.y : item.cy;
        expect(x).toBeGreaterThan(0);
        expect(x).toBeLessThan(box.w);
        expect(y).toBeGreaterThan(0);
        expect(y).toBeLessThan(box.h);
      }
    }
  });

  it("prints, and reads back as marks grouped per node for Detach", () => {
    const page = diagram(school)!;
    expect(madeContentOps(school as unknown as PrintDocument, page)).toContain("/PlotItem BMC");
    const marks = pageMarks(school, page);
    expect(marks.some((mark) => mark.k === "text" && mark.text === "Legend")).toBe(true);
    expect(new Set(marks.map((mark) => mark.item)).size).toBeGreaterThan(3);
  });

  it("detaches to a plain Sheet of Shapes, and Plot draws no second diagram", () => {
    const page = diagram(school)!;
    const detached = act(school, { type: "detachPage", sheetId: page.id });
    const plain = sheets(detached).find((sheet) => sheet.id === page.id)!;
    expect(plain.kind).toBe("plan");
    expect(plain.shapes.length).toBeGreaterThan(10);
    expect(isDiagramPage(plain)).toBe(true);
    expect(diagram(detached)).toBeUndefined();
    expect(diagram(parsePlot(serializePlot(detached)))).toBeUndefined();
  });

  it("survives save and open with the same page", () => {
    const again = parsePlot(serializePlot(school));
    expect(diagram(again)?.id).toBe(diagram(school)!.id);
  });
});
