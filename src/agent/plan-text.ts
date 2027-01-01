import { viewportBoxInches, type Sheet } from "../document/sheet.ts";
import { decodeUnderlayBytes } from "../document/underlay.ts";
import { shxLinesOf } from "./plan-marks.ts";
import { nodePdfFiles } from "./pdf-files-node.ts";

/**
 * `plot plan text`: the words on a PDF page and where they sit, so an agent
 * pointed at an old set can find device tags, room names and schedule rows
 * (BUILD-PLAN slice 20). pdf.js's legacy build reads the page, the same
 * engine `sheet plan` uses; nothing new. Points are measured from the page's
 * top left corner, y down, as PyMuPDF and `sheet plan`'s reply give them.
 */

type TextItem = { str?: string; transform?: number[]; width?: number };
type PdfPage = {
  getViewport(o: { scale: number }): { width: number; height: number; transform: number[] };
  getTextContent(): Promise<{ items: readonly TextItem[] }>;
  getAnnotations?(o?: { intent?: string }): Promise<Parameters<typeof shxLinesOf>[0]>;
};
type PdfFile = { numPages: number; getPage(n: number): Promise<PdfPage>; destroy(): Promise<void>; getOptionalContentConfig?(): Promise<Iterable<[string, { name?: string | null }]>> };
type Pdfjs = { getDocument(o: Record<string, unknown>): { promise: Promise<PdfFile> } };
const NODE_PDFJS = "pdfjs-dist/legacy/build/pdf.mjs";

/**
 * One run of words on one baseline. x, y: its left end and baseline; cx, cy: its middle. `shx`: AutoCAD drew these
 * words as strokes and stored them in a hidden "AutoCAD SHX Text" comment, which is where Plot read them.
 */
export type PlanLine = { text: string; x: number; y: number; w: number; size: number; cx: number; cy: number; angle?: number; shx?: true };
export type PageText = { page: number; pageCount: number; widthPt: number; heightPt: number; lines: PlanLine[] };

const round = (value: number, places = 2) => Math.round(value * 10 ** places) / 10 ** places;

async function openPdf(bytes: Uint8Array): Promise<PdfFile> {
  const pdfjs = (await import(/* @vite-ignore */ NODE_PDFJS)) as Pdfjs;
  return pdfjs.getDocument({ ...nodePdfFiles(), data: bytes.slice(), disableAutoFetch: true, disableStream: true, disableFontFace: true, isEvalSupported: false, verbosity: 0 }).promise;
}

/** Every page's size and words; `pages` limits which (1-based). Throws when the bytes are not a PDF. */
export async function readPdfText(bytes: Uint8Array, pages?: readonly number[]): Promise<PageText[]> {
  const pdf = await openPdf(bytes);
  try {
    const wanted = pages ?? Array.from({ length: pdf.numPages }, (_, i) => i + 1);
    const out: PageText[] = [];
    for (const n of wanted) {
      if (n < 1 || n > pdf.numPages) throw new RangeError(`page ${n} of ${pdf.numPages}`);
      const page = await pdf.getPage(n);
      const view = page.getViewport({ scale: 1 });
      const items = (await page.getTextContent()).items;
      const shx = await shxLines(page, view.transform);
      out.push({ page: n, pageCount: pdf.numPages, widthPt: round(view.width), heightPt: round(view.height), lines: [...joinRuns(runsOf(items, view.transform)), ...shx] });
    }
    return out;
  } finally {
    await pdf.destroy();
  }
}

/** The page's AutoCAD SHX words (plan-marks.ts shxLinesOf); none when pdf.js can't read its comments. */
async function shxLines(page: PdfPage, vt: number[]): Promise<PlanLine[]> {
  try {
    return page.getAnnotations ? shxLinesOf(await page.getAnnotations({ intent: "display" }), vt) : [];
  } catch {
    return [];
  }
}

