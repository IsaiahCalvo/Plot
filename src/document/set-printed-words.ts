import { isFrontSheet } from "./front-sheets.ts";
import { jobKey, sameJob } from "./job-key.ts";
import { artGeneration, artReady } from "./typical-gen/art.ts";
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
  const values = printedKey(host);
  if (last && sameJob(last.values, values)) return last.words;
  const part = partOf(values);
  const words: string[] = [];
  for (const sheet of drawnSheets(host)) words.push(...wordsOf(host, sheet, part));
  last = { values, words };
  partial = null;
  return words;
}

/** The job (job-key.ts) and the drawing art: pages drawn before the art landed are drawn again. */
function printedKey(host: object): unknown[] {
  return [artGeneration(), ...jobKey(host)];
}

let last: { values: readonly unknown[]; words: readonly string[] } | null = null;

/** Pages drawn ahead in idle time, for the job as it stands (`warmSetPrintedWords`). */
let partial: { values: readonly unknown[]; done: Map<Sheet, readonly string[]> } | null = null;

function partOf(values: readonly unknown[]): Map<Sheet, readonly string[]> {
  if (!partial || !sameJob(partial.values, values)) partial = { values, done: new Map() };
  return partial.done;
}

function drawnSheets(host: object): Sheet[] {
  const sections = (host as { sections?: readonly { sheets: readonly Sheet[] }[] }).sections ?? [];
  return sections.flatMap((section) => section.sheets).filter((sheet) => !isFrontSheet(sheet));
}

function wordsOf(host: object, sheet: Sheet, part: Map<Sheet, readonly string[]>): readonly string[] {
  let words = part.get(sheet);
  if (!words) {
    // Before the art lands a page that needs it can't be drawn yet: it reads
    // as no words, and the art's arrival (in printedInputs) draws it again.
    let ops: string | null = null;
    if (artReady()) ops = madeContentOps(host as PrintDocument, sheet);
    words = ops ? shownStrings(ops) : [];
    part.set(sheet, words);
  }
  return words;
}

/**
 * Draw the set's pages a few at a time while Plot is idle, so the first visit
 * to the Legend or the Abbreviations does not draw them all at once (500 ms on
 * A02 in the Sample School, 2026-10-21). `more()` says whether there is time
 * for another page. True once every page is drawn for the job as it stands.
 */
export function warmSetPrintedWords(host: object, more: () => boolean): boolean {
  // The test site's drawing art comes after the first screen; drawing a wall
  // layout before it lands threw 'No symbol "keyBubble"' (2026-10-21).
  if (!artReady()) return true;
  const values = printedKey(host);
  if (last && sameJob(last.values, values)) return true;
  const part = partOf(values);
  for (const sheet of drawnSheets(host)) {
    if (part.has(sheet)) continue;
    if (!more()) return false;
    wordsOf(host, sheet, part);
  }
  setPrintedWords(host);
  return true;
}

/** The strings a page's operators show, unescaped. */
function shownStrings(ops: string): string[] {
  const out: string[] = [];
  for (const match of ops.matchAll(/\(((?:\\.|[^\\)])*)\)\s*Tj/g)) out.push(match[1]!.replace(/\\([()\\])/g, "$1"));
  return out;
}
