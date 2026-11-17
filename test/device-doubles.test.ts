// Delete duplicates finds doubled Devices: the same Block on the same spot of one Page (KAL-749).
import { describe, expect, it } from "vitest";
import type { Device } from "../src/document/device.ts";
import { DOUBLE_TOLERANCE_IN, doubledDevices, doubledExtras, filledCount } from "../src/document/device-doubles.ts";
import type { PlotAction, PlotDocument } from "../src/document/model.ts";
import { act, schoolJob } from "./riser-helpers.ts";

const dev = (id: string, blockId: string, xIn: number, yIn: number, more: Partial<Device> = {}, sheetId = "B1"): Device =>
  ({ id, name: id, blockId, placement: { kind: "placed", sheetId, xIn, yIn, widthIn: 0.25, heightIn: 0.25 }, patch: { switch: "", switchPort: "", patchPanelPort: "", vlan: "", ip: "", subnetMask: "", gateway: "", mac: "" }, description: "", ...more }) as Device;

describe("doubled Devices", () => {
  it("finds the same Block on one spot and keeps the first placed", () => {
    const list = [dev("C-1", "cam", 2, 2), dev("C-2", "cam", 5, 5), dev("C-3", "cam", 2.01, 2), dev("C-4", "cam", 5, 5.02)];
    const found = doubledDevices(list, "B1");
    expect(found.map((g) => [g.keep.id, g.extras.map((x) => x.id)])).toEqual([["C-1", ["C-3"]], ["C-2", ["C-4"]]]);
    expect(doubledExtras(found)).toEqual(["C-3", "C-4"]);
  });

  it("keeps the copy with more filled in", () => {
    const list = [dev("C-1", "cam", 2, 2), dev("C-2", "cam", 2, 2, { fields: { location: "Gym", mountHeight: "10'" } })];
    expect(filledCount(list[1]!)).toBe(2);
    const [group] = doubledDevices(list, "B1");
    expect(group!.keep.id).toBe("C-2");
    expect(group!.extras.map((x) => x.id)).toEqual(["C-1"]);
  });

  it("finds three copies of one spot as one group", () => {
    const found = doubledDevices([dev("a", "cam", 1, 1), dev("b", "cam", 1, 1), dev("c", "cam", 1, 1)], "B1");
    expect(found).toHaveLength(1);
    expect(found[0]!.extras.map((x) => x.id)).toEqual(["b", "c"]);
  });

  it("leaves a real stack alone: different Blocks, another Status, another Page, or a spot apart", () => {
    const list = [
      dev("reader", "reader", 3, 3), dev("rex", "rex", 3, 3),
      dev("old", "cam", 6, 6, { status: "remove" }), dev("new", "cam", 6, 6),
      dev("p1", "cam", 8, 8), dev("p2", "cam", 8, 8, {}, "B2"),
      dev("n1", "cam", 9, 9), dev("n2", "cam", 9 + DOUBLE_TOLERANCE_IN * 1.5, 9),
      dev("loose", "cam", 1, 1, { placement: { kind: "unplaced" } }), dev("loose2", "cam", 1, 1, { placement: { kind: "unplaced" } }),
    ];
    expect(doubledDevices(list, "B1")).toEqual([]);
  });

  it("looks only among the pick when one is given", () => {
    const list = [dev("a", "cam", 1, 1), dev("b", "cam", 1, 1), dev("c", "cam", 4, 4), dev("d", "cam", 4, 4)];
    expect(doubledExtras(doubledDevices(list, "B1", new Set(["c", "d"])))).toEqual(["d"]);
  });

  it("finds a plan pasted twice, and one Delete takes the copies off the job", () => {
    let doc: PlotDocument = schoolJob(1, { cameras: 3, doors: 1 });
    const before = doc.devices.length;
    for (const device of [...doc.devices]) {
      const p = device.placement as Extract<Device["placement"], { kind: "placed" }>;
      doc = act(doc, { type: "dropDevice", sheetId: p.sheetId, blockId: device.blockId, xIn: p.xIn, yIn: p.yIn } as PlotAction);
    }
    expect(doc.devices).toHaveLength(before * 2);
    const extras = doubledExtras(doubledDevices(doc.devices, "B1"));
    expect(extras).toHaveLength(before);
    doc = act(doc, { type: "selectItems", sheetId: "B1", items: extras.map((id) => ({ kind: "device" as const, id })) });
    doc = act(doc, { type: "deleteSelection" });
    expect(doc.devices).toHaveLength(before);
    expect(doubledDevices(doc.devices, "B1")).toEqual([]);
  });
});
