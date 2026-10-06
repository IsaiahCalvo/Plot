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
export function riserLeftOut(document: PlotDocument, ids: readonly string[]): { count: number; sheets: string } | null {
  const key = ids.join(" ");
  if (restCache && restCache.document === document && restCache.key === key) return restCache.rest;
  const want = new Set(ids);
  const others = new Set(buildRiserModel(document).groups.filter((group) => group.deviceIds.some((id) => want.has(id))).flatMap((group) => group.deviceIds.filter((id) => !want.has(id))));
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
