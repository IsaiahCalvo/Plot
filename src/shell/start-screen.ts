import { sessionPathOk } from "../document/boot-plot.ts";

/**
 * Settings > General > When the app opens (KAL-1088): Home, or the job open last on this device. It is for a fresh
 * start only. A reload goes back to what the tab had open, and a link opens what it names.
 */
const CHOICE = "plot.start-at";
const LAST = "plot.last-job";
export type StartAt = "last" | "home";

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;
const device = (): Store | null => {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
};

export function readStartAt(store: Store | null = device()): StartAt {
  try {
    return store?.getItem(CHOICE) === "last" ? "last" : "home";
  } catch {
    return "home";
  }
}

export function writeStartAt(next: StartAt, store: Store | null = device()): void {
  try {
    store?.setItem(CHOICE, next);
  } catch {
    // A browser that saves nothing opens on Home.
  }
}

/** The job on screen now, kept for the next start; null on Home forgets nothing. */
export function keepLastJob(path: string | null | undefined, store: Store | null = device()): void {
  if (!sessionPathOk(path)) return;
  try {
    if (store?.getItem(LAST) !== path) store?.setItem(LAST, path);
  } catch {
    // As above.
  }
}

/** The job to open on a fresh start, when that is the choice and the job is still on this device. */
export function lastJobToOpen(plots: readonly string[], store: Store | null = device()): string | null {
  if (readStartAt(store) !== "last") return null;
  try {
    const path = store?.getItem(LAST) ?? null;
    return path && plots.includes(path) ? path : null;
  } catch {
    return null;
  }
}
