import { readFileSync } from "node:fs";
import { ArgsError } from "./args.ts";
import { pageFills, pageWords, type Fill, type Pdfjs, type SystemSurveyorPage, type SystemSurveyorPoint, type Word } from "./system-surveyor.ts";

/**
 * `plot device import --edc-visio design.pdf` (Hawthorne Library, hub job 84 gap 1): EDC's own Visio design PDF read
 * as points. Each camera is a small filled dot in its model's color, its tag beside it in pieces ("INT", "-", "2"),
 * and its view a filled triangle of the same color opening from the dot. A legend on the page pairs each color with
 * its model ("5MP Int CM42" by a yellow dot). Each tag becomes a point at the nearest dot, its category the legend's
 * model for that color, and its heading the way its one cone opens (a multisensor's several cones give none: its
 * Typical sets its heads).
 */

/** "INT-2", "MS-INT-1", "INT-FE-18", "EXT-3": an EDC design tag. */
// "C-1-01", "C-EL-04": a floor number between the dashes too (Collier, hub job 135 gap 1).
const TAG = /^[A-Z][A-Z0-9]{0,4}(?:-[A-Z0-9]{1,5})*-\d{1,3}$/;
/** A model inside a legend line: "CM42", "CD43-E", "CF83", "WV-S8544L", "QNV-C8011R". */
const MODEL = /\b([A-Z]{2}\d{2}(?:-[A-Z]{1,2})?|[A-Z]{2,3}-[A-Z]?\d{3,5}[A-Z0-9-]*)\b/;

type Box = Pick<Fill, "x0" | "y0" | "x1" | "y1">;
const center = (box: Box) => ({ x: (box.x0 + box.x1) / 2, y: (box.y0 + box.y1) / 2 });
const width = (box: Box) => box.x1 - box.x0;
const height = (box: Box) => box.y1 - box.y0;
const key = (box: Box) => `${Math.round(box.x0)},${Math.round(box.y0)},${Math.round(box.x1)},${Math.round(box.y1)}`;
const unique = <T extends Box>(boxes: readonly T[]): T[] => [...new Map(boxes.map((b) => [`${key(b)}`, b])).values()];

function colored(hex: string): boolean {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!m) return false;
  const c = [m[1]!, m[2]!, m[3]!].map((h) => parseInt(h, 16));
  return Math.max(...c) - Math.min(...c) > 40;
}

/** The page's text runs joined back into words: pdf.js hands "INT-2" over as "INT", "-", "2" on one baseline. */
export function joinRuns(words: readonly Word[]): Word[] {
  const lines = [...words].sort((a, b) => a.y - b.y || a.x - b.x);
  const out: { text: string; x0: number; x1: number; y: number }[] = [];
  for (const w of lines) {
    const half = Math.max(2, w.text.length * 2.2);
    const last = out.find((o) => Math.abs(o.y - w.y) < 1.5 && w.x - half - o.x1 < 3.5 && w.x > o.x1 - 1);
    if (last && /^[-A-Z0-9]/i.test(w.text) && (/-$/.test(last.text) || w.text.startsWith("-"))) {
      last.text += w.text;
      last.x1 = w.x + half;
    } else out.push({ text: w.text, x0: w.x - half, x1: w.x + half, y: w.y });
  }
  return out.map((o) => ({ text: o.text, x: (o.x0 + o.x1) / 2, y: o.y }));
}

/** Each legend color's models: a dot with words on its line, or the lines beside it, and no tag near it. */
export function legendOf(dots: readonly Fill[], words: readonly Word[]): Map<string, string[]> {
  const legend = new Map<string, string[]>();
  for (const dot of dots) {
    const at = center(dot);
    const beside = words
      .filter((w) => !TAG.test(w.text) && Math.abs(w.y - at.y) <= 16 && Math.abs(w.x - at.x) <= 160 && Math.abs(w.x - at.x) > width(dot))
      .sort((a, b) => Math.abs(a.y - at.y) - Math.abs(b.y - at.y));
    const model = beside.map((w) => MODEL.exec(w.text)?.[1]).find(Boolean);
    if (!model) continue;
    const models = legend.get(dot.color) ?? [];
    if (!models.includes(model)) legend.set(dot.color, [...models, model]);
  }
  return legend;
}

