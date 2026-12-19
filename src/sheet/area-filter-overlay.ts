import type { Point } from "../document/geom.ts";
import { viewportBoxInches, type Sheet } from "../document/sheet.ts";
import { PX_PER_IN } from "./camera.ts";
import "../styles/area-filter.css";

/**
 * The area on the plan, drawn over the open Sheet's Viewport: the outline being picked, and the area
 * that filters the schedule while it does. Its own layer beside the draw overlay, so no command's
 * overlay paint wipes it. Viewport inches, as the draw overlay counts.
 */

export type AreaDraft = { readonly points: readonly Point[]; readonly cursor: Point | null; readonly box: boolean };

function n(value: number): string {
  return Number.isFinite(value) ? String(Math.round(value * 1000) / 1000) : "0";
}

function pathOf(points: readonly Point[], closed: boolean): string {
  const d = points.map((p, i) => `${i === 0 ? "M" : "L"}${n(p.xIn * PX_PER_IN)} ${n(p.yIn * PX_PER_IN)}`).join(" ");
  return closed ? `${d} Z` : d;
}

function boxPoints(a: Point, b: Point): Point[] {
  return [a, { xIn: b.xIn, yIn: a.yIn }, b, { xIn: a.xIn, yIn: b.yIn }];
}

/** The overlay's markup: the filtering area (dashed), then the draft with its picked points. */
export function areaOverlaySvg(shown: readonly Point[] | null, draft: AreaDraft | null, zoom = 1): string {
  const parts: string[] = [];
  if (shown && shown.length >= 3) parts.push(`<path class="area-shape" stroke-width="1.5" stroke-dasharray="6 4" d="${pathOf(shown, true)}"/>`);
  if (draft) {
    const live = draft.cursor ? [...draft.points, draft.cursor] : [...draft.points];
    if (draft.box && live.length >= 2) {
      parts.push(`<path class="area-shape" stroke-width="1.5" d="${pathOf(boxPoints(live[0]!, live[live.length - 1]!), true)}"/>`);
    } else if (live.length >= 2) {
      parts.push(`<path class="${live.length >= 3 ? "area-shape" : "area-rubber"}" stroke-width="1.5" d="${pathOf(live, live.length >= 3)}"/>`);
    }
    for (const p of draft.box ? draft.points.slice(0, 1) : draft.points) {
      parts.push(`<circle class="area-dot" stroke-width="1.5" r="${n(4 / Math.max(zoom, 1e-3))}" vector-effect="non-scaling-stroke" cx="${n(p.xIn * PX_PER_IN)}" cy="${n(p.yIn * PX_PER_IN)}"/>`);
    }
  }
  return parts.join("");
}

/** Find or make the layer in the open desk's Viewport. Null when the desk shows no Viewport. */
function layerFor(root: ParentNode, sheet: Sheet): SVGSVGElement | null {
  const draw = root.querySelector<SVGSVGElement>("[data-desk] [data-viewport] [data-draw-overlay]");
  const host = draw?.parentElement;
  if (!host) return null;
  let layer = host.querySelector<SVGSVGElement>(":scope > [data-area-overlay]");
  if (!layer) {
    layer = window.document.createElementNS("http://www.w3.org/2000/svg", "svg");
    layer.setAttribute("class", "area-filter-overlay");
    layer.setAttribute("aria-hidden", "true");
    layer.dataset.areaOverlay = "";
    draw.after(layer);
  }
  const view = viewportBoxInches(sheet);
  const box = `0 0 ${n(view.w * PX_PER_IN)} ${n(view.h * PX_PER_IN)}`;
  if (layer.getAttribute("viewBox") !== box) layer.setAttribute("viewBox", box);
  return layer;
}

/**
 * Paint the area layer for the open Sheet; an empty paint takes the layer away. `zoom` is screen px
 * per paper px, so the picked points keep their screen size.
 */
export function paintAreaOverlay(root: ParentNode, sheet: Sheet | null, shown: readonly Point[] | null, draft: AreaDraft | null, zoom = 1): void {
  const body = sheet ? areaOverlaySvg(shown, draft, zoom) : "";
  if (!body) {
    root.querySelectorAll("[data-area-overlay]").forEach((node) => node.remove());
    return;
  }
  const layer = layerFor(root, sheet!);
  if (layer && layer.innerHTML !== body) layer.innerHTML = body;
}
