import { describe, expect, it } from "vitest";
import { applyAction, createProject } from "../src/document/index.ts";
import { deviceField } from "../src/document/device.ts";
import { nameTheStep } from "../src/document/history.ts";

/** One plan Sheet with three Devices on it. */
function job() {
  let document = createProject({ name: "Paging Site" });
  document = applyAction({ document, action: { type: "createSheet", section: "B", buildingFloor: 1 } });
  const sheetId = document.sections.flatMap((section) => section.sheets).find((sheet) => sheet.id.startsWith("B"))!.id;
  // The action keeps a field on any Device; the panel offers Zone and Tap on speakers only.
  const speaker = document.stencil.blocks[0]!;
  for (const xIn of [3, 4, 5]) document = applyAction({ document, action: { type: "dropDevice", sheetId, blockId: speaker.id, xIn, yIn: 3 } });
  return document;
}

describe("one field typed for many Devices", () => {
  it("sets Zone and Tap on every speaker named, in one step each", () => {
    const document = job();
    const ids = document.devices.slice(0, 2).map((device) => device.id);
    const zoned = applyAction({ document, action: { type: "setDevicesField", deviceIds: ids, field: "zone", value: " 5 Gym " } });
    expect(zoned.devices.map((device) => deviceField(device, "zone"))).toEqual(["5 Gym", "5 Gym", ""]);
    const tapped = applyAction({ document: zoned, action: { type: "setDevicesField", deviceIds: ids, field: "tap", value: "1/2" } });
    expect(tapped.devices.map((device) => deviceField(device, "tap"))).toEqual(["1/2", "1/2", ""]);
    expect(nameTheStep("", { type: "setDevicesField", deviceIds: ids, field: "tap", value: "1/2" }, zoned, tapped)).toBe("Set Tap on 2 Devices");
    const cleared = applyAction({ document: tapped, action: { type: "setDevicesField", deviceIds: ids, field: "tap", value: "" } });
    expect(cleared.devices.map((device) => deviceField(device, "tap"))).toEqual(["", "", ""]);
  });

  it("refuses a tap that is not watts and changes nothing", () => {
    const document = job();
    const ids = document.devices.map((device) => device.id);
    expect(() => applyAction({ document, action: { type: "setDevicesField", deviceIds: ids, field: "tap", value: "loud" } })).toThrow(/watts/);
    expect(() => applyAction({ document, action: { type: "setDevicesField", deviceIds: [], field: "zone", value: "1" } })).toThrow(/Pick the Devices/);
  });
});
