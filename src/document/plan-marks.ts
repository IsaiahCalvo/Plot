import { isLoadFailure } from "../shell/load-failure.ts";
import { isLayerHidden, LAYER_CUSTOMER_MARKS, LAYER_PLAN_MARKS, type SheetLayerState } from "./layers.ts";
import { decodeUnderlayBytes, type Underlay } from "./underlay.ts";

/**
 * The Plan marks Layer on a Sheet (KAL-685, pdf-drawn-marks.ts). Off, the plan is drawn from its PDF with the
 * old set's marks taken out, on the desk, in the enlarged views and in print. The Layer lives on the Sheet, so
 * what draws the plan is handed the Sheet's plan with this mark on it: the mark is never saved in the job.
 */

export type ShownUnderlay = Underlay & { readonly planMarksOff?: true };

type LayeredSheet = { readonly layerStates?: readonly SheetLayerState[]; readonly viewport: { readonly underlay: Underlay | null } };

/** The Sheet's plan as it shows: marked when it is a PDF and the Plan marks Layer is off. */
export function shownUnderlay(sheet: LayeredSheet, states: readonly SheetLayerState[] | undefined = sheet.layerStates): ShownUnderlay | null {
  const underlay = sheet.viewport.underlay;
  if (!underlay || underlay.source.kind !== "pdf" || !isLayerHidden(states, LAYER_PLAN_MARKS)) return underlay;
  return { ...underlay, planMarksOff: true };
}

/**
 * The plan as an enlarged view shows it: with the old set's marks out when the Sheet or the view turns Plan marks
 * off, and whether the customer's marks draw over it (the Customer marks Layer on for both), as the issued set
 * draws them in every view (KAL-685).
 */
export function viewShownUnderlay(sheet: LayeredSheet, viewHidden: readonly string[] = []): { underlay: ShownUnderlay | null; marks: boolean } {
  const hidden = (layerId: string): boolean => isLayerHidden(sheet.layerStates, layerId) || viewHidden.includes(layerId);
  const base = sheet.viewport.underlay;
  const underlay = base && base.source.kind === "pdf" && hidden(LAYER_PLAN_MARKS) ? { ...base, planMarksOff: true as const } : base;
  return { underlay, marks: Boolean(underlay && underlay.source.kind === "pdf" && !hidden(LAYER_CUSTOMER_MARKS)) };
}

export function planMarksOff(underlay: Underlay | null | undefined): boolean {
  return (underlay as ShownUnderlay | null | undefined)?.planMarksOff === true;
}

/** A word for paint and cache keys: the same plan with its marks off is another picture. */
export function planMarksKey(underlay: Underlay | null | undefined): string {
  return planMarksOff(underlay) ? "|marks-off" : "";
}

/** Filtered files by plan file and page: the newest few, since each is a whole copy of the PDF. */
const filtered = new Map<string, Promise<Uint8Array>>();
const KEEP = 4;

async function withoutMarks(bytes: Uint8Array, page: number): Promise<Uint8Array> {
  const [{ loadBroughtPdf }, { hideDrawnMarks }, { wipeBakedMarks }] = await Promise.all([import("./pdf-unlock.ts"), import("./pdf-drawn-marks.ts"), import("./pdf-baked-marks.ts")]);
  const doc = await loadBroughtPdf(bytes);
  const index = Math.min(Math.max(1, Math.round(page || 1)), doc.getPageCount()) - 1;
  // The marks drawn over the picture, then the ones baked into its pixels (pdf-baked-marks.ts).
  if (hideDrawnMarks(doc, index).picture) await wipeBakedMarks(doc, index);
  return doc.save({ useObjectStreams: false });
}

/**
 * The plan's PDF bytes for pdf.js to draw: the file as placed, or, with the Plan marks Layer off, a copy with
 * the marks taken out of its page (the other pages as they were, so the page number holds). A fresh array each
 * call, since pdf.js takes the one it is handed. A file that will not filter draws as it is.
 */
export async function underlayPdfData(underlay: Underlay): Promise<Uint8Array> {
  const bytes = decodeUnderlayBytes(underlay.source.bytesBase64);
  if (!planMarksOff(underlay)) return bytes.slice();
  const b64 = underlay.source.bytesBase64;
  const key = `${underlay.source.page}|${b64.length}|${b64.slice(0, 48)}|${b64.slice(-48)}`;
  let got = filtered.get(key);
  if (!got) {
    got = withoutMarks(bytes, underlay.source.page).catch((error: unknown) => {
      // A part of Plot that did not load is asked for again next time.
      if (error instanceof Error && isLoadFailure(error.message)) filtered.delete(key);
      return bytes;
    });
    filtered.set(key, got);
    while (filtered.size > KEEP) filtered.delete(filtered.keys().next().value!);
  }
  return (await got).slice();
}
