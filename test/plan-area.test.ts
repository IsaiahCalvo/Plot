import { describe, expect, it } from "vitest";
import { applyAction, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { findSheet, type Sheet } from "../src/document/sheet.ts";
import type { Shape } from "../src/document/shapes.ts";
import { areaAt, areaFiltersKind, areaOfFloorArea, boxOutline, devicesInArea, insideOutline, rowDeviceIds, rowsInArea, type PlanArea } from "../src/document/plan-area.ts";
import { areaBomTable } from "../src/document/area-bom.ts";
import { bomSchedule } from "../src/document/set-schedules/bom.ts";

const act = (document: PlotDocument, action: PlotAction): PlotDocument => applyAction({ document, action });
const drop = (blockId: string, xIn: number, yIn: number): PlotAction => ({ type: "dropDevice", sheetId: "B1", blockId, xIn, yIn }) as PlotAction;

/** Three cameras west (x 3 to 5) and two east (x 20, 22), plus a door west. */
function job(): PlotDocument {
  let doc = newProjectDocument({ name: "Area" });
  for (const [x, y] of [[3, 4], [4, 6], [5, 8], [20, 4], [22, 6]] as const) doc = act(doc, drop("block-vk-cd43", x, y));
  return act(doc, drop("block-cr", 4, 10));
}

const ids = (doc: PlotDocument, test: (x: number) => boolean) =>
  doc.devices.filter((d) => d.placement.kind === "placed" && test(d.placement.xIn)).map((d) => d.id);

describe("point in an outline", () => {
  const L = [{ xIn: 0, yIn: 0 }, { xIn: 4, yIn: 0 }, { xIn: 4, yIn: 2 }, { xIn: 2, yIn: 2 }, { xIn: 2, yIn: 4 }, { xIn: 0, yIn: 4 }];
  it("reads an L-shaped outline: inside both legs, outside the notch", () => {
    expect(insideOutline({ xIn: 3, yIn: 1 }, L)).toBe(true);
    expect(insideOutline({ xIn: 1, yIn: 3 }, L)).toBe(true);
    expect(insideOutline({ xIn: 3, yIn: 3 }, L)).toBe(false);
    expect(insideOutline({ xIn: -1, yIn: 1 }, L)).toBe(false);
  });
});

describe("the Devices inside an area", () => {
  it("takes each Device by its spot, on the area's Sheet only", () => {
    const doc = job();
    const west: PlanArea = { sheetId: "B1", points: boxOutline({ xIn: 2, yIn: 2, widthIn: 6, heightIn: 10 }), label: "the box you drew" };
    expect([...devicesInArea(doc.devices, west)].sort()).toEqual(ids(doc, (x) => x < 10).sort());
    expect(devicesInArea(doc.devices, { ...west, sheetId: "B2" }).size).toBe(0);
    expect(devicesInArea(doc.devices, { ...west, points: west.points.slice(0, 2) }).size).toBe(0);
  });

  it("picks the top closed Shape under a click, a room by its name, else the smallest floor area", () => {
    const doc = act(job(), { type: "drawRectangle", sheetId: "B1", a: { xIn: 19, yIn: 3 }, b: { xIn: 23, yIn: 7 } } as PlotAction);
    const sheet = findSheet(doc, "B1")!;
    const room: Shape = { ...sheet.shapes[0]!, id: "room", geom: { kind: "zone", points: boxOutline({ xIn: 2.5, yIn: 3, widthIn: 2, heightIn: 4 }), name: "Lobby", number: "101" } };
    const withAreas: Sheet = {
      ...sheet,
      shapes: [...sheet.shapes, room],
      floorAreas: [
        { id: "a1", xIn: 1, yIn: 1, widthIn: 12, heightIn: 12, buildingFloor: 1, name: "West Wing" },
        { id: "a2", xIn: 1, yIn: 9, widthIn: 6, heightIn: 3, buildingFloor: 2 },
      ],
    };
    expect(areaAt(withAreas, { xIn: 21, yIn: 5 })?.label).toBe("the shape");
    expect(areaAt(withAreas, { xIn: 3, yIn: 4 })?.label).toBe("Lobby 101");
    expect(areaAt(withAreas, { xIn: 9, yIn: 4 })?.label).toBe("West Wing");
    expect(areaAt(withAreas, { xIn: 4, yIn: 10 })?.label).toBe("Floor 2");
    expect(areaAt(withAreas, { xIn: 15, yIn: 15 })).toBeNull();
    const east = areaAt(withAreas, { xIn: 21, yIn: 5 })!;
    expect([...devicesInArea(doc.devices, east)].sort()).toEqual(ids(doc, (x) => x > 10).sort());
    expect(areaOfFloorArea(withAreas, withAreas.floorAreas![0]!)?.points).toHaveLength(4);
  });
});

describe("the rows an area keeps", () => {
  it("keeps a Device schedule's rows by their Device, a second row too", () => {
    const view = { ids: ["d1", "d2", "d2#2", "d3"] };
    expect([...rowsInArea(view, new Set(["d2", "d3"]))]).toEqual(["d2", "d2#2", "d3"]);
  });

  it("keeps a model schedule's row when any Device it reads is inside, and drops a row that reads none", () => {
    const view = {
      ids: ["r1", "r2", "panel-row", "#total"],
      targets: new Map([["r1", { deviceIds: ["d1", "d9"] }], ["r2", { deviceIds: ["d2"] }]]),
      picks: new Map([["r1", "d1"], ["r2", "d2"], ["panel-row", "p1"]]),
    };
    expect(rowDeviceIds(view, "#total")).toEqual([]);
    expect([...rowsInArea(view, new Set(["d9", "p1"]))]).toEqual(["r1", "panel-row"]);
  });

  it("filters every Device table, and no table whose rows read no Device", () => {
    for (const kind of ["camera", "door", "patching", "cable", "access", "bom", "enclosure"]) expect(areaFiltersKind(kind)).toBe(true);
    for (const kind of ["custom:t1", "labor", "cableTypes"]) expect(areaFiltersKind(kind)).toBe(false);
  });
});

describe("the BOM for an area", () => {
  it("counts only the Devices inside, and leaves the job-wide groups out", () => {
    const doc = job();
    const west = new Set(ids(doc, (x) => x < 10));
    const whole = bomSchedule(doc);
    const area = areaBomTable(doc, west);
    expect(Number(whole.total?.[5])).toBe(6);
    expect(area.blocks).toBe(4);
    expect(area.total?.[5]).toBe("4");
    const groups = new Set(area.rows.map((row) => row.group));
    expect(groups.has("Head End")).toBe(false);
    expect(groups.has("Other Items")).toBe(false);
    expect(area.rows.every((row) => row.refs.length > 0 && row.refs.every((id) => west.has(id)))).toBe(true);
    const cameras = area.rows.find((row) => row.group === "Blocks" && row.cells[0] && row.refs.length === 3);
    expect(cameras?.cells[5]).toBe("3");
  });

  it("is empty for an area with no Devices", () => {
    expect(areaBomTable(job(), new Set()).rows).toEqual([]);
  });
});
