import { cableSpecText } from "./device-links.ts";
import { deviceField, findBlock, poeMasterStation, type Device } from "./device.ts";
import { isWork } from "./device-status.ts";
import type { PlotAction, PlotDocument } from "./model.ts";

/**
 * The cable an intercom master station (Aiphone IX-MV7-W) runs on: CAT 6A (A4) when a door station runs on CAT 6A, else
 * CAT 6 (A1). EDC runs CAT 6A to both of OWNCS's Aiphone stations (SEC-K01 p.8; V2.1.3 C34 counts both runs).
 */
export function masterStationCode(doc: Pick<PlotDocument, "devices" | "stencil" | "cableTypes">): "A1" | "A4" {
  const on6A = doc.devices.some((device) => isWork(device) && findBlock(doc.stencil, device.blockId)?.categoryId === "intercoms" && /\bA4\b/i.test(cableSpecText(device.cable, doc.cableTypes)));
  return on6A ? "A4" : "A1";
}

/** A master station on the job's work: a desk station whose Model is a PoE master station. */
export function isMasterStation(doc: Pick<PlotDocument, "stencil">, device: Device): boolean {
  return isWork(device) && findBlock(doc.stencil, device.blockId)?.categoryId === "desk-stations" && poeMasterStation(deviceField(device, "model"));
}

/**
 * After a step that moves the door station between CAT 6 and CAT 6A, each master station whose cable still matched the
 * old rule follows it to the new one, in the same undo step. A station added before its door station went to CAT 6A
 * stayed on CAT 6 (OWNCS DS-1-01, blind test 2 round 5, job 09 bug B2). A cable typed against the rule, or typed in
 * this same step, stays.
 */
export function masterStationFollowSteps(before: PlotDocument, next: PlotDocument): PlotAction[] {
  const was = masterStationCode(before);
  const now = masterStationCode(next);
  if (was === now) return [];
  const old = new Map(before.devices.map((device) => [device.id, device]));
  return next.devices.flatMap((device): PlotAction[] => {
    if (!isMasterStation(next, device)) return [];
    const text = cableSpecText(device.cable, next.cableTypes).trim();
    const prior = old.get(device.id);
    if (!prior || cableSpecText(prior.cable, before.cableTypes).trim() !== text) return [];
    if (text.toUpperCase() !== was) return [];
    return [{ type: "setDeviceLinkText", deviceId: device.id, field: "cable", text: now }];
  });
}
