import type { Underlay } from "../document/model.ts";
import { PLAN_CHANGE_OTHER_DRAWING, planChangeBoxIn, planChanges, planShift, type PlanChangeMark } from "../document/plan-diff.ts";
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
 *
 * Open PDF Studio's compare taught three things the first version lacked:
 * the ink itself in two colors (red where the old plan had a line the new one
 * dropped, blue where the new one adds one), a way to step from change to
 * change, and lining the two pages up first when the re-plot moved the whole
 * drawing on the sheet. That last one also offers to slide the new plan back
 * under his Blocks.
 */

/** Pixels on the long side of the pages compared: a door swing and a moved wall read at this size. */
const COMPARE_PX = 1800;

type Shown = {
  readonly sheetId: string;
  /** The plan the marks were made for: an undo, another plan or another job on the same Sheet id shows none. */
  readonly plan: Underlay["source"];
  /** In fractions of the new page, so they sit on its drawing whether or not it was slid back. */
  readonly boxes: readonly PlanChangeMark[];
  /** The removed (red) and added (blue) ink as one see-through picture over the new page, or none. */
  readonly ink: string | null;
  /** The change the arrows last went to, from 0; -1 before the first. */
  at: number;
};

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
  | { readonly kind: "same"; /** Fractions of the page the new drawing moved by, when the re-plot moved it. */ readonly shift?: { readonly x: number; readonly y: number } }
  | {
      readonly kind: "changed";
      /** In fractions of the new page. */
      readonly boxes: readonly PlanChangeMark[];
      readonly ink: string | null;
      /** Fractions of the page the new drawing moved by against the old (right and down are plus), when the re-plot moved it. */
      readonly shift?: { readonly x: number; readonly y: number };
    };

/** Red for ink the new plan dropped, blue for ink it adds: Bluebeam's overlay colors, minus its green. */
const REMOVED_RGB = [217, 45, 32] as const;
const ADDED_RGB = [37, 99, 235] as const;

/** The removed and added ink as a see-through PNG in the new page's frame: old pixel (x, y) lands at (x + dx, y + dy). */
function inkPicture(removed: Uint8Array, added: Uint8Array, width: number, height: number, dx: number, dy: number): string | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) return null;
  const image = context.createImageData(width, height);
  const px = image.data;
  let any = false;
  for (let y = 0; y < height; y += 1) {
    const ty = y + dy;
    if (ty < 0 || ty >= height) continue;
    for (let x = 0; x < width; x += 1) {
      const i = y * width + x;
      const rgb = removed[i] ? REMOVED_RGB : added[i] ? ADDED_RGB : null;
      if (!rgb) continue;
      const tx = x + dx;
      if (tx < 0 || tx >= width) continue;
      const o = (ty * width + tx) * 4;
      px[o] = rgb[0];
      px[o + 1] = rgb[1];
      px[o + 2] = rgb[2];
      px[o + 3] = 255;
      any = true;
    }
  }
  if (!any) return null;
  context.putImageData(image, 0, 0);
  return canvas.toDataURL("image/png");
}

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
    const move = planShift(before, after, width, height);
    const shift = move.dx !== 0 || move.dy !== 0 ? { x: move.dx / width, y: move.dy / height } : undefined;
    const found = planChanges(before, after, width, height, move);
    if (found.share > PLAN_CHANGE_OTHER_DRAWING) return { kind: "other" };
    if (found.boxes.length === 0) return shift ? { kind: "same", shift } : { kind: "same" };
    const boxes = found.boxes.map((box) => ({ ...box, x0: box.x0 + (shift?.x ?? 0), x1: box.x1 + (shift?.x ?? 0), y0: box.y0 + (shift?.y ?? 0), y1: box.y1 + (shift?.y ?? 0) }));
    const ink = found.removed && found.added ? inkPicture(found.removed, found.added, width, height, move.dx, move.dy) : null;
    return shift ? { kind: "changed", boxes, ink, shift } : { kind: "changed", boxes, ink };
  } catch {
    return null;
  }
}

