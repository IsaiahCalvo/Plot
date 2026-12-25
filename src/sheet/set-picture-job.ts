import type { PlotDocument } from "../document/model.ts";
import type { Sheet } from "../document/sheet.ts";

/**
 * The job as it goes to the picture workers (set-picture-worker.ts). A plan's file is most of a job's
 * weight and never changes, so each worker gets it once and the job carries its number instead: an edit
 * then sends kilobytes, not the 99 MB plan again.
 */
export type SlimDocument = PlotDocument & { readonly plansOut: true };

/** Numbers for plan files, by the file's own text. */
export class PlanNumbers {
  private readonly numbers = new Map<string, number>();
  numberOf(bytes: string): number {
    let n = this.numbers.get(bytes);
    if (n === undefined) {
      n = this.numbers.size + 1;
      this.numbers.set(bytes, n);
    }
    return n;
  }
}

function mapPlans(document: PlotDocument, change: (bytes: string) => string): PlotDocument {
  const sheetOf = (sheet: Sheet): Sheet => {
    const underlay = sheet.viewport.underlay;
    if (!underlay) return sheet;
    return { ...sheet, viewport: { ...sheet.viewport, underlay: { ...underlay, source: { ...underlay.source, bytesBase64: change(underlay.source.bytesBase64) } } } } as Sheet;
  };
  return { ...document, sections: document.sections.map((section) => ({ ...section, sheets: section.sheets.map(sheetOf) })) } as PlotDocument;
}

/** Marks a number standing in for a plan's file. No base64 starts with it. */
const SIGN = "#plan:";

export function withoutPlans(document: PlotDocument, numbers: PlanNumbers): { document: SlimDocument; plans: Map<number, string> } {
  const plans = new Map<number, string>();
  const slim = mapPlans(document, (bytes) => {
    if (!bytes) return bytes;
    const n = numbers.numberOf(bytes);
    plans.set(n, bytes);
    return `${SIGN}${n}`;
  });
  return { document: slim as SlimDocument, plans };
}

export function withPlans(document: SlimDocument, plans: ReadonlyMap<number, string>): PlotDocument {
  return mapPlans(document, (bytes) => (bytes.startsWith(SIGN) ? plans.get(Number(bytes.slice(SIGN.length))) ?? "" : bytes));
}

/** What changed in the job since a worker last got it, by its own fields: an edit moves one or two of them. */
export type JobPatch = { readonly set: Partial<PlotDocument>; readonly gone: readonly string[] };

export function jobPatch(before: SlimDocument | null, after: SlimDocument): JobPatch {
  const a = (before ?? {}) as unknown as Record<string, unknown>;
  const b = after as unknown as Record<string, unknown>;
  const set: Record<string, unknown> = {};
  for (const key of Object.keys(b)) if (a[key] !== b[key]) set[key] = b[key];
  return { set: set as Partial<PlotDocument>, gone: Object.keys(a).filter((key) => !(key in b)) };
}

export function withPatch(before: SlimDocument | null, patch: JobPatch): SlimDocument {
  const next = { ...before, ...patch.set } as unknown as Record<string, unknown>;
  for (const key of patch.gone) delete next[key];
  return next as unknown as SlimDocument;
}

/** Fields of the job that never change what a Page draws: what is picked, and where he left each view. */
const NOT_DRAWN = new Set(["selection", "scheduleView", "lastOpenSheetId", "viewportViews"]);

/** True when every Page of the job still draws the same, as far as the job's own fields can tell. */
export function sameDrawings(before: PlotDocument, after: PlotDocument): boolean {
  if (before === after) return true;
  const a = before as unknown as Record<string, unknown>;
  const b = after as unknown as Record<string, unknown>;
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) if (!NOT_DRAWN.has(key) && a[key] !== b[key]) return false;
  return true;
}
