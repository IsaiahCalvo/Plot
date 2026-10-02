import type { Device } from "./device.ts";
import type { FrontHost } from "./front-data.ts";
import { listOverflow } from "./front-layout.ts";
import { drawingScaleForSheet } from "./scale.ts";
import { authoredSheets, drawingNumber, type PlotLike } from "./sheet.ts";

/**
 * Gaps in the set that Issue lists before the PDF goes out, beside the title
 * block, network and TBD checks. Warnings, never a stop: an aerial can print
 * NTS on purpose. Each one names where to look.
 */
export type SetWarning =
  | { readonly kind: "unplaced"; readonly tags: readonly string[] }
  | { readonly kind: "noScale"; readonly sheetId: string; readonly number: string }
  | { readonly kind: "noSystems"; readonly sheetId: string; readonly numbers: readonly string[] }
  | { readonly kind: "listShort"; readonly sheets: number };

type Host = PlotLike & { readonly devices: readonly Device[] } & Partial<Omit<FrontHost, keyof PlotLike | "devices">>;

const LISTED = 5;

export function setWarnings(host: Host): SetWarning[] {
  const out: SetWarning[] = [];
  const unplaced = host.devices
    .filter((device) => device.placement.kind === "unplaced")
    .map((device) => device.name)
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  if (unplaced.length > 0) out.push({ kind: "unplaced", tags: unplaced });
  const sheets = authoredSheets(host);
  for (const sheet of sheets) {
    if (sheet.viewport.underlay && !drawingScaleForSheet(sheet)) {
      out.push({ kind: "noScale", sheetId: sheet.id, number: drawingNumber(sheet.id) });
    }
  }
  const blank = sheets.filter((sheet) => !sheet.titleBlock.systemsDescription.trim());
  if (blank.length > 0) {
    out.push({ kind: "noSystems", sheetId: blank[0]!.id, numbers: blank.map((sheet) => drawingNumber(sheet.id)) });
  }
  if (host.stencil) {
    const over = listOverflow(host as FrontHost);
    if (over.sheets > 0 || !over.log) out.push({ kind: "listShort", sheets: over.sheets });
  }
  return out;
}

function listed(items: readonly string[]): string {
  const shown = items.slice(0, LISTED).join(", ");
  return items.length > LISTED ? `${shown} and ${items.length - LISTED} more` : shown;
}

/** One line for the Issue dialog. */
export function setWarningText(warning: SetWarning): string {
  switch (warning.kind) {
    case "unplaced": {
      const n = warning.tags.length;
      return `${n === 1 ? "1 Device is" : `${n} Devices are`} Unplaced, so no plan shows ${n === 1 ? "it" : "them"}: ${listed(warning.tags)}.`;
    }
    case "noScale":
      return `${warning.number} has a floor plan but no Drawing Scale, so it prints NTS.`;
    case "noSystems":
      return `Systems Description is blank on ${warning.numbers.length === 1 ? warning.numbers[0] : listed(warning.numbers)}.`;
    case "listShort":
      return warning.sheets > 0 ? `The Drawing List has no room for ${warning.sheets} Sheet${warning.sheets === 1 ? "" : "s"}. Add a Drawing List Sheet.` : "The Drawing List has no room for its Revision Log. Add a Drawing List Sheet.";
  }
}
