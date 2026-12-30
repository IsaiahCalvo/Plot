import { describe, expect, it } from "vitest";
import { createProject, parsePlot, serializePlot, type PlotDocument } from "../src/document/model.ts";
import { allSheets, type Sheet } from "../src/document/sheet.ts";
import { landed, walkOf, type KitNode } from "./walk-kit.ts";

const nodes: KitNode[] = [{ id: "c1", tag: "C1", x: 0.2, y: 0.3 }];
const box = (id: string, x: number) => ({ kind: "markup", id, pageId: "P1", color: "#ff0000", shape: "rectangle", points: [{ x, y: 0.5 }, { x: x + 0.1, y: 0.5 }, { x: x + 0.1, y: 0.6 }, { x, y: 0.6 }] });
const send = (marks: unknown[]) => walkOf({ nodes, marks } as Parameters<typeof walkOf>[0]);
const reopened = (document: PlotDocument) => parsePlot(serializePlot(document));
const plan = (document: PlotDocument): Sheet => allSheets(document).find((sheet) => sheet.suitePage)!;
const without = (document: PlotDocument, index: number): PlotDocument => ({
  ...document,
  sections: document.sections.map((section) => ({ ...section, sheets: section.sheets.map((sheet) => (sheet.id === plan(document).id ? { ...sheet, shapes: sheet.shapes.filter((_, at) => at !== index) } : sheet)) })),
});

describe("a walk's drawn mark the designer deleted (KAL-1055)", () => {
  it("stays out when the walk comes again, and the review can bring it back", async () => {
    const first = reopened((await landed(createProject({ name: "Marks" }), await send([box("m1", 0.1), box("m2", 0.4)]))).document);
    expect(plan(first).shapes).toHaveLength(2);
    const kept = plan(first).shapes[1]!.id;
    const edited = reopened(without(first, 0));

    const again = await landed(edited, await send([box("m1", 0.1), box("m2", 0.4), box("m3", 0.7)]));
    expect(again.plan.deletedHere).toEqual([{ id: `marks:${plan(first).id}`, words: "1 drawn mark on B01", ticked: false }]);
    expect(plan(again.document).shapes).toHaveLength(2);
    expect(plan(again.document).shapes.some((shape) => shape.id === kept)).toBe(true);

    // A third send still knows it.
    const third = await landed(reopened(again.document), await send([box("m1", 0.1), box("m2", 0.4), box("m3", 0.7)]));
    expect(plan(third.document).shapes).toHaveLength(2);

    const back = await landed(edited, await send([box("m1", 0.1), box("m2", 0.4)]), {}, { ticks: { [`marks:${plan(first).id}`]: true } });
    expect(plan(back.document).shapes).toHaveLength(2);
  });

  it("offers nothing when no mark was deleted", async () => {
    const first = reopened((await landed(createProject({ name: "Marks" }), await send([box("m1", 0.1)]))).document);
    const again = await landed(first, await send([box("m1", 0.1), box("m2", 0.4)]));
    expect(again.plan.deletedHere).toBeUndefined();
    expect(plan(again.document).shapes).toHaveLength(2);
  });
});