type Run = { text: string; x: number; y: number; w: number; size: number; angle: number };

/** pdf.js text items in page points from the top left (the viewport's transform flips y). */
function runsOf(items: readonly TextItem[], vt: number[]): Run[] {
  const runs: Run[] = [];
  for (const item of items) {
    const text = item.str ?? "";
    const m = item.transform;
    if (!m || !text.trim()) continue;
    // The run's matrix in viewport space: viewport transform times the item's.
    const a = vt[0]! * m[0]! + vt[2]! * m[1]!;
    const b = vt[1]! * m[0]! + vt[3]! * m[1]!;
    const c = vt[0]! * m[2]! + vt[2]! * m[3]!;
    const d = vt[1]! * m[2]! + vt[3]! * m[3]!;
    const x = vt[0]! * m[4]! + vt[2]! * m[5]! + vt[4]!;
    const y = vt[1]! * m[4]! + vt[3]! * m[5]! + vt[5]!;
    const size = Math.hypot(c, d);
    const angle = Math.round((Math.atan2(b, a) * 180) / Math.PI);
    runs.push({ text, x, y, w: item.width ?? 0, size, angle });
  }
  return runs;
}

/** Runs on one baseline with a gap under half their size are one line ("CLASSROOM" "106"). */
function joinRuns(runs: Run[]): PlanLine[] {
  const flat = runs.filter((run) => run.angle === 0).sort((p, q) => p.y - q.y || p.x - q.x);
  const lines: Run[] = [];
  for (const run of flat) {
    const last = lines.find((line) => Math.abs(line.y - run.y) < run.size * 0.2 && Math.abs(line.size - run.size) < run.size * 0.25 && run.x - (line.x + line.w) < run.size * 0.34 && run.x - (line.x + line.w) > -run.size * 0.3);
    if (!last) {
      lines.push({ ...run, text: run.text.trim() === run.text ? run.text : run.text.trim() });
      continue;
    }
    const gap = run.x - (last.x + last.w);
    const spaced = gap > run.size * 0.12 && !last.text.endsWith(" ") && !run.text.startsWith(" ");
    last.text = `${last.text}${spaced ? " " : ""}${run.text}`.replace(/\s+/g, " ").trim();
    last.w = run.x + run.w - last.x;
  }
  const turned = runs.filter((run) => run.angle !== 0).map((run) => ({ ...run, text: run.text.trim() }));
  return [...lines, ...turned].map((line) => {
    const rad = (line.angle * Math.PI) / 180;
    // The middle of capitals: half the run along its direction, a third of its size up from the baseline.
    const cx = line.x + (Math.cos(rad) * line.w) / 2 + Math.sin(rad) * line.size * 0.35;
    const cy = line.y + (Math.sin(rad) * line.w) / 2 - Math.cos(rad) * line.size * 0.35;
    return { text: line.text, x: round(line.x), y: round(line.y), w: round(line.w), size: round(line.size), cx: round(cx), cy: round(cy), ...(line.angle ? { angle: line.angle } : {}) };
  });
}

/**
 * One stroked line run: its color (hex, no #), width and dash (pt; no dash is
 * solid), and its corners (pt from the top left). `inPlaced`: drawn inside a
 * placed drawing (a PDF form, as a floor plan placed under a Sheet prints),
 * so it is the background, not what was drawn over it.
 */
export type PlanStroke = { color: string; width: number; dash?: number[]; inPlaced?: true; clip?: Clip; points: [number, number][]; /** The CAD layer it is drawn on, when asked for (`layers`). */ layer?: string };

