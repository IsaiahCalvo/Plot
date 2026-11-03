/**
 * Drawing helpers shared by Plot's two plan symbol sets (figures-line.ts,
 * figures-edc.ts). Every symbol is circle, rect and path with absolute
 * commands, in a 24-unit box, so the PDF reads the very same outline
 * (print-figures.ts). Letters and hatching are strokes, never text or
 * patterns, for the same reason.
 */

export const f = (v: number): string => String(Math.round(v * 100) / 100);

export type Pen = { readonly ink: string; readonly w: number };

export const line = (pen: Pen, d: string, w = pen.w): string => `<path d="${d}" fill="none" stroke="${pen.ink}" stroke-width="${f(w)}" stroke-linecap="round" stroke-linejoin="round"/>`;
export const shape = (pen: Pen, d: string, body: string, w = pen.w): string => `<path d="${d}" fill="${body}" stroke="${pen.ink}" stroke-width="${f(w)}" stroke-linejoin="round"/>`;
export const box = (pen: Pen, x: number, y: number, w: number, h: number, body: string): string =>
  `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="${body}" stroke="${pen.ink}" stroke-width="${f(pen.w)}"/>`;
export const ring = (pen: Pen, cx: number, cy: number, r: number, body: string, w = pen.w): string =>
  `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}" fill="${body}" stroke="${pen.ink}" stroke-width="${f(w)}"/>`;
export const dot = (cx: number, cy: number, r: number, color: string): string => `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}" fill="${color}"/>`;

/** A point `r` from (cx, cy) at compass `deg` (0 up, clockwise). */
export function at(cx: number, cy: number, r: number, deg: number): [number, number] {
  const a = (deg * Math.PI) / 180;
  return [cx + r * Math.sin(a), cy - r * Math.cos(a)];
}

/** An arc along compass degrees `from` to `to`, clockwise. */
export function arcPath(cx: number, cy: number, r: number, from: number, to: number): string {
  const [x0, y0] = at(cx, cy, r, from);
  const [x1, y1] = at(cx, cy, r, to);
  const large = (((to - from) % 360) + 360) % 360 > 180 ? 1 : 0;
  return `M${f(x0)} ${f(y0)} A${f(r)} ${f(r)} 0 ${large} 1 ${f(x1)} ${f(y1)}`;
}

/** Stroke letters in a box 0.6 wide and 1 tall, y down. */
const GLYPHS: Readonly<Record<string, string>> = {
  A: "M0 1 L0.3 0 L0.6 1 M0.1 0.66 H0.5",
  B: "M0 0 V1 M0 0 H0.32 A0.22 0.25 0 0 1 0.32 0.5 H0 M0.32 0.5 A0.26 0.25 0 0 1 0.32 1 H0",
  C: "M0.53 0.12 A0.32 0.5 0 1 0 0.53 0.88",
  D: "M0 0 H0.2 A0.4 0.5 0 0 1 0.2 1 H0 Z",
  E: "M0.58 0 H0 V1 H0.58 M0 0.5 H0.45",
  F: "M0.58 0 H0 V1 M0 0.5 H0.45",
  G: "M0.53 0.12 A0.32 0.5 0 1 0 0.58 0.75 V0.55 H0.34",
  H: "M0 0 V1 M0.6 0 V1 M0 0.5 H0.6",
  I: "M0.3 0 V1",
  K: "M0 0 V1 M0.6 0 L0 0.62 M0.2 0.45 L0.6 1",
  L: "M0 0 V1 H0.58",
  M: "M0 1 V0 L0.3 0.6 L0.6 0 V1",
  N: "M0 1 V0 L0.6 1 V0",
  O: "M0.3 0 A0.3 0.5 0 1 0 0.3 1 A0.3 0.5 0 1 0 0.3 0",
  P: "M0 1 V0 H0.35 A0.25 0.25 0 0 1 0.35 0.5 H0",
  Q: "M0.3 0 A0.3 0.5 0 1 0 0.3 1 A0.3 0.5 0 1 0 0.3 0 M0.36 0.72 L0.62 1",
  R: "M0 1 V0 H0.35 A0.25 0.25 0 0 1 0.35 0.5 H0 M0.3 0.5 L0.6 1",
  S: "M0.56 0.15 A0.28 0.25 0 1 0 0.3 0.5 A0.28 0.25 0 1 1 0.04 0.85",
  T: "M0 0 H0.6 M0.3 0 V1",
  U: "M0 0 V0.7 A0.3 0.3 0 0 0 0.6 0.7 V0",
  V: "M0 0 L0.3 1 L0.6 0",
  W: "M0 0 L0.15 1 L0.3 0.4 L0.45 1 L0.6 0",
  X: "M0 0 L0.6 1 M0.6 0 L0 1",
};

