import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyAction, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import type { Sheet } from "../src/document/sheet.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { pickedRiserGroups, riserItemsForSheet } from "../src/document/riser/riser-sheets.ts";
import { buildRiserModel, type RiserHost } from "../src/document/riser/riser-model.ts";
import { riserLabelOffsets } from "../src/document/overrides.ts";
import { plainStepName } from "../src/document/plain-step-names.ts";
import { labelBoxes } from "../src/sheet/riser-sheet-view.ts";
import { alignedLabelMoves, riserAlignMoves } from "../src/sheet/riser-align.ts";

/**
 * Several riser groups move as one, the Visio way ("Select, move, resize, and
 * rotate shapes": "All of the selected shapes move the same distance and
 * direction"; "Align and position shapes in a diagram": align to the primary
 * shape, distribute three or more between the outer two).
 */

let school: PlotDocument | null = null;
const sample = (): PlotDocument => (school ??= sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png")));
const act = (document: PlotDocument, action: PlotAction): PlotDocument => applyAction({ document, action });
const c1 = (doc: PlotDocument): Sheet => doc.sections.flatMap((s) => s.sheets).find((one) => one.id === "C1")!;
const boxes = (doc: PlotDocument) => labelBoxes(riserItemsForSheet(doc, c1(doc)));

describe("riser labels moved, aligned and spread together", { timeout: 60_000 }, () => {
  it("moves several labels in one step, and one undo takes them all back", () => {
    const doc = sample();
    const keys = [...boxes(doc).keys()].slice(0, 3);
    const moved = act(doc, { type: "moveRiserLabels", moves: keys.map((key) => ({ key, dxIn: 0.5, dyIn: -0.25 })) } as PlotAction);
    for (const key of keys) expect(riserLabelOffsets(moved)[key]).toEqual({ dxIn: 0.5, dyIn: -0.25 });
    const was = boxes(doc);
    const now = boxes(moved);
    for (const key of keys) expect(now.get(key)!.x - was.get(key)!.x).toBeCloseTo(0.5, 3);
    expect(plainStepName({ type: "moveRiserLabels", moves: keys.map((key) => ({ key, dxIn: 0.5, dyIn: -0.25 })) } as PlotAction, doc, moved)).toBe("Move 3 riser labels");
  });

  it("refuses an empty move and a label sent past any Sheet", () => {
    const doc = sample();
    const key = [...boxes(doc).keys()][0]!;
    expect(() => act(doc, { type: "moveRiserLabels", moves: [] } as PlotAction)).toThrow();
    expect(() => act(doc, { type: "moveRiserLabels", moves: [{ key, dxIn: 400, dyIn: 0 }] } as PlotAction)).toThrow();
  });

  it("aligns to the group picked first, and leaves the first where it is", () => {
    const doc = sample();
    const keys = [...boxes(doc).keys()].slice(0, 3);
    const order = [keys[2]!, keys[0]!, keys[1]!];
    const { moves, stuck } = riserAlignMoves(doc, c1(doc), order, "left");
    expect(stuck).toEqual([]);
    expect(moves.map((m) => m.key)).not.toContain(order[0]);
    const after = boxes(act(doc, { type: "moveRiserLabels", moves } as PlotAction));
    for (const key of order) expect(after.get(key)!.x).toBeCloseTo(after.get(order[0]!)!.x, 3);
  });

  it("distributes three or more between the outer two with equal gaps", () => {
    const box = (x: number, w: number) => ({ x, y: 0, w, h: 0.2 });
    const map = new Map([["a", box(0, 1)], ["b", box(1.2, 0.5)], ["c", box(4, 1)]]);
    const { moves } = alignedLabelMoves(map, {}, ["b", "a", "c"], "spread-x");
    expect(moves).toEqual([{ key: "b", dxIn: expect.closeTo(1.05, 6), dyIn: 0 }]);
    expect(alignedLabelMoves(map, {}, ["a", "b"], "spread-x").moves).toEqual([]);
  });

  it("keeps a label that would go past any Sheet where it is, and says so", () => {
    const map = new Map([["a", { x: 0, y: 0, w: 1, h: 0.2 }], ["b", { x: 200, y: 0, w: 1, h: 0.2 }]]);
    expect(alignedLabelMoves(map, {}, ["a", "b"], "left")).toEqual({ moves: [], stuck: ["b"] });
  });

  it("names the picked groups on the page in page order", () => {
    const doc = sample();
    const groups = buildRiserModel(doc as unknown as RiserHost).groups;
    const drawn = [...boxes(doc).keys()];
    const pick = groups.filter((g) => drawn.slice(1, 3).includes(g.key)).flatMap((g) => g.deviceIds);
    expect(pickedRiserGroups(doc, c1(doc), pick)).toEqual(drawn.slice(1, 3));
  });
});
