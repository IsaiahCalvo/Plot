import type { CableType } from "./cable-types.ts";
import { cableSpecText, typicalSlotText } from "./device-links.ts";
import type { Device } from "./device.ts";
import { drawingNumber } from "./sheet.ts";
import type { Typical } from "./typicals.ts";

/**
 * Issue warns about every TBD before a set goes out (typicals decisions,
 * follow-up round). A warning, not a stop: a set can go out with a TBD, but
 * never without him seeing which Devices carry one.
 */

export type TbdWarning = {
  readonly deviceId: string;
  readonly tag: string;
  /** "Typical", "Cable" or both. */
  readonly fields: readonly ("Typical" | "Cable")[];
  /** Where the Device sits, B01, or "Unplaced". */
  readonly sheet: string;
};

type Host = {
  readonly devices: readonly Device[];
  readonly typicals: readonly Typical[];
  readonly cableTypes: readonly CableType[];
};

export function tbdWarnings(host: Host): TbdWarning[] {
  const out: TbdWarning[] = [];
  for (const device of host.devices) {
    const fields: ("Typical" | "Cable")[] = [];
    if (typicalSlotText(device.typical, host.typicals) === "TBD") fields.push("Typical");
    if (cableSpecText(device.cable, host.cableTypes) === "TBD") fields.push("Cable");
    if (fields.length === 0) continue;
    out.push({
      deviceId: device.id,
      tag: device.name,
      fields,
      sheet: device.placement.kind === "placed" ? drawingNumber(device.placement.sheetId) : "Unplaced",
    });
  }
  return out.sort((a, b) => a.sheet.localeCompare(b.sheet) || a.tag.localeCompare(b.tag, undefined, { numeric: true }));
}

/** One line for the Issue dialog: "C-1-02 on B01: Typical and Cable are TBD." */
export function tbdWarningText(warning: TbdWarning): string {
  const what = warning.fields.length === 2 ? "Typical and Cable are" : `${warning.fields[0]} is`;
  const where = warning.sheet === "Unplaced" ? "unplaced" : `on ${warning.sheet}`;
  return `${warning.tag} ${where}: ${what} TBD.`;
}
