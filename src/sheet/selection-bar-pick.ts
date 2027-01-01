import type { PlotDocument } from "../document/model.ts";
import { selectedDeviceIds } from "../document/select.ts";
import { outlineSelectors } from "../document/where-shown.ts";
import { buildRiserModel } from "../document/riser/riser-model.ts";
import { drawingNumber } from "../document/sheet.ts";

/**
 * Where the selection bar's pick came from (slice 16 of
 * docs/ui/ux-architecture/BUILD-PLAN.md), and where on screen it sits.
 *
 * - **plan:** the pick is on the open plan Sheet; the bar sits over its marks.
 * - **page:** the open page is one Plot draws (a riser, a wall layout, a panel
 *   layout, a schedule Sheet, a detail) and the pick is its Devices on their
 *   plan Sheet (slice 3); the bar sits over the outlined spots.
 * - **grid:** rows were picked in a table (the dock's grid or a split view
 *   pane's); the bar sits over the picked rows.
 */
export type BarMode = "plan" | "page" | "grid";

export type Box = { left: number; top: number; right: number; bottom: number };

let gridOrigin: HTMLElement | null = null;

/** A table grid just sent a row pick: the bar follows its rows until the next press on a page. */
export function notePickFromGrid(host: HTMLElement | null): void {
  gridOrigin = host;
}

/** The grid the pick came from, while it is on screen. */
export function pickGrid(): HTMLElement | null {
  return gridOrigin?.isConnected ? gridOrigin : null;
}

/** The Devices picked on a plan Sheet other than the open page, or none. */
export function pagePickIds(document: PlotDocument, openSheetId: string): string[] {
  const selection = document.selection;
  if (selection.kind !== "pick" || selection.sheetId === openSheetId) return [];
  return selectedDeviceIds(selection);
}

let cache: { document: PlotDocument; key: string; selector: string } | null = null;

/** One selector for every spot on a page that shows these Devices (the outline's own). */
export function spotSelector(document: PlotDocument, ids: readonly string[]): string {
  const key = ids.join(" ");
  if (cache && cache.document === document && cache.key === key) return cache.selector;
  const selector = outlineSelectors(document, ids).join(", ");
  cache = { document, key, selector };
  return selector;
}

let restCache: { document: PlotDocument; key: string; rest: { count: number; sheets: string } | null } | null = null;

/**
 * A riser group picked from its page picks only its Devices on one plan Sheet
 * (slice 3); this is how many of its others are left out, and where.
 */
export function riserLeftOut(document: PlotDocument, ids: readonly string[], also: readonly string[] = []): { count: number; sheets: string } | null {
  const key = `${ids.join(" ")}|${also.join(" ")}`;
  if (restCache && restCache.document === document && restCache.key === key) return restCache.rest;
  const want = new Set(ids);
  // A group picked beside the pick (riser-also-pick.ts) has all its Devices on another plan.
  const others = new Set(buildRiserModel(document).groups.filter((group) => also.includes(group.key) || group.deviceIds.some((id) => want.has(id))).flatMap((group) => group.deviceIds.filter((id) => !want.has(id))));
  const sheets = [...new Set(document.devices.flatMap((device) => (others.has(device.id) && device.placement.kind === "placed" ? [device.placement.sheetId] : [])))];
  const count = document.devices.filter((device) => others.has(device.id) && device.placement.kind === "placed").length;
  const rest = count > 0 ? { count, sheets: sheets.map((id) => drawingNumber(id)).join(", ") } : null;
  restCache = { document, key, rest };
  return rest;
}

/** The drawn spots on this page that show the picked Devices. */
export function pageSpots(root: ParentNode, document: PlotDocument, ids: readonly string[]): Element[] {
  const selector = spotSelector(document, ids);
  if (!selector) return [];
  try {
    return [...root.querySelectorAll(selector)];
  } catch {
    return [];
  }
}

/** The rows of the picked Devices in a grid. */
export function gridRows(host: HTMLElement): Element[] {
  return [...host.querySelectorAll("tbody tr.is-linked")];
}

/**
 * The screen box the bar sits by: around every spot in view. A riser group's
 * lines can run the height of the page, so when the spots stand taller than
 * half the view, the top one in view is the anchor.
 */
