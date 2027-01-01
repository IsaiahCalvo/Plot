import { contentOps } from "./pdf-content-ops.ts";
import { OHM_CODE, PAPER_FONTS } from "./paper-fonts/index.ts";
import type { PdfPageContent } from "./pdf-write.ts";
import { MARKS_FORM_NAME, RESET_GS } from "./print-underlay-pdf.ts";
import { boldWidthIn, regularWidthIn } from "./print-text.ts";

/**
 * A printed page's own operators read back as things Visio can hold: lines and
 * filled outlines, words, and the spots where a picture goes. The page is the
 * one the PDF prints (print.ts), so the Visio file and the PDF never differ.
 * Everything here is in points on the 36 x 24 in canvas, y up.
 */

export type Pt = readonly [number, number];
export type PathStep = { readonly k: "M" | "L"; readonly to: Pt } | { readonly k: "C"; readonly c1: Pt; readonly c2: Pt; readonly to: Pt };
export type Bounds = { readonly x0: number; readonly y0: number; readonly x1: number; readonly y1: number };

type Common = {
  /** Index into the page's Plot Layers, or null for the page's own frame and title block. */
  readonly layer: number | null;
  /** Index into the page's parts (a Device, a pathway), or null. */
  readonly part: number | null;
  /** Counts the page's marked runs: two lines of one run were drawn as one thing. */
  readonly run: number;
};
export type PathItem = Common & {
  readonly kind: "path";
  readonly steps: readonly PathStep[];
  readonly stroke: string | null;
  readonly fill: string | null;
  readonly weightPt: number;
  readonly dashPt: readonly number[];
  readonly strokeAlpha: number;
  readonly fillAlpha: number;
  /** A round-capped line (a pen stroke), else a square end. */
  readonly round: boolean;
};
export type TextItem = Common & {
  readonly kind: "text";
  readonly text: string;
  /** The first letter's spot on the baseline. */
  readonly at: Pt;
  readonly angle: number;
  readonly sizePt: number;
  readonly stretch: number;
  readonly face: string;
  readonly bold: boolean;
  readonly italic: boolean;
  readonly color: string;
  readonly alpha: number;
  /** White under the words, where the page prints a white edge round them. */
  readonly halo: boolean;
};
export type PictureItem = Common & {
  readonly kind: "picture";
  readonly box: Bounds;
  /** Operators that draw this picture alone on a blank page. */
  readonly operators: string;
  /** The floor plan, not a picture put on the page. */
  readonly plan: boolean;
};
export type VisioItem = PathItem | TextItem | PictureItem;

type Matrix = readonly [number, number, number, number, number, number];
const LEVEL: Matrix = [1, 0, 0, 1, 0, 0];
const PAGE: Bounds = { x0: 0, y0: 0, x1: 2592, y1: 1728 };

/** `inner` first, then `outer`, as a PDF joins matrices. */
function join([a, b, c, d, e, f]: Matrix, [A, B, C, D, E, F]: Matrix): Matrix {
  return [a * A + b * C, a * B + b * D, c * A + d * C, c * B + d * D, e * A + f * C + E, e * B + f * D + F];
}
const at = ([a, b, c, d, e, f]: Matrix, x: number, y: number): Pt => [a * x + c * y + e, b * x + d * y + f];

const hex = (parts: readonly number[]): string =>
  `#${parts.map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, "0")).join("")}`;

export function boundsOf(points: readonly Pt[]): Bounds {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of points) {
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
  }
  return { x0, y0, x1, y1 };
}
const overlap = (a: Bounds, b: Bounds): Bounds => ({ x0: Math.max(a.x0, b.x0), y0: Math.max(a.y0, b.y0), x1: Math.min(a.x1, b.x1), y1: Math.min(a.y1, b.y1) });
const inside = (a: Bounds, b: Bounds): boolean => a.x0 >= b.x0 - 0.05 && a.y0 >= b.y0 - 0.05 && a.x1 <= b.x1 + 0.05 && a.y1 <= b.y1 + 0.05;

