import { inflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, parsePlot, renderIssuePdf, serializePlot } from "../src/document/index.ts";
import { matchLineLabels, matchLineText, MATCH_LINE_WEIGHT_IN, parseMatchLineGeom, uprightAngleDeg, type MatchLineGeom } from "../src/document/match-lines.ts";
import { defaultMatchTarget } from "../src/document/match-line-actions.ts";
import { parseShape, rotateShapeOn } from "../src/document/shapes.ts";
import { encodeUnderlayBytes } from "../src/document/underlay.ts";
import { makePng } from "./underlay-fixtures.ts";

/**
 * Match lines: a heavy dashed line with "MATCH LINE — SEE B02" at each end,
 * pointed at a Sheet by its id so the label follows a renumber and falls back
 * to "MATCH LINE" when the Sheet is deleted. src/document/match-lines.ts.
 */

type Doc = ReturnType<typeof createProject>;
type Action = Parameters<typeof applyAction>[0]["action"];
const P = (xIn: number, yIn: number) => ({ xIn, yIn });

function apply(document: Doc, ...actions: Action[]): Doc {
  return actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
}

/** Two floor plan Sheets, B1 and B2, and a match line on B1 pointing at B2. */
function twoPlans(): Doc {
  const doc = apply(createProject({ name: "Match" }), { type: "createSheet", section: "B", buildingFloor: 1 }, { type: "createSheet", section: "B", buildingFloor: 2 });
  return apply(doc, { type: "drawMatchLine", sheetId: "B1", a: P(10, 2), b: P(10, 12), targetSheetId: "B2" });
}

function lineOf(doc: Doc, sheetId = "B1"): MatchLineGeom {
  const shape = findSheet(doc, sheetId)!.shapes.find((s) => s.geom.kind === "matchline");
  return shape!.geom as MatchLineGeom;
}

async function pageStreams(doc: Doc): Promise<string> {
  const text = Buffer.from(await renderIssuePdf(doc)).toString("latin1");
  return [...text.matchAll(/stream\r?\n([\s\S]*?)endstream/g)]
    .map((m) => {
      const raw = Buffer.from(m[1]!, "latin1");
      try { return inflateSync(raw).toString("latin1"); } catch { return raw.toString("latin1"); }
    })
    .join("\n");
}

describe("the label's words", () => {
  const all = new Set(["B1", "B2"]);
  it("names the target's Drawing Number", () => {
    expect(matchLineText("B2", (id) => all.has(id))).toBe("MATCH LINE — SEE B02");
  });
  it("reads MATCH LINE alone with no target or a deleted one", () => {
    expect(matchLineText(null, () => true)).toBe("MATCH LINE");
    expect(matchLineText("B7", (id) => all.has(id))).toBe("MATCH LINE");
  });
});

describe("the text stays upright", () => {
  it("runs along the line, never upside down or reading downward", () => {
    expect(uprightAngleDeg(P(0, 0), P(5, 0))).toBe(0);
    expect(uprightAngleDeg(P(5, 0), P(0, 0))).toBe(0);
    // Vertical words read from the bottom up, whichever way the line was drawn.
    expect(uprightAngleDeg(P(0, 0), P(0, 5))).toBeCloseTo(-90, 6);
    expect(uprightAngleDeg(P(0, 5), P(0, 0))).toBeCloseTo(-90, 6);
    expect(uprightAngleDeg(P(0, 0), P(3, 3))).toBeCloseTo(45, 6);
    expect(uprightAngleDeg(P(3, 3), P(0, 0))).toBeCloseTo(45, 6);
    expect(uprightAngleDeg(P(0, 3), P(3, 0))).toBeCloseTo(-45, 6);
    for (const [a, b] of [[P(1, 1), P(-4, 2)], [P(0, 0), P(-1, -6)], [P(2, 2), P(2.1, 9)]] as const) {
      const deg = uprightAngleDeg(a, b);
      expect(deg).toBeGreaterThanOrEqual(-90);
      expect(deg).toBeLessThan(90);
    }
  });

  it("puts a label near each end, above the line as he reads it", () => {
    const labels = matchLineLabels({ a: P(2, 5), b: P(12, 5) }, "MATCH LINE — SEE B02");
    expect(labels).toHaveLength(2);
    expect(labels[0]!.at.xIn).toBeLessThan(5);
    expect(labels[1]!.at.xIn).toBeGreaterThan(9);
    for (const label of labels) expect(label.at.yIn).toBeLessThan(5);
  });

  it("gives a short line one label in the middle", () => {
    const labels = matchLineLabels({ a: P(2, 5), b: P(3.5, 5) }, "MATCH LINE — SEE B02");
    expect(labels).toHaveLength(1);
    expect(labels[0]!.at.xIn).toBeCloseTo(2.75, 6);
  });
});

