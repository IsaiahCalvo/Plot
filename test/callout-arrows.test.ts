import { describe, expect, it } from "vitest";
import { addCalloutArrow, calloutArrowAt, calloutArrowCount, removeCalloutArrow } from "../src/document/callout-arrows.ts";
import {
  calloutLeaderRuns,
  defaultStroke,
  distanceToShape,
  geomBox,
  mirrorShapeAbout,
  parseShape,
  scaleShape,
  stretchShape,
  translateShape,
  type CalloutGeom,
  type Shape,
} from "../src/document/shapes.ts";
import { applyVertexOp, vertexAnchor, vertexMidpoints, vertexSpec } from "../src/document/vertex-edit.ts";
import { handlesForShape } from "../src/sheet/handles.ts";
import { shapePrintPaths } from "../src/document/print-shape-geometry.ts";
import { applyAction, createProject, renderIssuePdf } from "../src/document/index.ts";

const p = (xIn: number, yIn: number) => ({ xIn, yIn });
const base: CalloutGeom = { kind: "callout", tip: p(1, 1), origin: p(4, 4), widthIn: 2, heightIn: 0.5, text: "(3) WAPs AT 10'-0\" AFF" };
const three: CalloutGeom = { ...base, more: [{ tip: p(9, 1) }, { tip: p(5, 8) }] };
const shape = (geom: CalloutGeom): Shape => ({ id: "c1", layerId: "shapes", stroke: defaultStroke(), geom });
const callout = (s: Shape): CalloutGeom => s.geom as CalloutGeom;

describe("a Callout with several arrows", () => {
  it("draws each extra arrow from the box edge nearest its own tip", () => {
    const runs = calloutLeaderRuns(three);
    expect(runs).toHaveLength(3);
    expect(runs[0]).toEqual([p(1, 1), p(4, 4)]);
    expect(runs[1]).toEqual([p(9, 1), p(6, 4)]);
    expect(runs[2]).toEqual([p(5, 8), p(5, 4.5)]);
    expect(calloutLeaderRuns(base)).toHaveLength(1);
  });

  it("opens an old Callout unchanged and keeps its extra arrows through a save", () => {
    const old = parseShape(JSON.parse(JSON.stringify(shape(base))));
    expect("more" in old.geom).toBe(false);
    const saved = parseShape(JSON.parse(JSON.stringify(shape({ ...three, more: [{ tip: p(9, 1), knee: p(8, 2) }, { tip: p(5, 8) }] }))));
    expect(callout(saved).more).toEqual([{ tip: p(9, 1), knee: p(8, 2) }, { tip: p(5, 8) }]);
  });

  it("drops a damaged extra arrow rather than the Callout", () => {
    const raw = { ...JSON.parse(JSON.stringify(shape(base))), geom: { ...base, more: [{ tip: { xIn: "x" } }, { tip: p(2, 2) }, 7] } };
    expect(callout(parseShape(raw)).more).toEqual([{ tip: p(2, 2) }]);
  });

  it("picks the Callout on an extra arrow, and reaches its tips in its bounds", () => {
    expect(distanceToShape(p(7.5, 2.5), shape(three))).toBeLessThan(0.01);
    expect(distanceToShape(p(7.5, 2.5), shape(base))).toBeGreaterThan(1);
    const box = geomBox(three);
    expect(box.xIn + box.widthIn).toBeCloseTo(9);
    expect(box.yIn + box.heightIn).toBeCloseTo(8);
  });

  it("carries every tip through move, scale, mirror and stretch", () => {
    expect(callout(translateShape(shape(three), 1, 2)).more!.map((l) => l.tip)).toEqual([p(10, 3), p(6, 10)]);
    expect(callout(scaleShape(shape(three), 2)).more).toHaveLength(2);
    const mirrored = callout(mirrorShapeAbout(shape(three), p(0, 0), p(0, 10)));
    expect(mirrored.more!.map((l) => l.tip)).toEqual([p(-9, 1), p(-5, 8)]);
    const stretched = callout(stretchShape(shape(three), (pt) => pt.xIn > 8, 1, 0));
    expect(stretched.more!.map((l) => l.tip)).toEqual([p(10, 1), p(5, 8)]);
    expect(stretched.tip).toEqual(p(1, 1));
  });

  it("adds and removes arrows, keeping at least one", () => {
    const added = addCalloutArrow(base, p(0, 6));
    expect(calloutArrowCount(added)).toBe(2);
    expect(removeCalloutArrow(added, 1)).toEqual(base);
    // Taking the first arrow away moves the next into its place.
    const first = removeCalloutArrow(three, 0);
    expect(first.tip).toEqual(p(9, 1));
    expect(first.more).toEqual([{ tip: p(5, 8) }]);
    expect(() => removeCalloutArrow(base, 0)).toThrow(/at least one/);
    expect(() => removeCalloutArrow(three, 3)).toThrow(/not on this Callout/);
  });

  it("finds the arrow under the pointer", () => {
    expect(calloutArrowAt(three, p(2, 2), 0.1)).toBe(0);
    expect(calloutArrowAt(three, p(7.5, 2.5), 0.1)).toBe(1);
    expect(calloutArrowAt(three, p(5, 7), 0.1)).toBe(2);
    expect(calloutArrowAt(three, p(0, 9), 0.1)).toBeNull();
  });
});