export function stepPoints(steps: readonly PathStep[]): Pt[] {
  return steps.flatMap((step) => (step.k === "C" ? [step.c1, step.c2, step.to] : [step.to]));
}

/** Straight runs, one per subpath: each curve as short lines. */
function flatten(steps: readonly PathStep[]): Pt[][] {
  const out: Pt[][] = [];
  let run: Pt[] = [];
  for (const step of steps) {
    if (step.k === "C") {
      const [x0, y0] = run.at(-1) ?? step.to;
      for (let i = 1; i <= 12; i += 1) {
        const t = i / 12, u = 1 - t;
        const mix = (axis: 0 | 1, from: number): number => u * u * u * from + 3 * u * u * t * step.c1[axis] + 3 * u * t * t * step.c2[axis] + t * t * t * step.to[axis];
        run.push([mix(0, x0), mix(1, y0)]);
      }
    } else if (step.k === "L") run.push(step.to);
    else {
      if (run.length > 1) out.push(run);
      run = [step.to];
    }
  }
  if (run.length > 1) out.push(run);
  return out;
}

type Clip = { readonly rings: readonly (readonly Pt[])[]; readonly box: Bounds; readonly rect: boolean; /** One ring with no dent: a line between two spots inside it stays inside. */ readonly round: boolean };

function isConvex(rings: readonly (readonly Pt[])[]): boolean {
  const ring = rings.length === 1 ? rings[0]! : [];
  let turn = 0;
  for (let i = 0; i < ring.length; i += 1) {
    const a = ring[i]!, b = ring[(i + 1) % ring.length]!, c = ring[(i + 2) % ring.length]!;
    const cross = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
    if (Math.abs(cross) < 1e-3) continue;
    if (turn && Math.sign(cross) !== turn) return false;
    turn = Math.sign(cross);
  }
  return turn !== 0;
}

function isRect(rings: readonly (readonly Pt[])[], box: Bounds): boolean {
  if (rings.length !== 1) return false;
  return rings[0]!.every(([x, y]) => (Math.abs(x - box.x0) < 0.01 || Math.abs(x - box.x1) < 0.01) && (Math.abs(y - box.y0) < 0.01 || Math.abs(y - box.y1) < 0.01));
}

function holds(rings: Clip["rings"], [x, y]: Pt): boolean {
  let odd = false;
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
      const [xi, yi] = ring[i]!, [xj, yj] = ring[j]!;
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) odd = !odd;
    }
  }
  return odd;
}

/** The parts of one line inside the clip, as shares of its length. */
function kept(a: Pt, b: Pt, clip: Clip): [number, number][] {
  const cuts = [0, 1];
  const dx = b[0] - a[0], dy = b[1] - a[1];
  for (const ring of clip.rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
      const p = ring[j]!, q = ring[i]!;
      const ex = q[0] - p[0], ey = q[1] - p[1];
      const det = dx * ey - dy * ex;
      if (Math.abs(det) < 1e-9) continue;
      const t = ((p[0] - a[0]) * ey - (p[1] - a[1]) * ex) / det;
      const s = ((p[0] - a[0]) * dy - (p[1] - a[1]) * dx) / det;
      if (t > 0 && t < 1 && s >= 0 && s <= 1) cuts.push(t);
    }
  }
  cuts.sort((m, n) => m - n);
  const out: [number, number][] = [];
  for (let i = 1; i < cuts.length; i += 1) {
    const from = cuts[i - 1]!, to = cuts[i]!;
    if (to - from < 1e-6) continue;
    const mid = (from + to) / 2;
    if (!holds(clip.rings, [a[0] + dx * mid, a[1] + dy * mid])) continue;
    const last = out.at(-1);
    if (last && from - last[1] < 1e-6) last[1] = to;
    else out.push([from, to]);
  }
  return out;
}

