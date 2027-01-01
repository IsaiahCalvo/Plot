import type { Prim } from "./typical-gen/geometry.ts";
import { contentHash, type GeneratedColumn } from "./typical-drawing.ts";
import { cloudOutline } from "./cloud.ts";
import { canvasPt, sheetIn } from "./paper-tokens.ts";
import { drawingNumber, viewportBoxInches, type Sheet } from "./sheet.ts";
import { paperToPlan, sheetViewports, viewOutline, type PlanPoint, type PlotViewport } from "./viewports.ts";

/**
 * Callouts (docs/ui/viewports/DESIGN.md, "Callouts"): on the main plan, a
 * box or a cloud around the part an added view shows, with a leader to a
 * detail bubble that names the view, "1" over "B01", the way Revit and
 * AutoCAD tag a callout. The view's own title carries the same bubble, so
 * the two read as a pair. Nothing is stored but the toggle: the outline is
 * worked out from the view each time, so it follows the view's area when he
 * pans, rescales, turns, reshapes or deletes the view, and the tag follows a
 * renumbered Sheet. Prims in the main view's inches, drawn by the same code
 * on the desk (generatedColumnSvg) and in the PDF (drawGeneratedColumn).
 */

export type CalloutStyle = "box" | "cloud";

/** The detail bubble's radius, paper inches: 9 pt on 11x17. */
export const CALLOUT_BUBBLE_R_IN = sheetIn(9);
const NUMBER_PT = canvasPt(8);
const SHEET_PT = canvasPt(6);
const LINE_W = 1.2;
const LEADER_W = 0.8;
/** How far the bubble sits off the area's corner, paper inches. */
const LEADER_IN = 0.55;
/** The box's round corner, Revit's callout look. */
const BOX_RADIUS_IN = 0.12;

/** The number a view is called by on paper: 1 for the first view added (the main view has none). */
export function viewDetailNumber(vp: Pick<PlotViewport, "number">): number {
  return vp.number - 1;
}

/** "1/B01": the view's number over the Sheet it is on. */
export function calloutTag(sheet: Pick<Sheet, "id">, vp: Pick<PlotViewport, "number">): string {
  return `${viewDetailNumber(vp)}/${drawingNumber(sheet.id)}`;
}

/** The part of the main plan an added view shows, as an outline in the main view's inches. */
export function calloutArea(vp: PlotViewport): PlanPoint[] {
  return viewOutline(vp).map((q) => paperToPlan(vp, q));
}

