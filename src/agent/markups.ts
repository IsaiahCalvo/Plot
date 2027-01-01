import { readFileSync } from "node:fs";
import { ArgsError } from "./args.ts";
import { pageWords, type PdfPage, type PdfViewport, type SystemSurveyorPage, type SystemSurveyorPoint, type Word } from "./system-surveyor.ts";
import { nodePdfFiles } from "./pdf-files-node.ts";

/**
 * `plot device import --markups plan.pdf` (OneKey Omega, ClickUp job 85 gap 5): the owner marked the layout in Bluebeam,
 * so each device is a PDF annotation (an arrow for a camera, a circle or square of one colour per kind of device) keyed
 * by a count table. The rebuild read them with a script (85-onekey-27unit/work/devs.py: stroke colour and annotation
 * type picked the Block, an arrow's tail was the spot and its head the aim). Here each markup's colour and shape name
 * its group ("red-circle", "orange-arrow"); --map gives each group a Block, or a legend entry on the page does when the
 * word beside it names a Block. A group with no Block is listed as skipped, never dropped.
 */

export type Markup = {
  readonly id: string;
  readonly subtype: string;
  /** "#rrggbb" stroke colour; "" when the markup has none. */
  readonly color: string;
  /** Top-left page units. */
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
  /** A line's two ends, top-left page units: the tail first. */
  readonly line?: readonly [number, number, number, number];
};

const SHAPES: Readonly<Record<string, string>> = { Circle: "circle", Square: "square", Line: "arrow", Polygon: "polygon", PolyLine: "polyline", Ink: "ink" };

const NAMED: readonly [string, [number, number, number]][] = [
  ["red", [255, 0, 0]], ["orange", [255, 128, 0]], ["yellow", [255, 255, 0]], ["green", [0, 255, 0]], ["cyan", [0, 255, 255]],
  ["blue", [0, 0, 255]], ["magenta", [255, 0, 128]], ["purple", [128, 0, 255]], ["black", [0, 0, 0]], ["gray", [128, 128, 128]],
  ["darkgreen", [0, 128, 0]], ["brown", [128, 64, 0]], ["pink", [255, 128, 192]], ["white", [255, 255, 255]],
];

/** The nearest plain colour name: Bluebeam's stock pens are pure colours (devs.py: (1,0,0), (0,1,0), (1,0.5,0) ...). */
export function colorName(hex: string): string {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!m) return "none";
  const c = [parseInt(m[1]!, 16), parseInt(m[2]!, 16), parseInt(m[3]!, 16)];
  let best = NAMED[0]!;
  let bestD = Infinity;
  for (const one of NAMED) {
    const d = one[1].reduce((sum, v, i) => sum + (v - c[i]!) ** 2, 0);
    if (d < bestD) [best, bestD] = [one, d];
  }
  return best[0];
}

/** "red-circle": the group a markup belongs to. */
export function markupGroup(markup: Pick<Markup, "subtype" | "color">): string {
  return `${colorName(markup.color)}-${SHAPES[markup.subtype] ?? markup.subtype.toLowerCase()}`;
}

/**
 * The points on one page. A markup with a Block word just to its right on the same line is a legend entry: it maps its
 * group to that Block and is not placed. A markup wider than a seventh of the page is a frame or a table, not a device
 * (devs.py dropped squares over 200 points wide). An arrow sits at its tail and aims at its head.
 */
export function markupPoints(markups: readonly Markup[], words: readonly Word[], blockWords: ReadonlySet<string>, pageWidth: number): { points: SystemSurveyorPoint[]; legend: Map<string, string> } {
  const legend = new Map<string, string>();
  const devices: Markup[] = [];
  for (const one of markups) {
    if (!(one.subtype in SHAPES)) continue;
    const w = one.x1 - one.x0;
    const h = one.y1 - one.y0;
    if (w > pageWidth / 7) continue;
    const size = Math.max(h, 6);
    const beside = words.find((word) => word.x > one.x1 && word.x - one.x1 <= size * 6 && Math.abs(word.y - (one.y0 + one.y1) / 2) <= size && blockWords.has(word.text.trim().toUpperCase()));
    if (beside) {
      legend.set(markupGroup(one), beside.text.trim());
      continue;
    }
    devices.push(one);
  }
  const points = devices.map((one): SystemSurveyorPoint => {
    const category = markupGroup(one);
    const tag = `markup-${one.id}`;
    if (one.line) {
      const [x, y, hx, hy] = one.line;
      const headingDeg = Math.round(((Math.atan2(hx - x, -(hy - y)) * 180) / Math.PI + 360) % 360);
      return { x, y, tag, category, headingDeg };
    }
    return { x: (one.x0 + one.x1) / 2, y: (one.y0 + one.y1) / 2, tag, category };
  });
  return { points, legend };
}

