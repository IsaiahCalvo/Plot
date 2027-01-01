import type { PlotDocument } from "../model.ts";
import { madeContentOps, type PrintDocument } from "../print.ts";
import { allSheets, type Sheet } from "../sheet.ts";
import { artGeneration, artReady } from "../typical-gen/art.ts";
import { isLocked, lockedSourceOf } from "./page-state.ts";

/**
 * Out of date (slice 13, page-states.md): a locked page whose drawing from
 * its copy differs from what Plot would draw now. Both are drawn the way Issue
 * draws them, without the title block or his Shapes, so a change that does
 * not touch the page never marks it.
 */

/** The page as if it were live: same id and key, no lock. */
export function livePage(sheet: Sheet): Sheet {
  if (!sheet.generated || !isLocked(sheet)) return sheet;
  const { state: _state, lock: _lock, ...mark } = sheet.generated;
  return { ...sheet, generated: mark };
}

const IGNORED = new Set(["selection", "lastOpenSheetId", "viewportViews", "scheduleView", "project"]);

function inputsOf(document: PlotDocument): unknown[] {
  return Object.entries(document)
    .filter(([key]) => !IGNORED.has(key))
    .map(([, value]) => value);
}

const cache = new WeakMap<Sheet, { inputs: unknown[]; stale: boolean }>();

/** True when a locked page no longer matches the job. False for a live page, or when Plot can't draw it yet (art still loading). */
export function pageOutOfDate(document: PlotDocument, sheet: Sheet): boolean {
  if (!isLocked(sheet) || !lockedSourceOf(document, sheet) || !artReady()) return false;
  const inputs = [artGeneration(), ...inputsOf(document)];
  const hit = cache.get(sheet);
  if (hit && hit.inputs.length === inputs.length && hit.inputs.every((value, index) => value === inputs[index])) return hit.stale;
  let stale: boolean;
  try {
    const host = document as unknown as PrintDocument;
    const locked = madeContentOps(host, sheet);
    const live = madeContentOps(host, livePage(sheet));
    stale = locked !== live;
  } catch {
    return false;
  }
  cache.set(sheet, { inputs, stale });
  return stale;
}

/** Every locked page that no longer matches the job, in set order. */
export function outOfDatePages(document: PlotDocument): Sheet[] {
  return allSheets(document).filter((sheet) => pageOutOfDate(document, sheet));
}
