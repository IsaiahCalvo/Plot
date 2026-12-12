import { formatDimensionLength, polygonAreaIn2, polygonCentroid } from "../document/dimension-format.ts";
import type { Point } from "../document/geom.ts";
import { angleAtVertex, areaTotalIn2 } from "../document/measure-geom.ts";
import type { Sheet } from "../document/sheet.ts";
import { annotate, annotateModes } from "./annotate-state.ts";
import { PX_PER_IN } from "./camera.ts";
import { crossSvg, formatAngle, pillSvg, px } from "./canvas-feedback.ts";
import { sheetScale } from "./dimension-svg.ts";
import { frameArea, frameLength } from "../document/measure-frame.ts";
import { quickSides } from "./measure-lines.ts";

/**
 * What Measure's Angle, Area total and Quick modes read and paint. The command
 * bar shows the reading (`measureReadout` in annotate-overlay.ts); the draw
 * overlay shows the marks. Nothing here is saved.
 */

function n(value: number): string {
  return Number.isFinite(value) ? String(Math.round(value * 1000) / 1000) : "0";
}

const X = (p: Point) => n(p.xIn * PX_PER_IN);
const Y = (p: Point) => n(p.yIn * PX_PER_IN);

/** A length or an area as the run's frame reads it: the floor plan's scale, a view's own, or the paper. */
export function readLength(sheet: Sheet, lengthIn: number): string {
  return frameLength(annotate.frame, lengthIn, sheetScale(sheet));
}

export function readArea(sheet: Sheet, areaIn2: number): string {
  return frameArea(annotate.frame, areaIn2, sheetScale(sheet));
}

function signed(sheet: Sheet, areaIn2: number): string {
  return `${areaIn2 < 0 ? "−" : "+"}${readArea(sheet, Math.abs(areaIn2))}`;
}

function totalText(sheet: Sheet, total: number): string {
  return total < 0 ? `−${readArea(sheet, -total)}` : readArea(sheet, total);
}

/**
 * The Area run's words once it has a piece: the running total, then the last piece or the one he is
 * outlining now. Null while there is one added piece only, which reads as a plain area.
 */
export function areaRunText(sheet: Sheet, live: readonly Point[] | null): string | null {
  const pieces = annotate.pieces;
  if (pieces.length === 0) return null;
  const total = areaTotalIn2(pieces);
  if (live && live.length >= 3) {
    return `Total ${totalText(sheet, total)} · this ${signed(sheet, polygonAreaIn2(live) * (annotateModes.areaSign === "subtract" ? -1 : 1))}`;
  }
  const last = pieces[pieces.length - 1]!;
  if (pieces.length === 1 && last.sign > 0) return null;
  return `Total ${totalText(sheet, total)} · last ${signed(sheet, last.sign * polygonAreaIn2(last.points))}`;
}

/** Each measured piece of an Area run, tinted, with its pill: signed once there is more than one. */
export function piecesSvg(sheet: Sheet, zoom: number): string {
  const pieces = annotate.pieces;
  const many = pieces.length > 1 || pieces.some((p) => p.sign < 0);
  return pieces
    .map((piece) => {
      const d = piece.points.map((p, i) => `${i === 0 ? "M" : "L"}${X(p)} ${Y(p)}`).join(" ") + " Z";
      const cls = piece.sign < 0 ? "annot-area is-subtract" : "annot-area";
      const dash = piece.sign < 0 ? ` stroke-dasharray="${n(px(5, zoom))} ${n(px(3, zoom))}"` : "";
      const shape = `<path class="${cls}" stroke-width="${n(px(1.5, zoom))}"${dash} d="${d}" />`;
      const c = polygonCentroid(piece.points);
      const area = polygonAreaIn2(piece.points);
      return shape + pillSvg({ x: c.xIn * PX_PER_IN, y: c.yIn * PX_PER_IN }, many ? signed(sheet, piece.sign * area) : readArea(sheet, area), 0, zoom);
    })
    .join("");
}

/** Angle: the corner and the two arm ends now, done or live with the pointer; null before there is one. */
export function anglePoints(): { v: Point; a: Point; b: Point } | null {
  if (annotate.done?.kind === "angle") {
    const [v, a, b] = annotate.done.points;
    return v && a && b ? { v, a, b } : null;
  }
  const [v, a] = annotate.points;
  return v && a && annotate.cursor ? { v, a, b: annotate.cursor } : null;
}

export function angleText(): string | null {
  const got = anglePoints();
  return got ? formatAngle(angleAtVertex(got.v, got.a, got.b)) : null;
}

