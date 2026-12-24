import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { applyAction, createProject, findSheet } from "../src/document/index.ts";
import { shoelace } from "../src/document/hatch-region.ts";
import type { Shape } from "../src/document/shapes.ts";
import { recordDefaults } from "../src/sheet/print-issue-record.ts";

/** KAL-798 batch 6: the audit's last five findings. */

type Doc = ReturnType<typeof createProject>;
type Action = Parameters<typeof applyAction>[0]["action"];
const S = "B1";
const P = (xIn: number, yIn: number) => ({ xIn, yIn });
const apply = (document: Doc, ...actions: Action[]): Doc => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
const blank = (): Doc => applyAction({ document: createProject({ name: "Six" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
const shapes = (doc: Doc): readonly Shape[] => findSheet(doc, S)!.shapes;
const region = (doc: Doc) => shapes(doc).find((s) => s.geom.kind === "polyline" && s.geom.region === "hatch")!.geom as Extract<Shape["geom"], { kind: "polyline" }>;

describe("a hatch follows its edges (D#7)", () => {
  const drawn = (): { doc: Doc; rect: string } => {
    const doc = apply(blank(), { type: "drawRectangle", sheetId: S, a: P(2, 2), b: P(6, 5) }, { type: "drawHatch", sheetId: S, at: P(4, 3.5) });
    return { doc, rect: shapes(doc).find((s) => s.geom.kind === "rectangle")!.id };
  };

  it("keeps the Rectangle it was traced from", () => {
    const { doc, rect } = drawn();
    expect(region(doc).boundBy).toEqual([rect]);
    expect(Math.abs(shoelace(region(doc).points))).toBeCloseTo(12, 5);
  });

  it("grows with the Rectangle when a corner is dragged out", () => {
    const { doc, rect } = drawn();
    const grown = apply(doc, { type: "resizeShape", sheetId: S, shapeId: rect, box: { xIn: 2, yIn: 2, widthIn: 6, heightIn: 4 } });
    expect(Math.abs(shoelace(region(grown).points))).toBeCloseTo(24, 5);
    expect(region(grown).boundBy).toEqual([rect]);
  });

  it("moves with the Rectangle", () => {
    const { doc, rect } = drawn();
    const moved = apply(doc, { type: "moveShapes", sheetId: S, shapeIds: [rect], dxIn: 3, dyIn: 1 });
    const xs = region(moved).points.map((p) => p.xIn);
    expect(Math.min(...xs)).toBeCloseTo(5, 5);
    expect(Math.max(...xs)).toBeCloseTo(9, 5);
  });

  it("lets go of its edges when it is moved off them alone", () => {
    const { doc } = drawn();
    const hatch = shapes(doc).find((s) => s.geom.kind === "polyline")!.id;
    const moved = apply(doc, { type: "moveShapes", sheetId: S, shapeIds: [hatch], dxIn: 10, dyIn: 0 });
    expect(region(moved).boundBy).toBeUndefined();
  });
});

describe("Add revision is the next one to go out (A#15)", () => {
  it("the Issue box offers the revision added by hand, not the one after it", () => {
    const doc = apply(blank(), { type: "addSheetRevision", sheetId: S } as Action);
    expect(doc.issues?.at(-1)?.pending).toBe(true);
    const fields = recordDefaults(doc);
    expect(fields.revNumber).toBe("0");
    expect(fields.revDescription).toBe("Submittal");
  });

  it("issuing that number fills the added revision instead of refusing it", () => {
    const doc = apply(blank(), { type: "addSheetRevision", sheetId: S } as Action);
    const id = doc.issues!.at(-1)!.id;
    const out = apply(doc, { type: "recordIssue", issue: { number: "0", date: "11/24/26", description: "Submittal", basis: "", by: "IC" } } as Action);
    expect(out.issues).toHaveLength(1);
    expect(out.issues![0]!.id).toBe(id);
    expect(out.issues![0]!.pending).toBeUndefined();
    expect(out.issues![0]!.by).toBe("IC");
    expect(recordDefaults(out).revNumber).toBe("1");
  });
});

describe("words and sizes (D#4, B#23)", () => {
  it("types a Text box at the size it prints, at every zoom (KAL-1001)", () => {
    const src = readFileSync("src/sheet/text-edit.ts", "utf8");
    // Only the tick and cross under the box keep a size of their own; the box and its words are never scaled.
    expect(src).not.toMatch(/style\.transform|is-magnified|READABLE_PX/);
    expect(readFileSync("src/styles/draw.css", "utf8")).not.toContain("is-magnified");
  });

  it("wraps a long Typical name to two lines, with Plot's tip, not a native one", () => {
    const css = readFileSync("src/styles/typicals.css", "utf8");
    expect(css).toMatch(/\.ty-lib-row \.ty-name \{[^}]*-webkit-line-clamp: 2/);
    expect(readFileSync("src/sheet/typicals-pane.ts", "utf8")).not.toContain('class="ty-name" title=');
  });
});
