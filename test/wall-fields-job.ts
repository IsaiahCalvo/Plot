import { applyAction, createProject, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { noAutoSchedules } from "./no-auto-schedules.ts";
import { defaultCableTypes } from "../src/document/cable-types.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";

/**
 * A school-sized test job for the wall fields: floor 1 with IDF 1-05 (an ACP
 * and a switch on the plan), Verkada doors, Verkada cameras, two access
 * points on CAT6A; floor 2 with its own closet and a few cameras.
 */

export function act(document: PlotDocument, action: PlotAction): PlotDocument {
  return applyAction({ document, action });
}

export function drop(doc: PlotDocument, sheetId: string, blockId: string, x: number, y: number, location?: string): PlotDocument {
  let next = act(doc, { type: "dropDevice", sheetId, blockId, xIn: x, yIn: y });
  if (location) next = act(next, { type: "editScheduleField", deviceId: next.devices.at(-1)!.id, field: "location", value: location });
  return next;
}

export function copyLib(doc: PlotDocument, code: string): { doc: PlotDocument; id: string } {
  const typical = builtinTypicalsLibrary().typicals.find((t) => `${t.family}${t.number}` === code)!;
  const next = act(doc, { type: "copyLibraryTypical", typical, cableTypes: defaultCableTypes() });
  return { doc: next, id: next.typicals.at(-1)!.id };
}

export function schoolJob(opts: { doors?: number; cameras?: number; aps?: number; floor2Cameras?: number } = {}): PlotDocument {
  let doc = act(noAutoSchedules(createProject({ name: "Wall Field School" })), { type: "createSheet", section: "B" });
  doc = act(doc, { type: "createSheet", section: "B", buildingFloor: 2 });
  const door = copyLib(doc, "A6");
  doc = door.doc;
  doc = drop(doc, "B1", "block-acp", 20, 10, "IDF 1-05");
  doc = drop(doc, "B1", "block-sw", 20.5, 10, "IDF 1-05");
  for (let k = 0; k < (opts.doors ?? 6); k += 1) {
    doc = drop(doc, "B1", "block-d", 4 + k, 6);
    doc = act(doc, { type: "setDeviceTypical", deviceIds: [doc.devices.at(-1)!.id], value: { kind: "ref", typicalId: door.id } });
  }
  for (let k = 0; k < (opts.cameras ?? 30); k += 1) doc = drop(doc, "B1", "block-c", 3 + (k % 20) * 0.8, 12 + Math.floor(k / 20) * 0.5);
  for (let k = 0; k < (opts.aps ?? 2); k += 1) {
    doc = drop(doc, "B1", "block-wap", 8 + k, 16);
    doc = act(doc, { type: "setDeviceLinkText", deviceId: doc.devices.at(-1)!.id, field: "cable", text: "A4" });
  }
  const sheet2 = doc.sections.find((s) => s.letter === "B")!.sheets[1]!.id;
  if ((opts.floor2Cameras ?? 0) > 0) {
    doc = drop(doc, sheet2, "block-sw", 20, 10, "IDF 2-05");
    for (let k = 0; k < opts.floor2Cameras!; k += 1) doc = drop(doc, sheet2, "block-c", 4 + k, 8);
  }
  return doc;
}
