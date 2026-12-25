import { figureSvg } from "../sheet/figures.ts";
import type { SymbolKey, SymbolStyle } from "./plan-symbols.ts";
import { n, PT_PER_IN, ARCH_D_HEIGHT_IN, rgb } from "./pdf-write.ts";
import type { FigureLook } from "./figure-look.ts";
import { parseSvgPath, type FigPoint, type FigSegment } from "./print-svg-path.ts";

/**
 * A Block figure on the issued PDF, read from the same SVG the screen paints
 * (src/sheet/figures.ts), so a camera prints as the camera the Stencil shows
 * and a new figure prints with no second drawing to keep in step.
 *
 * The figure lives in a 24 x 24 box. The screen fits that box into the
 * Device's width x height with `meet` (uniform scale, centered), and so does
 * the print.
 */
export const FIGURE_BOX = 24;

type Paint = {
  readonly fill: string | null;
  readonly stroke: string | null;
  readonly width: number;
  readonly cap: 0 | 1;
  readonly join: 0 | 1;
};

export type FigureElement = { readonly segments: readonly FigSegment[]; readonly paint: Paint };

function attrs(tag: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const match of tag.matchAll(/([a-zA-Z-]+)="([^"]*)"/g)) {
    out.set(match[1] ?? "", match[2] ?? "");
  }
  return out;
}

const K = 0.5522847498;

function ellipse(cx: number, cy: number, rx: number, ry: number): FigSegment[] {
  const p = (x: number, y: number): FigPoint => ({ x, y });
  return [
    { kind: "M", to: p(cx + rx, cy) },
    { kind: "C", c1: p(cx + rx, cy + K * ry), c2: p(cx + K * rx, cy + ry), to: p(cx, cy + ry) },
    { kind: "C", c1: p(cx - K * rx, cy + ry), c2: p(cx - rx, cy + K * ry), to: p(cx - rx, cy) },
    { kind: "C", c1: p(cx - rx, cy - K * ry), c2: p(cx - K * rx, cy - ry), to: p(cx, cy - ry) },
    { kind: "C", c1: p(cx + K * rx, cy - ry), c2: p(cx + rx, cy - K * ry), to: p(cx + rx, cy) },
    { kind: "Z" },
  ];
}

function roundRect(x: number, y: number, w: number, h: number, rIn: number): FigSegment[] {
  const r = Math.min(rIn, w / 2, h / 2);
  if (r <= 0) {
    const p = (px: number, py: number): FigPoint => ({ x: px, y: py });
    return [{ kind: "M", to: p(x, y) }, { kind: "L", to: p(x + w, y) }, { kind: "L", to: p(x + w, y + h) }, { kind: "L", to: p(x, y + h) }, { kind: "Z" }];
  }
  const c = K * r;
  const p = (px: number, py: number): FigPoint => ({ x: px, y: py });
  return [
    { kind: "M", to: p(x + r, y) },
    { kind: "L", to: p(x + w - r, y) },
    { kind: "C", c1: p(x + w - r + c, y), c2: p(x + w, y + r - c), to: p(x + w, y + r) },
    { kind: "L", to: p(x + w, y + h - r) },
    { kind: "C", c1: p(x + w, y + h - r + c), c2: p(x + w - r + c, y + h), to: p(x + w - r, y + h) },
    { kind: "L", to: p(x + r, y + h) },
    { kind: "C", c1: p(x + r - c, y + h), c2: p(x, y + h - r + c), to: p(x, y + h - r) },
    { kind: "L", to: p(x, y + r) },
    { kind: "C", c1: p(x, y + r - c), c2: p(x + r - c, y), to: p(x + r, y) },
    { kind: "Z" },
  ];
}

/** The figure's elements, in paint order, in its own 24-unit box (y down). */
export function figureElements(figure: SymbolKey, style: SymbolStyle = "edc", turnDeg = 0): FigureElement[] {
  const svg = figureSvg(figure, "", style, turnDeg);
  const out: FigureElement[] = [];
  for (const match of svg.matchAll(/<(circle|rect|path)\b([^>]*)\/?>/g)) {
    const kind = match[1];
    const a = attrs(match[2] ?? "");
    const num = (key: string): number => Number(a.get(key) ?? 0);
    const fill = a.get("fill") ?? "#000000";
    const stroke = a.get("stroke") ?? "none";
    const paint: Paint = {
      fill: fill === "none" ? null : fill,
      stroke: stroke === "none" ? null : stroke,
      width: a.has("stroke-width") ? num("stroke-width") : 1,
      cap: a.get("stroke-linecap") === "round" ? 1 : 0,
      join: a.get("stroke-linejoin") === "round" ? 1 : 0,
    };
    let segments: FigSegment[];
    if (kind === "circle") {
      segments = ellipse(num("cx"), num("cy"), num("r"), num("r"));
    } else if (kind === "rect") {
      segments = roundRect(num("x"), num("y"), num("width"), num("height"), a.has("rx") ? num("rx") : num("ry"));
    } else {
      segments = parseSvgPath(a.get("d") ?? "");
    }
    out.push({ segments, paint });
  }
  return out;
}

function pathOps(segments: readonly FigSegment[]): string {
  const p = (pt: FigPoint): string => `${n(pt.x)} ${n(pt.y)}`;
  return segments
    .map((seg) => {
      if (seg.kind === "Z") {
        return "h";
      }
      if (seg.kind === "C") {
        return `${p(seg.c1)} ${p(seg.c2)} ${p(seg.to)} c`;
      }
      return `${p(seg.to)} ${seg.kind === "M" ? "m" : "l"}`;
    })
    .join(" ");
}

