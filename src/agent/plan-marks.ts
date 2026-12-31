/**
 * Customer marks for `plot plan text` (KAL-671, Lopatcong MS blind test): what someone drew on the PDF in a
 * viewer (Bluebeam, Acrobat): dots, clouds, lines, text boxes and comments. They are PDF annotations, not page
 * content, so the page's words and strokes never held them, and a customer's whole scope can sit there.
 * pdf.js reads them (`getAnnotations`), the same engine plan text reads words with; nothing new is parsed here.
 * Points are from the page's top left, y down, as the words are.
 */
import { nodePdfFiles } from "./pdf-files-node.ts";

type Annotation = {
  subtype?: string;
  rect?: number[];
  color?: ArrayLike<number> | null;
  annotationFlags?: number;
  hasAppearance?: boolean;
  contentsObj?: { str?: string };
  titleObj?: { str?: string };
  textContent?: string[];
  defaultAppearanceData?: { fontColor?: ArrayLike<number> };
};
type MarkPage = { getViewport(o: { scale: number }): { transform: number[] }; getAnnotations(o?: { intent?: string }): Promise<Annotation[]> };
type MarkPdf = { numPages: number; getPage(n: number): Promise<MarkPage>; destroy(): Promise<void> };
const NODE_PDFJS = "pdfjs-dist/legacy/build/pdf.mjs";

/** One mark: its PDF kind (Ink, FreeText, Square, Circle, Line, Text for a sticky note...), color (hex, no #) and box. */
export type PlanMark = { kind: string; color: string | null; x: number; y: number; w: number; h: number; cx: number; cy: number; text?: string; author?: string };
/** Marks of one kind and color drawn over one another (a dot made of four pen strokes) are one spot. */
export type MarkSpot = { kind: string; color: string | null; x: number; y: number; w: number; h: number; cx: number; cy: number; marks: number; text?: string; means?: string };
/** A legend line: a swatch spot just left of a line of words. `spots` counts the other spots of its kind and color. */
export type MarkLegend = { text: string; kind: string; color: string | null; cx: number; cy: number; spots: number };
export type LegendWords = { text: string; x: number; cy: number; size: number };

const round = (value: number, places = 2) => Math.round(value * 10 ** places) / 10 ** places;
const NOT_DRAWN = new Set(["Link", "Popup", "Widget"]);
const hex = (rgb: ArrayLike<number> | null | undefined): string | null =>
  rgb && rgb.length >= 3 ? Array.from({ length: 3 }, (_, i) => Math.round(Number(rgb[i]) || 0).toString(16).padStart(2, "0")).join("") : null;

/**
 * AutoCAD's PDF export draws SHX font words as strokes, then stores each word run as a hidden comment titled
 * "AutoCAD SHX Text" with the words in it, so a viewer can search them (blind test 5 job 01: the Red Bank bid set's
 * 568 "marks" on its layout page were these, and the page held no text at all). They are the page's own words,
 * not someone's marks.
 */
export function isShxText(a: Pick<Annotation, "titleObj">): boolean {
  return /^AutoCAD SHX Text$/i.test(a.titleObj?.str?.trim() ?? "");
}

/** The SHX word runs as lines of words: x, y the box's left end and bottom, cx, cy its middle, size its height. */
export function shxLinesOf(annotations: readonly Annotation[], vt: readonly number[]): { text: string; x: number; y: number; w: number; size: number; cx: number; cy: number; shx: true }[] {
  const out: { text: string; x: number; y: number; w: number; size: number; cx: number; cy: number; shx: true }[] = [];
  for (const a of annotations) {
    const text = (a.contentsObj?.str ?? "").replace(/\s+/g, " ").trim();
    const r = a.rect;
    if (!isShxText(a) || !text || !r || r.length < 4 || !r.every(Number.isFinite)) continue;
    const pts = [[r[0]!, r[1]!], [r[2]!, r[3]!]].map(([x, y]) => [vt[0]! * x! + vt[2]! * y! + vt[4]!, vt[1]! * x! + vt[3]! * y! + vt[5]!]);
    const x = Math.min(pts[0]![0]!, pts[1]![0]!);
    const top = Math.min(pts[0]![1]!, pts[1]![1]!);
    const w = Math.abs(pts[1]![0]! - pts[0]![0]!);
    const h = Math.abs(pts[1]![1]! - pts[0]![1]!);
    out.push({ text, x: round(x), y: round(top + h), w: round(w), size: round(h), cx: round(x + w / 2), cy: round(top + h / 2), shx: true });
  }
  return out;
}

/** pdf.js annotation data as marks, through the page's view transform (its turn and its y flip). */
export function marksOf(annotations: readonly Annotation[], vt: readonly number[]): PlanMark[] {
  const out: PlanMark[] = [];
  for (const a of annotations) {
    if (isShxText(a)) continue;
    const kind = a.subtype ?? "";
    const flags = a.annotationFlags ?? 0;
    const words = (a.textContent?.join(" ") || a.contentsObj?.str || "").replace(/\s+/g, " ").trim();
    if (!kind || NOT_DRAWN.has(kind) || (flags & 2) !== 0 || (flags & 32) !== 0 || (!a.hasAppearance && !words)) continue;
    const r = a.rect;
    if (!r || r.length < 4 || !r.every(Number.isFinite)) continue;
    const pts = [[r[0]!, r[1]!], [r[2]!, r[1]!], [r[0]!, r[3]!], [r[2]!, r[3]!]].map(([x, y]) => [vt[0]! * x! + vt[2]! * y! + vt[4]!, vt[1]! * x! + vt[3]! * y! + vt[5]!]);
    const x = Math.min(...pts.map((p) => p[0]!));
    const y = Math.min(...pts.map((p) => p[1]!));
    const w = Math.max(...pts.map((p) => p[0]!)) - x;
    const h = Math.max(...pts.map((p) => p[1]!)) - y;
    const author = a.titleObj?.str?.trim();
    out.push({
      kind,
      color: hex(a.color) ?? hex(a.defaultAppearanceData?.fontColor),
      x: round(x), y: round(y), w: round(w), h: round(h), cx: round(x + w / 2), cy: round(y + h / 2),
      ...(words ? { text: words } : {}),
      ...(author ? { author } : {}),
    });
  }
  return out;
}

