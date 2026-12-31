import { readFileSync } from "node:fs";
import { ArgsError } from "./args.ts";
import type { PagePicture, SurveyPoint } from "./survey-import.ts";
import { nodePdfFiles } from "./pdf-files-node.ts";

/**
 * `plot device import --system-surveyor layout.pdf` (Greenwich PD gap 4): a System Surveyor layout export read as
 * Survey points. The export keeps every marker as vectors over the plan picture: a colored disc per device, its tag
 * above it ("FCAM-002"), the model under the tag ("CM42"), and a see-through cone of the disc's colour for its aim.
 * Each tag becomes a point at its disc's center, its category the model (else the tag's letters), and its heading
 * the way the cone opens, so a whole survey lands with one command once the same page is the Sheet's floor plan.
 */

export type SystemSurveyorPoint = SurveyPoint & { readonly headingDeg?: number };
export type SystemSurveyorPage = { readonly page: number; readonly width: number; readonly height: number; readonly points: readonly SystemSurveyorPoint[]; readonly pictures?: readonly PagePicture[] };

type Box = { readonly x0: number; readonly y0: number; readonly x1: number; readonly y1: number };
/** stroked: the path is outlined too (fill and stroke in one op), as a stencil icon's white disc with its black ring. */
export type Fill = Box & { readonly color: string; readonly alpha: number; readonly stroked?: boolean };
export type Word = { readonly text: string; readonly x: number; readonly y: number };

/** "FCAM-002", "MCAM-001", "AP-12": a System Surveyor tag. */
const TAG = /^[A-Z]{1,8}-\d{1,4}$/;
/** A model word under a tag: "CM42", "CD43-E", "AP-635". */
const MODEL = /^[A-Z0-9][A-Z0-9./-]{1,23}$/i;

type PdfOps = { fnArray: number[]; argsArray: unknown[] };
export type PdfViewport = { width: number; height: number; convertToViewportPoint(x: number, y: number): number[] };
type PdfTextItem = { str: string; transform: number[]; width: number; height: number };
export type PdfPage = { getViewport(o: { scale: number }): PdfViewport; getOperatorList(): Promise<PdfOps>; getTextContent(): Promise<{ items: unknown[] }> };
export type Pdfjs = { OPS: Record<string, number>; getDocument(o: Record<string, unknown>): { promise: Promise<{ numPages: number; getPage(n: number): Promise<PdfPage>; destroy(): Promise<void> }> } };

const center = (box: Box) => ({ x: (box.x0 + box.x1) / 2, y: (box.y0 + box.y1) / 2 });
const width = (box: Box) => box.x1 - box.x0;
const height = (box: Box) => box.y1 - box.y0;

function rgb(hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  return m ? [parseInt(m[1]!, 16), parseInt(m[2]!, 16), parseInt(m[3]!, 16)] : null;
}

/** A marker colour: not white, black or a gray. */
function colored(hex: string): boolean {
  const c = rgb(hex);
  return !!c && Math.max(...c) - Math.min(...c) > 40;
}