export function anchorBox(nodes: readonly Element[], view: Box): Box | null {
  // Each spot is cut to the view: a table row runs wider than its scroll box, and the bar centers on what shows.
  const rects = nodes
    .map((node) => node.getBoundingClientRect())
    .filter((r) => (r.width > 0 || r.height > 0) && r.right >= view.left && r.left <= view.right && r.bottom >= view.top && r.top <= view.bottom)
    .map((r) => ({ left: Math.max(r.left, view.left), top: Math.max(r.top, view.top), right: Math.min(r.right, view.right), bottom: Math.min(r.bottom, view.bottom), height: Math.min(r.bottom, view.bottom) - Math.max(r.top, view.top) }));
  if (rects.length === 0) return null;
  const all = {
    left: Math.min(...rects.map((r) => r.left)),
    top: Math.min(...rects.map((r) => r.top)),
    right: Math.max(...rects.map((r) => r.right)),
    bottom: Math.max(...rects.map((r) => r.bottom)),
  };
  if (all.bottom - all.top <= (view.bottom - view.top) / 2) return all;
  const small = rects.filter((r) => r.height <= (view.bottom - view.top) / 2);
  const top = (small.length > 0 ? small : rects).reduce((a, b) => (b.top < a.top ? b : a));
  return { left: top.left, top: top.top, right: top.right, bottom: top.bottom };
}


const overlaps = (a: Box, b: Box): boolean => a.right > b.left && a.left < b.right && a.bottom > b.top && a.top < b.bottom;

/** The chrome that floats over the canvas, which a bar by the pick keeps off: page tabs, mode strip, dock, and the left panel in a narrow window. */
export const FLOATING_CHROME = "[data-sheet-tab-rail], .mode-strip, .command-bar, .command-card, [data-dock], [data-bottom-strip], [data-left-panel-host]";

export function planPickElements(desk: Element): Element[] {
  return [...desk.querySelectorAll(".device-mark.is-selected, .shape-mark.is-selected, [data-shape-handles] > .handle-layer, [data-resize-layer] > *")];
}

/**
 * The pick's own handles, one by one: the lines and wide invisible targets along a mark's edges are longer than any
 * handle and are left out. The bar keeps off these alone when it has to lie inside a mark that fills the view.
 */
const HANDLE_MAX_PX = 48;
export function pickHandleElements(desk: Element): Element[] {
  return [...desk.querySelectorAll("[data-shape-handles] > .handle-layer *, [data-resize-layer] *, [data-resize-layer] > *")].filter((node) => {
    const { width, height } = node.getBoundingClientRect();
    return width > 0 && height > 0 && width <= HANDLE_MAX_PX && height <= HANDLE_MAX_PX;
  });
}

/** A picked camera's or radio's turn handle, out along its view: the bar keeps off it, but sits by the mark. */
export function turnHandleElements(desk: Element): Element[] {
  return [...desk.querySelectorAll("circle[data-cone-handle], circle[data-range-handle]")];
}

/** Reuse the preferred spot if it is clear, else try the free strips beside the pick. */
export function unobstructedBarSpot(
  preferred: { left: number; top: number }, view: Box, protectedBoxes: readonly Box[], w: number, h: number, gap: number,
): { left: number; top: number } | null {
  const minX = view.left + gap, maxX = view.right - gap - w;
  const minY = view.top + gap, maxY = view.bottom - gap - h;
  if (minX > maxX || minY > maxY) return null;
  const pads = protectedBoxes
    .filter((r) => r.right >= view.left && r.left <= view.right && r.bottom >= view.top && r.top <= view.bottom)
    .map((r) => ({ left: r.left - gap, right: r.right + gap, top: r.top - gap, bottom: r.bottom + gap }));
  const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
  const x = clamp(preferred.left, minX, maxX), y = clamp(preferred.top, minY, maxY);
  const clear = (left: number, top: number) => !pads.some((r) => overlaps({ left, top, right: left + w, bottom: top + h }, r));
  if (clear(x, y)) return { left: x, top: y };
  // In each horizontal strip, the closest legal x is either the preferred x
  // or flush with an obstacle. Merge occupied intervals as we walk across.
  const tops = new Set([y, minY, maxY, ...pads.flatMap((r) => [r.top - h, r.bottom])]);
  const byLeft = [...pads].sort((a, b) => a.left - b.left);
  let best: { left: number; top: number } | null = null;
  let distance = Infinity;
  for (const top of tops) {
    if (top < minY || top > maxY || (top - y) ** 2 >= distance) continue;
    let start = minX;
    const consider = (end: number) => {
      if (start > end) return;
      const left = clamp(x, start, end);
      const score = (left - x) ** 2 + (top - y) ** 2;
      if (score < distance) { best = { left, top }; distance = score; }
    };
    for (const r of byLeft) {
      if (r.top >= top + h || r.bottom <= top || r.right < start) continue;
      consider(Math.min(maxX, r.left - w));
      start = Math.max(start, r.right);
      if (start > maxX) break;
    }
    consider(maxX);
  }
  return best;
}

