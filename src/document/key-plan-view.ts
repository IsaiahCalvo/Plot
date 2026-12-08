import type { Underlay } from "./underlay.ts";
import { clipUv } from "./underlay-clip.ts";
import { drawingNumber, viewportBoxInches, type Sheet } from "./sheet.ts";
import { planToPaper, type PlanPoint, type PlotViewport } from "./viewports.ts";

/**
 * The key plan as a view (docs/ui/viewports/DESIGN.md, "The key plan as a
 * view"). When one floor takes two or more Sheets cut from the same floor
 * plan (the same PDF page, or the same picture, placed so each Sheet shows
 * its part), the key plan is a small view of that whole floor at a tiny
 * scale: the floor plan itself, each Sheet's part outlined and numbered,
 * and this Sheet's part hatched. It is worked out from the Sheets each time,
 * never stored, so it follows the plan when the plan moves or changes.
 * Sheets cut from different drawings share no picture, so they keep the
 * schematic key plan (plan-furniture.ts).
 */

export type KeyPlanArea = {
  readonly sheetId: string;
  readonly number: string;
  readonly here: boolean;
  /** The Sheet's part, in this Sheet's own Viewport inches (planToPaper of the key view puts it on the paper). */
  readonly rect: { readonly xIn: number; readonly yIn: number; readonly widthIn: number; readonly heightIn: number };
};

export type KeyPlanView = { readonly vp: PlotViewport; readonly areas: readonly KeyPlanArea[] };

/** The biggest the key view's frame grows, paper inches. */
export const KEY_VIEW_MAX = { w: 2.4, h: 1.5 };

// Each Sheet loaded from a file holds its own copy of a plan's bytes, so two
// copies compare letter by letter: megabytes for every Sheet on the floor, on
// every Sheet switch of a big job. The answer is kept per pair of sources.
const sameSeen = new WeakMap<object, WeakMap<object, boolean>>();

function sameDrawing(a: Underlay, b: Underlay): boolean {
  const x = a.source;
  const y = b.source;
  if (x === y) return true;
  if (x.kind !== y.kind || x.page !== y.page || x.bytesBase64.length !== y.bytesBase64.length) return false;
  const seen = sameSeen.get(x)?.get(y);
  if (seen !== undefined) return seen;
  const same = x.bytesBase64 === y.bytesBase64;
  for (const [p, q] of [[x, y], [y, x]] as const) {
    let row = sameSeen.get(p);
    if (!row) sameSeen.set(p, (row = new WeakMap()));
    row.set(q, same);
  }
  return same;
}

type UvRect = { u0: number; v0: number; u1: number; v1: number };

/** The part of the floor plan's page a Sheet's main view shows, 0 to 1 across the page, or null when it shows none. */
function partOf(sheet: Sheet): UvRect | null {
  const u = sheet.viewport.underlay;
  if (!u || !(u.placement.widthIn > 0 && u.placement.heightIn > 0)) return null;
  const box = viewportBoxInches(sheet);
  const p = u.placement;
  // A cropped plan (underlay-clip.ts) shows only its boundary: the rest of the page is not part of the floor.
  const c = clipUv(u);
  const r = {
    u0: Math.min(c.u1, Math.max(c.u0, -p.xIn / p.widthIn)),
    v0: Math.min(c.v1, Math.max(c.v0, -p.yIn / p.heightIn)),
    u1: Math.min(c.u1, Math.max(c.u0, (box.w - p.xIn) / p.widthIn)),
    v1: Math.min(c.v1, Math.max(c.v0, (box.h - p.yIn) / p.heightIn)),
  };
  return r.u1 - r.u0 > 1e-3 && r.v1 - r.v0 > 1e-3 ? r : null;
}

/**
 * The key view for this Sheet, placed with its frame's lower right corner at
 * (right, bottom) in the main view's inches, or null when the floor's Sheets
 * share no floor plan picture.
 */
export function keyPlanView(sheet: Sheet, floor: readonly Sheet[], at: { right: number; bottom: number }): KeyPlanView | null {
  const mine = sheet.viewport.underlay;
  if (!mine) return null;
  const shared = floor.filter((one) => one.viewport.underlay && sameDrawing(one.viewport.underlay, mine));
  if (shared.length < 2 || !shared.some((one) => one.id === sheet.id)) return null;
  const parts = shared.flatMap((one) => {
    const part = partOf(one);
    return part ? [{ one, part }] : [];
  });
  if (parts.length < 2) return null;
  // The whole floor: every part together, in this Sheet's Viewport inches.
  const p = mine.placement;
  const toMine = (r: UvRect) => ({ xIn: p.xIn + r.u0 * p.widthIn, yIn: p.yIn + r.v0 * p.heightIn, widthIn: (r.u1 - r.u0) * p.widthIn, heightIn: (r.v1 - r.v0) * p.heightIn });
  const all = parts.map(({ part }) => toMine(part));
  const x0 = Math.min(...all.map((r) => r.xIn));
  const y0 = Math.min(...all.map((r) => r.yIn));
  const x1 = Math.max(...all.map((r) => r.xIn + r.widthIn));
  const y1 = Math.max(...all.map((r) => r.yIn + r.heightIn));
  const aspect = (x1 - x0) / (y1 - y0);
  const widthIn = Math.min(KEY_VIEW_MAX.w, KEY_VIEW_MAX.h * aspect);
  const heightIn = widthIn / aspect;
  const k = widthIn / (x1 - x0);
  const box = viewportBoxInches(sheet);
  const vp: PlotViewport = {
    id: "key",
    number: 0,
    kind: "key",
    title: "Key Plan",
    frame: { xIn: box.x + at.right - widthIn, yIn: box.y + at.bottom - heightIn, widthIn, heightIn },
    center: { xIn: (x0 + x1) / 2, yIn: (y0 + y1) / 2 },
    k,
    // Key plans print no scale (not to scale), as drafters set them.
    paperInPerWorldIn: null,
    rotationDeg: 0,
    locked: true,
    hiddenLayerIds: [],
    layerOpacity: {},
    clip: { kind: "rect" },
    callout: null,
  };
  const areas = parts.map(({ one, part }) => ({ sheetId: one.id, number: drawingNumber(one.id), here: one.id === sheet.id, rect: toMine(part) }));
  return { vp, areas };
}

/** An area's corners on the paper, through the key view. */
export function keyAreaOnPaper(view: KeyPlanView, area: KeyPlanArea): PlanPoint[] {
  const r = area.rect;
  return [
    { xIn: r.xIn, yIn: r.yIn },
    { xIn: r.xIn + r.widthIn, yIn: r.yIn },
    { xIn: r.xIn + r.widthIn, yIn: r.yIn + r.heightIn },
    { xIn: r.xIn, yIn: r.yIn + r.heightIn },
  ].map((q) => planToPaper(view.vp, q));
}