/**
 * A dot's category: its color's one model; else, when the legend gives one color to several models (Hawthorne's
 * orange for both the CH53 and the CY53), the tag's letters ("MS4-EXT", "MS-INT"), so --map can tell them apart.
 */
function modelOf(models: readonly string[] | undefined, tag: string): string {
  return models?.length === 1 ? models[0]! : tag.replace(/-\d+$/, "");
}

/** The points on one page: each tag at its dot, its model from the legend, and its aim from its one cone. */
export function edcVisioMarkersOf(fills: readonly Fill[], rawWords: readonly Word[]): SystemSurveyorPoint[] {
  const words = joinRuns(rawWords);
  const round = unique(fills.filter((f) => f.alpha >= 0.99 && colored(f.color) && width(f) >= 6 && width(f) <= 18 && height(f) / width(f) > 0.8 && height(f) / width(f) < 1.25));
  // A dot drawn on a bigger dot of its colour is that one symbol (Hillside's CY63-E: a 6 pt dot on a 12 pt one), so a
  // second tag nearby cannot take half of it.
  const touches = (a: Fill, b: Fill) => a.color === b.color && a.x0 <= b.x1 + 2 && b.x0 <= a.x1 + 2 && a.y0 <= b.y1 + 2 && b.y0 <= a.y1 + 2;
  const dots = round.filter((d) => !round.some((o) => o !== d && touches(d, o) && width(o) * height(o) > width(d) * height(d)));
  const cones = unique(fills.filter((f) => colored(f.color) && Math.max(width(f), height(f)) >= 16));
  // Visio writes some text twice, one copy over the other: one tag per spot.
  const tags = [...new Map(words.filter((w) => TAG.test(w.text)).map((w) => [`${w.text}@${Math.round(w.x / 4)},${Math.round(w.y / 4)}`, w])).values()];
  // Legend dots are the ones no tag sits near.
  const tagged = (d: Fill) => tags.some((t) => Math.hypot(center(d).x - t.x, center(d).y - t.y) <= 80);
  const legend = legendOf(dots.filter((d) => !tagged(d)), words);
  const pairs = tags
    .flatMap((t) => dots.map((d) => ({ t, d, far: Math.hypot(center(d).x - t.x, center(d).y - t.y) })))
    .filter((p) => p.far <= 80)
    .sort((a, b) => a.far - b.far);
  const usedTags = new Set<Word>();
  const usedDots = new Set<Fill>();
  const points: ({ -readonly [K in keyof SystemSurveyorPoint]: SystemSurveyorPoint[K] } & { color?: string })[] = [];
  for (const { t, d } of pairs) {
    if (usedTags.has(t) || usedDots.has(d)) continue;
    usedTags.add(t);
    usedDots.add(d);
    const at = center(d);
    const own = cones.filter((c) => c.color === d.color && c.x0 - 4 <= at.x && at.x <= c.x1 + 4 && c.y0 - 4 <= at.y && at.y <= c.y1 + 4);
    let headingDeg: number | undefined;
    if (own.length === 1) {
      const c = center(own[0]!);
      if (Math.hypot(c.x - at.x, c.y - at.y) > 2) headingDeg = Math.round(((Math.atan2(c.x - at.x, -(c.y - at.y)) * 180) / Math.PI + 360) % 360);
    }
    points.push({ x: at.x, y: at.y, tag: t.text, category: modelOf(legend.get(d.color), t.text), color: d.color, ...(headingDeg !== undefined ? { headingDeg } : {}) });
  }
  // A tag left over sits by a camera drawn as a filled symbol, not a round dot (Collier, hub job 135 gap 1): the nearest
  // coloured fill of symbol size no other tag took. A tag in the notes has none near it and is skipped.
  // Hillside (hub job 130 gap 1) draws its CH63-E as a 3 pt orange mark, so 3 pt counts.
  const symbols = unique(fills.filter((f) => f.alpha >= 0.99 && colored(f.color) && Math.max(width(f), height(f)) >= 3 && Math.max(width(f), height(f)) <= 32 && ![...usedDots].some((u) => u === f || touches(f, u))));
  const rest = tags
    .filter((t) => !usedTags.has(t) && !points.some((p) => p.tag === t.text))
    .flatMap((t) => symbols.map((d) => ({ t, d, far: Math.hypot(center(d).x - t.x, center(d).y - t.y) })))
    .filter((p) => p.far <= 60)
    .sort((a, b) => a.far - b.far);
  const symbolUsed = new Set<Fill>();
  for (const { t, d } of rest) {
    if (usedTags.has(t) || symbolUsed.has(d) || points.some((p) => p.tag === t.text)) continue;
    usedTags.add(t);
    // One camera's symbol is often several fills (body and lens): every fill touching this one is that camera's.
    const group = symbols.filter((f) => f.color === d.color && f.x0 <= d.x1 + 2 && d.x0 <= f.x1 + 2 && f.y0 <= d.y1 + 2 && d.y0 <= f.y1 + 2);
    for (const f of group) symbolUsed.add(f);
    const box = { x0: Math.min(...group.map((f) => f.x0)), y0: Math.min(...group.map((f) => f.y0)), x1: Math.max(...group.map((f) => f.x1)), y1: Math.max(...group.map((f) => f.y1)) };
    const at = center(box);
    points.push({ x: at.x, y: at.y, tag: t.text, category: modelOf(legend.get(d.color), t.text), color: d.color });
  }
  // A tag whose letters few of its colour's tags share is another kind of device drawn in a camera's colour
  // (Hillside's IC-1-01 intercom in the CD53's yellow): its category is its letters, so --map can tell it apart.
  const letters = (tag: string | undefined) => (tag ?? "").replace(/-.*$/, "");
  for (const p of points) {
    const same = points.filter((o) => o.color === p.color);
    const mine = same.filter((o) => letters(o.tag) === letters(p.tag)).length;
    if (mine * 2 < same.length) p.category = (p.tag ?? "").replace(/-\d+$/, "");
  }
  for (const p of points) delete p.color;
  return points.sort((a, b) => (a.tag ?? "").localeCompare(b.tag ?? "", undefined, { numeric: true }));
}

