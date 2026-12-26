// Mt Holly (KAL-699 gap 5): doors home to a closet whose own panels have room, and the riser sends no door cable on
// through another closet when the door only spilled for want of ports.
import { describe, expect, it } from "vitest";
import type { PlotAction, PlotDocument } from "../src/document/index.ts";
import { deviceHome } from "../src/document/closet-homes.ts";
import { homeClosetOf } from "../src/document/links/closets.ts";
import { assignDoors, type JobDoor, type JobPanel } from "../src/document/panel-layout/doors.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { buildRiserModel, type RiserHost } from "../src/document/riser/riser-model.ts";
import { act, schoolJob, withClosets } from "./riser-helpers.ts";

describe("assignDoors when a closet runs out of ports", () => {
  const at = (id: string, xIn: number) => ({ id, name: id, buildingFloor: 1, placement: { kind: "placed", sheetId: "s", xIn, yIn: 0 } });
  const panel = (tag: string, xIn: number): JobPanel => ({ device: at(tag, xIn), tag, model: "AC42", family: "verkada", room: "" }) as never;
  const door = (name: string, xIn: number): JobDoor => ({ id: name, name, floor: 1, lead: at(name, xIn), members: [], panelText: "", wiring: { cables: [], parts: [{ kind: "reader", productId: "ad34" }] } }) as never;
  const west = panel("ACP-1-01", 0), east = panel("ACP-1-02", 100);
  const closetOf = (device: { id: string }) => (device.id === "ACP-1-01" ? "west" : device.id === "ACP-1-02" ? "east" : null);

  it("spills the door about as near to the next closet, not the last one listed", () => {
    // D-1 sits nearly halfway; D-2 to D-5 crowd the west closet. In list order D-1 took a west port and D-5 crossed the building.
    const doors = [door("D-1", 45), door("D-2", -1), door("D-3", -2), door("D-4", -3), door("D-5", -4)];
    const out = assignDoors(doors, [west, east], () => "", [], closetOf);
    expect(doors.map((d) => out.get(d.id)?.tag)).toEqual(["ACP-1-02", "ACP-1-01", "ACP-1-01", "ACP-1-01", "ACP-1-01"]);
  });

  it("keeps list order while every closet has room", () => {
    const doors = [door("D-1", 45), door("D-2", -1), door("D-3", 70)];
    const out = assignDoors(doors, [west, east], () => "", [], closetOf);
    expect(doors.map((d) => out.get(d.id)?.tag)).toEqual(["ACP-1-01", "ACP-1-01", "ACP-1-02"]);
  });
});

/** Five doors by the first closet's AC42 (four ports), a second AC42 homed to the other closet across the plan. */
function crowded(): PlotDocument {
  let doc = withClosets(schoolJob(1, { cameras: 0, doors: 5 }), [{ id: "loc-1", name: "Trove Location 1", floor: 1 }, { id: "loc-2", name: "Trove Location 2", floor: 1 }]);
  const sheetId = doc.devices[0]!.placement.kind === "placed" ? doc.devices[0]!.placement.sheetId : "";
  doc = act(doc, { type: "dropDevice", sheetId, blockId: "block-acp", xIn: 3, yIn: 7 } as PlotAction);
  doc = act(doc, { type: "dropDevice", sheetId, blockId: "block-acp", xIn: 30, yIn: 7 } as PlotAction);
  const acps = doc.devices.filter((d) => d.blockId === "block-acp");
  doc = act(doc, { type: "setDevicesField", deviceIds: acps.map((d) => d.id), field: "model", value: "AC42" } as PlotAction);
  // Both take doors from any closet, as every ACP did before KAL-1008: a full one spills to the next closet's.
  for (const acp of acps) doc = act(doc, { type: "setPanelDoors", deviceId: acp.id, from: "any" });
  doc = act(doc, { type: "setHomeCloset", deviceIds: [acps[0]!.id], closetId: "loc-1" } as PlotAction);
  return act(doc, { type: "setHomeCloset", deviceIds: [acps[1]!.id], closetId: "loc-2" } as PlotAction);
}

describe("a door that spills to another closet's panel runs to that closet", () => {
  const doc = crowded();
  const doors = doc.devices.filter((d) => d.blockId === "block-d");
  const spilled = () => {
    const job = panelJob(doc as never);
    return doors.filter((d) => job.builds.find((b) => b.landings.some((l) => l.door.members.some((m) => m.id === d.id)))?.panel.device.name !== "ACP-1-01");
  };

  it("lands four doors on the first closet's AC42 and one on the other's", () => {
    expect(spilled()).toHaveLength(1);
  });

  it("homes the spilled door to the closet its panel hangs in, in the riser and the links alike", () => {
    const door = spilled()[0]!;
    expect(deviceHome(doc as never, door)?.closet.id).toBe("loc-2");
    expect(homeClosetOf(doc as never, door)?.closet.id).toBe("loc-2");
    for (const other of doors.filter((d) => d.id !== door.id)) expect(deviceHome(doc as never, other)?.closet.id).toBe("loc-1");
  });

  it("draws no door cable on from the first closet to the second", () => {
    const model = buildRiserModel(doc as unknown as RiserHost);
    expect(model.closets.flatMap((info) => info.onward ?? [])).toEqual([]);
  });

  it("keeps a door he sent by hand where he sent it", () => {
    const door = spilled()[0]!;
    const sent = act(doc, { type: "setHomeCloset", deviceIds: [door.id], closetId: "loc-1" } as PlotAction);
    expect(deviceHome(sent as never, sent.devices.find((d) => d.id === door.id)!)?.reason).toBe("override");
    expect(deviceHome(sent as never, sent.devices.find((d) => d.id === door.id)!)?.closet.id).toBe("loc-1");
  });
});
