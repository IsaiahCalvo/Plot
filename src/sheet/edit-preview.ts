import type { Point } from "../document/geom.ts";
import { deviceBox, geomSegments, imageCorners, type Shape } from "../document/shapes.ts";
import { viewportBoxInches, type Sheet } from "../document/sheet.ts";
import type { EditPicks } from "../document/edit-shared.ts";
import type { Placement } from "../document/edit-transform.ts";
import { PX_PER_IN } from "./camera.ts";
import { crossSvg, px, segmentPillsSvg } from "./canvas-feedback.ts";

/**
 * Rayon's live feedback for an edit command (study section 6): a dotted
 * rubber band from the base point to the cursor with its length and angle
 * pills, and a ghost of the pick where it will land. Interface only; nothing
 * here is written to the Sheet.
 */

function n(value: number): string {
  return Number.isFinite(value) ? String(Math.round(value * 100) / 100) : "0";
}

export function shapePath(shape: Shape): string {
  const g = shape.geom;
  if (g.kind === "image" && shape.turnDeg) {
    const corners = imageCorners(shape);
    const d = `${corners.map((p, i) => `${i ? "L" : "M"}${n(p.xIn * PX_PER_IN)} ${n(p.yIn * PX_PER_IN)}`).join("")}Z`;
    return `<path d="${d}" />`;
  }
  if (g.kind === "circle") {
    return `<circle cx="${n(g.cx * PX_PER_IN)}" cy="${n(g.cy * PX_PER_IN)}" r="${n(g.r * PX_PER_IN)}" />`;
  }
  if (g.kind === "arc") {
    const sx = (g.cx + Math.cos(g.startRad) * g.r) * PX_PER_IN;
    const sy = (g.cy + Math.sin(g.startRad) * g.r) * PX_PER_IN;
    const ex = (g.cx + Math.cos(g.endRad) * g.r) * PX_PER_IN;
    const ey = (g.cy + Math.sin(g.endRad) * g.r) * PX_PER_IN;
    let sweep = g.endRad - g.startRad;
    while (sweep < 0) sweep += Math.PI * 2;
    return `<path d="M${n(sx)} ${n(sy)} A${n(g.r * PX_PER_IN)} ${n(g.r * PX_PER_IN)} 0 ${sweep > Math.PI ? 1 : 0} 1 ${n(ex)} ${n(ey)}" />`;
  }
  const d = geomSegments(g)
    .map(([a, b]) => `M${n(a.xIn * PX_PER_IN)} ${n(a.yIn * PX_PER_IN)}L${n(b.xIn * PX_PER_IN)} ${n(b.yIn * PX_PER_IN)}`)
    .join("");
  return d ? `<path d="${d}" />` : "";
}

/** The pick as it would land under each placement. Shapes that refuse the transform are skipped. */
export function ghostSvg(picks: EditPicks, placements: readonly Placement[]): string {
  const parts: string[] = [];
  for (const placement of placements) {
    for (const shape of picks.shapes) {
      try {
        parts.push(shapePath(placement.shape(shape)));
      } catch {
        // A preview never throws at him; the commit says what was wrong.
      }
    }
    for (const device of picks.devices) {
      if (device.placement.kind !== "placed") continue;
      const at = placement.point({ xIn: device.placement.xIn, yIn: device.placement.yIn });
      const box = deviceBox({ ...device.placement, ...at });
      parts.push(`<rect x="${n(box.xIn * PX_PER_IN)}" y="${n(box.yIn * PX_PER_IN)}" width="${n(box.widthIn * PX_PER_IN)}" height="${n(box.heightIn * PX_PER_IN)}" rx="${n(box.widthIn * PX_PER_IN * 0.2)}" />`);
    }
    for (const pathway of picks.pathways ?? []) {
      const pts = pathway.points.map((p) => placement.point(p));
      parts.push(`<path d="${pts.map((p, i) => `${i ? "L" : "M"}${n(p.xIn * PX_PER_IN)} ${n(p.yIn * PX_PER_IN)}`).join("")}" fill="none" />`);
    }
  }
  return parts.join("");
}

export function bandSvg(from: Point, to: Point, zoom: number, scale: number | null): string {
  const w = px(1, zoom);
  const dash = `${n(px(2, zoom))} ${n(px(3, zoom))}`;
  return `<path class="edit-band" stroke-width="${n(w)}" stroke-dasharray="${dash}" d="M${n(from.xIn * PX_PER_IN)} ${n(from.yIn * PX_PER_IN)}L${n(to.xIn * PX_PER_IN)} ${n(to.yIn * PX_PER_IN)}" />${crossSvg(from, zoom)}${crossSvg(to, zoom)}${segmentPillsSvg(from, to, zoom, scale)}`;
}

/** A dashed guide of any length, for the mirror line and the rotate reference. */
export function guideSvg(from: Point, to: Point, zoom: number): string {
  return `<path class="edit-band" stroke-width="${n(px(1, zoom))}" stroke-dasharray="${n(px(6, zoom))} ${n(px(4, zoom))}" d="M${n(from.xIn * PX_PER_IN)} ${n(from.yIn * PX_PER_IN)}L${n(to.xIn * PX_PER_IN)} ${n(to.yIn * PX_PER_IN)}" />`;
}

/** The overlay the preview paints into, made once per paint of the desk. */
export function editOverlay(desk: HTMLElement, sheet: Sheet): SVGSVGElement | null {
  const draw = desk.querySelector<SVGSVGElement>("[data-draw-overlay]");
  if (!draw) return null;
  let own = desk.querySelector<SVGSVGElement>("[data-edit-overlay]");
  if (!own) {
    draw.insertAdjacentHTML("afterend", `<svg class="draw-overlay edit-overlay" data-edit-overlay aria-hidden="true"></svg>`);
    own = desk.querySelector<SVGSVGElement>("[data-edit-overlay]");
  }
  const view = viewportBoxInches(sheet);
  own?.setAttribute("viewBox", `0 0 ${view.w * PX_PER_IN} ${view.h * PX_PER_IN}`);
  return own;
}

export function paintEditOverlay(overlay: SVGSVGElement | null, ghost: string, marks: string, zoom: number): void {
  if (!overlay) return;
  overlay.innerHTML = `${ghost ? `<g class="edit-ghost" stroke-width="${n(px(1.5, zoom))}">${ghost}</g>` : ""}${marks}`;
}
