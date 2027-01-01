import { describe, expect, it } from "vitest";
import { applyAction } from "../src/document/index.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { allSheets } from "../src/document/sheet.ts";
import { deviceTypical } from "../src/document/view-cone-resolve.ts";

/** A camera of one Block on a plan Sheet. */
function oneCamera(name: string) {
  let document = newProjectDocument({ name: "Swap" });
  const sheetId = allSheets(document).find((sheet) => sheet.kind === "plan")!.id;
  const blockId = document.stencil.blocks.find((block) => block.name === name)!.id;
  document = applyAction({ document, action: { type: "dropDevice", sheetId, blockId, xIn: 3, yIn: 3 } });
  return document;
}

describe("a Device changed to another Block brings that Block's Typical into the job", () => {
  it("one Device, from the panel's Block list", () => {
    const document = oneCamera("Verkada CD53");
    expect(document.typicals).toHaveLength(1);
    const id = document.devices[0]!.id;
    const next = applyAction({ document, action: { type: "editScheduleField", deviceId: id, field: "type", value: "Verkada CD63" } });
    expect(next.typicals).toHaveLength(2);
    const typical = deviceTypical(next, next.devices[0]!);
    expect(typical?.id).toBe(next.typicals[1]!.id);
    expect(next.stencil.blocks.find((block) => block.name === "Verkada CD63")!.defaultTypicalId).toBe(typical!.id);
  });

  it("several Devices at once, and a Block already in the job copies nothing twice", () => {
    let document = oneCamera("Verkada CD53");
    const sheetId = allSheets(document).find((sheet) => sheet.kind === "plan")!.id;
    document = applyAction({ document, action: { type: "dropDevice", sheetId, blockId: document.devices[0]!.blockId, xIn: 5, yIn: 3 } });
    const ids = document.devices.map((device) => device.id);
    const next = applyAction({ document, action: { type: "setDevicesBlock", deviceIds: ids, value: "Verkada CD63" } });
    expect(next.typicals).toHaveLength(2);
    expect(next.devices.every((device) => deviceTypical(next, device)?.id === next.typicals[1]!.id)).toBe(true);
    const back = applyAction({ document: next, action: { type: "setDevicesBlock", deviceIds: ids, value: "Verkada CD53" } });
    expect(back.typicals).toHaveLength(2);
  });
});

describe("a library Typical picked in the Typical row", () => {
  it("is one step named by what it did", async () => {
    const { nameTheStep } = await import("../src/document/history.ts");
    const { builtinTypicalsLibrary } = await import("../src/document/typicals-builtin.ts");
    const document = oneCamera("Verkada CD53");
    const library = builtinTypicalsLibrary();
    const source = library.typicals.find((typical) => typical.library?.id !== document.typicals[0]!.library?.id)!;
    const action = { type: "copyLibraryTypical" as const, typical: source, cableTypes: library.cableTypes, id: "typical-test", deviceIds: [document.devices[0]!.id] };
    const next = applyAction({ document, action });
    expect(nameTheStep("Add Typical from the library", action, document, next)).toMatch(/^Set Typical [A-Z]+\d+ on C-1-01$/);
  });
});
