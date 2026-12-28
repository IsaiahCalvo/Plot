import type { PlotDocument } from "../model.ts";
import type { Sheet } from "../sheet.ts";
import type { GeneratedMark } from "./generated.ts";

/**
 * Lock and Update (BUILD-PLAN slice 13, ux-architecture/page-states.md). A
 * locked page keeps drawing the job as it stood when he locked it: the job is
 * immutable, so the lock keeps that copy (`lockedSources[id]`, plan images left
 * out) and the page draws from it with the same recipe code. Pages locked in
 * one step share one copy. His Shapes, Notes and title block stay live on top.
 */

export type LockedSources = Readonly<Record<string, PlotDocument>>;

type SourceHost = { readonly lockedSources?: LockedSources };

export function isLocked(sheet: Sheet): boolean {
  return sheet.generated?.state === "locked" && Boolean(sheet.generated.lock);
}

/** True for a page Plot draws that can lock: it carries a recipe and key. */
export function canLock(sheet: Sheet): boolean {
  return Boolean(sheet.generated);
}

function sameKey(a: GeneratedMark | undefined, b: GeneratedMark): boolean {
  return Boolean(a && a.recipe === b.recipe && a.key === b.key);
}

/** The copy's own page for a locked page: matched by recipe and key, never by number. */
export function lockedPageIn(source: { readonly sections: readonly { readonly sheets: readonly Sheet[] }[] }, mark: GeneratedMark): Sheet | null {
  for (const section of source.sections) for (const sheet of section.sheets) if (sameKey(sheet.generated, mark)) return sheet;
  return null;
}

/** The job's optional data a page draws from: absent in an older copy means none then, not today's. */
const LOCKED_DATA = ["overrides", "closets", "equipment", "cableRuns", "closetFloorRules", "riser", "mountingHeights", "tableViews", "cableRounding", "cableAllowances", "fireAlarmTieIn", "licenseYears", "doorLicenseYears", "intercomLicenseYears", "licensesOff"] as const;

/** The job copy a locked page draws from, or null (live, or the copy is missing). */
export function lockedSourceOf(host: SourceHost, sheet: Sheet): PlotDocument | null {
  const lock = isLocked(sheet) ? sheet.generated!.lock! : null;
  return lock ? host.lockedSources?.[lock.source] ?? null : null;
}

/**
 * What draws a page: the job and the page itself when live; for a locked
 * page, the copy and the copy's page. Hosts of any shape pass through, so the
 * desk, Issue and the riser all take it at their own call sites.
 */
export function drawSource<H extends object>(host: H, sheet: Sheet): { host: H; sheet: Sheet; locked: boolean } {
  const source = lockedSourceOf(host as SourceHost, sheet);
  const page = source && sheet.generated ? lockedPageIn(source, sheet.generated) : null;
  if (!source || !page) return { host, sheet, locked: false };
  // The job's data the copy did not have yet stays out, so it never leaks in from today's job: a panel
  // port he picked after the lock showed on the locked H02 at once, and it never read Out of date (bughunt 15).
  const blank = Object.fromEntries(LOCKED_DATA.filter((key) => !(key in source)).map((key) => [key, undefined]));
  return { host: { ...(host as object), ...blank, ...source, lockedSources: undefined } as unknown as H, sheet: page, locked: true };
}

/**
 * The job as it stands, to keep for a lock: no plan images (no generated page draws them), no copies inside.
 * Each plan keeps its place and scale with the picture's bytes left out: the Cable Schedule measures runs
 * by the plan's scale, so a copy with no plan printed other lengths and no Pathway column, and a page read
 * "Out of date" the moment he locked it (bughunt 13).
 */
export function lockCopy(document: PlotDocument): PlotDocument {
  const sections = document.sections.map((section) => {
    if (!section.sheets.some((sheet) => sheet.viewport.underlay)) return section;
    return {
      ...section,
      sheets: section.sheets.map((sheet) => {
        const underlay = sheet.viewport.underlay;
        return underlay ? { ...sheet, viewport: { ...sheet.viewport, underlay: { ...underlay, source: { ...underlay.source, bytesBase64: "" } } } } : sheet;
      }),
    };
  });
  const { lockedSources: _copies, ...rest } = document;
  return { ...rest, sections, selection: { kind: "none" } } as PlotDocument;
}

