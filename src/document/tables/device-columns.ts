import type { PlotDocument } from "../model.ts";
import { cableSpecText, typicalSlotText } from "../device-links.ts";
import type { ColumnSpec } from "./spec.ts";

/**
 * Columns the Camera, Door and Patching Schedules share. Each is one Device
 * per row, typed and pasted in the grid; the keys are the grid's own
 * (schedule-grid-map.ts turns a typed cell into its Plot action by key).
 * Widths are sized so a Camera or Door Schedule fits the dock at 1440
 * without scrolling sideways; full width gives Description the rest.
 */

const TYPED = { kind: "device" } as const;

export function typed(key: string, header: string, width: number): ColumnSpec {
  return { key, header, weight: 1, width, edit: TYPED };
}

export function shown(key: string, header: string, width: number, why: string): ColumnSpec {
  return { key, header, weight: 1, width, why };
}

export const TAG = typed("tag", "Tag", 88);
export const TYPE = typed("type", "Type", 150);
export const SHEET = shown("sheet", "Sheet", 64, "Plot reads this from the Sheet the Device sits on. Move the Device to change it.");
export const LOCATION = typed("location", "Location", 116);
/** Schneider's schedules carry the bubble's two lower halves: Cables and Installation Detail. */
export const CABLE = typed("cable", "Cable", 64);
export const TYPICAL = typed("typical", "Typical", 68);
/** Read off the Pathways on the plan (pathways.ts), never typed. */
export const CABLE_LENGTH = shown("cableLength", "Cable length", 108, "Plot measures this along the Pathways on the plan.");
export const PATHWAY = shown("pathway", "Pathway", 128, "Plot reads this from the Pathways on the plan.");

/** The Cable or Typical cell (what the bubble shows, his pick or the default), with the Devices mapped once per read. */
export function linkCells(document: PlotDocument): (deviceId: string, key: string) => string | null {
  const byId = new Map(document.devices.map((device) => [device.id, device]));
  return (deviceId, key) => {
    if (key !== "cable" && key !== "typical") return null;
    const device = byId.get(deviceId);
    if (!device) return null;
    return key === "cable" ? cableSpecText(device.cable, document.cableTypes) : typicalSlotText(device.typical, document.typicals);
  };
}
