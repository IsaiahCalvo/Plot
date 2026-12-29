import { describe, expect, it } from "vitest";
import { clipOf } from "../src/document/edit-arrange.ts";
import { heldLinks } from "../src/document/cut-links.ts";
import { applyAction, createProject } from "../src/document/index.ts";
import type { PlotAction, PlotDocument } from "../src/document/model.ts";

/** KAL-1055: Cut and Paste made a new Device, so Survey lost the camera's photos and answers and got a stranger. */
const act = (document: PlotDocument, action: PlotAction): PlotDocument => applyAction({ document, action });

function cutOne() {
  let doc = createProject({ name: "Cut" });
  doc = act(doc, { type: "createSheet", section: "B", buildingFloor: 1 });
  doc = act(doc, { type: "createSheet", section: "B", buildingFloor: 2 });
  for (const x of [4, 6]) doc = act(doc, { type: "dropDevice", sheetId: "B1", blockId: "block-cr", xIn: x, yIn: 4 } as PlotAction);
  const [first] = doc.devices;
  const camera = { ...first!, suiteId: "walk-1", description: "North door" };
  doc = { ...doc, devices: doc.devices.map((device) => (device.id === camera.id ? camera : device)) };
  const clip = { ...clipOf({ shapes: [], devices: [camera] }), cut: true as const };
  return { doc, camera, clip, gone: { ...doc, devices: doc.devices.filter((device) => device.id !== camera.id) } as PlotDocument };
}
const paste = (doc: PlotDocument, sheetId: string, clip: object) => act(doc, { type: "editVerb", sheetId, edit: { verb: "paste", clip, dxIn: 1, dyIn: 2 } } as PlotAction);

describe("a Device cut and pasted", () => {
  it("is the same Device on the other Page", () => {
    const { gone, camera, clip } = cutOne();
    const after = paste(gone, "B2", clip);
    expect(after.devices).toHaveLength(2);
    expect(after.devices.find((device) => device.id === camera.id)).toMatchObject({
      name: camera.name, suiteId: "walk-1", description: "North door", placement: { kind: "placed", sheetId: "B2", xIn: 5, yIn: 6 },
    });
    expect(after.selection).toMatchObject({ kind: "pick", items: [{ kind: "device", id: camera.id }] });
  });

  it("leaves every tag and the Renumber choice alone when it is cut", () => {
    const { doc, camera } = cutOne();
    const renumbering = { ...doc, deviceDeleteMode: "resequence" } as PlotDocument;
    const picked = act(renumbering, { type: "selectItems", sheetId: "B1", items: [{ kind: "device", id: camera.id }] });
    const after = act(picked, { type: "deleteSelection", cut: true });
    expect(after.devices.map((device) => device.name)).toEqual([doc.devices[1]!.name]);
    expect(after.deviceDeleteMode).toBe("resequence");
  });

  it("keeps its size and moves on its own Page", () => {
    const { gone, camera, clip } = cutOne();
    const back = paste(gone, "B1", clip).devices.find((device) => device.id === camera.id)!;
    expect(back.placement).toEqual({ ...camera.placement, xIn: 5, yIn: 6 });
  });

  it("comes in as a new Device the second time, and when Undo put it back first", () => {
    const { doc, gone, camera, clip } = cutOne();
    for (const after of [paste(paste(gone, "B2", clip), "B2", clip), paste(doc, "B2", clip)]) {
      expect(after.devices).toHaveLength(3);
      expect(new Set(after.devices.map((device) => device.id)).size).toBe(3);
      expect(after.devices.filter((device) => device.name === camera.name)).toHaveLength(1);
    }
  });
});

describe("what hangs on a cut Device", () => {
  function wired() {
    let doc = createProject({ name: "Cut" });
    doc = act(doc, { type: "createSheet", section: "B", buildingFloor: 1 });
    doc = act(doc, { type: "createSheet", section: "B", buildingFloor: 2 });
    for (const x of [4, 6]) doc = act(doc, { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: x, yIn: 4 } as PlotAction);
    for (const device of doc.devices) doc = act(doc, { type: "setDeviceLinkText", deviceId: device.id, field: "cable", text: "A1" });
    doc = act(doc, { type: "addCloset", closet: { id: "mdf", name: "MDF", buildingFloor: 1 } } as PlotAction);
    doc = act(doc, { type: "addEquipment", equipment: { id: "sw", name: "SW-1", kind: "switch", closetId: "mdf", ports: 24 } } as unknown as PlotAction);
    doc.cableRuns!.forEach((run, index) => { doc = act(doc, { type: "landRun", runId: run.id, on: { equipmentId: "sw" }, port: String(10 + index) } as PlotAction); });
    return doc;
  }
  const cut = (doc: PlotDocument, device: PlotDocument["devices"][number]) => {
    const clip = { ...clipOf({ shapes: [], devices: [device] }), cut: true as const, held: heldLinks(doc, [device]) };
    const picked = act(doc, { type: "selectItems", sheetId: "B1", items: [{ kind: "device", id: device.id }] });
    return { clip, gone: act(picked, { type: "deleteSelection", cut: true }) };
  };
  const links = (doc: PlotDocument) => ({
    runs: [...(doc.cableRuns ?? [])].sort((a, b) => a.id.localeCompare(b.id)),
    equipment: [...(doc.equipment ?? [])].sort((a, b) => a.id.localeCompare(b.id)),
  });

  it("lands on the same switch port again", () => {
    const doc = wired();
    const { clip, gone } = cut(doc, doc.devices[0]!);
    expect(links(gone)).not.toEqual(links(doc));
    const after = paste(gone, "B2", clip);
    expect(links(after)).toEqual(links(doc));
    expect(after.devices.find((device) => device.id === doc.devices[0]!.id)?.patch).toEqual(doc.devices[0]!.patch);
  });

  it("brings a head end's own switch back with the cables on it", () => {
    let doc = wired();
    const [head, camera] = doc.devices;
    doc = act(doc, { type: "addEquipment", equipment: { id: "own", name: "PA switch", kind: "switch", deviceId: head!.id, ports: 8 } } as unknown as PlotAction);
    const run = doc.cableRuns!.find((item) => item.a.kind === "device" && item.a.deviceId === camera!.id)!;
    doc = act(doc, { type: "landRun", runId: run.id, on: { equipmentId: "own" }, port: "3" } as PlotAction);
    const { clip, gone } = cut(doc, head!);
    expect(gone.equipment!.some((item) => item.id === "own")).toBe(false);
    expect(links(paste(gone, "B2", clip))).toEqual(links(doc));
  });
});