function color(hex: string, op: "rg" | "RG"): string {
  const { r, g, b } = rgb(hex);
  return `${n(r)} ${n(g)} ${n(b)} ${op}`;
}

/**
 * PDF operators that paint `figure` into a Device box centered at (cx, cy) page
 * inches, `wIn` x `hIn`. One `cm` maps the 24-unit box (y down) onto the page
 * (y up), so every stroke width scales with the figure, as on screen.
 */
/**
 * Issued sets print symbols in black, as Schneider's do: a dark ink turns
 * black and a pale fill turns white, so the glyph still reads over the plan.
 */
function inBlack(hex: string, fill = false): string {
  const { r, g, b } = rgb(hex);
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  if (lum >= 0.8) return "#ffffff";
  // A colored fill (the Line set's interior grey, an EDC cone) prints grey, so it reads as filled and its outline still shows.
  return fill && lum >= 0.15 ? "#b3b3b3" : "#000000";
}

export type { FigureLook } from "./figure-look.ts";

/** A color washed toward white, as a plotter screens existing work. */
export function screened(hex: string): string {
  const { r, g, b } = rgb(hex);
  const wash = (v: number) => Math.round((v + (1 - v) * 0.6) * 255).toString(16).padStart(2, "0");
  return `#${wash(r)}${wash(g)}${wash(b)}`;
}

/**
 * A symbol's color screened for existing work: its gray, washed toward white.
 * Color then means this contract's work and gray means what is already there,
 * as a halftoned xref reads in CAD (Watchung: 447 existing speakers beside 40
 * new ones drew alike while both kept their color).
 */
export function screenedGray(hex: string): string {
  const { r, g, b } = rgb(hex);
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  // A pale fill keeps some tone, so a screened yellow horn does not vanish into the paper.
  const v = Math.min(lum, 0.72);
  const wash = Math.round((v + (1 - v) * 0.45) * 255).toString(16).padStart(2, "0");
  return `#${wash}${wash}${wash}`;
}

/**
 * `casingIn` above zero draws the symbol's white casing instead of the symbol: every shape in white, its
 * outline grown that far each side. It hugs the ink, so a room name beside the symbol stays whole (a
 * square plate the size of the symbol's box wiped "TRAINER" to "TR ER" on Kent Place; look pass 3).
 */
export function figureOperators(figure: SymbolKey, cxIn: number, cyIn: number, wIn: number, hIn: number, ink: "own" | "black" = "own", turnDeg = 0, style: SymbolStyle = "edc", look: FigureLook = {}, casingIn = 0): string {
  const scaleIn = Math.min(wIn, hIn) / FIGURE_BOX;
  const s = scaleIn * PT_PER_IN;
  const left = (cxIn - (FIGURE_BOX / 2) * scaleIn) * PT_PER_IN;
  const top = (ARCH_D_HEIGHT_IN - (cyIn - (FIGURE_BOX / 2) * scaleIn)) * PT_PER_IN;
  const ops = ["q"];
  if (turnDeg % 360 !== 0) {
    // Clockwise on paper about the symbol's center: PDF y runs up, so the angle is negative.
    const a = (-turnDeg * Math.PI) / 180;
    const cx = cxIn * PT_PER_IN;
    const cy = (ARCH_D_HEIGHT_IN - cyIn) * PT_PER_IN;
    ops.push(`1 0 0 1 ${n(cx)} ${n(cy)} cm`, `${Math.cos(a).toFixed(6)} ${Math.sin(a).toFixed(6)} ${(-Math.sin(a)).toFixed(6)} ${Math.cos(a).toFixed(6)} 0 0 cm`, `1 0 0 1 ${n(-cx)} ${n(-cy)} cm`);
  }
  ops.push(`${n(s)} 0 0 ${n(-s)} ${n(left)} ${n(top)} cm`);
  if (casingIn > 0) {
    const grow = (casingIn * 2) / scaleIn;
    ops.push("1 1 1 rg", "1 1 1 RG", "1 J", "1 j");
    for (const element of figureElements(figure, style, turnDeg)) {
      const { fill, stroke, width } = element.paint;
      if (!fill && !stroke) continue;
      ops.push(`${n((stroke ? width : 0) + grow)} w`, `${pathOps(element.segments)} ${fill ? "B" : "S"}`);
    }
    ops.push("Q");
    return ops.join("\n");
  }
  if (look.dashed) ops.push("[1.6 1.2] 0 d");
  // White stays white: a symbol's paper fill is not ink.
  const paint = (hex: string) => (look.screen && !/^#f{3}(f{3})?$/i.test(hex) ? screenedGray(hex) : hex);
  for (const element of figureElements(figure, style, turnDeg)) {
    const { fill, stroke, width, cap, join } = element.paint;
    if (!fill && !stroke) {
      continue;
    }
    if (fill) {
      ops.push(color(paint(ink === "black" ? inBlack(fill, true) : fill), "rg"));
    }
    if (stroke) {
      ops.push(color(paint(ink === "black" ? inBlack(stroke) : stroke), "RG"), `${n(width)} w`, `${cap} J`, `${join} j`);
    }
    ops.push(`${pathOps(element.segments)} ${fill && stroke ? "B" : fill ? "f" : "S"}`);
  }
  ops.push("Q");
  return ops.join("\n");
}
