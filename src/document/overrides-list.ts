import type { PlotDocument } from "./model.ts";
import { allSheets, drawingNumber, type Sheet } from "./sheet.ts";
import { legendRows } from "./front-data.ts";
import { frontSheetOf } from "./front-sheets.ts";
import { isRiserSheet, riserItemsForSheet, riserLayout } from "./riser/riser-sheets.ts";
import type { RiserHost } from "./riser/riser-model.ts";
import { overrideParts, overridesOf, type OverrideBy } from "./overrides.ts";
import { legendItemBlock } from "./legend-overrides.ts";
import { panelHandFacts } from "./panel-layout/hand-list.ts";
import { gearFacts } from "./wall-fields/gear-words.ts";

/**
 * The overrides store in words (slice 8): each hand change with the page it
 * shows on, for the page card's "Your changes on this page", the Links pane's
 * unused changes, and `plot override list`. Words follow writing-rules.md.
 */

export type OverrideRow = {
  readonly key: string;
  /** "riser", "legend" or "wall": the recipe whose drawing it changes. */
  readonly recipe: string;
  /** What he changed, in plain words: "Moved label: MDF, To Cameras (Typ. of 4)". */
  readonly words: string;
  readonly by: OverrideBy;
  readonly at: string;
  /** False when the item it changes is gone: the store keeps it, Links lists it. */
  readonly used: boolean;
  /** The Sheets it shows on, by id. */
  readonly sheetIds: readonly string[];
};

const cache = new WeakMap<PlotDocument, OverrideRow[]>();

/** Every hand change in the job, in the order he made them. */
export function overrideRows(doc: PlotDocument): OverrideRow[] {
  const hit = cache.get(doc);
  if (hit) return hit;
  const entries = Object.entries(overridesOf(doc));
  if (entries.length === 0) return [];
  const riser = entries.some(([key]) => key.startsWith("riser/")) ? riserFacts(doc) : null;
  const legend = entries.some(([key]) => key.startsWith("legend/")) ? legendFacts(doc) : null;
  const panel = entries.some(([key]) => key.startsWith("panel/")) ? panelHandFacts(doc) : null;
  const wall = entries.some(([key]) => key.startsWith("wall/")) ? gearFacts(doc) : null;
  const rows = entries
    .map(([key, item]): OverrideRow => {
      const parts = overrideParts(key);
      const base = { key, recipe: parts?.recipe ?? key.split("/")[0] ?? "", by: item.by, at: item.at };
      if (parts?.recipe === "riser" && riser) return { ...base, ...riser(parts.item, parts.prop, parts.kind) };
      if (parts?.recipe === "legend" && legend) return { ...base, ...legend(parts.item, parts.prop, item.value) };
      const hand = parts?.recipe === "panel" && panel ? panel(key, item.value) : null;
      if (hand) return { ...base, ...hand };
      if (parts?.recipe === "wall" && wall) return { ...base, ...wall(key, item.value) };
      return { ...base, words: `Hand change: ${key}`, used: false, sheetIds: [] };
    })
    .sort((a, b) => a.at.localeCompare(b.at));
  cache.set(doc, rows);
  return rows;
}

/** The hand changes one Sheet shows. */
export function overridesOnSheet(doc: PlotDocument, sheet: Sheet): OverrideRow[] {
  return overrideRows(doc).filter((row) => row.sheetIds.includes(sheet.id));
}

/** Hand changes whose item is gone (a riser group, a Legend symbol). */
export function unusedOverrides(doc: PlotDocument): OverrideRow[] {
  return overrideRows(doc).filter((row) => !row.used);
}

/** The page names a row shows on: "C01, C02". */
export function overridePages(row: OverrideRow): string {
  return row.sheetIds.map(drawingNumber).join(", ");
}

const shortHead = (head: string): string => head.replace(/:\s*$/, "").trim();

function riserFacts(doc: PlotDocument): (item: string, prop: string, kind?: string) => Pick<OverrideRow, "words" | "used" | "sheetIds"> {
  const groups = new Map(riserLayout(doc as unknown as RiserHost).model.groups.map((group) => [group.key, group]));
  const names = new Map((doc.closets ?? []).map((closet) => [closet.id, closet.name]));
  const drawn = allSheets(doc).filter(isRiserSheet).map((sheet) => ({ id: sheet.id, labels: new Set(riserItemsForSheet(doc, sheet).flatMap((item) => (item.kind === "text" && item.label ? [item.label] : []))) }));
  const boxes = allSheets(doc).filter(isRiserSheet).map((sheet) => ({ id: sheet.id, closets: new Set(riserItemsForSheet(doc, sheet).flatMap((one) => (one.kind === "box" && one.trace?.kind === "closet" ? [one.trace.id] : []))) }));
  return (item, prop, kind) => {
    if (kind === "closet") {
      const name = names.get(item);
      const sheetIds = boxes.filter((one) => one.closets.has(item)).map((one) => one.id);
      return name ? { words: `Moved closet: ${name}`, used: sheetIds.length > 0, sheetIds } : { words: "Moved closet: a closet no longer in the job", used: false, sheetIds };
    }
    const group = groups.get(item);
    const sheetIds = drawn.filter((one) => one.labels.has(item)).map((one) => one.id);
    const what = prop === "words" ? "Retyped label" : "Moved label";
    if (!group) return { words: `${what}: a group of Blocks no longer on the riser`, used: false, sheetIds };
    const where = names.get(group.closetId);
    return { words: `${what}: ${where ? `${where}, ` : ""}${shortHead(group.words?.split("\n")[0] ?? group.head)}`, used: sheetIds.length > 0, sheetIds };
  };
}

function legendFacts(doc: PlotDocument): (blockId: string, prop: string, value: unknown) => Pick<OverrideRow, "words" | "used" | "sheetIds"> {
  const rows = new Map(legendRows(doc).map((row) => [row.blockId, row]));
  const sheet = frontSheetOf(doc.sections, "legend");
  return (item, prop, value) => {
    const row = rows.get(legendItemBlock(item));
    const hidden = value === true;
    if (!row) {
      const what = prop === "words" ? "Reworded" : prop === "order" ? "Moved" : hidden ? "Hid" : "Added";
      return { words: `${what} a Legend row for a symbol no longer in the Template`, used: false, sheetIds: [] };
    }
    const name = `${row.code && row.code !== row.plotName ? `${row.code} ` : ""}${row.plotName}`;
    const sheetIds = sheet ? [sheet.id] : [];
    if (prop === "words") return { words: `Reworded Legend row: ${name} reads "${String(value)}"`, used: true, sheetIds };
    if (prop === "order") return { words: `Moved Legend row: ${name}`, used: true, sheetIds };
    return { words: hidden ? `Hid Legend row: ${name}` : `Added Legend row: ${name}${row.placed > 0 ? "" : " (none placed)"}`, used: true, sheetIds };
  };
}
