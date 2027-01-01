import type { SymbolKey, SymbolStyle } from "./plan-symbols.ts";
import { figureElements, FIGURE_BOX } from "./print-figures.ts";
import { rgb } from "./pdf-write.ts";

/**
 * How far a printed symbol's ink reaches from its center along a direction,
 * so a bubble's leader ends on the symbol's outline, as Schneider's touch it,
 * rather than on the Device's box, which a symbol rarely fills.
 */

type Seg = { ax: number; ay: number; bx: number; by: number };

const flat = new Map<string, Seg[]>();

/** Dark ink on the issued set (print-figures.ts `inBlack`): pale paint prints white and does not count. */
function dark(hex: string | null): boolean {
  if (!hex) return false;
  const { r, g, b } = rgb(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.8;
}

/** The figure's inked outlines as straight pieces in its 24-unit box, curves cut in 12. */
function inkSegments(figure: SymbolKey, style: SymbolStyle): Seg[] {
  const hit = flat.get(`${style}|${figure}`);
  if (hit) return hit;
  const out: Seg[] = [];
  for (const element of figureElements(figure, style)) {
    const stroked = dark(element.paint.stroke);
    if (!stroked && !dark(element.paint.fill)) continue;
    let start = { x: 0, y: 0 };
    let at = { x: 0, y: 0 };
    const push = (to: { x: number; y: number }): void => {
      out.push({ ax: at.x, ay: at.y, bx: to.x, by: to.y });
      at = to;
    };
    for (const seg of element.segments) {
      if (seg.kind === "M") {
        start = seg.to;
        at = seg.to;
      } else if (seg.kind === "L") {
        push(seg.to);
      } else if (seg.kind === "Z") {
        push(start);
      } else {
        const p0 = at;
        for (let i = 1; i <= 12; i += 1) {
          const t = i / 12;
          const u = 1 - t;
          push({
            x: u * u * u * p0.x + 3 * u * u * t * seg.c1.x + 3 * u * t * t * seg.c2.x + t * t * t * seg.to.x,
            y: u * u * u * p0.y + 3 * u * u * t * seg.c1.y + 3 * u * t * t * seg.c2.y + t * t * t * seg.to.y,
          });
        }
      }
    }
  }
  flat.set(`${style}|${figure}`, out);
  return out;
}

/**
 * From the center of a `figure` drawn in a `wIn` x `hIn` Device box (fitted
 * with `meet`, centered), the distance in inches to its outermost ink line
 * along (cos, sin), y down: a leader ending there overlaps the stroke, so
 * it touches with no gap. Undefined when the ray meets no ink.
 */
export function glyphReachIn(figure: SymbolKey, wIn: number, hIn: number, cosIn: number, sinIn: number, turnDeg = 0, style: SymbolStyle = "edc"): number | undefined {
  const c = FIGURE_BOX / 2;
  // The symbol turned clockwise: look along the same ray in its own, upright frame.
  const a = (turnDeg * Math.PI) / 180;
  const cos = cosIn * Math.cos(a) + sinIn * Math.sin(a);
  const sin = -cosIn * Math.sin(a) + sinIn * Math.cos(a);
  let best = -1;
  for (const s of inkSegments(figure, style)) {
    // Solve c + t(cos, sin) = a + u(b - a) for t >= 0, 0 <= u <= 1.
    const ex = s.bx - s.ax;
    const ey = s.by - s.ay;
    const den = cos * ey - sin * ex;
    if (Math.abs(den) < 1e-12) continue;
    const qx = s.ax - c;
    const qy = s.ay - c;
    const t = (qx * ey - qy * ex) / den;
    const u = (qx * sin - qy * cos) / den;
    if (t < 0 || u < -1e-9 || u > 1 + 1e-9) continue;
    best = Math.max(best, t);
  }
  if (best < 0) return undefined;
  return best * (Math.min(wIn, hIn) / FIGURE_BOX);
}
