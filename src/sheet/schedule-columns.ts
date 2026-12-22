import type { OpenScheduleKind } from "../document/schedule.ts";

/**
 * Hide a Schedule column on screen, as Excel's Hide does. It is how he looks
 * at the table, not what the table holds: the column stays in the Project,
 * in Excel export and import (rows match by Tag across every column), and in
 * the issued PDF. So it lives in this browser, beside the grid, and not in
 * the job file or its undo history. Tag is the row's identity and never hides.
 */

type Store = Pick<Storage, "getItem" | "setItem">;

function keyOf(kind: OpenScheduleKind): string {
  return `plot.schedule.hidden.${kind}`;
}

function storage(): Store | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

export function hiddenColumns(kind: OpenScheduleKind, store: Store | null = storage()): string[] {
  try {
    const raw = store?.getItem(keyOf(kind));
    const list = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(list) ? list.filter((item): item is string => typeof item === "string" && item !== "tag") : [];
  } catch {
    return [];
  }
}

export function setColumnHidden(kind: OpenScheduleKind, key: string, hidden: boolean, store: Store | null = storage()): string[] {
  if (key === "tag") {
    return hiddenColumns(kind, store);
  }
  const now = new Set(hiddenColumns(kind, store));
  if (hidden) now.add(key);
  else now.delete(key);
  const next = [...now];
  try {
    store?.setItem(keyOf(kind), JSON.stringify(next));
  } catch {
    // A private window keeps no storage; the column still hides until the grid is rebuilt.
  }
  return next;
}

export function showAllColumns(kind: OpenScheduleKind, store: Store | null = storage()): void {
  try {
    store?.setItem(keyOf(kind), "[]");
  } catch {
    // Nothing kept, nothing to clear.
  }
}

/**
 * The widths he dragged a Schedule's columns to, by column key, as Excel keeps them (tester C#23: a dragged
 * Location column snapped back on reload while the dock's height stayed). Like a hidden column, it is how he
 * looks at the table, so it lives in this browser and not in the job file. A column with no width here fits
 * its words when the table opens.
 */
function widthsKey(kind: OpenScheduleKind): string {
  return `plot.schedule.widths.${kind}`;
}

export function storedColumnWidths(kind: OpenScheduleKind, store: Store | null = storage()): Map<string, number> {
  try {
    const raw = store?.getItem(widthsKey(kind));
    const saved = raw ? (JSON.parse(raw) as unknown) : null;
    if (!saved || typeof saved !== "object" || Array.isArray(saved)) return new Map();
    return new Map(Object.entries(saved as Record<string, unknown>).filter((entry): entry is [string, number] => typeof entry[1] === "number" && Number.isFinite(entry[1]) && entry[1] >= 20 && entry[1] <= 2000));
  } catch {
    return new Map();
  }
}

export function storeColumnWidths(kind: OpenScheduleKind, widths: ReadonlyMap<string, number>, store: Store | null = storage()): void {
  if (widths.size === 0) return;
  const next = storedColumnWidths(kind, store);
  for (const [key, width] of widths) if (key && Number.isFinite(width) && width > 0) next.set(key, Math.round(width));
  try {
    store?.setItem(widthsKey(kind), JSON.stringify(Object.fromEntries(next)));
  } catch {
    // A private window keeps no storage; the width holds until the grid is rebuilt.
  }
}

type HeaderMenuItem = { title: string; onclick?: () => void; type?: "line"; disabled?: boolean };

/** The header's right-click rows: hide this one, or bring them all back. */
export function headerMenuItems(input: {
  kind: OpenScheduleKind;
  column: { key: string; title: string } | undefined;
  onHide: (key: string) => void;
  onShowAll: () => void;
  store?: Store | null;
}): HeaderMenuItem[] {
  const hidden = hiddenColumns(input.kind, input.store === undefined ? storage() : input.store);
  const items: HeaderMenuItem[] = [];
  const column = input.column;
  if (column) {
    items.push(
      column.key === "tag"
        // Plot matches rows by it. In the header's own word, and short: the menu cut the longer line off.
        ? { title: `${column.title} always shows`, disabled: true }
        : { title: `Hide ${column.title}`, onclick: () => input.onHide(column.key) },
    );
  }
  items.push({ title: hidden.length > 0 ? `Show all columns (${hidden.length} hidden)` : "Show all columns", disabled: hidden.length === 0, onclick: input.onShowAll });
  return items;
}