/** Every filled path on the page, its box in the page's top-left units, its colour and its fill opacity. */
export async function pageFills(pdfjs: Pdfjs, page: PdfPage, view: PdfViewport): Promise<Fill[]> {
  const O = pdfjs.OPS;
  const fills = new Set([O.fill, O.eoFill, O.fillStroke, O.eoFillStroke, O.closeFillStroke, O.closeEOFillStroke]);
  const stroked = new Set([O.fillStroke, O.eoFillStroke, O.closeFillStroke, O.closeEOFillStroke]);
  const outlines = new Set([O.stroke, O.closeStroke]);
  const ops = await page.getOperatorList();
  type State = { m: number[]; color: string; alpha: number };
  const times = (m: number[], n: number[]) => [m[0]! * n[0]! + m[2]! * n[1]!, m[1]! * n[0]! + m[3]! * n[1]!, m[0]! * n[2]! + m[2]! * n[3]!, m[1]! * n[2]! + m[3]! * n[3]!, m[0]! * n[4]! + m[2]! * n[5]! + m[4]!, m[1]! * n[4]! + m[3]! * n[5]! + m[5]!];
  let state: State = { m: [1, 0, 0, 1, 0, 0], color: "#000000", alpha: 1 };
  const stack: State[] = [];
  const out: Fill[] = [];
  ops.fnArray.forEach((fn, i) => {
    const args = ops.argsArray[i] as unknown[];
    if (fn === O.save || fn === O.paintFormXObjectBegin) {
      stack.push({ ...state });
      if (fn === O.paintFormXObjectBegin && Array.isArray(args?.[0])) state = { ...state, m: times(state.m, args[0] as number[]) };
    } else if (fn === O.restore || fn === O.paintFormXObjectEnd) state = stack.pop() ?? state;
    else if (fn === O.transform) state = { ...state, m: times(state.m, args as number[]) };
    else if (fn === O.setFillRGBColor) state = { ...state, color: typeof args === "string" ? args : String(args?.[0] ?? "") };
    else if (fn === O.setGState) {
      for (const [key, value] of (args?.[0] as [string, unknown][]) ?? []) if (key === "ca" && typeof value === "number") state = { ...state, alpha: value };
    } else if (fn === O.constructPath) {
      const [paint, , mm] = args as [number, unknown, ArrayLike<number> | null];
      if (!mm || !(fills.has(paint) || outlines.has(paint))) return;
      const m = state.m;
      const corners = [[mm[0]!, mm[1]!], [mm[2]!, mm[1]!], [mm[0]!, mm[3]!], [mm[2]!, mm[3]!]].map(([x, y]) => view.convertToViewportPoint(m[0]! * x! + m[2]! * y! + m[4]!, m[1]! * x! + m[3]! * y! + m[5]!));
      const xs = corners.map((p) => p[0]!);
      const ys = corners.map((p) => p[1]!);
      const box = { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
      // Visio fills a shape, then strokes the same path as its own op: that outline rings the fill just drawn.
      const last = out[out.length - 1];
      if (outlines.has(paint)) {
        if (last && Math.abs(last.x0 - box.x0) + Math.abs(last.y0 - box.y0) + Math.abs(last.x1 - box.x1) + Math.abs(last.y1 - box.y1) < 2) out[out.length - 1] = { ...last, stroked: true };
        return;
      }
      out.push({ ...box, color: state.color.toLowerCase(), alpha: state.alpha, ...(stroked.has(paint) ? { stroked: true } : {}) });
    }
  });
  return out;
}

export async function pageWords(page: PdfPage, view: PdfViewport): Promise<Word[]> {
  const text = await page.getTextContent();
  return (text.items as PdfTextItem[])
    .filter((item) => typeof item.str === "string" && item.str.trim())
    .map((item) => {
      const [x, y] = view.convertToViewportPoint(item.transform[4]! + item.width / 2, item.transform[5]! + item.height / 2);
      return { text: item.str.trim(), x: x!, y: y! };
    });
}

/** The points on one page: each tag, at its disc, with the model under it and the way its cone opens. */
export function markersOf(fills: readonly Fill[], words: readonly Word[]): SystemSurveyorPoint[] {
  const discs = fills.filter((f) => f.alpha >= 0.99 && colored(f.color) && width(f) >= 8 && width(f) <= 120 && height(f) / width(f) > 0.7 && height(f) / width(f) < 1.4);
  const cones = fills.filter((f) => f.alpha < 0.99 && width(f) > 20 && height(f) > 20);
  const tags = words.filter((w) => TAG.test(w.text));
  const used = new Set<Fill>();
  const points: SystemSurveyorPoint[] = [];
  for (const tag of tags) {
    const near = discs
      .filter((d) => !used.has(d))
      .map((d) => ({ d, far: Math.hypot(center(d).x - tag.x, center(d).y - tag.y) }))
      .filter(({ d, far }) => far <= Math.max(width(d) * 2.5, 60))
      .sort((a, b) => a.far - b.far)[0]?.d;
    if (!near) continue;
    used.add(near);
    const at = center(near);
    // The model is the word nearest the tag that is not a tag, within a line or two of it.
    const model = words
      .filter((w) => w !== tag && !TAG.test(w.text) && MODEL.test(w.text))
      .map((w) => ({ w, far: Math.hypot(w.x - tag.x, w.y - tag.y) }))
      .filter(({ far }) => far <= 45)
      .sort((a, b) => a.far - b.far)[0]?.w.text;
    // One cone of the disc's colour around it gives the aim; a multisensor's several cones give none.
    const own = cones.filter((c) => c.color === near.color && c.x0 - 5 <= at.x && at.x <= c.x1 + 5 && c.y0 - 5 <= at.y && at.y <= c.y1 + 5);
    const lobes = [...new Map(own.map((c) => [`${Math.round(c.x0)},${Math.round(c.y0)},${Math.round(c.x1)},${Math.round(c.y1)}`, c])).values()];
    let headingDeg: number | undefined;
    if (lobes.length === 1) {
      const c = center(lobes[0]!);
      const dx = c.x - at.x;
      const dy = c.y - at.y;
      if (Math.hypot(dx, dy) > 2) headingDeg = Math.round(((Math.atan2(dx, -dy) * 180) / Math.PI + 360) % 360);
    }
    points.push({ x: at.x, y: at.y, tag: tag.text, category: model ?? tag.text.replace(/-\d+$/, ""), ...(headingDeg !== undefined ? { headingDeg } : {}) });
  }
  return points.sort((a, b) => (a.tag ?? "").localeCompare(b.tag ?? ""));
}

export async function readSystemSurveyorPages(file: string): Promise<SystemSurveyorPage[]> {
  let bytes: Uint8Array;
  try {
    bytes = new Uint8Array(readFileSync(file));
  } catch {
    throw new ArgsError(`There is no file ${file}`);
  }
  const pdfjs = (await import(/* @vite-ignore */ "pdfjs-dist/legacy/build/pdf.mjs")) as unknown as Pdfjs;
  let pdf: Awaited<ReturnType<Pdfjs["getDocument"]>["promise"]>;
  try {
    pdf = await pdfjs.getDocument({ ...nodePdfFiles(), data: bytes, verbosity: 0, isEvalSupported: false }).promise;
  } catch {
    throw new ArgsError(`${file} is not a PDF. Give System Surveyor's layout export (Export > PDF).`);
  }
  try {
    const pages: SystemSurveyorPage[] = [];
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n);
      const view = page.getViewport({ scale: 1 });
      const points = markersOf(await pageFills(pdfjs, page, view), await pageWords(page, view));
      pages.push({ page: n, width: view.width, height: view.height, points });
    }
    if (pages.every((p) => p.points.length === 0)) throw new ArgsError(`${file} holds no System Surveyor markers: no tag like FCAM-001 beside a colored disc. Is it the layout export, not a report? On a report page the markers are part of the picture: place the Devices with device add, and cover each old marker with plot shape wipeout <job> <sheet> --box x,y,w,h.`);
    return pages;
  } finally {
    await pdf.destroy();
  }
}
