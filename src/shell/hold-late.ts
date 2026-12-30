import type { PlotDocument } from "../document/model.ts";

/**
 * What a paint shows from the whole job (which closet each cable runs to, what the access panels still need), kept as it
 * was while a quick edit's pages are owed (main.ts `pagesLate`). A drop, a nudge or an Undo moved one Device and worked
 * all of it out again before it painted: half the wait on a slow laptop, for words that almost never change. The save
 * that lays the pages out works them out, and asks for a paint when one did change (`heldOwed`).
 *
 * `key` holds what the words read from the pick itself, each compared as it is: another pick, a closet he
 * chose, a field he typed is asked at once.
 */
let late: () => boolean = () => false;

type Kept = { key: readonly unknown[]; value: unknown; owed: ((document: PlotDocument) => unknown) | null };
const kept = new Map<string, Kept>();

export function setHoldLate(when: () => boolean): void {
  late = when;
}

const same = (a: readonly unknown[], b: readonly unknown[]): boolean => a.length === b.length && a.every((item, i) => item === b[i]);

/** How many answers are kept: a note gives a new one with each letter typed in it. */
const KEPT_MOST = 200;

/** `make` reads only the job it is given: after the late pages settle it is asked again with the settled one. */
export function holdLate<T>(name: string, document: PlotDocument, key: readonly unknown[], make: (document: PlotDocument) => T): T {
  const was = kept.get(name);
  key = [document.project.id, ...key];
  if (was && late() && same(was.key, key)) {
    was.owed = make;
    return was.value as T;
  }
  const value = make(document);
  if (!was && kept.size >= KEPT_MOST) kept.delete(kept.keys().next().value!);
  kept.set(name, { key, value, owed: null });
  return value;
}

/** After the late pages settle: true when something on screen is older than the job and has changed since. */
export function heldOwed(document: PlotDocument): boolean {
  let owed = false;
  for (const one of kept.values()) {
    if (!one.owed) continue;
    const now = one.owed(document);
    one.owed = null;
    if (JSON.stringify(now) !== JSON.stringify(one.value)) owed = true;
    one.value = now;
  }
  return owed;
}
