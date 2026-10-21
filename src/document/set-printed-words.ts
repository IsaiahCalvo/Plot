import { isFrontSheet } from "./front-sheets.ts";
import { madeContentOps, type PrintDocument } from "./print.ts";
import type { Sheet } from "./sheet.ts";

/**
 * Every word the set's drawn pages print: the schedules, the riser and its
 * closet boxes, the wall and panel layouts, the details. The front pages are
 * left out, since the Legend is what reads these. The Abbreviations list reads
 * them so it spells out what the set prints: LPS1 on H01, UPS-1 and NVR-1 on
 * the wall layouts, GND, NO and NC on the terminations, VLAN and IP on the
 * Patching Schedule (UI audit 29).
 */
export function setPrintedWords(host: object): readonly string[] {
  const values = printedInputs(host);
  if (last && last.values.length === values.length && last.values.every((value, i) => value === values[i])) return last.words;
  const sections = (host as { sections?: readonly { sheets: readonly Sheet[] }[] }).sections ?? [];
  const words: string[] = [];
  for (const sheet of sections.flatMap((section) => section.sheets)) {
    if (isFrontSheet(sheet)) continue;
    const ops = madeContentOps(host as PrintDocument, sheet);
    if (ops) words.push(...shownStrings(ops));
  }
  last = { values, words };
  return words;
}

let last: { values: readonly unknown[]; words: readonly string[] } | null = null;

/**
 * What the drawn pages are made from: the job's parts, less the pick, the
 * Sheet last open and the Project's saved-at stamp. A Sheet switch or a save
 * changes only those, and missed this list every time: drawing every page
 * again took 200 ms each time the Legend opened (2026-10-21).
 */
function printedInputs(host: object): unknown[] {
  const out: unknown[] = [];
  for (const [name, value] of Object.entries(host)) {
    if (name === "selection" || name === "lastOpenSheetId") continue;
    if (name === "project" && value && typeof value === "object") {
      for (const [field, part] of Object.entries(value)) if (field !== "updatedAt") out.push(field, part);
      continue;
    }
    out.push(name, value);
  }
  return out;
}

/** The strings a page's operators show, unescaped. */
function shownStrings(ops: string): string[] {
  const out: string[] = [];
  for (const match of ops.matchAll(/\(((?:\\.|[^\\)])*)\)\s*Tj/g)) out.push(match[1]!.replace(/\\([()\\])/g, "$1"));
  return out;
}