function cutLines(runs: readonly (readonly Pt[])[], clip: Clip): Pt[][] {
  const out: Pt[][] = [];
  for (const run of runs) {
    let open: Pt[] = [];
    for (let i = 1; i < run.length; i += 1) {
      const a = run[i - 1]!, b = run[i]!;
      for (const [from, to] of kept(a, b, clip)) {
        const start: Pt = [a[0] + (b[0] - a[0]) * from, a[1] + (b[1] - a[1]) * from];
        const end: Pt = [a[0] + (b[0] - a[0]) * to, a[1] + (b[1] - a[1]) * to];
        const last = open.at(-1);
        if (last && Math.hypot(last[0] - start[0], last[1] - start[1]) < 1e-6) open.push(end);
        else {
          if (open.length > 1) out.push(open);
          open = [start, end];
        }
      }
    }
    if (open.length > 1) out.push(open);
  }
  return out;
}

/** A filled outline cut to a box (Sutherland and Hodgman). */
function cutFill(runs: readonly (readonly Pt[])[], box: Bounds): Pt[][] {
  const sides: readonly ((p: Pt) => number)[] = [(p) => p[0] - box.x0, (p) => box.x1 - p[0], (p) => p[1] - box.y0, (p) => box.y1 - p[1]];
  return runs.flatMap((run) => {
    let ring: Pt[] = [...run];
    for (const side of sides) {
      const next: Pt[] = [];
      for (let i = 0; i < ring.length; i += 1) {
        const a = ring[(i + ring.length - 1) % ring.length]!, b = ring[i]!;
        const da = side(a), db = side(b);
        if (da >= 0 !== db >= 0) next.push([a[0] + ((b[0] - a[0]) * da) / (da - db), a[1] + ((b[1] - a[1]) * da) / (da - db)]);
        if (db >= 0) next.push(b);
      }
      ring = next;
    }
    return ring.length > 2 ? [[...ring, ring[0]!]] : [];
  });
}

const stepsOf = (runs: readonly (readonly Pt[])[]): PathStep[] => runs.flatMap((run) => run.map((to, i) => ({ k: i ? "L" : "M", to }) as const));

const WIN_ANSI = new TextDecoder("windows-1252");
/** The words an operator shows. A run in letters outside the page fonts comes as UTF-16. */
function shown(source: string): string {
  const wide = /<([\dA-Fa-f]+)>/.exec(source);
  if (wide && !source.includes("(")) {
    const codes = wide[1]!.match(/.{4}/g)?.map((code) => parseInt(code, 16)) ?? [];
    return String.fromCharCode(...codes).replace(/^\ufeff/, "");
  }
  let out = "";
  for (const match of source.matchAll(/\(((?:\\[\s\S]|[^\\)])*)\)/g)) {
    out += match[1]!.replace(/\\([0-7]{1,3}|[\s\S])/g, (_, code: string) => {
      if (!/^[0-7]/.test(code)) return code;
      const value = parseInt(code, 8) & 255;
      return value === OHM_CODE ? "Ω" : WIN_ANSI.decode(Uint8Array.of(value));
    });
  }
  return out;
}

const FACES: Readonly<Record<string, readonly [string, boolean, boolean]>> = {
  F1: ["Arial", false, false], F2: ["Arial", true, false], F3: ["Times New Roman", false, false],
  F4: ["Times New Roman", true, false], F5: ["Arial", false, true], ArialNarrow: ["Arial Narrow", false, false],
};
/** The font a run names, as Visio finds it on a computer. */
function faceOf(resource: string): readonly [string, boolean, boolean] {
  const paper = /^PF(\d+)$/.exec(resource);
  const cut = paper ? PAPER_FONTS[Number(paper[1])] : undefined;
  if (!cut) return FACES[resource] ?? FACES.F1!;
  const family = cut.startsWith("carlito") ? "Calibri" : cut.startsWith("dejavu") ? "Verdana" : cut === "liberation-narrow" ? "Arial Narrow" : "Arial";
  return [family, cut.includes("bold"), cut.includes("italic")];
}

type State = {
  cm: Matrix; fill: string; stroke: string; width: number; dash: readonly number[]; round: boolean;
  fillAlpha: number; strokeAlpha: number; clips: readonly Clip[]; box: Bounds;
  font: string; size: number; stretch: number; mode: number; space: number;
};