type OpList = { fnArray: number[]; argsArray: unknown[][] };
type PdfObjs = { get(id: string, callback: (data: unknown) => void): void };
type OpPage = PdfPage & { getOperatorList(): Promise<OpList>; objs: PdfObjs; commonObjs: PdfObjs };
type Mat = [number, number, number, number, number, number];
const times = (m: Mat, n: Mat): Mat => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
// pdf.js's operator numbers (OPS) and its path codes (DrawOPS), version 5.
const OP = { save: 10, restore: 11, transform: 12, dash: 6, width: 2, rgb: 58, fillRgb: 59, formBegin: 74, formEnd: 75, path: 91, image: 85, inlineImage: 86, clip: 29, eoClip: 30, markBegin: 69, markBeginProps: 70, markEnd: 71 };

/** A clip's box on the page, points from the top left: x0, y0, x1, y1. Only a box, the clip path's bounds. */
export type Clip = readonly [number, number, number, number];

/** A clip path's box (pdf.js gives its user-space min and max) under the matrix. */
function clipBoxOf(m: Mat, minMax: ArrayLike<number> | null): Clip | null {
  if (!minMax || minMax.length < 4 || ![0, 1, 2, 3].every((k) => Number.isFinite(minMax[k]!))) return null;
  const [x0, y0, x1, y1] = [minMax[0]!, minMax[1]!, minMax[2]!, minMax[3]!];
  const pts = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map(([x, y]) => [m[0] * x! + m[2] * y! + m[4], m[1] * x! + m[3] * y! + m[5]] as const);
  return [Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1]))];
}

const meet = (a: Clip, b: Clip): Clip => [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])];

/** A picture fills the unit square under the matrix: its box on the page. */
function boxOf(m: Mat): PlanImage {
  const xs = [m[4], m[0] + m[4], m[2] + m[4], m[0] + m[2] + m[4]];
  const ys = [m[5], m[1] + m[5], m[3] + m[5], m[1] + m[3] + m[5]];
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x: round(x, 3), y: round(y, 3), w: round(Math.max(...xs) - x, 3), h: round(Math.max(...ys) - y, 3) };
}
const STROKES = new Set([20, 21, 24, 25, 26, 27]);
const FILLS = new Set([22, 23, 24, 25, 26, 27]);

/** A filled shape (an arrowhead, a solid symbol): its fill color and corners. */
export type PlanFill = { color: string; inPlaced?: true; clip?: Clip; points: [number, number][] };

/**
 * A picture's decoded pixels, as pdf.js gives them: `kind` 1 is one bit per pixel (grey, rows padded to a byte),
 * 2 is RGB and 3 is RGBA. `m` maps the picture's unit square to page points (row 0 at v = 1).
 */
export type PlanImagePixels = { readonly width: number; readonly height: number; readonly kind: number; readonly data: Uint8Array | Uint8ClampedArray; readonly m: readonly number[] };

/** A picture on the page (a photo, a scanned plan): its box in points from the top left, and its pixels when asked for. */
export type PlanImage = { x: number; y: number; w: number; h: number; pixels?: PlanImagePixels };

/** How long to wait for pdf.js to decode one picture before taking its box alone. */
const DECODE_WAIT_MS = 10_000;

/** A picture's decoded pixels from pdf.js, or null when it gives none (no raw data, or it takes too long). */
function decodedImage(page: OpPage, arg: unknown, m: Mat): Promise<PlanImagePixels | null> {
  const take = (data: unknown): PlanImagePixels | null => {
    const img = data as { width?: number; height?: number; kind?: number; data?: Uint8Array | Uint8ClampedArray } | null;
    if (!img || !img.width || !img.height || !img.data || ![1, 2, 3].includes(img.kind ?? 0)) return null;
    return { width: img.width, height: img.height, kind: img.kind!, data: img.data, m: [...m] };
  };
  if (typeof arg !== "string") return Promise.resolve(take(arg));
  const objs = arg.startsWith("g_") ? page.commonObjs : page.objs;
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), DECODE_WAIT_MS);
    try {
      objs.get(arg, (data) => {
        clearTimeout(timer);
        resolve(take(data));
      });
    } catch {
      clearTimeout(timer);
      resolve(null);
    }
  });
}

