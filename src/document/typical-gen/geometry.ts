/** Output geometry of the typical generator: paper inches, y down. */

/** Line weights, in points, measured from Schneider's detail sheets (SE-011). */
export const WEIGHT = {
  wire: 0.25,
  thin: 0.25,
  box: 0.5,
  frame: 0.72,
  cable: 1.0,
} as const;

/** Text sizes, in points, measured from Schneider's detail sheets. */
export const TEXT = { body: 5, name: 6, title: 10 } as const;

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
      tag?: string;
    };

export interface Drawing {
  width: number;
  height: number;
  prims: Prim[];
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Points to paper inches. */
export const pt = (n: number) => n / 72;

/** Rough text width in inches for a Calibri/Arial-like face. */
export function textWidth(s: string, sizePt: number): number {
  let em = 0;
  for (const ch of s) em += /[il.,:;'|!]/.test(ch) ? 0.25 : /[MWmw@]/.test(ch) ? 0.8 : /[A-Z0-9]/.test(ch) ? 0.56 : 0.47;
  return (em * sizePt) / 72;
}

/** Break a paragraph into lines no wider than `maxIn`. */
export function wrap(text: string, sizePt: number, maxIn: number): string[] {
  const lines: string[] = [];
  let cur = "";
  for (const word of text.split(/\s+/)) {
    const next = cur ? `${cur} ${word}` : word;
    if (cur && textWidth(next, sizePt) > maxIn) {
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
      case "circle":
      case "ellipse":
        return { ...p, cx: p.cx + dx, cy: p.cy + dy };
    }
  });
}

export const r4 = (n: number) => Math.round(n * 10000) / 10000;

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
  }
  return x0 === Infinity ? { x: 0, y: 0, w: 0, h: 0 } : { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
