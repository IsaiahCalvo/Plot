import { describe, expect, it } from "vitest";
import { applyAction, createProject, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { allSheets, type Sheet } from "../src/document/sheet.ts";
import { type HandLayout } from "../src/document/hand-gear.ts";
import { addBoxActions, copyBoxes, pasteActions, planCopied, canPasteOn, takeBoxes } from "../src/sheet/hand-gear-clip.ts";

/** Copy, Cut, Paste and Duplicate on a layout he draws (Visio: Ctrl+C, Ctrl+X, Ctrl+V, Ctrl+D). */

const run = (document: PlotDocument, ...actions: readonly PlotAction[]): PlotDocument => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
type Hand = Sheet & { handLayout: HandLayout };
const hands = (doc: PlotDocument): Hand[] => allSheets(doc).filter((s) => s.handLayout) as Hand[];

function rackWall(): { doc: PlotDocument; id: string } {
  let doc = run(createProject({ name: "T" }), { type: "addHandLayout", section: "G", kind: "wall" });
  const id = hands(doc)[0]!.id;
  doc = run(
    doc,
    { type: "addHandBox", sheetId: id, part: { id: "RACK12" }, xIn: 4, yIn: 20 },
    { type: "addHandBox", sheetId: id, part: { id: "UPS" }, xIn: 0, yIn: 0, rack: "RACK-1", u: 1 },
    { type: "addHandBox", sheetId: id, part: { id: "AC42" }, xIn: 30, yIn: 20, byOthers: true },
  );
  return { doc, id };
}

const tags = (doc: PlotDocument, id: string): string[] => hands(doc).find((s) => s.id === id)!.handLayout.boxes.map((b) => b.tag);

describe("his boxes on the clipboard", () => {
  it("takes a picked rack with its gear, and the copy keeps the gear in the new rack at the same U", () => {
    const { doc, id } = rackWall();
    const layout = hands(doc)[0]!.handLayout;
    const taken = takeBoxes(layout, ["b1"])!;
    expect(taken.boxes.map((b) => b.part)).toEqual([{ id: "RACK12" }, { id: "UPS" }]);
    const { actions, ids } = addBoxActions(layout, id, taken, { x: taken.origin.x + 1, y: taken.origin.y + 1 }, true);
    expect(ids).toEqual(["b4", "b5"]);
    const after = run(doc, ...actions);
    expect(tags(after, id)).toEqual(["RACK-1", "UPS-1", "ACP-1", "RACK-2", "UPS-2"]);
    const ups = hands(after)[0]!.handLayout.boxes.find((b) => b.id === "b5")!;
    expect(ups.rack).toEqual({ box: "b4", u: 1 });
  });

  it("keeps who furnishes a box, and pastes on another wall layout at the same spot", () => {
    let { doc, id } = rackWall();
    doc = run(doc, { type: "addHandLayout", section: "G", kind: "wall" });
    const other = hands(doc)[1]!.id;
    const layout = hands(doc)[0]!.handLayout;
    expect(copyBoxes(layout, id, ["b3"], false)).toBe(1);
    const here = pasteActions(hands(doc)[1]!.handLayout, other)!;
    const after = run(doc, ...here.actions);
    const box = hands(after)[1]!.handLayout.boxes[0]!;
    expect(box.byOthers).toBe(true);
    expect([box.xIn, box.yIn]).toEqual([layout.boxes[2]!.xIn, layout.boxes[2]!.yIn]);
    planCopied();
    expect(canPasteOn(layout)).toBe(false);
  });

  it("pastes again and again one grid step on, and a cut goes back in its own spot first", () => {
    const { doc, id } = rackWall();
    const layout = hands(doc)[0]!.handLayout;
    copyBoxes(layout, id, ["b3"], true);
    const first = pasteActions(layout, id)!.actions[0] as { xIn: number; yIn: number };
    const second = pasteActions(layout, id)!.actions[0] as { xIn: number; yIn: number };
    expect(first.xIn).toBe(layout.boxes[2]!.xIn);
    expect(second.xIn).toBeGreaterThan(first.xIn);
  });
});