/**
 * Every stroked line on a page, curves cut to their ends (walls, conduits,
 * home runs, match lines), and the box of every picture on it.
 */
export async function readPdfDrawing(bytes: Uint8Array, pageNumber: number, options: { readonly pixels?: boolean; readonly layers?: boolean } = {}): Promise<{ strokes: PlanStroke[]; fills: PlanFill[]; images: PlanImage[] }> {
  const pdf = await openPdf(bytes);
  try {
    if (pageNumber < 1 || pageNumber > pdf.numPages) throw new RangeError(`page ${pageNumber} of ${pdf.numPages}`);
    const page = (await pdf.getPage(pageNumber)) as OpPage;
    const view = page.getViewport({ scale: 1 }).transform as Mat;
    const ops = await page.getOperatorList();
    // `layers`: each stroke's CAD layer, from the page's marked content (`/OC /L0 BDC` ... `EMC`) and the file's layer names.
    const names = new Map<string, string>();
    if (options.layers && pdf.getOptionalContentConfig) for (const [id, group] of await pdf.getOptionalContentConfig()) if (group?.name) names.set(id, group.name);
    const marks: (string | null)[] = [];
    type State = { m: Mat; color: string; fill: string; width: number; dash: number[]; placed: boolean; clip: Clip | null };
    let state: State = { m: view, color: "000000", fill: "000000", width: 1, dash: [], placed: false, clip: null };
    // "W n": the clip op comes before the path it clips with (pdf.js order); the path's box narrows the clip.
    let clipNext = false;
    const fills: PlanFill[] = [];
    const stack: State[] = [];
    const out: PlanStroke[] = [];
    const images: PlanImage[] = [];
    const decoding: Promise<void>[] = [];
    ops.fnArray.forEach((fn, i) => {
      const args = ops.argsArray[i] as unknown[];
      if (fn === OP.save) stack.push({ ...state });
      else if (fn === OP.restore) state = stack.pop() ?? state;
      else if (fn === OP.transform) state = { ...state, m: times(state.m, args as Mat) };
      else if (fn === OP.formBegin) {
        stack.push({ ...state });
        const matrix = args[0] as Record<string, number> | null;
        state = { ...state, placed: true };
        if (matrix) state = { ...state, m: times(state.m, [0, 1, 2, 3, 4, 5].map((k) => matrix[k]!) as Mat) };
      } else if (fn === OP.formEnd) state = stack.pop() ?? state;
      else if (fn === OP.rgb) state = { ...state, color: String(args[0]).replace("#", "").toLowerCase() };
      else if (fn === OP.width) state = { ...state, width: Number(args[0]) };
      else if (fn === OP.dash) state = { ...state, dash: Array.isArray(args[0]) ? (args[0] as number[]).map(Number) : [] };
      else if (fn === OP.fillRgb) state = { ...state, fill: String(args[0]).replace("#", "").toLowerCase() };
      else if (fn === OP.clip || fn === OP.eoClip) clipNext = true;
      else if (options.layers && fn === OP.markBeginProps) {
        const group = args?.[0] === "OC" ? (args[1] as { id?: string } | null) : null;
        marks.push(group?.id && names.has(group.id) ? names.get(group.id)! : (marks[marks.length - 1] ?? null));
      } else if (options.layers && fn === OP.markBegin) marks.push(marks[marks.length - 1] ?? null);
      else if (options.layers && fn === OP.markEnd) marks.pop();
      else if (fn === OP.path) {
        const data = (args[1] as Record<string, number>[] | null)?.[0];
        if (clipNext) {
          clipNext = false;
          const box = clipBoxOf(state.m, args[2] as ArrayLike<number> | null);
          if (box) state = { ...state, clip: state.clip ? meet(state.clip, box) : box };
        }
        if (!data) return;
        const clip = state.clip ? { clip: state.clip } : {};
        const layer = options.layers && marks[marks.length - 1] ? { layer: marks[marks.length - 1]! } : {};
        if (STROKES.has(Number(args[0]))) out.push(...strokesOf(state, data).map((one) => ({ ...one, ...clip, ...layer })));
        if (FILLS.has(Number(args[0]))) fills.push(...strokesOf(state, data).map(({ points, inPlaced }) => ({ color: state.fill, ...(inPlaced ? { inPlaced } : {}), ...clip, points })));
      }
      else if (fn === OP.image || fn === OP.inlineImage) {
        const image = boxOf(state.m);
        images.push(image);
        if (options.pixels) decoding.push(decodedImage(page, args[0], state.m).then((pixels) => { if (pixels) image.pixels = pixels; }));
      }
    });
    await Promise.all(decoding);
    return { strokes: out, fills, images };
  } finally {
    await pdf.destroy();
  }
}