export function visioItems(content: PdfPageContent): VisioItem[] {
  // A run in other letters is a note for the PDF writer (pdf-unicode.ts); here it is one more run of words.
  const text = content.operators.replace(/^%PlotUnicode \/(\w+) ([\d.]+) <([\dA-Fa-f]+)>$/gm, "/$1 $2 Tf <$3> Tj");
  const out: VisioItem[] = [];
  const saved: State[] = [];
  const layers: (number | null)[] = [];
  const marks: ("layer" | "part" | "plan" | "edge" | "other")[] = [];
  const parts: (number | null)[] = [];
  let state: State = {
    cm: LEVEL, fill: "#000000", stroke: "#000000", width: 1, dash: [], round: false, fillAlpha: 1, strokeAlpha: 1,
    clips: [], box: PAGE, font: "F1", size: 10, stretch: 1, mode: 0, space: 0,
  };
  let line: Matrix = LEVEL;
  let advance = 0;
  let steps: PathStep[] = [];
  let clipNext = false;
  let edge = false;
  let run = 0;
  let plan: { readonly from: number; readonly cm: Matrix; readonly box: Bounds; readonly clips: number } | null = null;

  const set = (change: Partial<State>): void => { state = { ...state, ...change }; };
  const where = (): Common => ({ layer: layers.at(-1) ?? null, part: parts.at(-1) ?? null, run });
  const scale = (): number => Math.sqrt(Math.abs(state.cm[0] * state.cm[3] - state.cm[1] * state.cm[2]));
  const start = (): Pt => {
    for (let i = steps.length - 1; i >= 0; i -= 1) if (steps[i]!.k === "M") return steps[i]!.to;
    return [0, 0];
  };
  const picture = (box: Bounds, operators: string, isPlan: boolean): void => {
    if (box.x1 - box.x0 < 0.5 || box.y1 - box.y0 < 0.5) return;
    const clip = `${box.x0.toFixed(3)} ${box.y0.toFixed(3)} ${(box.x1 - box.x0).toFixed(3)} ${(box.y1 - box.y0).toFixed(3)} re W n`;
    out.push({ kind: "picture", ...where(), box, plan: isPlan, operators: `q ${clip}\n${operators}\nQ\n` });
  };

  const paint = (how: { stroke?: boolean; fill?: boolean; close?: boolean }): void => {
    if (how.close && steps.length) steps.push({ k: "L", to: start() });
    const points = stepPoints(steps);
    if (points.length > 1 && (how.stroke || how.fill)) {
      let drawn: readonly PathStep[] = steps;
      const filled = how.fill ?? false;
      const box = boundsOf(points);
      for (const clip of state.clips) {
        if (inside(box, clip.box) && (clip.rect || (clip.round && points.every((point) => holds(clip.rings, point))))) continue;
        const seen = overlap(box, clip.box);
        if (seen.x1 < seen.x0 || seen.y1 < seen.y0) { drawn = []; break; }
        const runs = flatten(drawn);
        drawn = stepsOf(filled ? cutFill(runs, clip.box) : cutLines(runs, clip));
        if (!drawn.length) break;
      }
      const stroke = how.stroke && state.width > 0 ? state.stroke : null;
      if (drawn.length > 1 && (stroke || filled)) {
        out.push({
          kind: "path", ...where(), steps: drawn, stroke, fill: filled ? state.fill : null, weightPt: state.width * scale(),
          dashPt: state.dash.map((v) => v * scale()), strokeAlpha: state.strokeAlpha, fillAlpha: state.fillAlpha, round: state.round,
        });
      }
    }
    if (clipNext && points.length > 2) {
      const rings = flatten(steps);
      const box = boundsOf(rings.flat());
      set({ clips: [...state.clips, { rings, box, rect: isRect(rings, box), round: isConvex(rings) }], box: overlap(state.box, box) });
    }
    clipNext = false;
    steps = [];
  };

  for (const op of contentOps(text)) {
    const nums = op.args.flatMap((arg) => (arg.kind === "num" ? [arg.value] : []));
    const names = op.args.flatMap((arg) => (arg.kind === "name" ? [arg.value] : []));
    const p = (i: number): Pt => at(state.cm, nums[i] ?? 0, nums[i + 1] ?? 0);
    switch (op.op) {
      case "q": saved.push(state); break;
      case "Q": state = saved.pop() ?? state; break;
      case "cm": if (nums.length === 6) set({ cm: join(nums as unknown as Matrix, state.cm) }); break;
      case "w": set({ width: nums[0] ?? 1 }); break;
      case "J": set({ round: nums[0] === 1 }); break;
      case "d": set({ dash: dashOf(text.slice(op.start, op.end)) }); break;
      case "rg": set({ fill: hex(nums) }); break;
      case "RG": set({ stroke: hex(nums) }); break;
      case "g": set({ fill: hex([nums[0] ?? 0, nums[0] ?? 0, nums[0] ?? 0]) }); break;
      case "G": set({ stroke: hex([nums[0] ?? 0, nums[0] ?? 0, nums[0] ?? 0]) }); break;
      case "gs": {
        const name = names[0] ?? "";
        const alpha = content.alphas?.get(name);
        if (alpha === undefined) break;
        if (name.startsWith("SA")) set({ strokeAlpha: alpha });
        else if (name.startsWith("GA")) set({ fillAlpha: alpha });
        else set({ strokeAlpha: alpha, fillAlpha: alpha });
        break;
      }
      case "m": steps.push({ k: "M", to: p(0) }); break;
      case "l": steps.push({ k: "L", to: p(0) }); break;
      case "c": steps.push({ k: "C", c1: p(0), c2: p(2), to: p(4) }); break;
      case "h": if (steps.length) steps.push({ k: "L", to: start() }); break;
      case "re": {
        const [x = 0, y = 0, w = 0, h = 0] = nums;
        steps.push({ k: "M", to: at(state.cm, x, y) });
        for (const [px, py] of [[x + w, y], [x + w, y + h], [x, y + h], [x, y]] as const) steps.push({ k: "L", to: at(state.cm, px, py) });
        break;
      }
      case "W": case "W*": clipNext = true; break;
      case "n": paint({}); break;
      case "S": paint({ stroke: true }); break;
      case "s": paint({ stroke: true, close: true }); break;
      case "f": case "f*": case "F": paint({ fill: true }); break;
      case "B": case "B*": paint({ stroke: true, fill: true }); break;
      case "b": case "b*": paint({ stroke: true, fill: true, close: true }); break;
      case "Do": {
        if (plan) break;
        // The marks a customer drew on the plan's PDF lie over the plan: they go in the plan's own picture,
        // since a picture of their own would be white paper over it (KAL-1016).
        if (names[0] === MARKS_FORM_NAME) {
          const under = out.findLastIndex((item) => item.kind === "picture" && item.plan);
          const item = out[under];
          if (item?.kind !== "picture") break;
          const { x0, y0, x1, y1 } = state.box;
          out[under] = { ...item, operators: `${item.operators}q ${[x0, y0, x1 - x0, y1 - y0].map((v) => v.toFixed(3)).join(" ")} re W n\n/${RESET_GS} gs\n${state.cm.map((v) => v.toFixed(5)).join(" ")} cm /${MARKS_FORM_NAME} Do\nQ\n` };
          break;
        }
        const corners = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([x, y]) => at(state.cm, x!, y!));
        picture(overlap(boundsOf(corners), state.box), `${state.cm.map((v) => v.toFixed(5)).join(" ")} cm /${names[0]} Do`, false);
        break;
      }
      case "BMC": case "BDC": {
        run += 1;
        const layer = names[0] === "OC" ? /^PL(\d+)$/.exec(names[1] ?? "") : null;
        const part = names[0] === "PlotPart" ? /^PP(\d+)$/.exec(names[1] ?? "") : null;
        if (layer) { layers.push(Number(layer[1])); marks.push("layer"); }
        else if (part) { parts.push(Number(part[1])); marks.push("part"); }
        else if (names[0] === "PlotPlan") { marks.push("plan"); plan ??= { from: op.end, cm: state.cm, box: state.box, clips: out.length }; }
        else if (names[0] === "Artifact") { marks.push("edge"); edge = true; }
        else marks.push("other");
        break;
      }
      case "EMC": {
        const mark = marks.pop();
        run += 1;
        if (mark === "layer") layers.pop();
        else if (mark === "part") parts.pop();
        else if (mark === "edge") edge = false;
        else if (mark === "plan" && plan) {
          const { from, cm, box, clips } = plan;
          // Whatever the plan drew itself (its wash, its fills) is in the picture.
          out.length = clips;
          // White paper first, as on the page: the plan's gray tones blend with what is under them.
          picture(box, `q 1 1 1 rg ${box.x0} ${box.y0} ${box.x1 - box.x0} ${box.y1 - box.y0} re f Q\n${cm.map((v) => v.toFixed(5)).join(" ")} cm\n${text.slice(from, op.start)}`, true);
          plan = null;
        }
        break;
      }
      case "BT": line = LEVEL; advance = 0; break;
      case "Tf": set({ font: names[0] ?? state.font, size: nums[0] ?? state.size }); break;
      case "Tz": set({ stretch: (nums[0] ?? 100) / 100 }); break;
      case "Tr": set({ mode: nums[0] ?? 0 }); break;
      case "Tc": set({ space: nums[0] ?? 0 }); break;
      case "Td": line = join([1, 0, 0, 1, nums[0] ?? 0, nums[1] ?? 0], line); advance = 0; break;
      case "Tm": if (nums.length === 6) line = nums as unknown as Matrix; advance = 0; break;
      case "Tj": case "TJ": {
        const words = shown(text.slice(op.start, op.end));
        const [face, bold, italic] = faceOf(state.font);
        const matrix = join(line, state.cm);
        const wide = textWidthPt(words, state.size, bold, face) * state.stretch + state.space * words.length;
        const from = at(matrix, advance, 0);
        advance += wide;
        // The white edge prints first, in its own face: the ink run after it carries the words.
        if (edge || state.mode === 1 || state.mode === 3 || !words.trim() || plan) break;
        const up = Math.hypot(matrix[2], matrix[3]);
        const size = state.size * up;
        if (from[0] > state.box.x1 || from[1] > state.box.y1 || from[0] < state.box.x0 - wide * up || from[1] < state.box.y0 - size) break;
        out.push({
          kind: "text", ...where(), text: words, at: from, angle: Math.atan2(matrix[1], matrix[0]), sizePt: size,
          stretch: state.stretch, face, bold, italic, color: state.fill, alpha: state.fillAlpha, halo: haloed(text, op.start),
        });
        break;
      }
      default: break;
    }
  }
  return out;
}

/** True when the run before this one was its white edge: the halo's `EMC` sits right before the ink's `BT`. */
function haloed(text: string, start: number): boolean {
  const from = text.lastIndexOf("BT", start);
  return from > 0 && /\/Artifact BMC[^]*Q\s+EMC\s+(?:[\d. ]+rg\s+)?$/.test(text.slice(Math.max(0, from - 600), from));
}

function dashOf(source: string): number[] {
  const inner = /\[([^\]]*)\]/.exec(source)?.[1] ?? "";
  const dash = inner.split(/\s+/).filter(Boolean).map(Number);
  return dash.some((v) => v > 0) ? dash : [];
}

const NARROW: Readonly<Record<string, number>> = { "Arial Narrow": 0.82, Calibri: 0.92, Verdana: 1.15 };
/** How wide a run sets, near enough to size its box and to place the run after it. */
export function textWidthPt(text: string, sizePt: number, bold: boolean, face: string): number {
  return (bold ? boldWidthIn : regularWidthIn)(text, sizePt) * 72 * (NARROW[face] ?? 1);
}