function roundedBox(x0: number, y0: number, x1: number, y1: number, r: number): [number, number][] {
  const pts: [number, number][] = [];
  const corner = (cx: number, cy: number, from: number) => {
    for (let i = 0; i <= 4; i++) {
      const a = from + (i / 4) * (Math.PI / 2);
      pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
  };
  corner(x1 - r, y0 + r, -Math.PI / 2);
  corner(x1 - r, y1 - r, 0);
  corner(x0 + r, y1 - r, Math.PI / 2);
  corner(x0 + r, y0 + r, Math.PI);
  return pts;
}

/** The detail bubble: a circle split across, the view's number over the Sheet's. */
export function bubblePrims(cx: number, cy: number, top: string, bottom: string, tag = "calloutBubble"): Prim[] {
  const r = CALLOUT_BUBBLE_R_IN;
  return [
    { t: "circle", cx, cy, r, sw: 1, fill: "#ffffff", tag },
    { t: "line", x1: cx - r, y1: cy, x2: cx + r, y2: cy, w: 0.8, tag },
    { t: "text", x: cx, y: cy - r * 0.22, s: top, size: NUMBER_PT, bold: true, anchor: "middle", font: "arial", tag },
    { t: "text", x: cx, y: cy + r * 0.62, s: bottom, size: SHEET_PT, anchor: "middle", font: "arial", tag },
  ];
}

/** One view's callout on the main plan, or none when its toggle is off. */
export function calloutPrims(sheet: Sheet, vp: PlotViewport): Prim[] {
  if (vp.kind === "main" || !vp.callout) return [];
  const area = calloutArea(vp);
  const box = viewportBoxInches(sheet);
  const xs = area.map((p) => p.xIn);
  const ys = area.map((p) => p.yIn);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const squared = vp.clip.kind === "rect" && Math.round(vp.rotationDeg) % 90 === 0;
  const out: Prim[] = [];
  if (vp.callout === "cloud") {
    const ring = cloudOutline({ xIn: x0, yIn: y0 }, { xIn: x1, yIn: y1 }, squared ? null : area);
    out.push({ t: "poly", pts: ring.map((p) => [p.xIn, p.yIn]), w: LINE_W, closed: true, tag: "calloutCloud" });
  } else if (squared) {
    out.push({ t: "poly", pts: roundedBox(x0, y0, x1, y1, Math.min(BOX_RADIUS_IN, (x1 - x0) / 2, (y1 - y0) / 2)), w: LINE_W, closed: true, tag: "calloutBox" });
  } else {
    out.push({ t: "poly", pts: area.map((p) => [p.xIn, p.yIn]), w: LINE_W, closed: true, tag: "calloutBox" });
  }
  // The bubble goes up and right of the area, or the other way where the plan's edge is near.
  const r = CALLOUT_BUBBLE_R_IN;
  const right = x1 + LEADER_IN + r * 2 < box.w - 0.2;
  const up = y0 - LEADER_IN - r * 2 > 0.2;
  const cx = right ? x1 + LEADER_IN : x0 - LEADER_IN;
  const cy = up ? y0 - LEADER_IN : y1 + LEADER_IN;
  // The leader leaves the area's nearest corner and stops at the bubble's edge.
  const from = area.reduce((best, p) => (Math.hypot(p.xIn - cx, p.yIn - cy) < Math.hypot(best.xIn - cx, best.yIn - cy) ? p : best), area[0]!);
  const d = Math.hypot(cx - from.xIn, cy - from.yIn) || 1;
  out.push({ t: "line", x1: from.xIn, y1: from.yIn, x2: cx - ((cx - from.xIn) / d) * r, y2: cy - ((cy - from.yIn) / d) * r, w: LEADER_W, tag: "calloutLeader" });
  const [top, bottom] = calloutTag(sheet, vp).split("/");
  out.push(...bubblePrims(cx, cy, top!, bottom!));
  return out;
}

/** Where the title's bubble sits under a view's frame, and how far the title's words move right for it, paper inches. */
export function titleBubbleSpot(vp: Pick<PlotViewport, "frame">): { cx: number; cy: number; shiftIn: number } {
  const r = CALLOUT_BUBBLE_R_IN;
  return { cx: vp.frame.xIn + r, cy: vp.frame.yIn + vp.frame.heightIn + sheetIn(13), shiftIn: r * 2 + sheetIn(5) };
}

/** The bubble beside a called-out view's title, paper inches; none when its callout is off. */
export function titleBubblePrims(sheet: Sheet, vp: PlotViewport): Prim[] {
  if (vp.kind === "main" || !vp.callout) return [];
  const spot = titleBubbleSpot(vp);
  const [top, bottom] = calloutTag(sheet, vp).split("/");
  return bubblePrims(spot.cx, spot.cy, top!, bottom!, "titleBubble");
}

/** Prims as a column drawn at the origin it is given, at scale 1, for drawGeneratedColumn and generatedColumnSvg. */
export function primsColumn(prims: Prim[], widthIn: number, heightIn: number): { x: number; y: number; scale: number; column: GeneratedColumn } {
  const box = { x: 0, y: 0, w: widthIn, h: heightIn };
  return { x: 0, y: 0, scale: 1, column: { drawing: { width: widthIn, height: heightIn, prims, face: "arial" }, box, hash: contentHash(JSON.stringify(prims)) } };
}

/** Every callout on the Sheet's main plan, in the order the views were added. */
export function sheetCalloutPrims(sheet: Sheet): Prim[] {
  return sheetViewports(sheet).flatMap((vp) => calloutPrims(sheet, vp));
}
