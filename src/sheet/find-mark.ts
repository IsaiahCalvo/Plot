import { viewportBoxInches, type Sheet } from "../document/sheet.ts";

/**
 * Where Find last landed on the plan's own words: a ring round them, so the
 * eye finds "ELEC 104" on a busy floor after the zoom. Like the plan-change
 * marks it is the desk's own, for this sitting: not in the job, never printed,
 * and gone at the next click.
 */

type Found = { readonly sheetId: string; readonly box: { readonly x0: number; readonly y0: number; readonly x1: number; readonly y1: number }; readonly paper: boolean };

let found: Found | null = null;

/** `paper`: the box is in paper inches (words Plot prints), not in the Viewport's (words on the plan). */
export function markFoundWords(sheetId: string, box: Found["box"], paper = false): void {
  found = { sheetId, box, paper };
}

/** True when there was a ring to take away. */
export function clearFoundWords(): boolean {
  const had = found !== null;
  found = null;
  return had;
}

/** The ring stands this far off the words, screen pixels at 100%. */
const PAD_PX = 4;

export function renderFindMarkHtml(input: { sheet: Sheet; pxPerIn: number }): string {
  return ringHtml(input, viewportBoxInches(input.sheet), false);
}

/** The same ring over the whole paper, for words Plot prints: the title block stands outside the Viewport. */
export function renderPaperFindMarkHtml(input: { sheet: Sheet; pxPerIn: number }): string {
  const paper = input.sheet.template.paper;
  return ringHtml(input, { w: paper.widthIn, h: paper.heightIn }, true);
}

function ringHtml(input: { sheet: Sheet; pxPerIn: number }, view: { readonly w: number; readonly h: number }, paper: boolean): string {
  if (!found || found.sheetId !== input.sheet.id || found.paper !== paper) return "";
  const px = input.pxPerIn;
  const { x0, y0, x1, y1 } = found.box;
  return `<svg class="find-mark-layer" data-find-mark-layer viewBox="0 0 ${view.w * px} ${view.h * px}" aria-hidden="true"><rect class="find-mark" data-find-mark x="${(x0 * px - PAD_PX).toFixed(1)}" y="${(y0 * px - PAD_PX).toFixed(1)}" width="${((x1 - x0) * px + PAD_PX * 2).toFixed(1)}" height="${((y1 - y0) * px + PAD_PX * 2).toFixed(1)}" rx="3" /></svg>`;
}