type Annotation = { id?: string; subtype?: string; color?: ArrayLike<number> | null; rect?: number[]; lineCoordinates?: number[] };
type MarkupPdfPage = PdfPage & { getAnnotations(): Promise<Annotation[]> };
type MarkupPdfjs = { getDocument(o: Record<string, unknown>): { promise: Promise<{ numPages: number; getPage(n: number): Promise<MarkupPdfPage>; destroy(): Promise<void> }> } };

const hex = (c: ArrayLike<number> | null | undefined): string => (c && c.length >= 3 ? `#${[0, 1, 2].map((i) => Math.round(Number(c[i])).toString(16).padStart(2, "0")).join("")}` : "");

function markupsOf(annotations: readonly Annotation[], view: PdfViewport, page: number): Markup[] {
  return annotations.flatMap((a, i): Markup[] => {
    if (!a.subtype || !a.rect || a.rect.length < 4) return [];
    const [p, q] = [view.convertToViewportPoint(a.rect[0]!, a.rect[1]!), view.convertToViewportPoint(a.rect[2]!, a.rect[3]!)];
    const line = a.lineCoordinates && a.lineCoordinates.length >= 4
      ? ([...view.convertToViewportPoint(a.lineCoordinates[0]!, a.lineCoordinates[1]!), ...view.convertToViewportPoint(a.lineCoordinates[2]!, a.lineCoordinates[3]!)] as [number, number, number, number])
      : undefined;
    return [{ id: `p${page}-${a.id ?? i}`, subtype: a.subtype, color: hex(a.color), x0: Math.min(p[0]!, q[0]!), y0: Math.min(p[1]!, q[1]!), x1: Math.max(p[0]!, q[0]!), y1: Math.max(p[1]!, q[1]!), ...(line ? { line } : {}) }];
  });
}

/** Every page's markups as points, and the groups the legend names. */
export async function readMarkupPages(file: string, blockWords: ReadonlySet<string>): Promise<{ pages: SystemSurveyorPage[]; legend: Map<string, string>; groups: Map<string, number> }> {
  let bytes: Uint8Array;
  try {
    bytes = new Uint8Array(readFileSync(file));
  } catch {
    throw new ArgsError(`There is no file ${file}`);
  }
  const pdfjs = (await import(/* @vite-ignore */ "pdfjs-dist/legacy/build/pdf.mjs")) as unknown as MarkupPdfjs;
  let pdf: Awaited<ReturnType<MarkupPdfjs["getDocument"]>["promise"]>;
  try {
    pdf = await pdfjs.getDocument({ ...nodePdfFiles(), data: bytes, verbosity: 0, isEvalSupported: false }).promise;
  } catch {
    throw new ArgsError(`${file} is not a PDF. Give the marked-up PDF saved from Bluebeam.`);
  }
  try {
    const pages: SystemSurveyorPage[] = [];
    const legend = new Map<string, string>();
    const groups = new Map<string, number>();
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n);
      const view = page.getViewport({ scale: 1 });
      const read = markupPoints(markupsOf(await page.getAnnotations(), view, n), await pageWords(page, view), blockWords, view.width);
      for (const [group, block] of read.legend) legend.set(group, block);
      for (const point of read.points) groups.set(point.category, (groups.get(point.category) ?? 0) + 1);
      pages.push({ page: n, width: view.width, height: view.height, points: read.points });
    }
    if (pages.every((p) => p.points.length === 0)) throw new ArgsError(`${file} holds no markups: no circle, square, arrow, polygon or ink markup. Was it flattened when it was saved?`);
    return { pages, legend, groups };
  } finally {
    await pdf.destroy();
  }
}
