import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyAction, parsePlot, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { closetsOf } from "../src/document/links/types.ts";
import { pathwayScene } from "../src/document/pathway-scene.ts";
import { deviceBlocks, matchLabelBox, printedMatchLabel } from "../src/document/print-match-lines.ts";
import { setWarnings } from "../src/document/issue-checks.ts";
import { allSheets } from "../src/document/sheet.ts";
import { textInkBoxes } from "../src/document/text-ink.ts";

/**
 * Look pass 16 (hub, Nov 12): specks of route under room names, arrowheads piled on one closet point, a
 * closet leader through "STAIR", a bend point that bent nothing, a tag whose id changed at each redraw,
 * and a warning that counted a Text box's empty margin as its words.
 */

const name = { id: "name", layerId: "annotations", geom: { kind: "text", origin: { xIn: 4, yIn: 4 }, widthIn: 3, heightIn: 0.6, text: "TEACH.", sizePt: 20, weight: "regular", background: "none" } };
const sheetWith = (pathways: { kind: string; points: [number, number][] }[], shapes: unknown[] = [name]) =>
  ({
    id: "B1",
    layerStates: [],
    viewport: {},
    pathways: pathways.map((pathway, i) => ({ id: `p${i}`, kind: pathway.kind, layerId: "pathways", points: pathway.points.map(([xIn, yIn]) => ({ xIn, yIn })) })),
    shapes,
  }) as never;

describe("a pathway under a room name", () => {
  const [ink] = textInkBoxes(name.geom as never, true);

  it("breaks at the letters and goes on past them", () => {
    const y = (ink!.y0 + ink!.y1) / 2;
    const [drawing] = pathwayScene(sheetWith([{ kind: "conduit", points: [[1, y], [9, y]] }]));
    expect(drawing!.strokes).toHaveLength(2);
    expect(drawing!.strokes[0]!.points.at(-1)!.xIn).toBeCloseTo(ink!.x0, 6);
    expect(drawing!.strokes[1]!.points[0]!.xIn).toBeCloseTo(ink!.x1, 6);
  });

  it("runs whole through the box's empty margin", () => {
    // The box is 3 in wide; the letters stand in its middle.
    expect(ink!.x0).toBeGreaterThan(4.5);
    const [drawing] = pathwayScene(sheetWith([{ kind: "conduit", points: [[4.2, 1], [4.2, 9]] }]));
    expect(drawing!.strokes).toHaveLength(1);
  });
});

describe("home runs that end on one point", () => {
  it("end on one dot, with no arrowheads piled up", () => {
    const scene = pathwayScene(sheetWith([{ kind: "homeRun", points: [[1, 2], [5, 2]] }, { kind: "homeRun", points: [[5, 8], [5, 2]] }, { kind: "homeRun", points: [[9, 2], [5, 2]] }], []));
    const fills = scene.flatMap((drawing) => drawing.fills);
    expect(fills).toHaveLength(1);
    expect(fills[0]!.length).toBe(16);
    for (const drawing of scene) expect(drawing.strokes[0]!.points.at(-1)).toEqual({ xIn: 5, yIn: 2 });
  });

  it("keep their arrowheads when they end apart, or come in along one line", () => {
    const apart = pathwayScene(sheetWith([{ kind: "homeRun", points: [[1, 2], [5, 2]] }, { kind: "homeRun", points: [[5, 8], [5, 3]] }], []));
    expect(apart.flatMap((drawing) => drawing.fills.map((fill) => fill.length))).toEqual([3, 3]);
    const twice = pathwayScene(sheetWith([{ kind: "homeRun", points: [[1, 2], [5, 2]] }, { kind: "homeRun", points: [[2, 2], [5, 2]] }], []));
    expect(twice.flatMap((drawing) => drawing.fills.map((fill) => fill.length))).toEqual([3, 3]);
  });
});

