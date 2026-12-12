/** Output geometry of the typical generator: paper inches, y down. */
import { FONT_METRICS, METRIC_CHARS } from "./fonts/metrics.ts";
import type { PathSeg } from "./symbols/types.ts";
import { TYPE } from "../paper-tokens.ts";

export type { PathSeg };

/** Line weights, in points, measured from Schneider's detail sheets (SE-011). */
export const WEIGHT = {
  wire: 0.25,
  thin: 0.25,
  box: 0.5,
  frame: 0.72,
  cable: 1.0,
} as const;

/** Text sizes, in points, measured from Schneider's detail sheets (5.04, 6.00, 9.96). */
export const TEXT = { body: TYPE.detailBody, name: TYPE.partLabel, title: TYPE.drawingTitle } as const;

/**
 * Typefaces. SE-011 mixes Calibri (labels, keys, wiring words) and Arial
 * (paragraphs, terminal names, callouts; the whole camera sheet). Plot ships
 * Carlito and uses Liberation Sans, metric-compatible with each.
 */
export type Face = "calibri" | "arial" | "verdana";

let bodyFace: Face = "calibri";
/** The face for text that does not name one. Set per typical while it is generated. */
export function setBodyFace(f: Face): Face {
  const prev = bodyFace;
  bodyFace = f;
  return prev;
}
export const getBodyFace = (): Face => bodyFace;

/** Schneider's dash for junction boxes and hidden parts, in points. */
export const DASH = [1.75, 1.25];

export type Prim =
  | { t: "line"; x1: number; y1: number; x2: number; y2: number; w: number; dash?: number[]; tag?: string }
  | { t: "poly"; pts: [number, number][]; w: number; closed?: boolean; fill?: string; dash?: number[]; tag?: string }
  | { t: "rect"; x: number; y: number; w: number; h: number; sw: number; dash?: number[]; fill?: string; tag?: string }
  | { t: "circle"; cx: number; cy: number; r: number; sw: number; fill?: string; tag?: string }
  | { t: "ellipse"; cx: number; cy: number; rx: number; ry: number; sw: number; tag?: string }
  | {
      t: "text";
      x: number;
      y: number;
      s: string;
      size: number;
      anchor?: "start" | "middle" | "end";
      rot?: number;
      bold?: boolean;
      italic?: boolean;
      /** White outline so the words sit on top of a wire, Schneider style. */
      halo?: boolean;
      /** Typeface; omitted = the typical's body face. */
      font?: Face;
      /**
       * Words that follow in another face on the same line ("Door Type A1" + " Layout and Wiring"): one
       * text element, so a renderer that sets the first run wider still keeps the space between them.
       */
      tail?: { s: string; font: Face };
      /** Advance width measured on Schneider's PDF, inches (lifted scene words). Verdana words are fitted to it. */
      len?: number;
      tag?: string;
    }
  | { t: "path"; segs: PathSeg[]; w: number; fill?: string; dash?: number[]; tag?: string; /** Even-odd fill (lifted scene paths). */ evenOdd?: boolean; /** Stroke colour when not black. */ stroke?: string };

/** A spot on a drawing that stands for a model item, for the desk's double-click. Never printed. */
export interface DrawingHit {
  x: number;
  y: number;
  w: number;
  h: number;
  /** "device:<id>". */
  ref: string;
  /** What the hint says: "Board A on ACP-1-01". */
  label: string;
  /** Every Device this spot shows (a board: its panel and the doors landing on it), for Show on's outline. */
  shows?: readonly string[];
}

