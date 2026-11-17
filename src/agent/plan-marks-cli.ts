import { PDFDocument } from "pdf-lib";
import { hideDrawnMarks } from "../document/pdf-drawn-marks.ts";
import { decodeUnderlayBytes } from "../document/underlay.ts";
import { drawingNumber, type Sheet } from "../document/sheet.ts";

/**
 * What turning the Plan marks Layer off takes out of each Sheet's plan (KAL-685): how many of the old set's
 * colored shapes and words, or why nothing, so an agent knows the step worked without rendering the page.
 */
export type PlanMarksRow = { readonly sheet: string; readonly marks: number; readonly note?: string };

export async function planMarksRows(sheets: readonly Sheet[]): Promise<PlanMarksRow[]> {
  const rows: PlanMarksRow[] = [];
  const loaded = new Map<string, PDFDocument | null>();
  for (const sheet of sheets) {
    const underlay = sheet.viewport.underlay;
    if (!underlay) continue;
    if (underlay.source.kind !== "pdf") {
      rows.push({ sheet: drawingNumber(sheet.id), marks: 0, note: "Its plan is a picture: it has no marks drawn over it to take out." });
      continue;
    }
    const b64 = underlay.source.bytesBase64;
    const key = `${b64.length}|${b64.slice(-64)}`;
    if (!loaded.has(key)) loaded.set(key, await PDFDocument.load(decodeUnderlayBytes(b64), { updateMetadata: false }).catch(() => null));
    const doc = loaded.get(key);
    if (!doc) {
      rows.push({ sheet: drawingNumber(sheet.id), marks: 0, note: "Plot can't read its PDF, so the plan prints as it is." });
      continue;
    }
    const index = Math.min(Math.max(1, underlay.source.page), doc.getPageCount()) - 1;
    const found = hideDrawnMarks(doc, index, true);
    rows.push({
      sheet: drawingNumber(sheet.id),
      marks: found.hidden,
      ...(found.picture ? {} : { note: "Its plan is drawn all in lines, with no floor plan picture, so Plot leaves it as it is." }),
    });
  }
  return rows;
}
