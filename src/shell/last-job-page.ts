/**
 * A document opens on the page you last looked at, on this device. The job file
 * keeps the page of its last save only, so a document read through and left by
 * Home or another tab went back to its first page (KAL-1016).
 */
export const JOB_PAGE_KEY = "plot.job.page.v1";
/** The oldest go first: this is a convenience, not a record. */
const MOST = 200;

type Store = Pick<Storage, "getItem" | "setItem">;

function storage(): Store | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

function pages(store: Store | null): [string, string][] {
  try {
    const kept: unknown = JSON.parse(store?.getItem(JOB_PAGE_KEY) ?? "[]");
    return Array.isArray(kept) ? kept.filter((row): row is [string, string] => Array.isArray(row) && typeof row[0] === "string" && typeof row[1] === "string") : [];
  } catch {
    return [];
  }
}

/** The page this document was last left on here, or null. */
export function lastJobPage(path: string, store: Store | null = storage()): string | null {
  return pages(store).find(([at]) => at === path)?.[1] ?? null;
}

export function keepJobPage(path: string, sheetId: string, store: Store | null = storage()): void {
  try {
    const rows = pages(store);
    const last = rows[rows.length - 1];
    if (last?.[0] === path && last[1] === sheetId) return;
    store?.setItem(JOB_PAGE_KEY, JSON.stringify([...rows.filter(([at]) => at !== path), [path, sheetId]].slice(-MOST)));
  } catch {
    // Private mode: the page of the last save.
  }
}
