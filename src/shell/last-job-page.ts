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

/**
 * Where he was on that page: the zoom he chose, and the point of the paper in the middle of what he saw. A reload
 * brought the page back at Fit, and he had to find his spot on the plan again (KAL-1016). Fit keeps nothing:
 * a page at Fit opens at Fit, in a window of any size.
 */
export type JobView = { readonly sheetId: string; readonly zoom: number; readonly xIn: number; readonly yIn: number; /** In the whole set view. */ readonly board?: true };
export const JOB_VIEW_KEY = "plot.job.view.v1";

function views(store: Store | null): [string, JobView][] {
  try {
    const kept: unknown = JSON.parse(store?.getItem(JOB_VIEW_KEY) ?? "[]");
    if (!Array.isArray(kept)) return [];
    return kept.filter((row): row is [string, JobView] => {
      const view = Array.isArray(row) && typeof row[0] === "string" ? (row[1] as Partial<JobView> | null) : null;
      return Boolean(view) && typeof view!.sheetId === "string" && view!.zoom! > 0 && [view!.zoom, view!.xIn, view!.yIn].every((n) => Number.isFinite(n));
    });
  } catch {
    return [];
  }
}

export function lastJobView(path: string, store: Store | null = storage()): JobView | null {
  return views(store).find(([at]) => at === path)?.[1] ?? null;
}

/** Null is Fit: the view kept before goes. */
export function keepJobView(path: string, view: JobView | null, store: Store | null = storage()): void {
  try {
    const rows = views(store);
    const was = rows.find(([at]) => at === path)?.[1] ?? null;
    if (JSON.stringify(was) === JSON.stringify(view)) return;
    const others = rows.filter(([at]) => at !== path);
    store?.setItem(JOB_VIEW_KEY, JSON.stringify((view ? [...others, [path, view]] : others).slice(-MOST)));
  } catch {
    // Private mode: the page opens at Fit.
  }
}
