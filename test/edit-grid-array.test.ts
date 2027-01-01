import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, type PlotAction } from "../src/document/index.ts";
import type { EditVerb } from "../src/document/edit-verbs.ts";
import { gridOffsets, gridRefusal } from "../src/document/edit-grid-array.ts";
import { applyWithHistory, createHistory } from "../src/document/history.ts";
import { argsFor, editPromptText } from "../src/sheet/edit-spec.ts";

type Doc = ReturnType<typeof createProject>;
const P = (xIn: number, yIn: number) => ({ xIn, yIn });

function start(): { doc: Doc; ids: string[]; lineId: string } {
  let doc = applyAction({ document: createProject({ name: "Grid Site" }), action: { type: "createSheet", section: "B", name: "Level 1", buildingFloor: 1 } });
  doc = applyAction({ document: doc, action: { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 2, yIn: 2 } });
  doc = applyAction({ document: doc, action: { type: "drawLine", sheetId: "B1", a: P(1, 1), b: P(1.5, 1) } });
  return { doc, ids: [doc.devices[0]!.id], lineId: findSheet(doc, "B1")!.shapes[0]!.id };
}
const action = (verb: EditVerb): PlotAction => ({ type: "editVerb", sheetId: "B1", edit: verb }) as PlotAction;
const spots = (doc: Doc) => doc.devices.map((d) => (d.placement.kind === "placed" ? [d.placement.xIn, d.placement.yIn] : null));

describe("grid offsets", () => {
  it("walks row by row, left to right, and leaves out the original", () => {
    const cells = gridOffsets({ dxIn: 3, dyIn: 0 }, 3, { dxIn: 0, dyIn: 2 }, 2);
    expect(cells.map((c) => [c.dxIn, c.dyIn])).toEqual([[3, 0], [6, 0], [0, 2], [3, 2], [6, 2]]);
  });

  it("reads top to bottom and left to right on the Page when the grid grows up and left", () => {
    const cells = gridOffsets({ dxIn: -3, dyIn: 0 }, 2, { dxIn: 0, dyIn: -2 }, 2);
    expect(cells.map((c) => [c.dxIn, c.dyIn])).toEqual([[-3, -2], [0, -2], [-3, 0]]);
  });

  it("takes one column with many rows", () => {
    expect(gridOffsets({ dxIn: 0, dyIn: 0 }, 1, { dxIn: 0, dyIn: 5 }, 3).map((c) => c.dyIn)).toEqual([5, 10]);
  });

  it("refuses sizes that cannot work, in plain words", () => {
    expect(gridRefusal(1, 1)).toMatch(/at least 2/);
    expect(gridRefusal(0, 3)).toMatch(/1 to 100/);
    expect(gridRefusal(30, 30)).toMatch(/900.*400 or fewer/);
    expect(gridRefusal(4, 3)).toBeNull();
  });
});

describe("Array with rows on the plan", () => {
  it("makes a 3 by 4 grid of new Devices, tagged in reading order, with the Annotations copied too", () => {
    const { doc, ids, lineId } = start();
    const items = [{ kind: "device" as const, id: ids[0]! }, { kind: "shape" as const, id: lineId }];
    const out = applyAction({ document: doc, action: action({ verb: "array", items, dxIn: 3, dyIn: 0, count: 4, rows: 3, rowDxIn: 0, rowDyIn: 2 }) });
    expect(out.devices).toHaveLength(12);
    expect(findSheet(out, "B1")!.shapes).toHaveLength(12);
    expect(out.devices[0]!.id).toBe(ids[0]);
    // Each new Device sits one cell on, row by row: the order its tag was handed out in.
    const expected = [0, 1, 2].flatMap((r) => [0, 1, 2, 3].map((c) => [2 + 3 * c, 2 + 2 * r]));
    expect(spots(out)).toEqual(expected);
    const tags = out.devices.map((d) => d.name);
    expect(new Set(tags).size).toBe(12);
    expect([...tags].sort()).toEqual(tags);
    expect(out.selection.kind === "pick" ? out.selection.items.length : 0).toBe(24);
  });

  it("keeps Rows 1 the straight Array it was", () => {
    const { doc, ids } = start();
    const items = [{ kind: "device" as const, id: ids[0]! }];
    const old = applyAction({ document: doc, action: action({ verb: "array", items, dxIn: 0, dyIn: 1, count: 4 }) });
    const one = applyAction({ document: doc, action: action({ verb: "array", items, dxIn: 0, dyIn: 1, count: 4, rows: 1, rowDxIn: 5, rowDyIn: 5 }) });
    expect(spots(one)).toEqual(spots(old));
    expect(spots(one)).toEqual([[2, 2], [2, 3], [2, 4], [2, 5]]);
    expect(() => applyAction({ document: doc, action: action({ verb: "array", items, dxIn: 0, dyIn: 1, count: 1 }) })).toThrow(/2 to 100/);
  });

  it("is one undo step", () => {
    const { doc, ids } = start();
    const history = createHistory();
    history.reset(doc);
    const out = applyWithHistory({ history, document: doc, action: action({ verb: "array", items: [{ kind: "device", id: ids[0]! }], dxIn: 3, dyIn: 0, count: 2, rows: 2, rowDxIn: 0, rowDyIn: 3 }), label: "Array" });
    expect(out.devices).toHaveLength(4);
    expect(history.depth().past).toBe(1);
    expect(history.undo()!.document.devices).toHaveLength(1);
  });
});

describe("the Array's pills and prompt", () => {
  it("asks for Rows and a Row gap after the base point", () => {
    expect(argsFor("array", 0, {})).toEqual([]);
    expect(argsFor("array", 1, {})).toEqual(["count", "distance", "angle", "rows", "rowgap"]);
  });

  it("asks for a cell corner, or the far corner when spread out", () => {
    expect(editPromptText("array", { picking: false, step: 1, picked: 1 })).toMatch(/spacing point/);
    expect(editPromptText("array", { picking: false, step: 1, picked: 1, rows: 3, mode: "increment" })).toMatch(/next cell/);
    expect(editPromptText("array", { picking: false, step: 1, picked: 1, rows: 3, mode: "distribute" })).toMatch(/far corner/);
  });
});