describe("an extra arrow's grip", () => {
  it("is a vertex grip after the box end, with no side and no ghost", () => {
    const spec = vertexSpec(three)!;
    expect(spec.points).toEqual([p(1, 1), p(4, 4), p(9, 1), p(5, 8)]);
    expect(vertexMidpoints(spec)).toHaveLength(1);
    const grips = handlesForShape({ shape: shape(three), box: geomBox(three), zoom: 1 }).filter((h) => h.shape === "vertex");
    expect(grips.map((h) => h.id)).toEqual(["v0", "v2", "v3"]);
    // Shift steps from that arrow's own box end.
    expect(vertexAnchor(spec, 2)).toEqual(p(6, 4));
  });

  it("drags one tip and leaves the rest", () => {
    const moved = applyVertexOp(three, { op: "move", index: 2, point: p(10, 0) }) as CalloutGeom;
    expect(moved.more!.map((l) => l.tip)).toEqual([p(10, 0), p(5, 8)]);
    expect(moved.tip).toEqual(p(1, 1));
    const first = applyVertexOp(three, { op: "move", index: 0, point: p(0, 0) }) as CalloutGeom;
    expect(first.tip).toEqual(p(0, 0));
    expect(first.more).toEqual(three.more);
  });

  it("bends the first arrow without losing the others", () => {
    const bent = applyVertexOp(three, { op: "insert", after: 0, point: p(2, 3) }) as CalloutGeom;
    expect(bent.knee).toEqual(p(2, 3));
    expect(bent.more).toEqual(three.more);
  });

  it("takes an arrow away from its grip, and through the menu's ops", () => {
    expect((applyVertexOp(three, { op: "remove", index: 3 }) as CalloutGeom).more).toEqual([{ tip: p(9, 1) }]);
    expect((applyVertexOp(three, { op: "remove", index: 0 }) as CalloutGeom).tip).toEqual(p(9, 1));
    expect((applyVertexOp(three, { op: "removeArrow", arrow: 2 }) as CalloutGeom).more).toEqual([{ tip: p(9, 1) }]);
    expect(calloutArrowCount(applyVertexOp(base, { op: "addArrow", point: p(7, 7) }) as CalloutGeom)).toBe(2);
    expect(() => applyVertexOp(base, { op: "remove", index: 0 })).toThrow();
  });
});

describe("the printed Callout", () => {
  it("prints one leader and one head per arrow, then its box", () => {
    const paths = shapePrintPaths(shape(three));
    // Three leaders and three heads, then the box last (print-shapes.ts drops it for no border).
    expect(paths).toHaveLength(7);
    const leaders = paths.filter((path) => !path.closed && path.paint === "stroke" && path.segments.length === 1);
    expect(leaders.map((path) => path.start)).toEqual([p(1, 1), p(9, 1), p(5, 8)]);
  });
});

describe("the issued PDF", () => {
  type Doc = ReturnType<typeof createProject>;
  type Action = Parameters<typeof applyAction>[0]["action"];
  const run = (doc: Doc, action: Action): Doc => applyAction({ document: doc, action });
  async function stream(doc: Doc): Promise<string> {
    const text = Array.from(await renderIssuePdf(doc), (b) => String.fromCharCode(b)).join("");
    return [...text.matchAll(/stream\n([\s\S]*?)\nendstream/g)].map((m) => m[1] ?? "").join("\n");
  }

  it("draws three leader lines and three heads for a Callout with three arrows, through undo-sized steps", async () => {
    let doc = run(createProject({ name: "Arrows" }), { type: "createSheet", section: "B", name: "Level 1", buildingFloor: 1 });
    doc = run(doc, { type: "drawCallout", sheetId: "B1", tip: p(2, 2), origin: p(5, 5), widthIn: 2, heightIn: 0.6, text: "TYP. OF 3", stroke: { color: "#a10077" } });
    const id = doc.sections.flatMap((s) => s.sheets).find((s) => s.id === "B1")!.shapes.at(-1)!.id;
    const one = await stream(doc);
    for (const tip of [p(10, 2), p(6, 9)]) doc = run(doc, { type: "editShapeVertex", sheetId: "B1", shapeId: id, op: { op: "addArrow", point: tip } });
    const all = await stream(doc);
    const from = (text: string) => text.slice(text.indexOf("0.631 0 0.467 RG"));
    const heads = (text: string) => (from(text).match(/ l [\d. ]+ l f/g) ?? []).length;
    const lines = (text: string) => (from(text).match(/ m [\d. ]+ l S/g) ?? []).length;
    expect(heads(all) - heads(one)).toBe(2);
    expect(lines(all) - lines(one)).toBe(2);
    expect(lines(all)).toBeGreaterThanOrEqual(3);
  });
});