const overlap = (p: PlanMark, q: PlanMark): number => {
  const w = Math.min(p.x + p.w, q.x + q.w) - Math.max(p.x, q.x);
  const h = Math.min(p.y + p.h, q.y + q.h) - Math.max(p.y, q.y);
  const smaller = Math.min(p.w * p.h, q.w * q.h);
  return w > 0 && h > 0 && smaller > 0 ? (w * h) / smaller : 0;
};

/** Marks of one kind and color whose boxes share more than half of the smaller box are one spot. Words stay apart. */
export function spotsOf(marks: readonly PlanMark[]): MarkSpot[] {
  const group = marks.map((_, i) => i);
  const top = (i: number): number => (group[i] === i ? i : (group[i] = top(group[i]!)));
  marks.forEach((p, i) => marks.forEach((q, j) => {
    if (j > i && !p.text && !q.text && p.kind === q.kind && p.color === q.color && overlap(p, q) > 0.5) group[top(j)] = top(i);
  }));
  const spots = new Map<number, PlanMark[]>();
  marks.forEach((mark, i) => spots.set(top(i), [...(spots.get(top(i)) ?? []), mark]));
  return [...spots.values()].map((all) => {
    const x = Math.min(...all.map((m) => m.x));
    const y = Math.min(...all.map((m) => m.y));
    const w = Math.max(...all.map((m) => m.x + m.w)) - x;
    const h = Math.max(...all.map((m) => m.y + m.h)) - y;
    const text = all.find((m) => m.text)?.text;
    return { kind: all[0]!.kind, color: all[0]!.color, x: round(x), y: round(y), w: round(w), h: round(h), cx: round(x + w / 2), cy: round(y + h / 2), marks: all.length, ...(text ? { text } : {}) };
  });
}

/**
 * A legend, as a customer draws one: a swatch spot whose right edge is within two text heights left of a line of
 * words, level with it. The swatch leaves the spot list; every other spot of its kind and color gets `means`.
 */
export function legendOf(spots: readonly MarkSpot[], words: readonly LegendWords[]): { legend: MarkLegend[]; spots: MarkSpot[] } {
  const swatches = new Map<MarkSpot, LegendWords>();
  for (const spot of spots) {
    if (spot.text) continue;
    const label = words
      .filter((line) => Math.abs(spot.cy - line.cy) <= Math.max(line.size, spot.h / 2) && line.x - (spot.x + spot.w) >= -line.size / 2 && line.x - (spot.x + spot.w) <= line.size * 2)
      .sort((p, q) => p.x - (spot.x + spot.w) - (q.x - (spot.x + spot.w)))[0];
    if (label) swatches.set(spot, label);
  }
  const keyOf = (spot: MarkSpot) => `${spot.kind}|${spot.color}`;
  const means = new Map([...swatches].map(([spot, line]) => [keyOf(spot), line.text]));
  const labels = new Set([...swatches.values()].map((line) => line.text));
  const rest = spots
    .filter((spot) => !swatches.has(spot) && !(spot.text && labels.has(spot.text)))
    .map((spot) => (!spot.text && means.has(keyOf(spot)) ? { ...spot, means: means.get(keyOf(spot))! } : spot));
  const legend = [...swatches].map(([spot, line]) => ({ text: line.text, kind: spot.kind, color: spot.color, cx: spot.cx, cy: spot.cy, spots: rest.filter((one) => one.means === line.text).length }));
  return { legend, spots: rest };
}

/**
 * A legend on one page of a file names the same kind and color of mark on its other pages: Lopatcong's PDF keys its
 * red dots on page 1, and page 2's red dot is a Key Fob Reader too (blind test round 2, job 01 gap 4). A spot this
 * page's own legend names keeps that meaning; the first other page with a swatch of its kind and color names the rest.
 */
export function withLegendFrom(spots: readonly MarkSpot[], others: readonly { readonly page: number; readonly legend: readonly MarkLegend[] }[]): (MarkSpot & { legendPage?: number })[] {
  return spots.map((spot) => {
    if (spot.text || spot.means) return spot;
    for (const other of others) {
      const line = other.legend.find((one) => one.kind === spot.kind && one.color === spot.color);
      if (line) return { ...spot, means: line.text, legendPage: other.page };
    }
    return spot;
  });
}

/** The marks a viewer shows on one page (1-based). Throws RangeError past the last page. */
export async function readPdfMarks(bytes: Uint8Array, pageNumber: number): Promise<PlanMark[]> {
  const pdfjs = (await import(/* @vite-ignore */ NODE_PDFJS)) as { getDocument(o: Record<string, unknown>): { promise: Promise<MarkPdf> } };
  const pdf = await pdfjs.getDocument({ ...nodePdfFiles(), data: bytes.slice(), disableAutoFetch: true, disableStream: true, disableFontFace: true, isEvalSupported: false, verbosity: 0 }).promise;
  try {
    if (pageNumber < 1 || pageNumber > pdf.numPages) throw new RangeError(`page ${pageNumber} of ${pdf.numPages}`);
    const page = await pdf.getPage(pageNumber);
    return marksOf(await page.getAnnotations({ intent: "display" }), page.getViewport({ scale: 1 }).transform);
  } finally {
    await pdf.destroy();
  }
}
