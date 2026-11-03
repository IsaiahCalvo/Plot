import { describe, expect, it } from "vitest";
import { deviceHome } from "../src/document/closet-homes.ts";
import { closetPlanOf } from "../src/document/closets.ts";
import { parsePlot, serializePlot } from "../src/document/model.ts";
import { addCables, specItems, tagRange } from "../src/document/riser/riser-words.ts";
import { buildRiserModel } from "../src/document/riser/riser-model.ts";
import { riserItemsForSheet } from "../src/document/riser/riser-sheets.ts";
import { act, riserSheets, schoolJob, withClosets } from "./riser-helpers.ts";

const code = (doc: ReturnType<typeof schoolJob>, id: string) => doc.cableTypes.find((type) => type.id === id)?.code;

describe("riser words", () => {
  it("collapses runs of three into thru and lists the gaps", () => {
    const tags = [1, 2, 3, 4, 8, 10, 11].map((n) => ({ name: `C-1-${String(n).padStart(2, "0")}`, sequence: n }));
    expect(tagRange(tags)).toBe("C-1-01 thru C-1-04, C-1-08, C-1-10, C-1-11");
  });
});

describe("a K-12 school with one MDF and two IDFs", () => {
  const base = withClosets(schoolJob(3, { cameras: 4, doors: 2 }), [
    { id: "mdf", name: "MDF", floor: 1, room: "1-03" },
    { id: "idf2", name: "IDF 2", floor: 2, room: "2-10" },
    { id: "idf3", name: "IDF 3", floor: 3, room: "3-10" },
  ]);

  it("homes each floor to the nearest closet on or below it", () => {
    const homes = base.devices.map((device) => deviceHome(base, device)!.closet.id);
    expect(new Set(homes)).toEqual(new Set(["mdf", "idf2", "idf3"]));
    expect(base.devices.filter((device) => device.buildingFloor === 3).every((device) => deviceHome(base, device)!.closet.id === "idf3")).toBe(true);
  });

  it("puts a riser in Section C and draws one group per kind per floor", () => {
    expect(riserSheets(base).map((sheet) => sheet.id)).toEqual(["C1"]);
    const model = buildRiserModel(base);
    const floor2 = model.groups.filter((group) => group.floor === 2);
    expect(floor2.map((group) => group.label)).toEqual(["To Cameras (Typ. of 4): C-2-01 thru C-2-04", "To Doors (Typ. of 2): D-2-01, D-2-02"]);
    expect(floor2.map((group) => group.side)).toEqual(["left", "right"]);
    expect(floor2[0]!.cableText).toBe("(4) A1");
    expect(floor2[1]!.cableText).toBe("(2) L");
  });

  it("traces every count on the riser back to the Devices' own cables", () => {
    const model = buildRiserModel(base);
    const fromGroups = model.groups.flatMap((group) => group.cables).reduce((sum, item) => sum + item.count, 0);
    const fromDevices = base.devices.flatMap((device) => specItems(device.cable)).reduce((sum, item) => sum + item.count, 0);
    expect(fromGroups).toBe(fromDevices);
    for (const group of model.groups) {
      const devices = base.devices.filter((device) => group.deviceIds.includes(device.id));
      expect(devices.length).toBe(group.deviceIds.length);
      expect(addCables([], devices.flatMap((device) => specItems(device.cable)))).toEqual(group.cables);
    }
    const mdf = model.closets.find((info) => info.closet.id === "mdf")!;
    expect(mdf.bundles.left.map((item) => [code(base, item.cableTypeId), item.count])).toEqual([["A1", 4]]);
  });

  it("gives each IDF a CAT6 uplink to the school's existing switch, not fiber (Isaiah, 2026-10-02)", () => {
    const plan = closetPlanOf(base);
    expect(plan.backbones.map((item) => [item.fromClosetId, item.toClosetId, code(base, item.cables[0]!.cableTypeId)])).toEqual([
      ["idf2", "mdf", "A1"],
      ["idf3", "mdf", "A1"],
    ]);
    const items = riserItemsForSheet(base, riserSheets(base)[0]!);
    const traced = items.filter((item) => item.trace?.kind === "backbone").map((item) => item.trace);
    expect(new Set(traced.map((trace) => (trace as { id: string }).id))).toEqual(new Set(plan.backbones.map((item) => item.id)));
    expect(items.some((item) => item.kind === "text" && item.text === "Backbone: (1) A1, port by owner IT")).toBe(true);
  });

  it("follows a floor rule, then a Device override, and clears the override", () => {
    let doc = act(base, { type: "setFloorRule", building: "", buildingFloor: 3, closetId: "mdf" });
    const cam = doc.devices.find((device) => device.name === "C-3-01")!;
    expect(deviceHome(doc, cam)).toMatchObject({ closet: { id: "mdf" }, reason: "floor" });
    doc = act(doc, { type: "setHomeCloset", deviceIds: [cam.id], closetId: "idf2" });
    expect(deviceHome(doc, cam)).toMatchObject({ closet: { id: "idf2" }, reason: "override" });
    const group = buildRiserModel(doc).groups.find((item) => item.deviceIds.includes(cam.id))!;
    expect(group.label).toBe("To Camera (Typ. of 1): C-3-01");
    expect(group.overrides).toBe(1);
    doc = act(doc, { type: "setHomeCloset", deviceIds: [cam.id], closetId: null });
    expect(deviceHome(doc, cam)?.reason).toBe("floor");
  });

  it("updates when a Device is deleted, and keeps his Shapes on the riser Sheet", () => {
    let doc = act(base, { type: "drawRectangle", sheetId: "C1", a: { xIn: 1, yIn: 20 }, b: { xIn: 3, yIn: 21 } });
    const cam = doc.devices.find((device) => device.name === "C-2-04")!;
    doc = act(doc, { type: "deleteDevice", deviceId: cam.id });
    const labels = buildRiserModel(doc).groups.map((group) => group.label);
    expect(labels).toContain("To Cameras (Typ. of 3): C-2-01 thru C-2-03");
    expect(riserSheets(doc)[0]!.shapes).toHaveLength(1);
  });

  it("saves and opens with its closets, rules and backbones", () => {
    const doc = act(base, { type: "setRiserSystems", hidden: ["video"] });
    const back = parsePlot(serializePlot(doc));
    expect(back.closets).toEqual(doc.closets);
    expect(riserSheets(back)[0]!.titleBlock.drawingTitle).toBe("Security Systems Riser");
    expect(buildRiserModel(back).groups.every((group) => group.system !== "video")).toBe(true);
  });
});