/**
 * Where the bar lies when the pick leaves no room beside it (a mark that fills the view, or a zoom into a picked
 * one): inside the mark, near the top of what shows of it, off its handles and the desk's own chrome. The bar went
 * away there, and every choice for the mark with it.
 */
export function insideBarSpot(marks: readonly Box[], view: Box, handles: readonly Box[], w: number, h: number, gap: number): { left: number; top: number } | null {
  const shown = marks.map((r) => ({ left: Math.max(r.left, view.left), right: Math.min(r.right, view.right), top: Math.max(r.top, view.top), bottom: Math.min(r.bottom, view.bottom) }));
  const area = (r: Box): number => Math.max(0, r.right - r.left) * Math.max(0, r.bottom - r.top);
  // The biggest part on screen is the mark: its handles, and the pin in its middle, are among the boxes too.
  const { left, right, top } = shown.reduce((a, b) => (area(b) > area(a) ? b : a));
  return unobstructedBarSpot({ left: (left + right) / 2 - w / 2, top: top + 2 * gap }, view, handles, w, h, gap);
}

/** How far from the pick, in screen pixels, the bar may move to find clear paper. */
const BAR_REACH_PX = 160;

/**
 * Where the bar sits on a page Plot draws (UI audit 7): centred above the pick
 * when that covers no page words; else the nearest clear spot above or under
 * the pick (next to some word's edge, within reach), centred or lined up with
 * the pick's left or right edge; else the spot that covers the fewest words.
 * `words` are the page's words on screen outside the pick; `blocks` (the page
 * tabs, the dock) are never covered.
 */
export function clearBarSpot(input: { readonly box: Box; readonly view: Box; readonly left: number; readonly w: number; readonly h: number; readonly gap: number; readonly words: readonly Box[]; readonly blocks?: readonly Box[] }): { left: number; top: number } {
  const { box, view, w, h, gap, words } = input;
  const blocks = input.blocks ?? [];
  const at = (left: number, top: number): Box => ({ left, right: left + w, top, bottom: top + h });
  const above = box.top - gap - h;
  const below = box.bottom + gap;
  const first = { left: input.left, top: above >= view.top + gap ? above : Math.min(below, view.bottom - h - gap) };
  const clamp = (left: number): number => Math.min(Math.max(left, view.left + gap), view.right - w - gap);
  const lefts = [...new Set([input.left, clamp(box.left), clamp(box.right - w)])];
  const tops = [above, below, ...words.flatMap((word) => [word.top - gap - h, word.bottom + gap]), ...blocks.map((block) => block.bottom + gap)]
    .filter((top) => top + h <= box.top - gap + 0.5 || top >= box.bottom + gap - 0.5)
    .filter((top) => top >= view.top + gap && top + h <= view.bottom - gap)
    .filter((top) => Math.min(Math.abs(box.top - (top + h)), Math.abs(top - box.bottom)) <= BAR_REACH_PX);
  const away = (top: number): number => (top < box.top ? box.top - (top + h) : top - box.bottom);
  const scored = lefts
    .flatMap((left) => tops.map((top) => ({ left, top })))
    .filter((spot) => !blocks.some((block) => overlaps(at(spot.left, spot.top), block)))
    .map((spot) => ({ ...spot, hits: words.filter((word) => overlaps(at(spot.left, spot.top), word)).length, cost: away(spot.top) + Math.abs(spot.left - input.left) / 4 }));
  if (scored.length === 0) return first;
  const best = scored.reduce((a, b) => (b.hits < a.hits || (b.hits === a.hits && b.cost < a.cost) ? b : a));
  return { left: best.left, top: best.top };
}


/**
 * The first room that holds the bar (a docked schedule's head, then the band
 * under its buttons; UI audit 33): right-aligned there and centered top to
 * bottom. Null when none is wide and tall enough, and the bar goes by the rows.
 */
export function slotSpot(slots: readonly Box[], w: number, h: number): { left: number; top: number } | null {
  const room = slots.find((slot) => slot.right - slot.left >= w && slot.bottom - slot.top >= h);
  return room ? { left: room.right - w, top: room.top + (room.bottom - room.top - h) / 2 } : null;
}
