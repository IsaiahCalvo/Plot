import { describe, expect, it } from "vitest";
import { applyAction, parsePlot, serializePlot, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { closetSpotsOf, closetsOf, closetTagPoint } from "../src/document/links/types.ts";
import { allSheets } from "../src/document/sheet.ts";
import { historyLabel, nameTheStep } from "../src/document/history.ts";
import { closetPointOn } from "../src/document/set-schedules/route-estimate.ts";

// Look pass 11 (Davion B01, Kent Place B03): a closet's tag is its words and the point cables measure to.
// With a Device on the closet's true spot the words printed through the symbol, and moving the tag moved
// every length (Davion 18,568 to 19,378 ft). The words may now stand apart, on a leader to the spot.
const act = (document: PlotDocument, ...actions: PlotAction[]): PlotDocument => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);

describe("a closet's words apart from its spot", () => {
  const start = () => act(newProjectDocument({ name: "Davion" }), { type: "addCloset", closet: { buildingFloor: 1, name: "IDF", room: "Electric Room 144" } } as PlotAction);
  const idf = (doc: PlotDocument) => closetsOf(doc)[0]!;
  const b1 = (doc: PlotDocument) => allSheets(doc).find((sheet) => sheet.id === "B1")!;
  const tagOf = (doc: PlotDocument) => b1(doc).shapes.find((shape) => shape.id === idf(doc).spot!.shapeId)!;

  it("keeps the point cables measure to when only the words move", () => {
    let doc = start();
    doc = act(doc, { type: "placeClosetSpot", closetId: idf(doc).id, sheetId: "B1", at: { xIn: 6, yIn: 9 } } as PlotAction);
    const point = closetPointOn(doc as never, idf(doc), b1(doc))!;
    doc = act(doc, { type: "placeClosetSpot", closetId: idf(doc).id, sheetId: "B1", label: { xIn: 12, yIn: 3 } } as PlotAction);
    const tag = tagOf(doc);
    expect(tag.geom.kind).toBe("callout");
    if (tag.geom.kind !== "callout") return;
    expect(tag.geom.origin).toEqual({ xIn: 12, yIn: 3 });
    expect(tag.geom.text).toBe("IDF (Electric Room 144)");
    // Bold, as the plain tag (the border is the default).
    expect(tag.geom.weight).toBeUndefined();
    const after = closetPointOn(doc as never, idf(doc), b1(doc))!;
    expect(after.xIn).toBeCloseTo(point.xIn, 6);
    expect(after.yIn).toBeCloseTo(point.yIn, 6);
    expect(closetTagPoint(tag)).toEqual(tag.geom.tip);
    expect(closetSpotsOf(idf(doc))).toHaveLength(1);
    // The words moved again: the spot still holds. Saved and opened, too.
    doc = act(doc, { type: "placeClosetSpot", closetId: idf(doc).id, sheetId: "B1", label: { xIn: 2, yIn: 14 } } as PlotAction);
    doc = parsePlot(serializePlot(doc));
    const again = closetPointOn(doc as never, idf(doc), b1(doc))!;
    expect(again.xIn).toBeCloseTo(point.xIn, 6);
    expect(again.yIn).toBeCloseTo(point.yIn, 6);
    expect(b1(doc).shapes.filter((shape) => shape.geom.kind === "callout")).toHaveLength(1);
  });

  it("follows the closet's name, and a plain spot puts the words back on the point", () => {
    let doc = start();
    const id = idf(doc).id;
    doc = act(doc, { type: "placeClosetSpot", closetId: id, sheetId: "B1", at: { xIn: 6, yIn: 9 }, label: { xIn: 12, yIn: 3 } } as PlotAction);
    doc = act(doc, { type: "editCloset", closetId: id, patch: { room: "144" } } as PlotAction);
    const tag = tagOf(doc);
    expect(tag.geom.kind === "callout" && tag.geom.text).toBe("IDF (144)");
    expect(idf(doc).spot).toBeDefined();
    doc = act(doc, { type: "placeClosetSpot", closetId: id, sheetId: "B1", at: { xIn: 6, yIn: 9 } } as PlotAction);
    expect(tagOf(doc).geom.kind).toBe("text");
    expect(b1(doc).shapes.some((shape) => shape.geom.kind === "callout")).toBe(false);
  });

  it("leaves the tip on the spot when the words are dragged, and moves a plain tag whole", () => {
    let doc = start();
    const id = idf(doc).id;
    doc = act(doc, { type: "placeClosetSpot", closetId: id, sheetId: "B1", at: { xIn: 6, yIn: 9 }, label: { xIn: 12, yIn: 3 } } as PlotAction);
    const before = tagOf(doc);
    const point = closetPointOn(doc as never, idf(doc), b1(doc))!;
    doc = act(doc, { type: "moveShapes", sheetId: "B1", shapeIds: [before.id], dxIn: 2, dyIn: 1.5 } as PlotAction);
    const after = tagOf(doc);
    if (before.geom.kind !== "callout" || after.geom.kind !== "callout") throw new Error("not a callout");
    expect(after.geom.origin).toEqual({ xIn: 14, yIn: 4.5 });
    expect(after.geom.tip).toEqual(before.geom.tip);
    const held = closetPointOn(doc as never, idf(doc), b1(doc))!;
    expect(held.xIn).toBeCloseTo(point.xIn, 6);
    expect(held.yIn).toBeCloseTo(point.yIn, 6);
    // A plain tag is its own spot: a drag moves the point cables measure to.
    doc = act(doc, { type: "placeClosetSpot", closetId: id, sheetId: "B1", at: { xIn: 6, yIn: 9 } } as PlotAction);
    doc = act(doc, { type: "moveShapes", sheetId: "B1", shapeIds: [tagOf(doc).id], dxIn: 2, dyIn: 0 } as PlotAction);
    expect(closetPointOn(doc as never, idf(doc), b1(doc))!.xIn).toBeCloseTo(point.xIn + 2, 6);
  });

  it("names the Undo step as the desk's buttons do", () => {
    const named = (before: PlotDocument, action: PlotAction) => nameTheStep(historyLabel(action) ?? "", action, before, act(before, action));
    let doc = start();
    const id = idf(doc).id;
    doc = act(doc, { type: "placeClosetSpot", closetId: id, sheetId: "B1", at: { xIn: 6, yIn: 9 } } as PlotAction);
    const add = { type: "placeClosetSpot", closetId: id, sheetId: "B1", label: { xIn: 12, yIn: 3 } } as PlotAction;
    expect(named(doc, add)).toBe("Add leader");
    doc = act(doc, add);
    expect(named(doc, { type: "placeClosetSpot", closetId: id, sheetId: "B1", label: { xIn: 2, yIn: 14 } } as PlotAction)).toBe("Move IDF on B01");
    expect(named(doc, { type: "placeClosetSpot", closetId: id, sheetId: "B1", at: { xIn: 6, yIn: 9 } } as PlotAction)).toBe("Remove leader");
  });

  it("asks for a spot when the Sheet has no tag yet", () => {
    const doc = start();
    expect(() => act(doc, { type: "placeClosetSpot", closetId: idf(doc).id, sheetId: "B1", label: { xIn: 12, yIn: 3 } } as PlotAction)).toThrow(/tag on this Sheet first/);
  });

  // Hub, Nov 12 (St Leos B06, Avon B03): the leader ran straight through walls and rooms.
  describe("the leader's elbow", () => {
    const wall = (ax: number, ay: number, bx: number, by: number): PlotAction => ({ type: "drawWall", sheetId: "B1", a: { xIn: ax, yIn: ay }, b: { xIn: bx, yIn: by } }) as PlotAction;
    // The closet's room is open to the north; a wall stands between it and the words to the east.
    const room = (doc: PlotDocument) => act(doc, wall(5, 8, 5, 10), wall(5, 10, 9.5, 10), wall(9.5, 10, 9.5, 8), wall(10.5, 4, 10.5, 12));
    const spot = (doc: PlotDocument, more: object = {}) => act(doc, { type: "placeClosetSpot", closetId: idf(doc).id, sheetId: "B1", at: { xIn: 5.4, yIn: 8.9 }, label: { xIn: 12, yIn: 3 }, ...more } as PlotAction);
    const geomOf = (doc: PlotDocument) => {
      const tag = tagOf(doc);
      if (tag.geom.kind !== "callout") throw new Error("not a callout");
      return tag.geom;
    };

    it("stays straight on a plan with no Walls", () => {
      expect(geomOf(spot(start())).knee).toBeUndefined();
    });

    it("bends once where that crosses fewer Walls, and the spot does not move", () => {
      const straight = geomOf(spot(start()));
      const bent = geomOf(spot(room(start())));
      expect(bent.tip).toEqual(straight.tip);
      // Over the top of the long wall is not possible; down the room's open side is: across at the words' height, then down.
      expect(bent.knee!.xIn).toBeCloseTo(bent.tip.xIn, 2);
      expect(bent.knee!.yIn).toBeCloseTo(bent.origin.yIn + bent.heightIn / 2, 2);
    });

    it("takes the bend he gives", () => {
      expect(geomOf(spot(room(start()), { knee: { xIn: 8, yIn: 6 } })).knee).toEqual({ xIn: 8, yIn: 6 });
    });
  });
});
