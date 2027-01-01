import { devicesWithoutHidden, isObjectHidden, sheetWithoutHidden, type ObjectView } from "../document/object-isolate.ts";
import type { PlotDocument } from "../document/model.ts";
import type { Sheet } from "../document/sheet.ts";
import { sheetWithoutMarks } from "./marks-hidden.ts";

/**
 * The one Show only these / Hide these view (object-isolate.ts), held for the
 * desk alone: the desk draws, picks and snaps through `deskSheet` and
 * `deskDocument`; the job, print and Issue never see it. Another Page or a
 * reload ends it. No imports from the desk, so any desk file can read it.
 */

let view: ObjectView | null = null;

export function objectView(): ObjectView | null {
  return view;
}

export function setObjectView(next: ObjectView | null): void {
  view = next;
}

/** The view on this Page, or null; one left on another Page goes now. */
export function objectViewOn(sheetId: string | undefined): ObjectView | null {
  if (view && view.sheetId !== sheetId) view = null;
  return view;
}

export function isHiddenOnDesk(sheetId: string, item: { readonly kind: string; readonly id: string }): boolean {
  return isObjectHidden(view, sheetId, item);
}

// Kept per input, so the desk's slot compare and caches see the same copy until the view or the job moves.
const sheets = new WeakMap<Sheet, { view: ObjectView; out: Sheet }>();
const docs = new WeakMap<PlotDocument, { view: ObjectView; sheetId: string; out: PlotDocument }>();

/** The Page as the desk draws, picks and snaps it: its hidden Shapes and Pathways left out. */
export function deskSheet<S extends Sheet | undefined>(whole: S): S {
  // Hide all marks (the View card) comes first: every reader of the desk skips them.
  const sheet = whole && (sheetWithoutMarks(whole) as S);
  if (!sheet || !view || view.sheetId !== sheet.id) return sheet;
  const kept = sheets.get(sheet);
  if (kept?.view === view) return kept.out as S;
  const out = sheetWithoutHidden(view, sheet);
  sheets.set(sheet, { view, out });
  return out as S;
}

/** The job as the desk draws, picks and snaps it on this Page: its hidden Devices left out. */
export function deskDocument<D extends PlotDocument | undefined>(document: D, sheetId: string | undefined): D {
  if (!document || !view || !sheetId || view.sheetId !== sheetId) return document;
  const kept = docs.get(document);
  if (kept?.view === view && kept.sheetId === sheetId) return kept.out as D;
  const out = { ...document, devices: devicesWithoutHidden(view, sheetId, document.devices) as PlotDocument["devices"] };
  docs.set(document, { view, sheetId, out });
  return out as D;
}