describe("small jobs and closet edits", () => {
  it("draws the riser for one closet with Devices placed, and keeps it when a second closet comes and goes", () => {
    // A Schneider set draws the system riser even for one closet (ClickUp rebuilds, shared gaps S13, S16-13, S27).
    let doc = withClosets(schoolJob(1, { cameras: 2, doors: 1 }), [{ id: "mdf", name: "MDF", floor: 1 }]);
    expect(riserSheets(doc)).toHaveLength(1);
    doc = act(doc, { type: "addCloset", closet: { buildingFloor: 1 } });
    expect(closetPlanOf(doc).closets.map((closet) => closet.name)).toEqual(["MDF", "IDF 1"]);
    expect(riserSheets(doc)).toHaveLength(1);
    doc = act(doc, { type: "deleteCloset", closetId: closetPlanOf(doc).closets[1]!.id });
    expect(riserSheets(doc)).toHaveLength(1);
  });

  it("refuses a blank or duplicate closet name in plain words", () => {
    const doc = withClosets(schoolJob(1, { cameras: 1, doors: 0 }), [{ id: "mdf", name: "MDF", floor: 1 }]);
    expect(() => act(doc, { type: "addCloset", closet: { buildingFloor: 1, name: "  " } })).toThrow("Type a closet name, like MDF or IDF 2");
    expect(() => act(doc, { type: "addCloset", closet: { buildingFloor: 1, name: "mdf" } })).toThrow("This job already has a closet named MDF");
    expect(() => act(doc, { type: "addCloset", closet: { buildingFloor: 0 } })).toThrow("Type a floor from 1 to 200");
  });
});
