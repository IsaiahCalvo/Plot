import { apply, axisAligned, IDENTITY, keepsCircles, meanScale, multiply, numbersIn, parseTransform, viewBoxMatrix, type Matrix, type Xy } from "./svg-matrix.ts";
import { pathRuns } from "./svg-path-data.ts";
import { cssRules, opacityOf, parsePaint, styleOf, type CssRule, type Paint, type SvgStyle } from "./svg-style.ts";
import { parseXml, type XmlNode } from "./svg-xml.ts";

/**
 * An SVG file read into flat drawn items for SVG import (Rayon's Import SVG,
 * Sep '26): every line, outline, circle and word with its paint, in CSS
 * pixels of the drawing (96 to the inch) with every transform, nested <svg>
 * and viewBox already applied. svg-shapes.ts turns these into Plot Shapes.
 */

export type ItemPaint = {
  readonly stroke: Paint | null;
  /** Line weight in drawing pixels, after transforms. */
  readonly strokeWidth: number;
  readonly dash: readonly number[];
  readonly fill: Paint | null;
  /** The element's and its groups' opacity together. */
  readonly opacity: number;
};

export type SvgItem =
  | ({ readonly kind: "poly"; readonly points: readonly Xy[]; readonly closed: boolean; readonly holes?: readonly (readonly Xy[])[] } & ItemPaint)
  | ({ readonly kind: "circle"; readonly c: Xy; readonly r: number } & ItemPaint)
  | ({ readonly kind: "line"; readonly a: Xy; readonly b: Xy } & ItemPaint)
  | ({ readonly kind: "box"; readonly a: Xy; readonly b: Xy } & ItemPaint)
  | { readonly kind: "text"; readonly at: Xy; readonly sizePx: number; readonly text: string; readonly color: string; readonly opacity: number; readonly bold: boolean; readonly italic: boolean; readonly rotDeg: number };

export type SvgDrawing = {
  readonly items: readonly SvgItem[];
  /** The drawing's own size in pixels (its width and height, or its viewBox). */
  readonly width: number;
  readonly height: number;
  /** Pictures, masks and other parts import leaves out, counted for the message. */
  readonly skipped: number;
};

/** How far a flattened curve may stray from the true one, in drawing pixels. */
const CURVE_TOLERANCE_PX = 0.2;

const UNIT_PX: Readonly<Record<string, number>> = { px: 1, pt: 96 / 72, pc: 16, in: 96, cm: 96 / 2.54, mm: 96 / 25.4, q: 96 / 101.6, em: 16, ex: 8 };

