import { describe, expect, it } from "vitest";
import { applyAction, createProject, parsePlot, serializePlot, type PlotDocument } from "../src/document/model.ts";
import { markChangedHere } from "../src/document/field-mark-memory.ts";
import type { Shape } from "../src/document/shapes.ts";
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

  it("stays out too when the crew deleted it and the designer took that", async () => {
    const first = reopened((await landed(createProject({ name: "Marks" }), await send([box("m1", 0.1), box("m2", 0.4)]))).document);
    const taken = reopened(applyAction({ document: first, action: { type: "deleteShapes", sheetId: plan(first).id, shapeIds: [plan(first).shapes[0]!.id], byField: true } }));
    const again = await landed(taken, await send([box("m1", 0.1), box("m2", 0.4)]));
    expect(plan(again.document).shapes).toHaveLength(1);
    expect(again.plan.deletedHere).toEqual([{ id: `marks:${plan(first).id}`, words: "1 drawn mark on B01", ticked: false }]);
    // Drawn anew in the walk since, it is news.
    expect(plan((await landed(taken, await send([box("m1", 0.7), box("m2", 0.4)]))).document).shapes).toHaveLength(2);
  });

  it("offers nothing when no mark was deleted", async () => {
    const first = reopened((await landed(createProject({ name: "Marks" }), await send([box("m1", 0.1)]))).document);
    const again = await landed(first, await send([box("m1", 0.1), box("m2", 0.4)]));
    expect(again.plan.deletedHere).toBeUndefined();
    expect(plan(again.document).shapes).toHaveLength(2);
  });
});