function strokesOf(state: { m: Mat; color: string; width: number; dash: number[]; placed: boolean }, data: Record<string, number>): PlanStroke[] {
  const m = state.m;
  const at = (x: number, y: number): [number, number] => [round(m[0] * x + m[2] * y + m[4], 3), round(m[1] * x + m[3] * y + m[5], 3)];
  const k = Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2]));
  const width = round(state.width * k, 3);
  const dash = state.dash.length ? { dash: state.dash.map((d) => round(d * k, 3)) } : {};
  const runs: [number, number][][] = [];
  let run: [number, number][] = [];
  const size = Object.keys(data).length;
  for (let k = 0; k < size; ) {
    const code = data[k]!;
    // The buffer can run past the path's end: stop at the first code with no numbers after it.
    if (code < 4 && !Number.isFinite(data[k + 1])) break;
    if (code === 0) {
      if (run.length > 1) runs.push(run);
      run = [at(data[k + 1]!, data[k + 2]!)];
      k += 3;
    } else if (code === 1) (run.push(at(data[k + 1]!, data[k + 2]!)), (k += 3));
    else if (code === 2) (run.push(at(data[k + 5]!, data[k + 6]!)), (k += 7));
    else if (code === 3) (run.push(at(data[k + 3]!, data[k + 4]!)), (k += 5));
    else {
      if (run.length) run.push(run[0]!);
      k += 1;
    }
  }
  if (run.length > 1) runs.push(run);
  return runs.map((points) => ({ color: state.color, width, ...dash, ...(state.placed ? { inPlaced: true as const } : {}), points }));
}

/** How a page's points turn into a Sheet's Viewport inches: at = scale * point + offset. */
export type Registration = { by: "plan words" | "paper"; scale: number; dx: number; dy: number; words: number; worstIn: number };

const key = (text: string) => text.trim().toUpperCase();

/** Lines whose words appear once only, by their words. */
function onceEach(lines: readonly { text: string; cx: number; cy: number }[]): Map<string, { cx: number; cy: number }> {
  const counts = new Map<string, number>();
  for (const line of lines) counts.set(key(line.text), (counts.get(key(line.text)) ?? 0) + 1);
  const out = new Map<string, { cx: number; cy: number }>();
  for (const line of lines) {
    const k = key(line.text);
    if (counts.get(k) === 1 && k.length >= 3 && /[A-Z]/.test(k)) out.set(k, line);
  }
  return out;
}

type Pair = { p: { x: number; y: number }; q: { x: number; y: number } };

/** Least squares for one scale and an offset (no turn): the old page and the plan share their words' spots. */
function fit(pairs: readonly Pair[]): { scale: number; dx: number; dy: number } {
  const n = pairs.length;
  const mp = { x: pairs.reduce((s, r) => s + r.p.x, 0) / n, y: pairs.reduce((s, r) => s + r.p.y, 0) / n };
  const mq = { x: pairs.reduce((s, r) => s + r.q.x, 0) / n, y: pairs.reduce((s, r) => s + r.q.y, 0) / n };
  let num = 0;
  let den = 0;
  for (const { p, q } of pairs) {
    num += (p.x - mp.x) * (q.x - mq.x) + (p.y - mp.y) * (q.y - mq.y);
    den += (p.x - mp.x) ** 2 + (p.y - mp.y) ** 2;
  }
  const scale = den > 0 ? num / den : 1 / 72;
  return { scale, dx: mq.x - scale * mp.x, dy: mq.y - scale * mp.y };
}