/** How many changes of each kind, in words: "2 new, 1 gone, 1 moved". */
export function planChangeCounts(boxes: readonly PlanChangeMark[]): string {
  const n = (kind: PlanChangeMark["kind"]): number => boxes.filter((box) => box.kind === kind).length;
  const parts = [[n("added"), "new"], [n("removed"), "gone"], [n("both"), "moved"]] as const;
  return parts.filter(([count]) => count > 0).map(([count, word]) => `${count} ${word}`).join(", ");
}

/** Keep the changes for the desk to mark. They stay in fractions of the page, so they follow the plan when it is moved or scaled. */
export function showPlanChanges(sheetId: string, underlay: Underlay, boxes: readonly PlanChangeMark[], ink: string | null = null): void {
  shown = { sheetId, plan: underlay.source, boxes, ink, at: -1 };
}

/**
 * Step to the next (or previous) change: returns its index, for the desk to
 * zoom to, or null when nothing is marked on this Sheet.
 */
export function stepPlanChange(sheet: Sheet, by: 1 | -1): number | null {
  const marks = marksFor(sheet);
  if (!marks || marks.boxes.length === 0) return null;
  const n = marks.boxes.length;
  marks.at = marks.at < 0 ? (by > 0 ? 0 : n - 1) : (marks.at + by + n) % n;
  return marks.at;
}

/** The new plan moved the whole drawing: keep the marks on it after it is slid back by that much. */
export function followPlanChanges(sheetId: string, underlay: Underlay): void {
  if (shown && shown.sheetId === sheetId) shown = { ...shown, plan: underlay.source };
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
  const ink = marks.ink
    ? `<image class="plan-change-ink" href="${marks.ink}" x="${(placement.xIn * px).toFixed(1)}" y="${(placement.yIn * px).toFixed(1)}" width="${(placement.widthIn * px).toFixed(1)}" height="${(placement.heightIn * px).toFixed(1)}" preserveAspectRatio="none" />`
    : "";
  const rects = marks.boxes
    .map((part, index) => ({ box: planChangeBoxIn(part, placement), kind: part.kind, on: index === marks.at, index }))
    .map(({ box, kind, on, index }) => `<rect class="plan-change is-${kind}${on ? " is-current" : ""}" data-plan-change="${index}" x="${(box.x * px - PAD_PX).toFixed(1)}" y="${(box.y * px - PAD_PX).toFixed(1)}" width="${(box.w * px + PAD_PX * 2).toFixed(1)}" height="${(box.h * px + PAD_PX * 2).toFixed(1)}" rx="4" />`)
    .join("");
  return `<svg class="plan-changes-layer" data-plan-changes viewBox="0 0 ${view.w * px} ${view.h * px}" aria-hidden="true">${ink}${rects}</svg>`;
}

const CHEVRON_LEFT = `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>`;
const CHEVRON_RIGHT = `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>`;

/** The marks' controls: step from change to change, what the colors mean, and Hide. It sits on the frame, so a zoom does not move it. */
export function renderPlanChangesChipHtml(sheet: Sheet): string {
  const marks = marksFor(sheet);
  if (!marks) return "";
  const n = marks.boxes.length;
  const where = marks.at >= 0 ? `${marks.at + 1} of ${n}` : `${n} ${n === 1 ? "change" : "changes"}`;
  const key = marks.ink ? `<span class="plan-changes-key"><i class="is-removed" aria-hidden="true"></i>Gone<i class="is-added" aria-hidden="true"></i>New</span>` : "";
  return `<div class="plan-changes-chip" role="group" aria-label="Plan changes">
    <button type="button" class="plan-changes-step" data-plan-change-step="-1" aria-label="Previous change" data-tip="Previous change">${CHEVRON_LEFT}</button>
    <span class="plan-changes-where num" data-tip="${escapeTitle(planChangeCounts(marks.boxes))}. The marks do not print.">${where}</span>
    <button type="button" class="plan-changes-step" data-plan-change-step="1" aria-label="Next change" data-tip="Next change">${CHEVRON_RIGHT}</button>
    ${key}
    <button type="button" class="plan-changes-hide" data-hide-plan-changes>Hide</button>
  </div>`;
}

function escapeTitle(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;");
}