export async function readEdcVisioPages(file: string): Promise<SystemSurveyorPage[]> {
  let bytes: Uint8Array;
  try {
    bytes = new Uint8Array(readFileSync(file));
  } catch {
    throw new ArgsError(`There is no file ${file}`);
  }
  const pdfjs = (await import(/* @vite-ignore */ "pdfjs-dist/legacy/build/pdf.mjs")) as unknown as Pdfjs;
  let pdf: Awaited<ReturnType<Pdfjs["getDocument"]>["promise"]>;
  try {
    pdf = await pdfjs.getDocument({ data: bytes, verbosity: 0, isEvalSupported: false }).promise;
  } catch {
    throw new ArgsError(`${file} is not a PDF. Give the design's PDF as Visio saved it.`);
  }
  try {
    const pages: SystemSurveyorPage[] = [];
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n);
      const view = page.getViewport({ scale: 1 });
      pages.push({ page: n, width: view.width, height: view.height, points: edcVisioMarkersOf(await pageFills(pdfjs, page, view), await pageWords(page, view)) });
    }
    if (pages.every((p) => p.points.length === 0)) throw new ArgsError(`${file} holds no design markers: no tag like INT-2 beside a colored dot. Is it the design page saved from Visio as a PDF (vectors, not a scan)?`);
    return pages;
  } finally {
    await pdf.destroy();
  }
}