/**
 * A path of absolute M, L, H, V, A and Z commands (what `letters` draws)
 * turned `deg` clockwise about (cx, cy). H and V become L; an arc turns its axis.
 */
export function turnPath(d: string, deg: number, cx: number, cy: number): string {
  if (!(deg % 360)) return d;
  const a = (deg * Math.PI) / 180;
  const turn = (x: number, y: number): string => f(cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a)) + " " + f(cy + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a));
  let x = 0;
  let y = 0;
  return [...d.matchAll(/([MLHVAZ])([^MLHVAZ]*)/g)]
    .map(([, cmd, args]) => {
      const v = args!.trim().split(/[ ,]+/).filter(Boolean).map(Number);
      if (cmd === "Z") return "Z";
      if (cmd === "H") x = v[0]!;
      else if (cmd === "V") y = v[0]!;
      else [x, y] = [v.at(-2)!, v.at(-1)!];
      if (cmd === "A") return `A${f(v[0]!)} ${f(v[1]!)} ${f(v[2]! + deg)} ${v[3]} ${v[4]} ${turn(x, y)}`;
      return `${cmd === "M" ? "M" : "L"}${turn(x, y)}`;
    })
    .join(" ");
}

/** `word` in stroke letters, centered on (cx, cy), `h` tall. */
export function letters(pen: Pen, word: string, cx: number, cy: number, h: number, w = pen.w): string {
  const gap = 0.32;
  const width = word.length * 0.6 + (word.length - 1) * gap;
  const left = cx - (width * h) / 2;
  const top = cy - h / 2;
  const d = [...word]
    .map((ch, index) => {
      const x0 = left + index * (0.6 + gap) * h;
      return (GLYPHS[ch] ?? "").replace(/([MLHVAZ])([^MLHVAZ]*)/g, (_all, cmd: string, args: string) => cmd + place(cmd, args.trim(), x0, top, h));
    })
    .join(" ");
  return line(pen, d, w);
}

function place(cmd: string, args: string, x0: number, y0: number, h: number): string {
  if (!args) return "";
  const n = args.split(/[ ,]+/).map(Number);
  if (cmd === "H") return f(x0 + n[0]! * h);
  if (cmd === "V") return f(y0 + n[0]! * h);
  if (cmd === "A") return [n[0]! * h, n[1]! * h, n[2], n[3], n[4], x0 + n[5]! * h, y0 + n[6]! * h].map((v) => f(v!)).join(" ");
  return [x0 + n[0]! * h, y0 + n[1]! * h].map(f).join(" ");
}

/** 45° hatching inside a rectangle, `step` apart. */
export function hatchRect(x: number, y: number, w: number, h: number, step: number, color: string, width = 0.5): string {
  const parts: string[] = [];
  for (let k = step; k < w + h; k += step) {
    // The line x - x0 + (y - y0) = k, clipped to the box.
    const ax = x + Math.min(k, w);
    const ay = y + (k - Math.min(k, w));
    const by = y + Math.min(k, h);
    const bx = x + (k - Math.min(k, h));
    parts.push(`M${f(ax)} ${f(ay)} L${f(bx)} ${f(by)}`);
  }
  return `<path d="${parts.join(" ")}" fill="none" stroke="${color}" stroke-width="${f(width)}"/>`;
}

/** 45° hatching inside a circle, `step` apart. */
export function hatchCircle(cx: number, cy: number, r: number, step: number, color: string, width = 0.5): string {
  const parts: string[] = [];
  for (let k = -r + step / 2; k < r; k += step) {
    const half = Math.sqrt(Math.max(0, r * r - k * k));
    // Chords along the 45° direction (1, -1)/√2, offset k along (1, 1)/√2.
    const ox = cx + k / Math.SQRT2;
    const oy = cy + k / Math.SQRT2;
    parts.push(`M${f(ox - half / Math.SQRT2)} ${f(oy + half / Math.SQRT2)} L${f(ox + half / Math.SQRT2)} ${f(oy - half / Math.SQRT2)}`);
  }
  return `<path d="${parts.join(" ")}" fill="none" stroke="${color}" stroke-width="${f(width)}"/>`;
}

/** Wi-Fi waves over a dot, centered on (cx, cy), `s` the outer radius. */
export function waves(pen: Pen, cx: number, cy: number, s: number): string {
  const base = cy + s * 0.55;
  const arcs = [0.35, 0.68, 1].map((k) => arcPath(cx, base, s * k * 1.05, -45, 45)).join(" ");
  return `${line(pen, arcs)}${dot(cx, base, pen.w * 0.9, pen.ink)}`;
}