/** A length in pixels, or null when missing or a percentage. */
export function lengthPx(value: string | undefined, em = 16): number | null {
  if (!value) return null;
  const m = /^\s*([-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)\s*([a-z%]*)\s*$/i.exec(value);
  if (!m) return null;
  const unit = m[2]!.toLowerCase();
  if (unit === "%") return null;
  const per = unit === "em" ? em : unit === "" ? 1 : UNIT_PX[unit];
  return per === undefined ? null : Number(m[1]) * per;
}

type Ctx = { readonly m: Matrix; readonly style: SvgStyle; readonly opacity: number; readonly depth: number };

const SKIP = new Set(["defs", "symbol", "clipPath", "mask", "pattern", "marker", "linearGradient", "radialGradient", "filter", "metadata", "title", "desc", "style", "script", "foreignObject", "font", "font-face", "cursor", "view"]);

/** Read an SVG file's text. Throws plain words when it is not an SVG. */
export function readSvg(source: string, name?: string): SvgDrawing {
  if (!/<svg[\s>]/i.test(source)) throw new Error("It is not an SVG drawing.");
  let root: XmlNode;
  try {
    root = parseXml(source);
  } catch {
    throw new Error("The file is damaged or cut off.");
  }
  if (root.name !== "svg") throw new Error("It is not an SVG drawing.");
  const byId = new Map<string, XmlNode>();
  const index = (node: XmlNode): void => {
    if (node.attrs.id) byId.set(node.attrs.id, node);
    node.children.forEach(index);
  };
  index(root);
  const rules = cssRules(root);
  const reader = new Reader(byId, rules);
  const box = viewBoxOf(root);
  const width = lengthPx(root.attrs.width) ?? box?.[2] ?? 300;
  const height = lengthPx(root.attrs.height) ?? box?.[3] ?? 150;
  const m = box ? viewBoxMatrix(box, width, height, root.attrs.preserveAspectRatio) : IDENTITY;
  const style = styleOf(root, { fill: "#000000" }, rules);
  const ctx = { m: multiply(m, parseTransform(root.attrs.transform)), style, opacity: opacityOf(style.opacity), depth: 0 };
  if (name !== undefined) {
    const node = byId.get(name);
    if (!node || (node.name !== "symbol" && node.name !== "g")) throw new Error(`No SVG block named ${name}.`);
    reader.children({ ...root, children: [{ ...node, name: "g" }] }, ctx);
  } else {
    reader.children(root, ctx);
  }
  return { items: reader.items, width, height, skipped: reader.skipped };
}

function viewBoxOf(node: XmlNode): number[] | null {
  const n = numbersIn(node.attrs.viewBox ?? "");
  return n.length === 4 && n[2]! > 0 && n[3]! > 0 ? n : null;
}

class Reader {
  readonly items: SvgItem[] = [];
  skipped = 0;
  private readonly byId: ReadonlyMap<string, XmlNode>;
  private readonly rules: readonly CssRule[];
  // Plain fields, not parameter properties: the plot CLI runs this file through Node's type stripping.
  constructor(byId: ReadonlyMap<string, XmlNode>, rules: readonly CssRule[]) {
    this.byId = byId;
    this.rules = rules;
  }

  children(node: XmlNode, ctx: Ctx): void {
    for (const child of node.children) this.element(child, ctx);
  }

  private element(node: XmlNode, parent: Ctx): void {
    if (SKIP.has(node.name) || parent.depth > 64) return;
    const style = styleOf(node, parent.style, this.rules);
    if (style.display === "none") return;
    const ctx: Ctx = { m: multiply(parent.m, parseTransform(node.attrs.transform)), style, opacity: parent.opacity * opacityOf(style.opacity), depth: parent.depth + 1 };
    switch (node.name) {
      case "g":
      case "a":
        return this.children(node, ctx);
      case "switch":
        return node.children[0] ? this.element(node.children[0], ctx) : undefined;
      case "svg":
        return this.nested(node, ctx);
      case "use":
        return this.use(node, ctx);
      case "text":
        return this.text(node, ctx);
      case "image":
        this.skipped += 1;
        return;
      default:
        if (style.visibility === "hidden" || style.visibility === "collapse") return;
        return this.shape(node, ctx);
    }
  }

  private nested(node: XmlNode, ctx: Ctx): void {
    const box = viewBoxOf(node);
    const x = lengthPx(node.attrs.x) ?? 0;
    const y = lengthPx(node.attrs.y) ?? 0;
    const w = lengthPx(node.attrs.width) ?? box?.[2] ?? 0;
    const h = lengthPx(node.attrs.height) ?? box?.[3] ?? 0;
    const inner = box && w > 0 && h > 0 ? viewBoxMatrix(box, w, h, node.attrs.preserveAspectRatio) : IDENTITY;
    this.children(node, { ...ctx, m: multiply(multiply(ctx.m, [1, 0, 0, 1, x, y]), inner) });
  }

  private use(node: XmlNode, ctx: Ctx): void {
    const href = node.attrs.href ?? node.attrs["xlink:href"] ?? "";
    const target = href.startsWith("#") ? this.byId.get(href.slice(1)) : undefined;
    if (!target || ctx.depth > 32) {
      if (href) this.skipped += 1;
      return;
    }
    const moved: Ctx = { ...ctx, m: multiply(ctx.m, [1, 0, 0, 1, lengthPx(node.attrs.x) ?? 0, lengthPx(node.attrs.y) ?? 0]) };
    if (target.name === "symbol" || target.name === "svg") {
      const box = viewBoxOf(target);
      const w = lengthPx(node.attrs.width) ?? lengthPx(target.attrs.width) ?? box?.[2] ?? 0;
      const h = lengthPx(node.attrs.height) ?? lengthPx(target.attrs.height) ?? box?.[3] ?? 0;
      const inner = box && w > 0 && h > 0 ? viewBoxMatrix(box, w, h, target.attrs.preserveAspectRatio) : IDENTITY;
      const style = styleOf(target, ctx.style, this.rules);
      return this.children(target, { ...moved, m: multiply(moved.m, inner), style });
    }
    this.element(target, moved);
  }

  private paint(ctx: Ctx): ItemPaint {
    const s = ctx.style;
    const scale = meanScale(ctx.m);
    const strokeAlpha = opacityOf(s["stroke-opacity"]);
    const fillAlpha = opacityOf(s["fill-opacity"]);
    const stroke = parsePaint(s.stroke, s.color, this.byId);
    const fill = parsePaint(s.fill ?? "#000000", s.color, this.byId);
    const dash = (s["stroke-dasharray"] ?? "none") === "none" ? [] : numbersIn(s["stroke-dasharray"]!).map((n) => Math.abs(n) * scale);
    return {
      stroke: stroke && stroke.alpha * strokeAlpha > 0 ? { color: stroke.color, alpha: stroke.alpha * strokeAlpha } : null,
      strokeWidth: (lengthPx(s["stroke-width"]) ?? 1) * scale,
      dash: dash.length % 2 === 1 ? [...dash, ...dash] : dash,
      fill: fill && fill.alpha * fillAlpha > 0 ? { color: fill.color, alpha: fill.alpha * fillAlpha } : null,
      opacity: ctx.opacity,
    };
  }

  private shape(node: XmlNode, ctx: Ctx): void {
    const a = node.attrs;
    const num = (key: string): number => lengthPx(a[key]) ?? 0;
    const paint = this.paint(ctx);
    if (!paint.stroke && !paint.fill) return;
    const tol = CURVE_TOLERANCE_PX / Math.max(meanScale(ctx.m), 1e-9);
    const map = (points: readonly Xy[]): Xy[] => points.map((p) => apply(ctx.m, p));
    switch (node.name) {
      case "line":
        this.items.push({ kind: "line", a: apply(ctx.m, { x: num("x1"), y: num("y1") }), b: apply(ctx.m, { x: num("x2"), y: num("y2") }), ...paint, fill: null });
        return;
      case "polyline":
      case "polygon": {
        const n = numbersIn(a.points ?? "");
        const points: Xy[] = [];
        for (let i = 0; i + 1 < n.length; i += 2) points.push({ x: n[i]!, y: n[i + 1]! });
        if (points.length >= 2) this.poly([{ points, closed: node.name === "polygon" }], paint, map, node.name === "polyline");
        return;
      }
      case "rect": {
        const w = num("width");
        const h = num("height");
        if (!(w > 0 && h > 0)) return;
        const x = num("x");
        const y = num("y");
        let rx = lengthPx(a.rx);
        let ry = lengthPx(a.ry);
        rx = Math.min(w / 2, rx ?? ry ?? 0);
        ry = Math.min(h / 2, ry ?? rx);
        if (rx <= 0 || ry <= 0) {
          if (axisAligned(ctx.m)) {
            this.items.push({ kind: "box", a: apply(ctx.m, { x, y }), b: apply(ctx.m, { x: x + w, y: y + h }), ...paint });
          } else {
            this.poly([{ points: [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }], closed: true }], paint, map);
          }
          return;
        }
        const d = `M${x + rx},${y}H${x + w - rx}A${rx},${ry} 0 0 1 ${x + w},${y + ry}V${y + h - ry}A${rx},${ry} 0 0 1 ${x + w - rx},${y + h}H${x + rx}A${rx},${ry} 0 0 1 ${x},${y + h - ry}V${y + ry}A${rx},${ry} 0 0 1 ${x + rx},${y}Z`;
        this.poly(pathRuns(d, tol), paint, map);
        return;
      }
      case "circle":
      case "ellipse": {
        const cx = num("cx");
        const cy = num("cy");
        const rx = node.name === "circle" ? num("r") : lengthPx(a.rx) ?? lengthPx(a.ry) ?? 0;
        const ry = node.name === "circle" ? rx : lengthPx(a.ry) ?? rx;
        if (!(rx > 0 && ry > 0)) return;
        if (Math.abs(rx - ry) < 1e-9 && keepsCircles(ctx.m)) {
          this.items.push({ kind: "circle", c: apply(ctx.m, { x: cx, y: cy }), r: rx * Math.hypot(ctx.m[0], ctx.m[1]), ...paint });
          return;
        }
        const d = `M${cx + rx},${cy}A${rx},${ry} 0 0 1 ${cx - rx},${cy}A${rx},${ry} 0 0 1 ${cx + rx},${cy}Z`;
        this.poly(pathRuns(d, tol), paint, map);
        return;
      }
      case "path":
        this.poly(pathRuns(a.d ?? "", tol), paint, map);
        return;
      default:
        this.skipped += 1;
    }
  }

  /** Runs into items; a filled path's rings nest by even-odd, so a letter's hole stays empty. */
  private poly(runs: readonly { points: readonly Xy[]; closed: boolean }[], paint: ItemPaint, map: (p: readonly Xy[]) => Xy[], openOnly = false): void {
    const mapped = runs.filter((run) => run.points.length >= 2).map((run) => ({ points: map(run.points), closed: run.closed }));
    // A filled open run is filled as if closed (SVG fills every subpath).
    const fillable = !openOnly && paint.fill !== null;
    const rings = mapped.map((run) => ({ ...run, closed: run.closed || (fillable && run.points.length >= 3) }));
    if (!fillable || rings.filter((r) => r.closed).length < 2) {
      for (const run of rings) this.items.push({ kind: "poly", points: run.points, closed: run.closed, ...paint, fill: run.closed && !openOnly ? paint.fill : null });
      return;
    }
    const closed = rings.filter((r) => r.closed && r.points.length >= 3);
    for (const run of rings) if (!run.closed) this.items.push({ kind: "poly", points: run.points, closed: false, ...paint, fill: null });
    const depth = closed.map((ring, i) => closed.filter((other, j) => j !== i && contains(other.points, ring.points)).length);
    closed.forEach((ring, i) => {
      if (depth[i]! % 2 === 1) return;
      const holes = closed.filter((other, j) => depth[j] === depth[i]! + 1 && contains(ring.points, other.points)).map((h) => h.points);
      this.items.push({ kind: "poly", points: ring.points, closed: true, ...(holes.length ? { holes } : {}), ...paint });
    });
  }

  private text(node: XmlNode, ctx: Ctx): void {
    const lines: { x: number | null; y: number | null; dx: number; dy: number; text: string; style: SvgStyle }[] = [];
    const first = (key: string, n: XmlNode): number | null => numbersIn(n.attrs[key] ?? "")[0] ?? null;
    lines.push({ x: first("x", node) ?? 0, y: first("y", node) ?? 0, dx: first("dx", node) ?? 0, dy: first("dy", node) ?? 0, text: node.text, style: ctx.style });
    for (const span of node.children.filter((child) => child.name === "tspan")) {
      const style = styleOf(span, ctx.style, this.rules);
      const own = first("x", span) !== null || first("y", span) !== null;
      const words = span.text + span.children.map((c) => c.text).join("");
      if (own) lines.push({ x: first("x", span), y: first("y", span), dx: first("dx", span) ?? 0, dy: first("dy", span) ?? 0, text: words, style });
      else lines[lines.length - 1]!.text += words;
    }
    let last = { x: 0, y: 0 };
    for (const line of lines) {
      const x = (line.x ?? last.x) + line.dx;
      const y = (line.y ?? last.y) + line.dy;
      last = { x, y };
      const text = line.text.replace(/\s+/g, " ").trim();
      const fill = parsePaint(line.style.fill ?? "#000000", line.style.color, this.byId);
      if (!text || !fill) continue;
      const size = lengthPx(line.style["font-size"]) ?? 16;
      const scale = meanScale(ctx.m);
      const sizePx = size * scale;
      const width = text.length * sizePx * 0.55;
      const anchor = line.style["text-anchor"];
      const turn = Math.atan2(ctx.m[1], ctx.m[0]);
      const shift = anchor === "middle" ? width / 2 : anchor === "end" ? width : 0;
      const at = apply(ctx.m, { x, y });
      const weight = line.style["font-weight"] ?? "";
      this.items.push({
        kind: "text",
        at: { x: at.x - shift * Math.cos(turn), y: at.y - shift * Math.sin(turn) },
        sizePx,
        text,
        color: fill.color,
        opacity: ctx.opacity * fill.alpha * opacityOf(line.style["fill-opacity"]),
        bold: weight === "bold" || weight === "bolder" || Number(weight) >= 600,
        italic: line.style["font-style"] === "italic" || line.style["font-style"] === "oblique",
        rotDeg: (turn * 180) / Math.PI,
      });
    }
  }
}

/** True when ring `inner` sits inside ring `outer` (its first point, by even-odd). */
function contains(outer: readonly Xy[], inner: readonly Xy[]): boolean {
  const p = inner[0]!;
  let inside = false;
  for (let i = 0, j = outer.length - 1; i < outer.length; j = i++) {
    const a = outer[i]!;
    const b = outer[j]!;
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}
