import { cableTypeByCode } from "../document/cable-types.ts";
import { cableSpecText, sameCable } from "../document/device-links.ts";
import type { PlotAction, PlotDocument } from "../document/model.ts";
import { READER_CABLE, READER_COMPOSITE, readerWireChange } from "../document/reader-wire-cable.ts";
import type { Typical } from "../document/typicals.ts";
import type { PartSpec } from "../document/typical-gen/types.ts";

/**
 * After a reader swap moves a Typical to the other wire, its default cable and the cable of each Device that still
 * rides that default follow: L to LW and L1 to L5 for a Wiegand reader, the other way for an OSDP one (reader-wire-cable.ts;
 * Fox Lane MS, blind test set 9 job 01: the BOM's L row read "Access Control Card Reader Door (OSDP)" over Wiegand
 * readers). A cable typed on a Device by hand, or a job's own code, stays.
 */
export function readerCableSteps(doc: PlotDocument, typical: Typical, was: PartSpec, now: PartSpec): { steps: PlotAction[]; defaultCable?: Typical["defaultCable"] } {
  const change = readerWireChange(was, now);
  const old = typical.defaultCable;
  if (!change || old.kind !== "list") return { steps: [] };
  const swaps = new Map<string, string>();
  for (const [from, to] of [[READER_COMPOSITE[change.from], READER_COMPOSITE[change.to]], [READER_CABLE[change.from], READER_CABLE[change.to]]] as const) {
    const a = cableTypeByCode(doc.cableTypes, from);
    const b = cableTypeByCode(doc.cableTypes, to);
    if (a && b) swaps.set(a.id, b.id);
  }
  if (!old.items.some((item) => swaps.has(item.cableTypeId))) return { steps: [] };
  const defaultCable = { ...old, items: old.items.map((item) => ({ ...item, cableTypeId: swaps.get(item.cableTypeId) ?? item.cableTypeId })) };
  const steps: PlotAction[] = doc.devices
    .filter((device) => device.typical?.kind === "ref" && device.typical.typicalId === typical.id && sameCable(device.cable ?? null, old))
    .map((device) => ({ type: "setDeviceLinkText", deviceId: device.id, field: "cable", text: cableSpecText(defaultCable, doc.cableTypes) }));
  return { steps, defaultCable };
}
