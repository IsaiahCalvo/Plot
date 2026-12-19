import { applyAction, createProject, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { BUILTIN_A6 } from "../src/document/typicals-builtin-verkada.ts";
import { defaultCableTypes } from "../src/document/cable-types.ts";
import type { Typical } from "../src/document/typicals.ts";

const act = (document: PlotDocument, action: PlotAction): PlotDocument => applyAction({ document, action });

/** A plan with one ACP and `doors` card readers far apart, each on `typical`, and the ACP's Model set. */
export function panelJobDoc(doors: number, typical: Typical = BUILTIN_A6, model = ""): PlotDocument {
  let doc = act(createProject({ name: "Panels" }), { type: "createSheet", section: "B" });
  doc = act(doc, { type: "copyLibraryTypical", typical, cableTypes: defaultCableTypes(), id: "door-t" });
  doc = act(doc, { type: "dropDevice", sheetId: "B1", blockId: "block-acp", xIn: 1, yIn: 1 });
  const acp = doc.devices.at(-1)!;
  if (model) doc = act(doc, { type: "editScheduleField", deviceId: acp.id, field: "model", value: model });
  for (let i = 0; i < doors; i += 1) {
    doc = act(doc, { type: "dropDevice", sheetId: "B1", blockId: "block-cr", xIn: 3 + (i % 8) * 2.5, yIn: 3 + Math.floor(i / 8) * 3 });
    doc = act(doc, { type: "setDeviceTypical", deviceIds: [doc.devices.at(-1)!.id], value: { kind: "ref", typicalId: "door-t" } });
  }
  return doc;
}

