// Quick Select on Device facts: Status, Category, Typical, Closet, Floor, Location, Mount height (KAL-749).
import { describe, expect, it } from "vitest";
import { NO_HOME_CLOSET } from "../src/document/device.ts";
import { deviceFacts, factMatches, factValues, filterDevices } from "../src/document/device-filter.ts";
import type { PlotDocument } from "../src/document/model.ts";
import { act, schoolJob, withClosets } from "./riser-helpers.ts";

const job = (): PlotDocument => {
  let doc = withClosets(schoolJob(2, { cameras: 2, doors: 1 }), [{ id: "mdf", name: "MDF", floor: 1 }, { id: "idf2", name: "IDF-2", floor: 2 }]);
  const ids = (tags: readonly string[]) => doc.devices.filter((d) => tags.includes(d.name)).map((d) => d.id);
  const cams = doc.devices.filter((d) => d.blockId === "block-c").map((d) => d.name);
  doc = act(doc, { type: "setDeviceStatus", deviceIds: ids([cams[0]!]), status: "existing" });
  doc = act(doc, { type: "setDevicesField", deviceIds: ids(cams.slice(0, 2)), field: "location", value: "Gym" });
  doc = act(doc, { type: "setDevicesField", deviceIds: ids([cams[1]!]), field: "mountHeight", value: "10'" });
  doc = act(doc, { type: "setHomeCloset", deviceIds: ids([cams[2]!]), closetId: NO_HOME_CLOSET });
  return doc;
};

describe("Device facts", () => {
  const doc = job();
  const cams = doc.devices.filter((d) => d.blockId === "block-c");
  const doors = doc.devices.filter((d) => d.blockId === "block-d");

  it("reads each fact as the desk shows it", () => {
    const first = deviceFacts(doc, cams[0]!);
    expect(first.status).toBe("Existing to remain");
    expect(first.location).toBe("Gym");
    expect(first.typical).not.toBe("");
    expect(first.category).not.toBe("");
    expect(first.floor).toBe("1");
    expect(first.closet).toBe("MDF");
    expect(deviceFacts(doc, cams[1]!).mountHeight).toBe("10'");
    expect(deviceFacts(doc, cams[2]!).closet).toBe("");
    expect(deviceFacts(doc, cams[3]!).closet).toBe("IDF-2");
  });

  it("filters by equals, not equal to and is empty", () => {
    expect(filterDevices(doc, doc.devices, "status", "eq", "Existing to remain").map((d) => d.id)).toEqual([cams[0]!.id]);
    expect(filterDevices(doc, doc.devices, "status", "ne", "Existing to remain")).toHaveLength(doc.devices.length - 1);
    expect(filterDevices(doc, doc.devices, "location", "eq", "Gym").map((d) => d.id)).toEqual([cams[0]!.id, cams[1]!.id]);
    expect(filterDevices(doc, doc.devices, "closet", "empty").map((d) => d.id)).toEqual([cams[2]!.id]);
    expect(filterDevices(doc, doc.devices, "mountHeight", "filled").map((d) => d.id)).toEqual([cams[1]!.id]);
    expect(filterDevices(doc, doc.devices, "floor", "eq", "2")).toHaveLength(3);
    const typical = deviceFacts(doc, doors[0]!).typical;
    expect(filterDevices(doc, doc.devices, "typical", "eq", typical).map((d) => d.id)).toEqual(doors.map((d) => d.id));
  });

  it("offers only the values the job holds, statuses in their own order", () => {
    const facts = doc.devices.map((d) => deviceFacts(doc, d));
    expect(factValues(facts, "status")).toEqual(["New", "Existing to remain"]);
    expect(factValues(facts, "closet")).toEqual(["IDF-2", "MDF"]);
    expect(factValues(facts, "location")).toEqual(["Gym"]);
    expect(factValues(facts, "floor")).toEqual(["1", "2"]);
  });

  it("counts an empty fact as not equal to a value", () => {
    expect(factMatches("", "ne", "Gym")).toBe(true);
    expect(factMatches("", "eq", "")).toBe(true);
    expect(factMatches("Gym", "empty", "")).toBe(false);
  });
});
