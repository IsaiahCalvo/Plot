import { viewportBoxInches, type Sheet } from "../document/sheet.ts";

/**
 * Where Find last landed on the plan's own words: a ring round them, so the
 * eye finds "ELEC 104" on a busy floor after the zoom. Like the plan-change
 * marks it is the desk's own, for this sitting: not in the job, never printed,
 * and gone at the next click.
 */

type Found = { readonly sheetId: string; readonly box: { readonly x0: number; readonly y0: number; readonly x1: number; readonly y1: number } };

let found: Found | null = null;

export function markFoundWords(sheetId: string, box: Found["box"]): void {
  found = { sheetId, box };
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
  if (!found || found.sheetId !== input.sheet.id) return "";
  const px = input.pxPerIn;
  const view = viewportBoxInches(input.sheet);
  const { x0, y0, x1, y1 } = found.box;
  return `<svg class="find-mark-layer" data-find-mark-layer viewBox="0 0 ${view.w * px} ${view.h * px}" aria-hidden="true"><rect class="find-mark" data-find-mark x="${(x0 * px - PAD_PX).toFixed(1)}" y="${(y0 * px - PAD_PX).toFixed(1)}" width="${((x1 - x0) * px + PAD_PX * 2).toFixed(1)}" height="${((y1 - y0) * px + PAD_PX * 2).toFixed(1)}" rx="3" /></svg>`;
}