/** The arc between the arms, its degrees beside it, and the arms themselves. */
export function angleSvg(zoom: number, live: { v: Point; a: Point; b: Point }, text: string): string {
  const { v, a, b } = live;
  const w = n(px(1.5, zoom));
  const arms = `<path class="annot-run" stroke-width="${w}" d="M${X(a)} ${Y(a)} L${X(v)} ${Y(v)} L${X(b)} ${Y(b)}" />`;
  const la = Math.hypot(a.xIn - v.xIn, a.yIn - v.yIn) * PX_PER_IN;
  const lb = Math.hypot(b.xIn - v.xIn, b.yIn - v.yIn) * PX_PER_IN;
  const r = Math.min(px(34, zoom), la * 0.8, lb * 0.8);
  if (!(r > 0)) return arms;
  const ta = Math.atan2(a.yIn - v.yIn, a.xIn - v.xIn);
  const tb = Math.atan2(b.yIn - v.yIn, b.xIn - v.xIn);
  let sweep = tb - ta;
  while (sweep > Math.PI) sweep -= Math.PI * 2;
  while (sweep < -Math.PI) sweep += Math.PI * 2;
  const cx = v.xIn * PX_PER_IN, cy = v.yIn * PX_PER_IN;
  const s = { x: cx + Math.cos(ta) * r, y: cy + Math.sin(ta) * r };
  const e = { x: cx + Math.cos(tb) * r, y: cy + Math.sin(tb) * r };
  const arc = `<path class="annot-angle" stroke-width="${w}" d="M${n(s.x)} ${n(s.y)} A${n(r)} ${n(r)} 0 0 ${sweep > 0 ? 1 : 0} ${n(e.x)} ${n(e.y)}" />`;
  const mid = ta + sweep / 2;
  const at = r + px(22, zoom);
  return arms + arc + crossSvg(v, zoom) + pillSvg({ x: cx + Math.cos(mid) * at, y: cy + Math.sin(mid) * at }, text, 0, zoom);
}

/** Angle with a line picked: the picked line, and the one under the pointer, drawn heavy. */
export function pickedLinesSvg(zoom: number): string {
  const lines = [annotate.line?.seg, annotate.hoverLine].filter((seg): seg is NonNullable<typeof seg> => Boolean(seg));
  return lines.map((seg) => `<path class="annot-pick-line" stroke-width="${n(px(4, zoom))}" d="M${X(seg.a)} ${Y(seg.a)} L${X(seg.b)} ${Y(seg.b)}" />`).join("");
}

/** Quick: the four gaps from the pointer, and the width and height they make. */
let lastQuick: { sheet: Sheet; at: Point; sides: ReturnType<typeof quickSides> } | null = null;

export function quickReading(sheet: Sheet): { sides: ReturnType<typeof quickSides>; text: string } | null {
  const p = annotate.cursor;
  if (!p) return null;
  // One pointer move asks three times (bar, pill, overlay); read the lines once.
  if (!lastQuick || lastQuick.sheet !== sheet || lastQuick.at !== p) lastQuick = { sheet, at: p, sides: quickSides(sheet, p) };
  const sides = lastQuick.sides;
  const scale = sheetScale(sheet);
  const parts: string[] = [];
  if (sides.left && sides.right) parts.push(`Width ${formatDimensionLength(sides.right.xIn - sides.left.xIn, scale, 1 / 8)}`);
  if (sides.up && sides.down) parts.push(`Height ${formatDimensionLength(sides.down.yIn - sides.up.yIn, scale, 1 / 8)}`);
  return { sides, text: parts.join(" · ") };
}

/** Thin guides from the pointer to each side's line, a tick where they land, the gap on each. */
export function quickSvg(sheet: Sheet, zoom: number, sides: ReturnType<typeof quickSides>): string {
  const p = annotate.cursor;
  if (!p) return "";
  const scale = sheetScale(sheet);
  const tick = px(5, zoom);
  const w = n(px(1, zoom));
  const parts: string[] = [];
  for (const hit of [sides.left, sides.right, sides.up, sides.down]) {
    if (!hit) continue;
    const level = hit.yIn === p.yIn;
    const tk = level ? `M${X(hit)} ${n(hit.yIn * PX_PER_IN - tick)} V${n(hit.yIn * PX_PER_IN + tick)}` : `M${n(hit.xIn * PX_PER_IN - tick)} ${Y(hit)} H${n(hit.xIn * PX_PER_IN + tick)}`;
    parts.push(`<path class="annot-quick" stroke-width="${w}" stroke-dasharray="${n(px(4, zoom))} ${n(px(3, zoom))}" d="M${X(p)} ${Y(p)} L${X(hit)} ${Y(hit)}" /><path class="annot-quick-tick" stroke-width="${n(px(1.5, zoom))}" d="${tk}" />`);
    const gapIn = Math.hypot(hit.xIn - p.xIn, hit.yIn - p.yIn);
    if (gapIn * PX_PER_IN * zoom < 40) continue;
    const mid = { x: ((p.xIn + hit.xIn) / 2) * PX_PER_IN, y: ((p.yIn + hit.yIn) / 2) * PX_PER_IN };
    parts.push(pillSvg(mid, formatDimensionLength(gapIn, scale, 1 / 8), level ? 0 : -90, zoom));
  }
  return parts.join("");
}
