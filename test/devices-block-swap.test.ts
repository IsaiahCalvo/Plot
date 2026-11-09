import { describe, expect, it } from "vitest";
import { applyAction, createProject } from "../src/document/index.ts";
import { allSheets } from "../src/document/sheet.ts";

/** Two plan Sheets, three cameras of one model across them and one of another. */
function job() {
  let document = createProject({ name: "Swap Site" });
  document = applyAction({ document, action: { type: "createSheet", section: "B", buildingFloor: 1 } });
  document = applyAction({ document, action: { type: "createSheet", section: "B", buildingFloor: 2 } });
  const plans = allSheets(document).filter((sheet) => sheet.id.startsWith("B"));
  const cameras = document.stencil.blocks.filter((block) => block.categoryId === "cameras");
  const [from, other, to] = [cameras[0]!, cameras[1]!, cameras[2]!];
  const drop = (sheetId: string, blockId: string, xIn: number) => {
    document = applyAction({ document, action: { type: "dropDevice", sheetId, blockId, xIn, yIn: 3 } });
  };
  drop(plans[0]!.id, from.id, 3);
  drop(plans[0]!.id, from.id, 4);
  drop(plans[1]!.id, from.id, 3);
  drop(plans[1]!.id, other.id, 4);
  return { document, from, other, to };
}

describe("a model swapped on many Devices in one step", () => {
  it("changes every Device named, on every Sheet, and keeps their tags", () => {
    const { document, from, other, to } = job();
    const ids = document.devices.filter((device) => device.blockId === from.id).map((device) => device.id);
    const tags = document.devices.map((device) => device.name);
    const after = applyAction({ document, action: { type: "setDevicesBlock", deviceIds: ids, value: to.name } });
    expect(after.devices.filter((device) => device.blockId === to.id).map((device) => device.id)).toEqual(ids);
    expect(after.devices.filter((device) => device.blockId === from.id)).toHaveLength(0);
    expect(after.devices.filter((device) => device.blockId === other.id)).toHaveLength(1);
    expect(after.devices.map((device) => device.name)).toEqual(tags);
  });

  it("changes nothing when the model is not one Plot knows", () => {
    const { document } = job();
    const ids = document.devices.slice(0, 2).map((device) => device.id);
    expect(() => applyAction({ document, action: { type: "setDevicesBlock", deviceIds: ids, value: "No such model" } })).toThrow(/doesn't know/);
    expect(() => applyAction({ document, action: { type: "setDevicesBlock", deviceIds: [], value: "x" } })).toThrow(/Pick the Devices/);
  });

  it("keeps a Typical set by hand unless the new Block's default is a Typical of this job", () => {
    const { document, from, to } = job();
    const ids = document.devices.filter((device) => device.blockId === from.id).map((device) => device.id);
    let doc = applyAction({ document, action: { type: "addTypical", kind: "camera", id: "typ-hand" } });
    doc = applyAction({ document: doc, action: { type: "addTypical", kind: "camera", id: "typ-default" } });
    doc = applyAction({ document: doc, action: { type: "setDeviceTypical", deviceIds: ids, value: { kind: "ref", typicalId: "typ-hand" } } });
    // The new Block's default waits in the library (or is none): the hand choice stays, and so does its cable.
    doc = applyAction({ document: doc, action: { type: "setBlockDefaultTypical", blockId: to.id, typicalId: null } });
    const kept = applyAction({ document: doc, action: { type: "setDevicesBlock", deviceIds: ids, value: to.name } });
    expect(kept.devices.filter((device) => ids.includes(device.id)).map((device) => device.typical)).toEqual(ids.map(() => ({ kind: "ref", typicalId: "typ-hand", override: true })));
    // The new Block brings a Typical of this job: the Devices follow it.
    doc = applyAction({ document: doc, action: { type: "setBlockDefaultTypical", blockId: to.id, typicalId: "typ-default" } });
    const followed = applyAction({ document: doc, action: { type: "setDevicesBlock", deviceIds: ids, value: to.name } });
    for (const device of followed.devices.filter((item) => ids.includes(item.id))) {
      expect(device.typical).toMatchObject({ kind: "ref", typicalId: "typ-default" });
      expect(device.typical?.override).toBeUndefined();
    }
  });
});