/**
 * The words that agree on one placement. A word can sit elsewhere on the plan
 * than on the page (a title, a word that is also a room's): every two words
 * propose a scale and an offset, the proposal most words agree with (within
 * 0.02 in) wins, and only those words are fit.
 */
function agreeing(pairs: readonly Pair[]): Pair[] {
  let best: Pair[] = [];
  for (let i = 0; i < pairs.length; i += 1) {
    for (let j = i + 1; j < pairs.length; j += 1) {
      const r = fit([pairs[i]!, pairs[j]!]);
      if (!(r.scale > 0)) continue;
      const near = pairs.filter((pair) => miss(r, pair) < 0.02);
      if (near.length > best.length) best = near;
    }
  }
  return best;
}

const miss = (r: { scale: number; dx: number; dy: number }, { p, q }: Pair) => Math.hypot(r.scale * p.x + r.dx - q.x, r.scale * p.y + r.dy - q.y);

/**
 * Lines a page up with the floor plan under a Sheet by the words both carry
 * (room names, door numbers): each word's spot on the Sheet comes from where
 * the plan sits. With fewer than three shared words, a page the shape of the
 * Sheet's paper is taken as a Plot page of that Sheet, printed whole (paper
 * inches are Viewport inches). Null when neither works.
 */
export async function registerOnSheet(page: PageText, sheet: Sheet): Promise<Registration | null> {
  const underlay = sheet.viewport.underlay;
  if (underlay && underlay.source.kind === "pdf") {
    const [plan] = await readPdfText(decodeUnderlayBytes(underlay.source.bytesBase64), [underlay.source.page]);
    const place = underlay.placement;
    const k = place.widthIn / underlay.source.width;
    const theirs = onceEach(plan!.lines);
    const ours = onceEach(page.lines);
    const pairs: Pair[] = [...ours].flatMap(([word, p]) => {
      const q = theirs.get(word);
      return q ? [{ p: { x: p.cx, y: p.cy }, q: { x: place.xIn + q.cx * k, y: place.yIn + q.cy * k } }] : [];
    });
    const kept = agreeing(pairs);
    if (kept.length >= 3) {
      const r = fit(kept);
      return { by: "plan words", ...r, words: kept.length, worstIn: round(Math.max(...kept.map((pair) => miss(r, pair))), 4) };
    }
  }
  // A Plot page: the Sheet's paper printed whole, fit and centered (an Arch D Sheet on 11x17 prints at about half size).
  const paper = sheet.template.paper;
  const fits = page.widthPt / page.heightPt;
  if (Math.abs(fits - paper.widthIn / paper.heightIn) > 0.1) return null;
  const ptPerIn = Math.min(page.widthPt / paper.widthIn, page.heightPt / paper.heightIn);
  const left = (page.widthPt - paper.widthIn * ptPerIn) / 2;
  const top = (page.heightPt - paper.heightIn * ptPerIn) / 2;
  // Viewport inches start at the Viewport's top left corner on the paper.
  const frame = viewportBoxInches(sheet);
  return { by: "paper", scale: 1 / ptPerIn, dx: -left / ptPerIn - frame.x, dy: -top / ptPerIn - frame.y, words: 0, worstIn: 0 };
}

/** A page point as Viewport inches on the registered Sheet. */
export function onSheet(r: Registration, x: number, y: number): { x: number; y: number } {
  return { x: round(r.scale * x + r.dx, 4), y: round(r.scale * y + r.dy, 4) };
}
