import { describe, expect, it } from "vitest";
import { applyAction, createProject, renderIssuePdf } from "../src/document/index.ts";
import { pageDxf } from "../src/document/dxf-page.ts";
import { parseShapes } from "../src/document/shapes.ts";
import type { PlotAction } from "../src/document/model.ts";

/** Angle, radius and diameter Dimensions (KAL-749) as one undo step each, on the PDF and in the DXF. */

type Doc = ReturnType<typeof createProject>;
const p = (xIn: number, yIn: number) => ({ xIn, yIn });

function job(): Doc {
  let doc = applyAction({ document: createProject({ name: "Angle Print" }), action: { type: "createSheet", section: "B", name: "Level 1", buildingFloor: 1 } });
  const draws: PlotAction[] = [
    { type: "drawDimension", sheetId: "B1", a: p(4, 2), b: p(2, 4), angleRad: null, measure: "angle", vertex: p(2, 2), at: p(3, 3), style: { textPt: 10 } },
    { type: "drawDimension", sheetId: "B1", a: p(6, 6), b: p(7, 6), angleRad: null, measure: "radius", at: p(8, 5) },
    { type: "drawDimension", sheetId: "B1", a: p(10, 6), b: p(11, 6), angleRad: null, measure: "diameter", at: p(12, 5) },
  ];
  for (const action of draws) doc = applyAction({ document: doc, action });
  return doc;
}

function shapesOf(doc: Doc) {
  return doc.sections.flatMap((s) => s.sheets).find((s) => s.id === "B1")!.shapes;
}

async function content(document: Doc): Promise<string> {
  const text = Array.from(await renderIssuePdf(document), (b) => String.fromCharCode(b)).join("");
  return [...text.matchAll(/stream\n([\s\S]*?)\nendstream/g)].map((m) => m[1] ?? "").join("\n");
}

describe("placing angle and radial Dimensions", () => {
  it("adds each as one Dimension on the Dimensions Layer", () => {
    const shapes = shapesOf(job()).filter((s) => s.geom.kind === "dimension");
    expect(shapes.map((s) => (s.geom.kind === "dimension" ? s.geom.measure : null))).toEqual(["angle", "radius", "diameter"]);
  });

  it("refuses an angle whose side starts at its corner", () => {
    const doc = applyAction({ document: createProject({ name: "X" }), action: { type: "createSheet", section: "B", name: "L1", buildingFloor: 1 } });
    expect(() => applyAction({ document: doc, action: { type: "drawDimension", sheetId: "B1", a: p(2, 2), b: p(2, 4), angleRad: null, measure: "angle", vertex: p(2, 2), at: p(3, 3) } })).toThrow(/corner/);
  });

  it("keeps the words override and survives a save and reopen", () => {
    let doc = job();
    const id = shapesOf(doc)[0]!.id;
    doc = applyAction({ document: doc, action: { type: "setDimensionStyle", sheetId: "B1", shapeIds: [id], style: { words: "<> TYP.", roundDeg: 0.5 } } });
    const reopened = parseShapes(JSON.parse(JSON.stringify(shapesOf(doc))));
    expect(reopened).toEqual(shapesOf(doc));
    expect(reopened[0]!.geom).toMatchObject({ measure: "angle", words: "<> TYP.", roundDeg: 0.5 });
  });

  it("opens a job holding a Dimension kind from a newer Plot, leaving that one out", () => {
    const saved = JSON.parse(JSON.stringify(shapesOf(job())));
    saved.push({ ...saved[1], id: "future", geom: { ...saved[1].geom, measure: "ordinate" } });
    expect(parseShapes(saved).map((s) => s.id)).not.toContain("future");
    expect(parseShapes(saved)).toHaveLength(3);
  });
});

describe("on the PDF and in the DXF", () => {
  it("prints degrees, R and Ø", async () => {
    const out = await content(job());
    expect(out).toContain("(90\\260) Tj");
    expect(out).toContain('(R 1.00") Tj');
    expect(out).toContain('(\\330 2.00") Tj');
  });

  it("writes the arc, the leaders and the words", () => {
    const { text } = pageDxf(job(), "B1");
    const entities = text.split("ENTITIES")[1]!;
    expect(entities.match(/\n *0\r?\nARC\r?\n/g)?.length).toBe(1);
    expect(entities).toContain("90\\U+00B0");
    expect(entities).toContain('R 1.00"');
    expect(entities).toContain('\\U+00D8 2.00"');
  });
});
