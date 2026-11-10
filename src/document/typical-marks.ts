import { isDetailSheet, typicalsInSet, typicalsOnDetailSheet, type DetailHost } from "./detail-sheets.ts";
import { setMark } from "./set-mark.ts";
import { drawingNumber } from "./sheet.ts";
import { typicalCode, type Typical } from "./typicals.ts";

/**
 * A short mark of each Typical the set prints, kept on an issue when it goes out. A Typical edited since then is
 * named at the next Issue (second-path walk, 2026-11-10: a door detail's wiring and notes were changed after
 * revision 0, and Issue's "Changed since revision" list named only Devices and floor plans).
 */

type Host = Pick<DetailHost, "typicals" | "devices" | "sections"> & { readonly issues?: readonly { readonly typicalMarks?: Readonly<Record<string, string>> }[] };

/** What prints of a Typical: not whether it is pinned, nor the library copy it came from. */
function printed(typical: Typical): object {
  const { id: _id, pinned: _pinned, library: _library, ...rest } = typical;
  return rest;
}

export function typicalMarksOf(host: Pick<DetailHost, "typicals" | "devices">): Record<string, string> {
  return Object.fromEntries(typicalsInSet(host).map((typical) => [typical.id, setMark(printed(typical))] as const));
}

export type EditedTypical = { readonly typicalId: string; readonly code: string; readonly sheetId: string; readonly number: string };

/** Typicals in the set that are not as the last issue sent them out. Nothing for an issue that kept no marks. */
export function editedTypicals(host: Host): EditedTypical[] {
  const marks = host.issues?.at(-1)?.typicalMarks;
  if (!marks) return [];
  const now = typicalMarksOf(host);
  const changed = new Set(Object.keys(now).filter((id) => marks[id] !== undefined && marks[id] !== now[id]));
  if (changed.size === 0) return [];
  const out: EditedTypical[] = [];
  for (const section of host.sections) {
    for (const sheet of section.sheets.filter(isDetailSheet)) {
      for (const typical of typicalsOnDetailSheet(host, sheet)) {
        if (!changed.delete(typical.id)) continue;
        out.push({ typicalId: typical.id, code: typicalCode(typical), sheetId: sheet.id, number: drawingNumber(sheet.id) });
      }
    }
  }
  return out;
}

/** "Typical A6 on L01 is changed since revision 0." */
export function editedTypicalsText(list: readonly EditedTypical[], last: string): string {
  const names = list.map((item) => `${item.code} on ${item.number}`);
  const words = names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0]!;
  return `${names.length === 1 ? "Typical" : "Typicals"} ${words} ${names.length === 1 ? "is" : "are"} changed since revision ${last}. Say so in the Description if the reader should know.`;
}