function sourceId(document: PlotDocument, at: string): string {
  const taken = new Set(Object.keys(document.lockedSources ?? {}));
  const base = `lock-${at.replace(/[^0-9]/g, "").slice(0, 14) || "0"}`;
  let id = base;
  for (let n = 2; taken.has(id); n += 1) id = `${base}-${n}`;
  return id;
}

/** The job with each Sheet through one change; the same job when none changed. */
export function withSheets(document: PlotDocument, change: (sheet: Sheet) => Sheet): PlotDocument {
  let touched = false;
  const sections = document.sections.map((section) => {
    let mine = false;
    const sheets = section.sheets.map((sheet) => {
      const next = change(sheet);
      if (next !== sheet) mine = true;
      return next;
    });
    if (!mine) return section;
    touched = true;
    return { ...section, sheets };
  });
  return touched ? { ...document, sections } : document;
}

/** Every lock's copy through one change (Issue fills blank Locations in them as in the job). */
export function withLockedCopies(document: PlotDocument, change: (copy: PlotDocument) => PlotDocument): PlotDocument {
  const all = document.lockedSources;
  if (!all) return document;
  return { ...document, lockedSources: Object.fromEntries(Object.entries(all).map(([id, copy]) => [id, change(copy)])) };
}

/** Copies no page uses any more go, so Update leaves no weight in the PLT. */
export function pruneSources(document: PlotDocument): PlotDocument {
  const all = document.lockedSources;
  if (!all) return document;
  const used = new Set<string>();
  for (const section of document.sections) for (const sheet of section.sheets) if (isLocked(sheet)) used.add(sheet.generated!.lock!.source);
  const ids = Object.keys(all);
  if (ids.every((id) => used.has(id))) return document;
  const kept = Object.fromEntries(ids.filter((id) => used.has(id)).map((id) => [id, all[id]!]));
  if (Object.keys(kept).length > 0) return { ...document, lockedSources: kept };
  const { lockedSources: _gone, ...rest } = document;
  return rest as PlotDocument;
}

export class PageStateError extends Error {}

export type PageStateAction =
  | { readonly type: "lockPages"; readonly sheetIds: readonly string[]; readonly revision?: string }
  | { readonly type: "updatePages"; readonly sheetIds: readonly string[] };

export function isPageStateAction(action: { readonly type: string }): action is PageStateAction {
  return action.type === "lockPages" || action.type === "updatePages";
}

function sheetsNamed(document: PlotDocument, ids: readonly string[]): Sheet[] {
  const all = document.sections.flatMap((section) => section.sheets);
  return ids.map((id) => {
    const sheet = all.find((one) => one.id === id);
    if (!sheet) throw new PageStateError(`There is no Page ${id}.`);
    return sheet;
  });
}

/** Lock: the pages keep this drawing. Update: back to live, Plot's drawing now, his hand changes kept. */
export function applyPageStateAction(document: PlotDocument, action: PageStateAction, now: Date = new Date()): PlotDocument {
  if (action.sheetIds.length === 0) throw new PageStateError("Pick a page first.");
  const picked = sheetsNamed(document, action.sheetIds);
  const plain = picked.find((sheet) => !canLock(sheet));
  if (plain) throw new PageStateError(`${plain.id} is your own Page. Only pages Plot draws lock.`);
  const ids = new Set(picked.map((sheet) => sheet.id));
  if (action.type === "updatePages") {
    const changed = withSheets(document, (sheet) => {
      if (!ids.has(sheet.id) || !isLocked(sheet)) return sheet;
      const { state: _state, lock: _lock, ...mark } = sheet.generated!;
      return { ...sheet, generated: mark };
    });
    return pruneSources(changed);
  }
  const at = now.toISOString();
  const source = sourceId(document, at);
  const revision = action.revision?.trim() ? { revision: action.revision.trim().slice(0, 40) } : {};
  const changed = withSheets(document, (sheet) => {
    if (!ids.has(sheet.id) || isLocked(sheet)) return sheet;
    return { ...sheet, generated: { ...sheet.generated!, state: "locked" as const, lock: { source, at, ...revision } } };
  });
  if (changed === document) return document;
  return pruneSources({ ...changed, lockedSources: { ...(document.lockedSources ?? {}), [source]: lockCopy(document) } });
}
