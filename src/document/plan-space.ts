import type { Device } from "./device.ts";
import type { Sheet } from "./sheet.ts";
import { sheetPlanScale } from "./view-cone-resolve.ts";
import type { UnderlaySource } from "./underlay.ts";

/**
 * One floor plan cut over two or more Sheets (the same PDF page or picture placed on each, as the key
 * plan reads it): a gateway on one Sheet still serves a lock a few feet away on the next. South Amboy's
 * B01 to B03 split one aerial, and the reach check sent Room 431's locks to a gateway 52 ft off on their
 * own Sheet when theirs sat 15 ft away on B02 (Nov 9 audit). Distances here are real feet on the drawing.
 */

const same = new WeakMap<UnderlaySource, WeakMap<UnderlaySource, boolean>>();

/** Two Sheets' floor plans are the same page of the same file. The answer is kept: the bytes are long. */
export function sameDrawingSource(a: UnderlaySource, b: UnderlaySource): boolean {
  if (a === b) return true;
  const known = same.get(a)?.get(b);
  if (known !== undefined) return known;
  const is = a.kind === b.kind && a.page === b.page && a.bytesBase64.length === b.bytesBase64.length && a.bytesBase64 === b.bytesBase64;
  for (const [x, y] of [[a, b], [b, a]] as const) {
    if (!same.has(x)) same.set(x, new WeakMap());
    same.get(x)!.set(y, is);
  }
  return is;
}

function perFt(sheet: Sheet): number | null {
  const scale = sheetPlanScale(sheet);
  return scale && scale > 0 && Number.isFinite(scale) ? scale * 12 : null;
}

/** Real feet from the top left of the Sheet's floor plan page to a point on the Sheet, or null with no plan or scale. */
function onDrawing(sheet: Sheet, at: { xIn: number; yIn: number }): { xFt: number; yFt: number } | null {
  const plan = sheet.viewport.underlay;
  const k = perFt(sheet);
  if (!plan || !k) return null;
  return { xFt: (at.xIn - plan.placement.xIn) / k, yFt: (at.yIn - plan.placement.yIn) / k };
}

/**
 * Real feet between two placed Devices: on one scaled Sheet, or on two Sheets cut from the same floor
 * plan. Null when they share no drawing or a Sheet has no scale.
 */
export function feetAcrossSheets(sheets: readonly Sheet[], a: Device, b: Device): number | null {
  const p = a.placement;
  const q = b.placement;
  if (p.kind !== "placed" || q.kind !== "placed") return null;
  const mine = sheets.find((sheet) => sheet.id === p.sheetId);
  if (!mine) return null;
  if (p.sheetId === q.sheetId) {
    const k = perFt(mine);
    return k ? Math.hypot(p.xIn - q.xIn, p.yIn - q.yIn) / k : null;
  }
  const theirs = sheets.find((sheet) => sheet.id === q.sheetId);
  const one = mine.viewport.underlay;
  const two = theirs?.viewport.underlay;
  if (!theirs || !one || !two || !sameDrawingSource(one.source, two.source)) return null;
  const here = onDrawing(mine, p);
  const there = onDrawing(theirs, q);
  return here && there ? Math.hypot(here.xFt - there.xFt, here.yFt - there.yFt) : null;
}

/** The other Sheets cut from this Sheet's floor plan. */
export function sheetsOfSameDrawing(sheets: readonly Sheet[], sheet: Sheet): Sheet[] {
  const mine = sheet.viewport.underlay;
  if (!mine) return [];
  return sheets.filter((one) => one.id !== sheet.id && !!one.viewport.underlay && sameDrawingSource(one.viewport.underlay.source, mine.source));
}
