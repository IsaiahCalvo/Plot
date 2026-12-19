import { angleFromLines } from "../document/dimension-figure.ts";
import { normalizeAngle, type Point } from "../document/geom.ts";
import { isLayerHidden } from "../document/layers.ts";
import type { Seg } from "../document/measure-geom.ts";
import type { SnapHit } from "../document/snap.ts";
import type { Sheet } from "../document/sheet.ts";
import { annotate, annotateModes, type Ring } from "./annotate-state.ts";
import { PX_PER_IN } from "./camera.ts";
import { crossSvg, px } from "./canvas-feedback.ts";
import { lineAt } from "./measure-lines.ts";
import { angleLineAt } from "./measure-ui.ts";

/**
 * The clicks of an angle, radius or diameter Dimension (AutoCAD's DIMANGULAR,
 * DIMRADIUS, DIMDIAMETER). An angle takes two lines, Shape lines or the floor
 * plan's own, or a corner and a point on each side; then the arc. A radius or
 * diameter takes a Circle or an Arc; then the words.
 */

/** The Circle or Arc whose edge runs under the pointer, the one on top first. */
export function ringAt(sheet: Sheet, point: Point, apertureIn: number): Ring | null {
  for (let i = sheet.shapes.length - 1; i >= 0; i -= 1) {
    const shape = sheet.shapes[i]!;
    const g = shape.geom;
    if ((g.kind !== "circle" && g.kind !== "arc") || isLayerHidden(sheet.layerStates, shape.layerId)) continue;
    const off = Math.hypot(point.xIn - g.cx, point.yIn - g.cy);
    if (Math.abs(off - g.r) > apertureIn) continue;
    const c = { xIn: g.cx, yIn: g.cy };
    if (g.kind === "circle") return { c, r: g.r };
    let sweep = g.endRad - g.startRad;
    if (sweep <= 0) sweep += Math.PI * 2;
    const slack = apertureIn / Math.max(g.r, 1e-6);
    const along = normalizeAngle(Math.atan2(point.yIn - g.cy, point.xIn - g.cx) - g.startRad);
    if (along <= sweep + slack || along >= Math.PI * 2 - slack) return { c, r: g.r, startRad: g.startRad, sweepRad: sweep };
  }
  return null;
}

export type KindPick = { sheet: Sheet; point: Point; raw: Point; snap: SnapHit | null; apertureIn: number };

/** What the pointer would take now: the line or the ring a click would pick, for the highlight. */
export function kindHover(pick: KindPick): void {
  annotate.hoverLine = null;
  annotate.hoverRing = null;
  if (annotate.step === "place") return;
  if (annotateModes.kind === "angle") {
    if (annotate.line) annotate.hoverLine = lineAt(pick.sheet, pick.point, pick.apertureIn);
    else if (!annotate.vertex) annotate.hoverLine = angleLineAt(pick.sheet, pick.point, { snap: pick.snap, apertureIn: pick.apertureIn });
  } else if (annotateModes.kind !== "length") {
    annotate.hoverRing = ringAt(pick.sheet, pick.raw, pick.apertureIn) ?? ringAt(pick.sheet, pick.point, pick.apertureIn);
  }
}

function same(p: Point, q: Point): boolean {
  return Math.hypot(p.xIn - q.xIn, p.yIn - q.yIn) < 1e-3;
}

/** One click before the place step: a line, a corner, a side, or the ring. */
export function kindClick(pick: KindPick): void {
  annotate.note = null;
  const { sheet, point } = pick;
  if (annotateModes.kind !== "angle") {
    const ring = ringAt(sheet, pick.raw, pick.apertureIn) ?? ringAt(sheet, point, pick.apertureIn);
    if (!ring) {
      annotate.note = "Click the edge of a circle or an arc";
      return;
    }
    annotate.ring = ring;
    annotate.hoverRing = null;
    annotate.step = "place";
    return;
  }
  if (annotate.line) {
    const seg = lineAt(sheet, point, pick.apertureIn);
    if (!seg) {
      annotate.note = "Click a line, or press Esc to start again";
      return;
    }
    if (!angleFromLines(annotate.line.seg, seg, point)) {
      annotate.note = "Those lines are parallel. Click another line";
      return;
    }
    annotate.lines = { a: annotate.line.seg, b: seg };
    annotate.line = null;
    annotate.hoverLine = null;
    annotate.step = "place";
    return;
  }
  if (annotate.vertex) {
    if (same(point, annotate.vertex) || (annotate.a && same(point, annotate.a))) return;
    if (!annotate.a) {
      annotate.a = point;
    } else {
      annotate.b = point;
      annotate.step = "place";
    }
    return;
  }
  const seg = angleLineAt(sheet, point, { snap: pick.snap, apertureIn: pick.apertureIn });
  if (seg) {
    annotate.line = { seg, pick: point };
  } else {
    annotate.vertex = point;
  }
  annotate.hoverLine = null;
  annotate.step = "end";
}

function n(value: number): string {
  return Number.isFinite(value) ? String(Math.round(value * 1000) / 1000) : "0";
}

function at(p: Point): string {
  return `${n(p.xIn * PX_PER_IN)} ${n(p.yIn * PX_PER_IN)}`;
}

function segSvg(seg: Seg, zoom: number): string {
  return `<path class="annot-pick-line" stroke-width="${n(px(4, zoom))}" d="M${at(seg.a)} L${at(seg.b)}" />`;
}

function ringSvg(ring: Ring, zoom: number): string {
  const r = n(ring.r * PX_PER_IN);
  const w = n(px(4, zoom));
  if (ring.startRad === undefined || ring.sweepRad === undefined) {
    return `<circle class="annot-pick-line" stroke-width="${w}" cx="${n(ring.c.xIn * PX_PER_IN)}" cy="${n(ring.c.yIn * PX_PER_IN)}" r="${r}" />`;
  }
  const p = (t: number): Point => ({ xIn: ring.c.xIn + Math.cos(t) * ring.r, yIn: ring.c.yIn + Math.sin(t) * ring.r });
  const end = ring.startRad + ring.sweepRad;
  return `<path class="annot-pick-line" stroke-width="${w}" d="M${at(p(ring.startRad))} A${r} ${r} 0 ${ring.sweepRad > Math.PI ? 1 : 0} 1 ${at(p(end))}" />`;
}

/** The picked and hovered lines or rings, and the corner's points, under the draft. */
export function kindOverlaySvg(zoom: number): string {
  const parts: string[] = [];
  for (const seg of [annotate.line?.seg, annotate.lines?.a, annotate.lines?.b, annotate.hoverLine]) {
    if (seg) parts.push(segSvg(seg, zoom));
  }
  for (const ring of [annotate.ring, annotate.hoverRing]) {
    if (ring) parts.push(ringSvg(ring, zoom));
  }
  if (annotateModes.kind === "angle" && annotate.vertex) {
    const arms = [annotate.a, annotate.b ?? (annotate.step === "end" ? annotate.cursor : null)].filter((p): p is Point => p !== null);
    for (const arm of arms) parts.push(`<path class="annot-rubber" stroke-width="${n(px(1, zoom))}" d="M${at(annotate.vertex)} L${at(arm)}" />`);
    for (const p of [annotate.vertex, annotate.a, annotate.b]) if (p) parts.push(crossSvg(p, zoom));
  }
  return parts.join("");
}