describe("a closet label's leader", () => {
  const act = (document: PlotDocument, ...actions: PlotAction[]): PlotDocument => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
  const start = () => act(newProjectDocument({ name: "St Leos" }), { type: "addCloset", closet: { buildingFloor: 1, name: "MDF", room: "2nd Floor IDF" } } as PlotAction);
  const mdf = (doc: PlotDocument) => closetsOf(doc)[0]!;
  const tagOf = (doc: PlotDocument) => allSheets(doc).find((sheet) => sheet.id === "B1")!.shapes.find((shape) => shape.id === mdf(doc).spot!.shapeId)!;
  const spot = (doc: PlotDocument, more: object = {}) => act(doc, { type: "placeClosetSpot", closetId: mdf(doc).id, sheetId: "B1", at: { xIn: 5.4, yIn: 8.9 }, label: { xIn: 12, yIn: 3 }, ...more } as PlotAction);
  const geomOf = (doc: PlotDocument) => tagOf(doc).geom as { tip: { xIn: number; yIn: number }; origin: { xIn: number; yIn: number }; widthIn: number; heightIn: number; knee?: { xIn: number; yIn: number } };

  it("bends once to keep off a room name in its way", () => {
    const straight = geomOf(spot(start()));
    expect(straight.knee).toBeUndefined();
    // "STAIR" typed on the straight line from the words to the spot.
    const mid = { xIn: (straight.tip.xIn + straight.origin.xIn) / 2, yIn: (straight.tip.yIn + straight.origin.yIn + straight.heightIn) / 2 };
    const named = act(start(), { type: "drawText", sheetId: "B1", origin: { xIn: mid.xIn - 0.4, yIn: mid.yIn - 0.2 }, widthIn: 1.2, heightIn: 0.4, text: "STAIR", background: "none" } as PlotAction);
    expect(geomOf(spot(named)).knee).toBeDefined();
  });

  it("refuses a bend point that would leave it straight", () => {
    const straight = geomOf(spot(start()));
    const from = { xIn: straight.origin.xIn, yIn: straight.origin.yIn + straight.heightIn };
    const on = { xIn: (straight.tip.xIn + from.xIn) / 2, yIn: (straight.tip.yIn + from.yIn) / 2 };
    expect(() => spot(start(), { knee: on })).toThrow(/leaves the leader straight/);
    expect(geomOf(spot(start(), { knee: { xIn: 8, yIn: 6 } })).knee).toEqual({ xIn: 8, yIn: 6 });
  });

  it("keeps the tag's Shape id when the tag is drawn again", () => {
    const first = spot(start());
    const id = mdf(first).spot!.shapeId;
    const again = act(first, { type: "placeClosetSpot", closetId: mdf(first).id, sheetId: "B1", label: { xIn: 3, yIn: 13 } } as PlotAction);
    expect(mdf(again).spot!.shapeId).toBe(id);
    expect(allSheets(again).find((sheet) => sheet.id === "B1")!.shapes.filter((shape) => shape.id === id)).toHaveLength(1);
    const plain = act(again, { type: "placeClosetSpot", closetId: mdf(again).id, sheetId: "B1", at: { xIn: 6, yIn: 9 } } as PlotAction);
    expect(mdf(plain).spot!.shapeId).toBe(id);
  });
});

describe("the words-over-a-Device warning", () => {
  const doc = parsePlot(readFileSync("src/demo/demo-job.json", "utf8"));
  const device = doc.devices.find((one) => one.placement.kind === "placed" && one.placement.sheetId === "B1")!;
  const at = device.placement as { xIn: number; yIn: number; widthIn: number };
  const withText = (xIn: number, yIn: number): PlotDocument => {
    const shape = { id: "words-1", layerId: doc.layers[0]!.id, geom: { kind: "text", origin: { xIn, yIn }, widthIn: 4, heightIn: 0.4, text: "442", sizePt: 12, align: "left" } };
    return { ...doc, sections: doc.sections.map((section) => ({ ...section, sheets: section.sheets.map((sheet) => (sheet.id === "B1" ? { ...sheet, shapes: [...sheet.shapes, shape as never] } : sheet)) })) };
  };
  const found = (job: PlotDocument) => setWarnings(job).filter((warning) => warning.kind === "devicesUnderText");

  it("counts the letters, not the box's empty margin", () => {
    // The symbol's middle is in the box, far right of the three digits at its left end.
    expect(found(withText(at.xIn - 3.5, at.yIn - 0.2))).toEqual([]);
    // The digits themselves on the symbol.
    expect(found(withText(at.xIn - 0.15, at.yIn - 0.2))).toHaveLength(1);
  });
});

describe("a match line's printed words", () => {
  it("slide along the line off a typed room number, as off a Device", () => {
    const a = { xIn: 10, yIn: 2 };
    const b = { xIn: 10, yIn: 12 };
    const text = "MATCH LINE - SEE B02";
    const middle = printedMatchLabel(a, b, 0.02, text)!;
    const box = matchLabelBox(middle);
    const room = textInkBoxes({ kind: "text", origin: { xIn: box.left - 0.1, yIn: 6.8 }, widthIn: 1, heightIn: 0.4, text: "442", sizePt: 12 } as never, true).map((ink) => ({ left: ink.x0, top: ink.y0, right: ink.x1, bottom: ink.y1 }));
    expect(room).toHaveLength(1);
    const moved = printedMatchLabel(a, b, 0.02, text, [...deviceBlocks([], "B1"), ...room])!;
    const clear = matchLabelBox(moved);
    expect(clear.left < room[0]!.right && clear.right > room[0]!.left && clear.top < room[0]!.bottom && clear.bottom > room[0]!.top).toBe(false);
    expect(moved.at).not.toEqual(middle.at);
  });
});
