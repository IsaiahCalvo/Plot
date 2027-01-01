import { describe, expect, it } from "vitest";
import { applyAction, createProject, type PlotDocument } from "../src/document/model.ts";
import { addAreaAction, areaFieldAction, areaLabel, editAreaAction, newAreaFloor, removeAreaAction } from "../src/document/floor-area-edit.ts";
import { floorAreasOf } from "../src/document/floor-areas.ts";
import { applyWithHistory, createHistory, historyLabel } from "../src/document/history.ts";
import { allSheets } from "../src/document/sheet.ts";
import { renderFloorAreaLayerHtml, pickFloorArea } from "../src/sheet/floor-area-layer.ts";

/**
 * KAL-719: floor areas from the desk. Each press (draw, a field, a move or resize, remove) is one step with the
 * Sheet's whole list of areas, so it is one undo step and the Devices in the area follow it.
 */

const act = (doc: PlotDocument, action: Parameters<typeof applyAction>[0]["action"] | null): PlotDocument => {
  expect(action).not.toBeNull();
  return applyAction({ document: doc, action: action! });
};
/** A field's step, when the field gave one. */
const stepOf = (made: ReturnType<typeof areaFieldAction>) => {
  if (!made || typeof made === "string") throw new Error(`no step: ${made}`);
  return made;
};
const b1 = (doc: PlotDocument) => allSheets(doc).find((sheet) => sheet.id === "B1")!;

function plan(): PlotDocument {
  let doc = createProject({ name: "Bellmawr" });
  doc = applyAction({ document: doc, action: { type: "createSheet", section: "B", buildingFloor: 1 } });
  return doc;
}

describe("drawing a floor area on the desk", () => {
  it("starts on the Page's floor, then the next floor up no area shows", () => {
    let doc = plan();
    expect(newAreaFloor(b1(doc))).toBe(1);
    doc = act(doc, addAreaAction(b1(doc), { xIn: 0.5, yIn: 0.5, widthIn: 4, heightIn: 3 }, "a1"));
    doc = act(doc, addAreaAction(b1(doc), { xIn: 5, yIn: 0.5, widthIn: 4, heightIn: 3 }, "a2"));
    doc = act(doc, addAreaAction(b1(doc), { xIn: 10, yIn: 0.5, widthIn: 4, heightIn: 3 }, "a3"));
    expect(floorAreasOf(b1(doc)).map((area) => area.buildingFloor)).toEqual([1, 2, 3]);
  });

  it("adds nothing for a box too small to mean a floor plan, or on a Page that is not a plan", () => {
    const doc = plan();
    expect(addAreaAction(b1(doc), { xIn: 1, yIn: 1, widthIn: 0.1, heightIn: 3 }, "x")).toBeNull();
    const cover = allSheets(doc).find((sheet) => sheet.kind !== "plan");
    if (cover) expect(addAreaAction(cover, { xIn: 1, yIn: 1, widthIn: 4, heightIn: 3 }, "x")).toBeNull();
  });

  it("gives a Device inside the area its floor, and the Page's floor back when the area goes", () => {
    let doc = plan();
    doc = act(doc, addAreaAction(b1(doc), { xIn: 0, yIn: 0, widthIn: 5, heightIn: 5 }, "a1"));
    const floor = stepOf(areaFieldAction(b1(doc), "a1", "area-floor", "P1"));
    expect(floor.done).toBe("The area is on Level P1. Its Devices follow");
    doc = act(doc, floor.action);
    doc = applyAction({ document: doc, action: { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 2, yIn: 2 } });
    expect(doc.devices[0]!.buildingFloor).toBe(-1);
    // Moved out of the area by dragging the area away: the Device takes the Page's floor.
    doc = act(doc, editAreaAction(b1(doc), "a1", { xIn: 8, yIn: 8 }));
    expect(doc.devices[0]!.buildingFloor).toBe(1);
    doc = act(doc, editAreaAction(b1(doc), "a1", { xIn: 0, yIn: 0 }));
    expect(doc.devices[0]!.buildingFloor).toBe(-1);
    doc = act(doc, removeAreaAction(b1(doc), "a1"));
    expect(floorAreasOf(b1(doc))).toEqual([]);
    expect(doc.devices[0]!.buildingFloor).toBe(1);
  });
});