export interface Drawing {
  width: number;
  height: number;
  prims: Prim[];
  /** Body typeface of text that does not name one. */
  face?: Face;
  /** The first `lifted` prims are Schneider's scene (scene-typical.ts): the collision checker compares only later prims with them. */
  lifted?: number;
  /** Desk-only double-click spots (panel boards, door rows). */
  hits?: DrawingHit[];
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Points to paper inches. */
export const pt = (n: number) => n / 72;

export interface TextStyle {
  font?: Face;
  bold?: boolean;
  italic?: boolean;
}

function metricsFor(style: TextStyle = {}) {
  const f = style.font ?? bodyFace;
  const full = `${f}${style.bold ? "-bold" : ""}${style.italic ? "-italic" : ""}`;
  const one = `${f}${style.bold ? "-bold" : style.italic ? "-italic" : ""}`;
  // Verdana (550 Madison) measures as DejaVu Sans, the face it is drawn and printed in; scene words also carry his advance (`len`).
  return FONT_METRICS[full] ?? FONT_METRICS[one] ?? FONT_METRICS[f] ?? FONT_METRICS[full.replace(f, "arial")] ?? FONT_METRICS.arial!;
}

/** Text width in inches, from the real advance widths of Carlito / Liberation Sans. */
export function textWidth(s: string, sizePt: number, style: TextStyle = {}): number {
  const m = metricsFor(style);
  let em = 0;
  for (const ch of s) {
    const i = METRIC_CHARS.indexOf(ch);
    em += i >= 0 ? m.widths[i]! : 500;
  }
  return (em / 1000) * (sizePt / 72);
}

/**
 * Baseline offset that centres digits on a point (a key bubble centre).
 * Measured on SE-011: the baseline sits 0.303 em below the circle centre
 * for both the Calibri and the Arial numbers.
 */
export const digitBaseline = (sizePt: number) => (0.303 * sizePt) / 72;

/** Break a paragraph into lines no wider than `maxIn`. */
/** A unit that stays on the line of the number before it ("30 V", "50 mA", "600 Ω", "104 °F"). */
const UNIT = /^(V|W|A|mA|VA|VAC|VDC|Hz|kHz|dB|dBm|Ω|ohms?|°F|°C|AWG|ft|in|lb|mm|cm|U|RMS)[,.;:)]*$/;

export function wrap(text: string, sizePt: number, maxIn: number, style: TextStyle = {}): string[] {
  const lines: string[] = [];
  let cur = "";
  // "(by others)" stays on one line: a lone "others)" under a cut-off "(by" reads badly. So does a number and its unit.
  const glue = (prev: string, w: string) => (/^others\)/i.test(w) && /^\(by$/i.test(prev)) || (UNIT.test(w) && /\d$/.test(prev));
  for (const word of text.split(/\s+/).reduce<string[]>((out, w) => (out.length && glue(out[out.length - 1]!, w) ? [...out.slice(0, -1), `${out[out.length - 1]} ${w}`] : [...out, w]), [])) {
    const next = cur ? `${cur} ${word}` : word;
    if (cur && textWidth(next, sizePt, style) > maxIn) {
      lines.push(cur);
      cur = word;
    } else cur = next;
  }
  if (cur) lines.push(cur);
  return lines;
}

/** Move every primitive by (dx, dy). */
export function shift(prims: Prim[], dx: number, dy: number): Prim[] {
  return prims.map((p): Prim => {
    switch (p.t) {
      case "line":
        return { ...p, x1: p.x1 + dx, y1: p.y1 + dy, x2: p.x2 + dx, y2: p.y2 + dy };
      case "poly":
        return { ...p, pts: p.pts.map(([x, y]) => [x + dx, y + dy] as [number, number]) };
      case "rect":
      case "text":
        return { ...p, x: p.x + dx, y: p.y + dy };
      case "path":
        return { ...p, segs: p.segs.map((sg) => moveSeg(sg, dx, dy)) };
      case "circle":
      case "ellipse":
        return { ...p, cx: p.cx + dx, cy: p.cy + dy };
    }
  });
}

/** Move a path segment by (dx, dy). */
export function moveSeg(sg: PathSeg, dx: number, dy: number): PathSeg {
  switch (sg[0]) {
    case "M":
    case "L":
      return [sg[0], sg[1] + dx, sg[2] + dy];
    case "C":
      return ["C", sg[1] + dx, sg[2] + dy, sg[3] + dx, sg[4] + dy, sg[5] + dx, sg[6] + dy];
    case "Z":
      return sg;
  }
}

export const r4 =(n: number) => Math.round(n * 10000) / 10000;

/** Bounding box of a primitive list (text counted by its anchor only). */
export function bounds(prims: Prim[]): Box {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const add = (x: number, y: number) => {
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
  };
  for (const p of prims) {
    if (p.t === "line") { add(p.x1, p.y1); add(p.x2, p.y2); }
    else if (p.t === "poly") p.pts.forEach(([x, y]) => add(x, y));
    else if (p.t === "rect") { add(p.x, p.y); add(p.x + p.w, p.y + p.h); }
    else if (p.t === "circle") { add(p.cx - p.r, p.cy - p.r); add(p.cx + p.r, p.cy + p.r); }
    else if (p.t === "ellipse") { add(p.cx - p.rx, p.cy - p.ry); add(p.cx + p.rx, p.cy + p.ry); }
    else if (p.t === "text") add(p.x, p.y);
    else if (p.t === "path") for (const sg of p.segs) for (let i = 1; i + 1 < sg.length; i += 2) add(sg[i] as number, sg[i + 1] as number);
  }
  return x0 === Infinity ? { x: 0, y: 0, w: 0, h: 0 } : { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
