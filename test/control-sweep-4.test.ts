// Control sweep 4: what the sweep found wrong, each with its test.
import { describe, expect, it } from "vitest";
import { many, plural } from "../src/document/tables/spec.ts";
import { tableImportSummary } from "../src/document/tables/excel.ts";
import { applyAction, createProject, findSheet, type PlotDocument } from "../src/document/index.ts";
import { PdfPageBuilder } from "../src/document/pdf-write.ts";
import { drawWallScene } from "../src/document/print-walls.ts";
import { wallScene } from "../src/document/wall-scene.ts";
import { wallSceneBelowSvg } from "../src/sheet/wall-svg.ts";
import { readFileSync } from "node:fs";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { sheetMoveRefusal } from "../src/document/sheet-actions.ts";

type Action = Parameters<typeof applyAction>[0]["action"];
const apply = (doc: PlotDocument, ...actions: Action[]): PlotDocument => actions.reduce((d, action) => applyAction({ document: d, action }), doc);
const P = (xIn: number, yIn: number) => ({ xIn, yIn });

/** A closed room of four walls on B01, with the first wall's Outline dash set to `dash`. */
function room(dash: readonly number[], color?: string): PlotDocument {
  let doc = apply(createProject({ name: "Dash" }), { type: "createSheet", section: "B", buildingFloor: 1 });
  doc = apply(doc, { type: "drawWalls", sheetId: "B1", points: [P(2, 2), P(12, 2), P(12, 8), P(2, 8)], closed: true, thicknessIn: 0.2 });
  const first = findSheet(doc, "B1")!.shapes.find((s) => s.geom.kind === "wall")!;
  return apply(doc, { type: "setShapeStyle", sheetId: "B1", shapeIds: [first.id], style: { stroke: { dash, ...(color ? { color } : {}) } } } as Action);
}
const pdf = (doc: PlotDocument): string => {
  const page = new PdfPageBuilder();
  drawWallScene(page, findSheet(doc, "B1")!);
  return page.build().operators;
};

describe("control sweep 4", () => {
  it("counts the Demolition List's rows as Devices to remove, not Device to removes", () => {
    expect(plural(0, "Device to remove")).toBe("0 Devices to remove");
    expect(plural(1, "Device to remove")).toBe("1 Device to remove");
    expect(plural(2, "camera")).toBe("2 cameras");
    expect(many("Device to remove")).toBe("Devices to remove");
    const said = tableImportSummary({ changed: [{}, {}], cells: 3, kept: 0, notImported: [] } as never, "Device to remove");
    expect(said).toContain("on 2 Devices to remove.");
  });

  it("draws a wall's Outline dash on the desk and on paper, and only that wall's faces", () => {
    const solid = room([]);
    const dashed = room([0.08, 0.05]);
    expect(wallSceneBelowSvg(wallScene(findSheet(solid, "B1")!), 96)).not.toContain("stroke-dasharray");
    const svg = wallSceneBelowSvg(wallScene(findSheet(dashed, "B1")!), 96);
    expect(svg).toMatch(/stroke-dasharray="7\.68 4\.8"/);
    // The other three walls stay solid: a run of faces with no dash.
    expect(svg.match(/class="wall-body"/g)!.length).toBe(2);
    expect(pdf(solid)).not.toMatch(/\[[\d. ]+\] 0 d/);
    expect(pdf(dashed)).toMatch(/\[[\d. ]+\] 0 d/);
  });

  it("draws a wall's Outline color on that wall only, on the desk and on paper", () => {
    const red = room([], "#d03030");
    const svg = wallSceneBelowSvg(wallScene(findSheet(red, "B1")!), 96);
    expect(svg).toContain('stroke="#d03030"');
    // The other three walls keep the default ink: two runs of faces, one red.
    expect(svg.match(/class="wall-body"/g)!.length).toBe(2);
    expect(pdf(red)).toContain("0.816 0.188 0.188 RG");
    // A wall left at the default still prints in the architecture's gray.
    expect(pdf(room([]))).not.toContain("0.816 0.188 0.188 RG");
  });

  it("says which Sheets Plot keeps in place, so their tab menu greys out the moves it would refuse", () => {
    const doc = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
    const sheet = (id: string) => findSheet(doc, id)!;
    expect(sheetMoveRefusal(sheet("G4"))).toMatch(/schedule's Sheets stay together/);
    expect(sheetMoveRefusal(sheet("C1"))).toMatch(/Riser Sheets/);
    expect(sheetMoveRefusal(sheet("B1"))).toBeNull();
    expect(sheetMoveRefusal(sheet("A2"))).toBeNull();
  }, 60000);
});