describe("an area's fields and edits", () => {
  it("refuses a floor it cannot read, and says nothing for no change", () => {
    let doc = plan();
    doc = act(doc, addAreaAction(b1(doc), { xIn: 0, yIn: 0, widthIn: 5, heightIn: 5 }, "a1"));
    expect(typeof areaFieldAction(b1(doc), "a1", "area-floor", "")).toBe("string");
    expect(typeof areaFieldAction(b1(doc), "a1", "area-floor", "floor nine")).toBe("string");
    expect(areaFieldAction(b1(doc), "a1", "area-floor", "1")).toBeNull();
    expect(areaFieldAction(b1(doc), "gone", "area-floor", "2")).toBe("This floor area is gone. Draw it again.");
  });

  it("sets and clears the Building and the name, trimmed", () => {
    let doc = plan();
    doc = act(doc, addAreaAction(b1(doc), { xIn: 0, yIn: 0, widthIn: 5, heightIn: 5 }, "a1"));
    const named = stepOf(areaFieldAction(b1(doc), "a1", "area-building", "  Burke   School "));
    expect(named.done).toBe("The area is in Burke School. Its Devices follow");
    doc = act(doc, named.action);
    doc = act(doc, stepOf(areaFieldAction(b1(doc), "a1", "area-name", "Basement Floor Plan")).action);
    expect(floorAreasOf(b1(doc))[0]).toMatchObject({ building: "Burke School", name: "Basement Floor Plan" });
    expect(areaLabel(floorAreasOf(b1(doc))[0]!)).toBe("Basement Floor Plan (Floor 1, Burke School)");
    doc = act(doc, stepOf(areaFieldAction(b1(doc), "a1", "area-building", "")).action);
    expect(floorAreasOf(b1(doc))[0]!.building).toBeUndefined();
  });

  it("keeps an area at least a quarter inch across, and leaves a view's area where its view puts it", () => {
    let doc = plan();
    doc = act(doc, addAreaAction(b1(doc), { xIn: 0, yIn: 0, widthIn: 5, heightIn: 5 }, "a1"));
    expect(editAreaAction(b1(doc), "a1", { widthIn: 0.1 })).toBeNull();
    expect(editAreaAction(b1(doc), "a1", { xIn: 0 })).toBeNull();
    const withView = { ...b1(doc), floorAreas: [{ ...floorAreasOf(b1(doc))[0]!, viewId: "v1" }] };
    expect(editAreaAction(withView, "a1", { xIn: 3 })).toBeNull();
  });

  it("is one undo step per press, named for floor areas", () => {
    const history = createHistory();
    let doc = plan();
    history.reset(doc);
    const add = addAreaAction(b1(doc), { xIn: 0, yIn: 0, widthIn: 5, heightIn: 5 }, "a1")!;
    expect(historyLabel(add)).toBe("Change floor areas");
    doc = applyWithHistory({ history, document: doc, action: add, label: historyLabel(add)! });
    const move = editAreaAction(b1(doc), "a1", { xIn: 2, yIn: 1 })!;
    doc = applyWithHistory({ history, document: doc, action: move, label: historyLabel(move)! });
    expect(floorAreasOf(b1(doc))[0]).toMatchObject({ xIn: 2, yIn: 1 });
    const back = history.undo()!;
    expect(floorAreasOf(b1(back.document))[0]).toMatchObject({ xIn: 0, yIn: 0 });
    expect(floorAreasOf(b1(history.undo()!.document))).toEqual([]);
    expect(floorAreasOf(b1(history.redo()!.document))).toHaveLength(1);
  });
});

describe("the desk layer", () => {
  it("draws each area with its floor's tag, and grabbers only on the picked one", () => {
    let doc = plan();
    doc = act(doc, addAreaAction(b1(doc), { xIn: 1, yIn: 1, widthIn: 5, heightIn: 4 }, "a1"));
    doc = act(doc, addAreaAction(b1(doc), { xIn: 7, yIn: 1, widthIn: 5, heightIn: 4 }, "a2"));
    pickFloorArea(null);
    let html = renderFloorAreaLayerHtml({ sheet: b1(doc), pxPerIn: 96 });
    expect(html).toContain('data-floor-area="a1"');
    expect(html).toContain(">Floor 1<");
    expect(html).toContain(">Floor 2<");
    expect(html).toContain("left:96px;top:96px;width:480px;height:384px");
    expect(html).not.toContain("data-floor-area-resize");
    pickFloorArea("a2");
    html = renderFloorAreaLayerHtml({ sheet: b1(doc), pxPerIn: 96 });
    expect(html.match(/data-floor-area-resize="/g)?.length).toBe(8);
    expect(html).toContain('data-floor-area-id="a2"');
    pickFloorArea(null);
    expect(renderFloorAreaLayerHtml({ sheet: b1(plan()), pxPerIn: 96 })).toBe("");
  });
});