describe("a match line is a Shape", () => {
  it("draws heavy and dashed on the Shapes Layer, pointed at its Sheet", () => {
    const doc = twoPlans();
    const shape = findSheet(doc, "B1")!.shapes.at(-1)!;
    expect(shape.layerId).toBe("layer-shapes");
    expect(shape.stroke.weightIn).toBe(MATCH_LINE_WEIGHT_IN);
    expect(shape.stroke.dash.length).toBe(4);
    expect(lineOf(doc).targetSheetId).toBe("B2");
  });

  it("turns 90 degrees and its label stays upright", () => {
    const doc = twoPlans();
    const id = findSheet(doc, "B1")!.shapes.at(-1)!.id;
    const turned = rotateShapeOn(findSheet(doc, "B1")!, id, 90).shapes.at(-1)!.geom as MatchLineGeom;
    expect(Math.abs(turned.a.yIn - turned.b.yIn)).toBeLessThan(1e-9);
    expect(uprightAngleDeg(turned.a, turned.b)).toBe(0);
    expect(turned.targetSheetId).toBe("B2");
  });

  it("saves and reopens the same; bad values are dropped on read", () => {
    const doc = twoPlans();
    expect(findSheet(parsePlot(serializePlot(doc)), "B1")!.shapes).toEqual(findSheet(doc, "B1")!.shapes);
    expect(parseMatchLineGeom({ a: P(1, 1), b: P(2, 2), targetSheetId: 42 }).targetSheetId).toBeNull();
    expect(parseMatchLineGeom({ a: P(1, 1), b: P(2, 2), targetSheetId: "  " }).targetSheetId).toBeNull();
    expect(() => parseShape({ id: "x", geom: { kind: "matchline", a: P(1, 1) } })).toThrow();
  });

  it("changes its Sheet, refuses its own Sheet and one not in the Project", () => {
    const doc = twoPlans();
    const id = findSheet(doc, "B1")!.shapes.at(-1)!.id;
    expect(lineOf(apply(doc, { type: "setMatchLineTarget", sheetId: "B1", shapeId: id, targetSheetId: null })).targetSheetId).toBeNull();
    expect(() => apply(doc, { type: "setMatchLineTarget", sheetId: "B1", shapeId: id, targetSheetId: "B1" })).toThrow(/another Sheet/);
    expect(() => apply(doc, { type: "setMatchLineTarget", sheetId: "B1", shapeId: id, targetSheetId: "B9" })).toThrow(/not in this Project/);
  });

  it("follows the target when the Sheets are renumbered", () => {
    let doc = twoPlans();
    doc = apply(doc, { type: "createSheet", section: "B", buildingFloor: 3 });
    // Delete B2 and renumber: the old B3 becomes B2, so point at B3 first.
    const id = findSheet(doc, "B1")!.shapes.at(-1)!.id;
    doc = apply(doc, { type: "setMatchLineTarget", sheetId: "B1", shapeId: id, targetSheetId: "B3" });
    doc = apply(doc, { type: "deleteSheet", sheetId: "B2", devices: "unplace" }, { type: "renumberSheets", section: "B" });
    expect(lineOf(doc).targetSheetId).toBe("B2");
  });

  it("points a new line at the next floor plan Sheet by default", () => {
    const sheets = [{ id: "B1", kind: "plan" as const }, { id: "B2", kind: "plan" as const }, { id: "C1", kind: "schedule" as const }];
    expect(defaultMatchTarget(sheets, "B1")).toBe("B2");
    expect(defaultMatchTarget(sheets, "B2")).toBe("B1");
    expect(defaultMatchTarget([sheets[0]!], "B1")).toBeNull();
  });
});

describe("the issued PDF", () => {
  it("prints the line at its weight and dash, and the label with the target's number", async () => {
    const streams = await pageStreams(twoPlans());
    expect(streams).toContain("(MATCH LINE \\227 SEE B02) Tj");
    expect(streams).toMatch(/\[36 5\.76 8\.64 5\.76\] 0 d/);
  });

  it("prints MATCH LINE alone once the target Sheet is deleted", async () => {
    const doc = apply(twoPlans(), { type: "deleteSheet", sheetId: "B2", devices: "unplace" });
    const streams = await pageStreams(doc);
    expect(streams).toContain("(MATCH LINE) Tj");
    expect(streams).not.toContain("SEE B02");
    // It names no Sheet now, so a new Sheet that takes the number B02 is not named by mistake.
    expect(lineOf(doc).targetSheetId).toBeNull();
    const added = apply(doc, { type: "createSheet", section: "B", buildingFloor: 2 });
    expect(findSheet(added, "B2")).toBeDefined();
    expect(lineOf(added).targetSheetId).toBeNull();
  });
});

describe("a match line's partner (Isaiah, 2026-10-02)", () => {
  const plan = encodeUnderlayBytes(makePng({ width: 48, height: 32, r: 20, g: 90, b: 180 }));
  const under = (sheetId: string): Action => ({ type: "placeUnderlay", sheetId, fileName: "plan.png", mimeType: "image/png", bytesBase64: plan, sourceWidth: 48, sourceHeight: 32 });
  const shared = () => apply(createProject({ name: "Match" }), { type: "createSheet", section: "B", buildingFloor: 1 }, { type: "createSheet", section: "B", buildingFloor: 1 }, under("B1"), under("B2"));

  it("draws itself on the other Sheet, pointing back, where both Sheets show the same plan", () => {
    const doc = apply(shared(), { type: "nudgeUnderlay", sheetId: "B2", xIn: -4, yIn: 0 }, { type: "drawMatchLine", sheetId: "B1", a: P(10, 2), b: P(10, 12), targetSheetId: "B2" });
    const partner = lineOf(doc, "B2");
    expect(partner.targetSheetId).toBe("B1");
    expect(partner.a.xIn).toBeCloseTo(6, 6);
    expect(partner.b.xIn).toBeCloseTo(6, 6);
    // Pointing it again adds no second partner.
    const again = apply(doc, { type: "setMatchLineTarget", sheetId: "B1", shapeId: findSheet(doc, "B1")!.shapes.at(-1)!.id, targetSheetId: "B2" });
    expect(findSheet(again, "B2")!.shapes.filter((s) => s.geom.kind === "matchline")).toHaveLength(1);
  });

  it("leaves the other Sheet alone when it shows another plan", () => {
    expect(findSheet(twoPlans(), "B2")!.shapes.some((s) => s.geom.kind === "matchline")).toBe(false);
  });
});
