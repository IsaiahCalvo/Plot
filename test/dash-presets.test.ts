import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, type PlotDocument } from "../src/document/index.ts";
import { DASH_PRESETS, dashKeyOf, dashOfKey } from "../src/document/dash-presets.ts";
import { PdfPageBuilder } from "../src/document/pdf-write.ts";
import { drawShapes } from "../src/document/print-shapes.ts";
import { svgForShape } from "../src/sheet/draw-ui.ts";
import { OUTLINE_DASHES } from "../src/shell/fill-style-panel.ts";
import { dashPattern } from "../src/shell/selection-panel.ts";

const P = (xIn: number, yIn: number) => ({ xIn, yIn });
// acad.lin, in inches at LTSCALE 1.
const ACAD: Record<string, number[]> = { hidden: [0.25, 0.125], center: [1.25, 0.25, 0.25, 0.25], phantom: [1.25, 0.25, 0.25, 0.25, 0.25, 0.25], dotted: [0, 0.25] };

function lineWith(dash: readonly number[], letters?: string): PlotDocument {
  let doc = applyAction({ document: createProject({ name: "Dashes" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
  doc = applyAction({ document: doc, action: { type: "drawLine", sheetId: "B1", a: P(2, 2), b: P(8, 2) } as never });
  const id = findSheet(doc, "B1")!.shapes[0]!.id;
  return applyAction({ document: doc, action: { type: "setShapeStyle", sheetId: "B1", shapeIds: [id], style: { stroke: { dash, ...(letters ? { letters } : {}) } } } });
}

describe("dash presets", () => {
  it("offers Survey's five first, then the drafting ones, acad.lin's patterns at 0.24 of their size", () => {
    expect(DASH_PRESETS.map((d) => d.label)).toEqual(["Solid", "Dashed", "Dotted", "Long dash", "Dash-dot", "Hidden", "Center", "Phantom"]);
    for (const [key, acad] of Object.entries(ACAD)) {
      expect(dashOfKey(key)!.map((v) => v / 0.24)).toEqual(acad.map((v) => expect.closeTo(v, 9)));
    }
    // The Properties panel, the next-shape panel and the agent all read the one list.
    expect(OUTLINE_DASHES).toBe(DASH_PRESETS);
    expect(dashPattern("phantom")).toEqual(dashOfKey("phantom"));
    expect(dashOfKey("Center")).toEqual([0.3, 0.06, 0.06, 0.06]);
    expect(dashOfKey("zigzag")).toBeNull();
  });

  it("reads every preset back as itself, and an odd pattern as the nearest kind", () => {
    for (const preset of DASH_PRESETS) expect(dashKeyOf(preset.dash)).toBe(preset.key);
    expect(dashKeyOf([0.1, 0.1])).toBe("dash");
    expect(dashKeyOf([0.2, 0.05, 0.03, 0.05])).toBe("dashdot");
    expect(dashKeyOf([0, 0.1])).toBe("dotted");
    expect(dashKeyOf([0.4, 0.1, 0.1, 0.1, 0.1, 0.1])).toBe("phantom");
  });

  it("prints each one with its pattern and round caps, so Dotted prints dots", () => {
    for (const key of ["hidden", "center", "phantom", "dotted"]) {
      const page = new PdfPageBuilder();
      drawShapes(page, findSheet(lineWith(dashOfKey(key)!), "B1")!);
      const ops = page.build().operators;
      const pts = dashOfKey(key)!.map((v) => String(Number((v * 72).toFixed(3)))).join(" ");
      expect(ops).toContain(`[${pts}] 0 d`);
      expect(ops).toContain("1 J");
    }
  });

  it("shows on the desk as a dash array in paper pixels", () => {
    const shape = findSheet(lineWith(dashOfKey("center")!), "B1")!.shapes[0]!;
    expect(svgForShape(shape, 96, false)).toContain(`stroke-dasharray="${[0.3, 0.06, 0.06, 0.06].map((v) => v * 96).join(" ")}"`);
    const dots = findSheet(lineWith(dashOfKey("dotted")!), "B1")!.shapes[0]!;
    expect(svgForShape(dots, 96, false)).toMatch(/stroke-linecap="round"[^>]*stroke-dasharray="0 5\.76/);
  });

  it("keeps the letters in a lettered line, dashing each run", () => {
    const doc = lineWith(dashOfKey("hidden")!, "FO");
    const shape = findSheet(doc, "B1")!.shapes[0]!;
    expect(shape.stroke).toMatchObject({ dash: [0.06, 0.03], letters: "FO" });
    const svg = svgForShape(shape, 96, false);
    expect(svg.match(/class="shape-letters"/g)!.length).toBeGreaterThan(1);
    expect(svg).toContain("stroke-dasharray");
    const page = new PdfPageBuilder();
    drawShapes(page, findSheet(doc, "B1")!);
    const ops = page.build().operators;
    expect(ops).toContain("[4.32 2.16] 0 d");
    expect(ops.match(/\(FO\) Tj/g)!.length).toBeGreaterThan(1);
  });
});
