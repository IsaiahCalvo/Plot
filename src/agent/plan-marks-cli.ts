import { loadBroughtPdf } from "../document/pdf-unlock.ts";
import type { PDFDocument } from "pdf-lib";
import { hideDrawnMarks } from "../document/pdf-drawn-marks.ts";
import { giveFormPictures } from "../document/pdf-form-pictures.ts";
import { countPdfMarks } from "../document/pdf-marks.ts";
import { isLayerHidden, LAYER_CUSTOMER_MARKS } from "../document/layers.ts";
import { decodeUnderlayBytes } from "../document/underlay.ts";
import { drawingNumber, type Sheet } from "../document/sheet.ts";

/**
 * What turning the Plan marks Layer off takes out of each Sheet's plan (KAL-685): how many of the old set's
 * colored shapes and words, or why nothing, so an agent knows the step worked without rendering the page.
 */
export type PlanMarksRow = { readonly sheet: string; readonly marks: number; readonly customerMarks?: number; readonly note?: string };

/**
 * The customer's marks (PDF annotations, pdf-marks.ts) are their own Layer and print on with Plan marks off: Bellmawr's
 * purple arrows and circles still printed after `sheet layer all "Plan marks" --hide` (blind test 02 round 4, gap 2).
 * The row says so and names the step that hides them, while that Layer is still on.
 */
function customerMarksNote(job: string, sheet: string, count: number): string {
  const what = count === 1 ? "1 mark someone drew in a PDF viewer. It still prints" : `${count} marks someone drew in a PDF viewer. They still print`;
  return `Its PDF also has ${what}: hide the Customer marks Layer too, with plot sheet layer "${job}" ${sheet} "Customer marks" --hide.`;
}

export async function planMarksRows(sheets: readonly Sheet[], job = "<job>"): Promise<PlanMarksRow[]> {
  const rows: PlanMarksRow[] = [];
  const loaded = new Map<string, PDFDocument | null>();
  for (const sheet of sheets) {
    const underlay = sheet.viewport.underlay;
    if (!underlay) continue;
    if (underlay.source.kind !== "pdf") {
      // Old markers baked into the picture (a survey report's aerial, blind test 2 job 03 gap 7) need a wipeout each.
      rows.push({ sheet: drawingNumber(sheet.id), marks: 0, note: `Its plan is a picture: it has no marks drawn over it to take out. To cover old markers in the picture itself, put a wipeout on each: plot shape wipeout "${job}" ${drawingNumber(sheet.id)} --box x,y,w,h takes the picture's color round it.` });
      continue;
    }
    const b64 = underlay.source.bytesBase64;
    const key = `${b64.length}|${b64.slice(-64)}`;
    if (!loaded.has(key)) loaded.set(key, await loadBroughtPdf(decodeUnderlayBytes(b64)).catch(() => null));
    const doc = loaded.get(key);
    if (!doc) {
      rows.push({ sheet: drawingNumber(sheet.id), marks: 0, note: "Plot can't read its PDF, so the plan prints as it is." });
      continue;
    }
    const index = Math.min(Math.max(1, underlay.source.page), doc.getPageCount()) - 1;
    const found = hideDrawnMarks(doc, index, true);
    await giveFormPictures(doc, index);
    const customer = isLayerHidden(sheet.layerStates, LAYER_CUSTOMER_MARKS) ? 0 : countPdfMarks(doc, index);
    const notes = [
      ...(found.picture ? [] : ["Its plan is drawn all in lines, with no floor plan picture, so Plot leaves it as it is."]),
      ...(customer ? [customerMarksNote(job, drawingNumber(sheet.id), customer)] : []),
    ];
    rows.push({
      sheet: drawingNumber(sheet.id),
      marks: found.hidden,
      ...(customer ? { customerMarks: customer } : {}),
      ...(notes.length ? { note: notes.join(" ") } : {}),
    });
  }
  return rows;
}
