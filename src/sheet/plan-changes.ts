import type { Underlay } from "../document/model.ts";
import { PLAN_CHANGE_OTHER_DRAWING, planChangeBoxIn, planChanges, type PlanChangeBox } from "../document/plan-diff.ts";
import { viewportBoxInches, type Sheet } from "../document/sheet.ts";
import { decodeUnderlayBytes } from "../document/underlay.ts";
import { sameUnderlaySize } from "../document/underlay-carry.ts";
import { underlayLuma } from "../document/underlay-display.ts";
import { pdfjs } from "./pdfjs.ts";
import { pdfRenderOptions } from "./underlay-raster.ts";

/**
 * "What changed in the new plan": after a plan is replaced by a page of the
 * same size, the desk marks where the two differ, as Bluebeam's Overlay Pages
 * does for a re-issued background (document/plan-diff.ts). The marks are the
 * desk's own, for this sitting: they are not in the job, do not print, and go
 * when he hides them, replaces the plan again or opens another job.
 */

/** Pixels on the long side of the pages compared: a door swing and a moved wall read at this size. */
const COMPARE_PX = 1800;

type Shown = { readonly sheetId: string; /** The plan the marks were made for: an undo, another plan or another job on the same Sheet id shows none. */ readonly plan: Underlay["source"]; readonly boxes: readonly PlanChangeBox[] };

let shown: Shown | null = null;

export function shownPlanChanges(): Shown | null {
  return shown;
}

export function clearPlanChanges(): boolean {
  const had = shown !== null;
  shown = null;
  return had;
}

async function lumaOf(underlay: Underlay, width: number, height: number): Promise<Uint8Array | null> {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { alpha: false, willReadFrequently: true });
  if (!context) return null;
  context.fillStyle = "#fff";
  context.fillRect(0, 0, width, height);
  const bytes = decodeUnderlayBytes(underlay.source.bytesBase64);
  if (underlay.source.kind === "pdf") {
    const pdf = await pdfjs.getDocument({ data: bytes.slice(), disableAutoFetch: true, disableStream: true }).promise;
    try {
      const page = await pdf.getPage(Math.min(Math.max(1, underlay.source.page), pdf.numPages));
      const unit = page.getViewport({ scale: 1 });
      await page.render({ canvasContext: context, canvas, viewport: page.getViewport({ scale: width / unit.width }), ...pdfRenderOptions() }).promise;
    } finally {
      await pdf.destroy();
    }
  } else {
    if (typeof createImageBitmap !== "function") return null;
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const bitmap = await createImageBitmap(new Blob([copy], { type: underlay.source.mimeType }));
    try {
      context.drawImage(bitmap, 0, 0, width, height);
    } finally {
      bitmap.close();
    }
  }
  const rgba = context.getImageData(0, 0, width, height).data;
  const luma = new Uint8Array(width * height);
  for (let i = 0; i < luma.length; i += 1) luma[i] = underlayLuma(rgba[i * 4]!, rgba[i * 4 + 1]!, rgba[i * 4 + 2]!);
  return luma;
}

export type PlanCompare =
  /** The two pages are not one drawing revised: sizes differ, or most of the ink did. */
  | { readonly kind: "other" }
  | { readonly kind: "same" }
  | { readonly kind: "changed"; readonly boxes: readonly PlanChangeBox[] };

/** Compare the plan a Sheet had with the one that took its place. Null when either can't be drawn. */
export async function comparePlans(old: Underlay, next: Underlay): Promise<PlanCompare | null> {
  if (old.source.kind !== next.source.kind || !sameUnderlaySize(old.source, next.source)) return { kind: "other" };
  if (old.source.bytesBase64 === next.source.bytesBase64 && old.source.page === next.source.page) return { kind: "same" };
  const long = Math.max(old.source.width, old.source.height, 1);
  const k = COMPARE_PX / long;
  const width = Math.max(1, Math.round(old.source.width * k));
  const height = Math.max(1, Math.round(old.source.height * k));
  try {
    const [before, after] = [await lumaOf(old, width, height), await lumaOf(next, width, height)];
    if (!before || !after) return null;
    const found = planChanges(before, after, width, height);
    if (found.share > PLAN_CHANGE_OTHER_DRAWING) return { kind: "other" };
    return found.boxes.length === 0 ? { kind: "same" } : { kind: "changed", boxes: found.boxes };
  } catch {
    return null;
  }
}

/** Keep the changes for the desk to mark. They stay in fractions of the page, so they follow the plan when it is moved or scaled. */
export function showPlanChanges(sheetId: string, underlay: Underlay, boxes: readonly PlanChangeBox[]): void {
  shown = { sheetId, plan: underlay.source, boxes };
}

function marksFor(sheet: Sheet): Shown | null {
  const source = sheet.viewport.underlay?.source;
  if (!shown || shown.sheetId !== sheet.id || !source) return null;
  return source === shown.plan || (source.bytesBase64 === shown.plan.bytesBase64 && source.page === shown.plan.page) ? shown : null;
}

/** Each mark stands this far off the change it rings, screen pixels at 100%. */
const PAD_PX = 5;

export function renderPlanChangesLayerHtml(input: { sheet: Sheet; pxPerIn: number }): string {
  const marks = marksFor(input.sheet);
  if (!marks) return "";
  const px = input.pxPerIn;
  const view = viewportBoxInches(input.sheet);
  const placement = input.sheet.viewport.underlay!.placement;
  const rects = marks.boxes
    .map((part) => planChangeBoxIn(part, placement))
    .map((box) => `<rect class="plan-change" x="${(box.x * px - PAD_PX).toFixed(1)}" y="${(box.y * px - PAD_PX).toFixed(1)}" width="${(box.w * px + PAD_PX * 2).toFixed(1)}" height="${(box.h * px + PAD_PX * 2).toFixed(1)}" rx="4" />`)
    .join("");
  return `<svg class="plan-changes-layer" data-plan-changes viewBox="0 0 ${view.w * px} ${view.h * px}" aria-hidden="true">${rects}</svg>`;
}

/** The one control the marks have: how many, and a way to put them away. It sits on the frame, so a zoom does not move it. */
export function renderPlanChangesChipHtml(sheet: Sheet): string {
  const marks = marksFor(sheet);
  if (!marks) return "";
  const n = marks.boxes.length;
  return `<button type="button" class="plan-changes-chip" data-hide-plan-changes title="Where the new plan differs from the one it replaced. The marks do not print.">${n} plan ${n === 1 ? "change" : "changes"} marked<span aria-hidden="true"> · </span><u>Hide</u></button>`;
}
