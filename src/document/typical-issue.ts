import type { CableType } from "./cable-types.ts";
import { cableSpecText } from "./device-links.ts";
import type { Device } from "./device.ts";
import { drawingNumber } from "./sheet.ts";
import { typicalSheetOf, typicalsInSet, type DetailHost } from "./detail-sheets.ts";
import { bubbleTypicalText } from "./tag-bubble.ts";
import { typicalHasForm } from "./typical-drawing.ts";
import { typicalCode, type Typical } from "./typicals.ts";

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
    // TBD typed by hand, or a Typical with no drawing to issue yet: the bubble says TBD either way.
    if (bubbleTypicalText(device.typical, host.typicals) === "TBD") fields.push("Typical");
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

/** A Typical in the set whose column prints "Typical to be issued": no drawing yet, or nothing to generate from. */
export type TbdTypical = { readonly typicalId: string; readonly code: string; readonly sheet: string };

export function tbdTypicals(host: Host & { readonly sections: DetailHost["sections"] }): TbdTypical[] {
  return typicalsInSet(host)
    .filter((typical) => !typicalHasForm(typical))
    .map((typical) => ({ typicalId: typical.id, code: typicalCode(typical), sheet: typicalSheetOf(host, typical.id) ?? "no Sheet" }));
}

export function tbdTypicalText(item: TbdTypical): string {
  return `${item.code} on ${item.sheet}: Typical to be issued.`;
}

/** One line for the Issue dialog: "C-1-02 on B01: Typical and Cable are TBD." */
export function tbdWarningText(warning: TbdWarning): string {
  const what = warning.fields.length === 2 ? "Typical and Cable are" : `${warning.fields[0]} is`;
  const where = warning.sheet === "Unplaced" ? "unplaced" : `on ${warning.sheet}`;
  return `${warning.tag} ${where}: ${what} TBD.`;
}