describe("a walk's drawn mark the walker changed since (KAL-1055)", () => {
  const spot = (document: PlotDocument) => plan(document).shapes.map(({ id, geom, stroke }) => [id.slice(-2), Math.round(("a" in geom ? geom.a.xIn : (geom as unknown as { xIn: number }).xIn) * 100) / 100, stroke.color]);
  const start = async () => reopened((await landed(createProject({ name: "Marks" }), await send([box("m1", 0.1), box("m2", 0.4)]))).document);
  const row = (document: PlotDocument) => `marks-changed:${plan(document).id}`;

  it("changes here too, once, and the review says so", async () => {
    const first = await start();
    const news = [box("m1", 0.7), { ...box("m2", 0.4), color: "#0000ff" }];
    const again = await landed(first, await send(news));
    expect(again.plan.changes).toEqual([{ id: row(first), kind: "marks", tag: "B01", words: "2 drawn marks changed on B01", ticked: true }]);
    expect(again.plan.deletedHere).toBeUndefined();
    const [was, now] = [spot(first), spot(again.document)];
    expect(now.map(([id]) => id)).toEqual(["m1", "m2"]);
    expect(now[0]![1]).not.toBe(was[0]![1]);
    expect([now[1]![1], now[1]![2]]).toEqual([was[1]![1], "#0000ff"]);

    const third = await landed(reopened(again.document), await send(news));
    expect(third.plan.changes).toBeUndefined();
    expect(spot(third.document)).toEqual(now);
    // And back to where it was.
    expect(spot((await landed(reopened(again.document), await send([box("m1", 0.1), box("m2", 0.4)]))).document)).toEqual(was);
  });

  const edited = (document: PlotDocument, change: (shape: Shape) => Shape): PlotDocument => ({ ...document, sections: document.sections.map((section) => ({ ...section, sheets: section.sheets.map((sheet) => ({ ...sheet, shapes: sheet.shapes.map((shape, at) => (at === 0 ? change(shape) : shape)) })) })) });
  const green = (shape: Shape): Shape => ({ ...shape, stroke: { ...shape.stroke, color: "#00ff00" } });

  it("keeps the color the designer gave it when the walker gives it another, unless they tick it", async () => {
    const first = await start();
    const news = [{ ...box("m1", 0.1), color: "#0000ff" }, box("m2", 0.4)];
    const mine = reopened(edited(first, green));
    const again = await landed(mine, await send(news));
    expect(again.plan.changes).toEqual([{ id: `${row(first)}:kept`, kind: "marks", tag: "B01", words: "1 drawn mark changed on B01", why: "You changed this here.", ticked: false }]);
    expect(spot(again.document)).toEqual(spot(mine));
    const taken = await landed(mine, await send(news), {}, { ticks: { [`${row(first)}:kept`]: true } });
    expect(spot(taken.document)[0]![2]).toBe("#0000ff");
  });

  it("moves with the walk and keeps the color the designer gave it", async () => {
    const first = await start();
    const moved = spot((await landed(first, await send([box("m1", 0.7), box("m2", 0.4)]))).document)[0]![1];
    const again = await landed(reopened(edited(first, green)), await send([box("m1", 0.7), box("m2", 0.4)]));
    expect(again.plan.changes).toEqual([{ id: row(first), kind: "marks", tag: "B01", words: "1 drawn mark changed on B01", ticked: true }]);
    expect(spot(again.document)[0]!.slice(1)).toEqual([moved, "#00ff00"]);
    // The job file still tells Survey that the color is Plot's.
    const sheet = plan(reopened(again.document));
    expect(markChangedHere(sheet, sheet.shapes[0]!)).toBe(true);
    // The same walk says nothing, and a later Note comes in beside both.
    const same = await landed(reopened(again.document), await send([box("m1", 0.7), box("m2", 0.4)]));
    expect(same.plan.changes).toBeUndefined();
    const noted = await landed(reopened(same.document), await send([{ ...box("m1", 0.7), note: "Above the door" }, box("m2", 0.4)]));
    expect(spot(noted.document)[0]!.slice(1)).toEqual([moved, "#00ff00"]);
    expect(plan(noted.document).shapes[0]!.note).toBe("Above the door");
  });

  it("takes the part nobody touched here and asks about the other", async () => {
    const first = await start();
    const noted = reopened(edited(first, (shape) => ({ ...shape, note: "Mine" })));
    const news = [{ ...box("m1", 0.1), color: "#0000ff", note: "Theirs" }, box("m2", 0.4)];
    const again = await landed(noted, await send(news));
    expect(again.plan.changes?.map(({ id, ticked }) => [id, ticked])).toEqual([[row(first), true], [`${row(first)}:kept`, false]]);
    expect([plan(again.document).shapes[0]!.stroke.color, plan(again.document).shapes[0]!.note]).toEqual(["#0000ff", "Mine"]);
    const both = await landed(noted, await send(news), {}, { ticks: { [`${row(first)}:kept`]: true } });
    expect([plan(both.document).shapes[0]!.stroke.color, plan(both.document).shapes[0]!.note]).toEqual(["#0000ff", "Theirs"]);
    // Left out by hand, the color comes with the walk's next change.
    const left = await landed(noted, await send(news), {}, { ticks: { [row(first)]: false } });
    expect(plan(left.document).shapes[0]!.stroke.color).toBe("#ff0000");
    const later = await landed(reopened(left.document), await send([{ ...news[0]!, subject: "Door" }, box("m2", 0.4)]));
    expect([plan(later.document).shapes[0]!.stroke.color, plan(later.document).shapes[0]!.note, plan(later.document).shapes[0]!.subject]).toEqual(["#0000ff", "Mine", "Door"]);
  });

  it("a job from before Plot kept this doesn't change by itself", async () => {
    const first = await start();
    const old: PlotDocument = { ...first, walks: first.walks!.map(({ marks: _marks, ...walk }) => walk) };
    const again = await landed(reopened(old), await send([box("m1", 0.7), box("m2", 0.4), box("m3", 0.2)]));
    expect(again.plan.changes).toBeUndefined();
    expect(spot(again.document).slice(0, 2)).toEqual(spot(first));
    const next = await landed(reopened(again.document), await send([box("m1", 0.8), box("m2", 0.4), box("m3", 0.2)]));
    expect(next.plan.changes?.map(({ why, ticked }) => [why, ticked])).toEqual([["Plot can't tell if you changed this here.", false]]);
  });

  it("both lines of a pen line the eraser cut in two change", async () => {
    const pen = (id: string, x: number, color = "#ff0000") => ({ kind: "markup", id, pageId: "P1", color, shape: "pen", points: [{ x, y: 0.5 }, { x: x + 0.05, y: 0.6 }, { x: x + 0.1, y: 0.5 }] });
    const first = reopened((await landed(createProject({ name: "Marks" }), await send([pen("m1", 0.1), pen("m1:run:1", 0.3)]))).document);
    const again = await landed(first, await send([pen("m1", 0.1, "#0000ff"), pen("m1:run:1", 0.3, "#0000ff")]));
    expect(plan(again.document).shapes.map((shape) => shape.stroke.color)).toEqual(["#0000ff", "#0000ff"]);
  });

  it("a line of a cut pen goes when the walker undoes the cut, unless the designer changed it", async () => {
    const pen = (id: string, x: number) => ({ kind: "markup", id, pageId: "P1", color: "#ff0000", shape: "pen", points: [{ x, y: 0.5 }, { x: x + 0.05, y: 0.6 }, { x: x + 0.1, y: 0.5 }] });
    const first = reopened((await landed(createProject({ name: "Marks" }), await send([pen("m1", 0.1), pen("m1:run:1", 0.3), pen("m2", 0.6)]))).document);
    const whole = [pen("m1", 0.2), pen("m2", 0.6)];
    const again = await landed(first, await send(whole));
    expect(plan(again.document).shapes).toHaveLength(2);
    // The same walk once more says nothing.
    expect(plan((await landed(reopened(again.document), await send(whole))).document).shapes).toHaveLength(2);
    const cut = plan(first).shapes.find((shape) => shape.id.includes(":run:1"))!;
    const changed = applyAction({ document: first, action: { type: "setShapeStroke", sheetId: plan(first).id, shapeId: cut.id, stroke: { color: "#00aa00" } } });
    expect(plan((await landed(changed, await send(whole))).document).shapes.some((shape) => shape.id === cut.id)).toBe(true);
  });

  it("one the walker deleted stays and is named", async () => {
    const first = await start();
    const again = await landed(first, await send([box("m2", 0.4), box("m3", 0.7)]));
    expect(again.plan.gone).toEqual(["1 drawn mark on B01"]);
    expect(spot(again.document).map(([id]) => id)).toEqual(["m1", "m2", "m3"]);
    expect((await landed(first, await send([box("m1", 0.1), box("m2", 0.4)]))).plan.gone).toBeUndefined();
  });
});
