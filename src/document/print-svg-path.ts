/**
 * A small SVG path reader for the Block figures (src/sheet/figures.ts). It
 * turns `d` into absolute moves, lines and cubics in the figure's own units,
 * so the printed figure is the very outline the screen paints. It reads the
 * commands the figures use: M L H V C A Z, absolute and relative.
 */
export type FigPoint = { readonly x: number; readonly y: number };

export type FigSegment =
  | { readonly kind: "M"; readonly to: FigPoint }
  | { readonly kind: "L"; readonly to: FigPoint }
  | { readonly kind: "C"; readonly c1: FigPoint; readonly c2: FigPoint; readonly to: FigPoint }
  | { readonly kind: "Z" };

const ARGS: Readonly<Record<string, number>> = { M: 2, L: 2, H: 1, V: 1, C: 6, A: 7, Z: 0 };

/**
 * SVG arc (endpoint form) to cubics, per SVG 1.1 appendix F.6. `from` is the
 * current point; returns the curve pieces, each a quarter turn or less.
 */
export function arcToCubics(
  from: FigPoint,
  rxIn: number,
  ryIn: number,
  rotationDeg: number,
  largeArc: boolean,
  sweep: boolean,
  to: FigPoint,
): FigSegment[] {
  let rx = Math.abs(rxIn);
  let ry = Math.abs(ryIn);
  if (rx === 0 || ry === 0 || (from.x === to.x && from.y === to.y)) {
    return [{ kind: "L", to }];
  }
  const phi = (rotationDeg * Math.PI) / 180;
  const cos = Math.cos(phi);
  const sin = Math.sin(phi);
  const dx = (from.x - to.x) / 2;
  const dy = (from.y - to.y) / 2;
  const x1 = cos * dx + sin * dy;
  const y1 = -sin * dx + cos * dy;
  const lambda = (x1 * x1) / (rx * rx) + (y1 * y1) / (ry * ry);
  if (lambda > 1) {
    rx *= Math.sqrt(lambda);
    ry *= Math.sqrt(lambda);
  }
  const num = rx * rx * ry * ry - rx * rx * y1 * y1 - ry * ry * x1 * x1;
  const den = rx * rx * y1 * y1 + ry * ry * x1 * x1;
  const coef = (largeArc === sweep ? -1 : 1) * Math.sqrt(Math.max(0, num / den));
  const cx1 = (coef * rx * y1) / ry;
  const cy1 = (-coef * ry * x1) / rx;
  const cx = cos * cx1 - sin * cy1 + (from.x + to.x) / 2;
  const cy = sin * cx1 + cos * cy1 + (from.y + to.y) / 2;
  const angle = (ux: number, uy: number, vx: number, vy: number): number => {
    const a = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
    return a;
  };
  const theta = angle(1, 0, (x1 - cx1) / rx, (y1 - cy1) / ry);
  let delta = angle((x1 - cx1) / rx, (y1 - cy1) / ry, (-x1 - cx1) / rx, (-y1 - cy1) / ry);
  if (!sweep && delta > 0) {
    delta -= 2 * Math.PI;
  } else if (sweep && delta < 0) {
    delta += 2 * Math.PI;
  }
  const pieces = Math.max(1, Math.ceil(Math.abs(delta) / (Math.PI / 2) - 1e-9));
  const step = delta / pieces;
  const k = (4 / 3) * Math.tan(step / 4);
  const at = (t: number): FigPoint => ({
    x: cx + rx * Math.cos(t) * cos - ry * Math.sin(t) * sin,
    y: cy + rx * Math.cos(t) * sin + ry * Math.sin(t) * cos,
  });
  const tangent = (t: number): FigPoint => ({
    x: -rx * Math.sin(t) * cos - ry * Math.cos(t) * sin,
    y: -rx * Math.sin(t) * sin + ry * Math.cos(t) * cos,
  });
  const out: FigSegment[] = [];
  for (let i = 0; i < pieces; i += 1) {
    const t0 = theta + step * i;
    const t1 = t0 + step;
    const p0 = at(t0);
    const p1 = i === pieces - 1 ? to : at(t1);
    const d0 = tangent(t0);
    const d1 = tangent(t1);
    out.push({
      kind: "C",
      c1: { x: p0.x + k * d0.x, y: p0.y + k * d0.y },
      c2: { x: p1.x - k * d1.x, y: p1.y - k * d1.y },
      to: p1,
    });
  }
  return out;
}

/** Parse a path `d` into absolute segments. Unknown commands end the read. */
export function parseSvgPath(d: string): FigSegment[] {
  const tokens = d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g) ?? [];
  const out: FigSegment[] = [];
  let cur: FigPoint = { x: 0, y: 0 };
  let start: FigPoint = { x: 0, y: 0 };
  let cmd = "";
  let i = 0;
  const num = (): number => Number(tokens[i++]);
  while (i < tokens.length) {
    const token = tokens[i] ?? "";
    if (/[a-zA-Z]/.test(token)) {
      cmd = token;
      i += 1;
    } else if (cmd === "M") {
      cmd = "L";
    } else if (cmd === "m") {
      cmd = "l";
    }
    const upper = cmd.toUpperCase();
    const count = ARGS[upper];
    if (count === undefined || !cmd) {
      break;
    }
    if (upper === "Z") {
      out.push({ kind: "Z" });
      cur = start;
      continue;
    }
    if (i + count > tokens.length) {
      break;
    }
    const rel = cmd !== upper;
    const ox = rel ? cur.x : 0;
    const oy = rel ? cur.y : 0;
    if (upper === "M" || upper === "L") {
      const to = { x: ox + num(), y: oy + num() };
      out.push(upper === "M" ? { kind: "M", to } : { kind: "L", to });
      cur = to;
      if (upper === "M") {
        start = to;
      }
    } else if (upper === "H") {
      cur = { x: ox + num(), y: cur.y };
      out.push({ kind: "L", to: cur });
    } else if (upper === "V") {
      cur = { x: cur.x, y: oy + num() };
      out.push({ kind: "L", to: cur });
    } else if (upper === "C") {
      const c1 = { x: ox + num(), y: oy + num() };
      const c2 = { x: ox + num(), y: oy + num() };
      const to = { x: ox + num(), y: oy + num() };
      out.push({ kind: "C", c1, c2, to });
      cur = to;
    } else {
      const rx = num();
      const ry = num();
      const rot = num();
      const large = num() !== 0;
      const sweep = num() !== 0;
      const to = { x: ox + num(), y: oy + num() };
      out.push(...arcToCubics(cur, rx, ry, rot, large, sweep, to));
      cur = to;
    }
  }
  return out;
}
