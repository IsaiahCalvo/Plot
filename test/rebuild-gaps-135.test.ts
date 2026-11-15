import { describe, expect, it } from "vitest";
import { applyAction, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { closetsOf } from "../src/document/wall-fields/closets.ts";
import { injectedCameras } from "../src/document/wall-fields/poe-injectors.ts";

/** ClickUp rebuild job 135 (Collier NYC: Verkada cameras on existing RG59 coax through NVT EC-Link). */

const act = (document: PlotDocument, action: PlotAction): PlotDocument => applyAction({ document, action });

function roof(coax: boolean): PlotDocument {
  let doc = act(newProjectDocument({ name: "Collier" }), { type: "addCloset", closet: { id: "mdf", name: "MDF", buildingFloor: 1, room: "", building: "" } } as PlotAction);
  const sheetId = doc.sections.find((s) => s.letter === "B")!.sheets[0]!.id;
  const a1 = doc.cableTypes!.find((type) => type.code === "A1")!;
  const { id: _id, ...copy } = a1;
  doc = act(doc, { type: "addCableType", cableType: { ...copy, id: "x1", code: "X1", description: "Existing RG59 Coax (EC-Link)", existing: true } } as PlotAction);
  doc = act(doc, { type: "dropDevice", sheetId, blockId: "block-c", xIn: 6, yIn: 6 } as PlotAction);
  const camera = doc.devices[0]!;
  doc = act(doc, { type: "editScheduleField", deviceId: camera.id, field: "model", value: "CH53-E" } as PlotAction);
  if (coax) doc = act(doc, { type: "setDeviceCable", deviceIds: [camera.id], value: { kind: "list", items: [{ cableTypeId: "x1", count: 1 }] } } as PlotAction);
  return act(doc, { type: "setHomeCloset", deviceIds: [camera.id], closetId: "mdf" } as PlotAction);
}

describe("rebuild gaps 135", () => {
  it("gap 2: a PoE++ camera on existing coax (EC-Link) hangs no injector in the closet", () => {
    const injected = (doc: PlotDocument) => injectedCameras(doc as never, closetsOf(doc as never).find((c) => c.name === "MDF")!).length;
    expect(injected(roof(false))).toBe(1);
    expect(injected(roof(true))).toBe(0);
  });

  it("gap 4: an NVT CLEER coax switch part stands in as a catalog switch", async () => {
    const { standInFor } = await import("../src/document/wall-fields/catalog.ts");
    expect(standInFor("NV-CLR-024-10G")?.id).toBe("SW24");
  });
});
