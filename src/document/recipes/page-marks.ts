import type { Cubic } from "../ink.ts";
import type { TextFace, TextFamily } from "../shapes.ts";
import { textWidth, type Face, type PathSeg, type Prim } from "../typical-gen/geometry.ts";
import { boldWidthIn, regularWidthIn } from "../print-text.ts";
import { DETAIL_RULE_IN, type DetailItem } from "../detail-layout.ts";
import { detailSheetPlacements, type DetailPrintHost } from "../print-details.ts";
import { isDetailSheet } from "../detail-sheets.ts";
import { isSetScheduleSheet, setScheduleKindOfSheet, setScheduleSheetItems } from "../set-schedules/sheets.ts";
import { schedulePageItems, TABLE_RULE_IN } from "../set-schedules/layout.ts";
import type { SetScheduleHost } from "../set-schedules/index.ts";
import { textWidth as riserTextWidth, type RiserItem, type RiserTrace } from "../riser/riser-items.ts";
import { isRiserSheet, riserItemsForSheet } from "../riser/riser-sheets.ts";
import { viewportBoxInches, type Sheet } from "../sheet.ts";
import type { PlotDocument } from "../model.ts";
import { drawSource } from "./page-state.ts";
import { isPatchingSheet } from "../patching.ts";
import { groupMarks, groupRows } from "./page-mark-groups.ts";
import { isFrontSheet } from "../front-sheets.ts";
import { madeContentOps, type PrintDocument } from "../print.ts";
import { marksFromOps } from "./ops-marks.ts";
import { isSystemDiagramSheet } from "../system-page/diagram-sheets.ts";

/**
 * A page Plot draws as plain marks (slice 13 follow-on, page-states.md): the
 * lines, boxes, curves and words its PDF prints, in Viewport inches, each with
 * the item it belongs to (a riser group, a box on a wall with its words, a
 * table row). Detach turns them into Shapes, grouped per item; Compare diffs
 * them to cloud what changed and strike what is gone. Risers, wall layouts,
 * the Enclosure Schedule, panel pages, board schedules, detail pages and the
 * schedule pages all have this form.
 */

type Pt = { readonly xIn: number; readonly yIn: number };
type Paint = { readonly wPt: number; readonly dash?: readonly number[]; readonly fill?: string };
export type PageMark = (
  | ({ readonly k: "line"; readonly x1: number; readonly y1: number; readonly x2: number; readonly y2: number } & Paint)
  | ({ readonly k: "rect"; readonly x: number; readonly y: number; readonly w: number; readonly h: number } & Paint)
  | ({ readonly k: "poly"; readonly pts: readonly Pt[]; readonly closed: boolean } & Paint)
  | ({ readonly k: "curve"; readonly cubics: readonly Cubic[]; readonly closed: boolean } & Paint)
  | ({ readonly k: "ellipse"; readonly cx: number; readonly cy: number; readonly rx: number; readonly ry: number } & Paint)
  /** Words: `x` is their left edge, `y` their baseline; `rot` turns them clockwise about that point, degrees. */
  | { readonly k: "text"; readonly x: number; readonly y: number; readonly text: string; readonly sizePt: number; readonly face: TextFace; readonly rot?: number; readonly family?: TextFamily; readonly italic?: true; /** A white edge breaks the line behind them (a wire's color up its wire). */ readonly halo?: true; /** Words set narrower or wider than their face: 0.8 is 80 percent. */ readonly stretch?: number }
  /** A picture (a detail page's photo of a typical): its box and its own bytes. */
  | { readonly k: "image"; readonly x: number; readonly y: number; readonly w: number; readonly h: number; readonly mimeType: "image/jpeg" | "image/png"; readonly bytesBase64: string; readonly widthPx: number; readonly heightPx: number }
) & { readonly color: string; readonly item: string };

const INK = "#111111";
const BLACK = "#000000";

/** True for a page Detach and Compare can read this way. */
export function hasMarks(sheet: Sheet): boolean {
  // The Patching Schedule, cover, Legend and Drawing List are read back from what their PDF prints (ops-marks.ts).
  if (isPatchingSheet(sheet) || isFrontSheet(sheet) || isSystemDiagramSheet(sheet)) return true;
  return isRiserSheet(sheet) || isDetailSheet(sheet) || isSetScheduleSheet(sheet);
}

/** The marks a page prints now, or (locked) as it was locked. Empty for a page with no such form. */
export function pageMarks(document: PlotDocument, sheet: Sheet): PageMark[] {
  if (isRiserSheet(sheet)) return riserItemsForSheet(document, sheet).map(riserMark);
  const { host, sheet: drawn } = drawSource(document, sheet);
  const view = viewportBoxInches(drawn);
  if (isSystemDiagramSheet(drawn)) {
    // Each node is one marked item in its PDF (system-page/print-diagram.ts), so its symbol, name and line detach as one group.
    const operators = madeContentOps(document as unknown as PrintDocument, sheet);
    return operators ? marksFromOps({ operators, images: [] }, view) : [];
  }
  if (isPatchingSheet(drawn) || isFrontSheet(drawn)) {
    // Its drawing as Issue prints it (locked: from its copy), read back mark by mark; a table's cells group by row.
    const operators = madeContentOps(document as unknown as PrintDocument, sheet);
    return operators ? groupRows(groupMarks(marksFromOps({ operators, images: [] }, view), view)) : [];
  }
  if (isDetailSheet(drawn)) return groupMarks(detailSheetPlacements(host as unknown as DetailPrintHost, drawn).flatMap(detailMarks), view);
  const kind = setScheduleKindOfSheet(drawn);
  if (kind) {
    const scheduleHost = { ...host, typicals: host.typicals ?? [], cableTypes: host.cableTypes ?? [] } as unknown as SetScheduleHost;
    return groupMarks(setScheduleSheetItems(scheduleHost, drawn).flatMap(scheduleMark), view);
  }
  return [];
}

function traceKey(trace: RiserTrace | undefined): string {
  if (!trace) return "page";
  return trace.kind === "group" ? `group:${trace.key}` : `${trace.kind}:${trace.id}`;
}

/** One riser item as a mark; the riser's own groups (each group, closet and backbone) are its items. */
export function riserMark(item: RiserItem): PageMark {
  const base = { color: INK, item: traceKey(item.trace) };
  switch (item.kind) {
    case "line":
      return { ...base, k: "line", x1: item.x1, y1: item.y1, x2: item.x2, y2: item.y2, wPt: item.widthPt };
    case "path": {
      let at = { xIn: item.x, yIn: item.y };
      const cubics = item.segments.map((seg) => {
        const to = { xIn: seg.x, yIn: seg.y };
        const cubic = { p0: at, c1: seg.kind === "C" ? { xIn: seg.x1, yIn: seg.y1 } : at, c2: seg.kind === "C" ? { xIn: seg.x2, yIn: seg.y2 } : to, p1: to };
        at = to;
        return cubic;
      });
      return { ...base, k: "curve", cubics, closed: false, wPt: item.widthPt };
    }
    case "box":
      return { ...base, k: "rect", x: item.x, y: item.y, w: item.w, h: item.h, wPt: item.widthPt, ...(item.dash ? { dash: item.dash } : {}) };
    case "tick":
      return { ...base, k: "ellipse", cx: item.cx, cy: item.cy, rx: item.rx, ry: item.ry, wPt: item.widthPt };
    case "text": {
      const w = riserTextWidth(item.text, item.sizePt, item.bold);
      const left = item.anchor === "middle" ? item.x - w / 2 : item.anchor === "end" ? item.x - w : item.x;
      return { ...base, k: "text", x: left, y: item.y, text: item.text, sizePt: item.sizePt, face: item.bold ? "bold" : "regular" };
    }
  }
}

/** A schedule page's fills, rules and words (print-set-schedule.ts draws the same). Bold words are headings; the rest set narrow. */
function scheduleMark(item: ReturnType<typeof schedulePageItems>[number]): PageMark[] {
  if (item.kind === "fill") return [{ k: "rect", x: item.x, y: item.y, w: item.w, h: item.h, wPt: 0, fill: item.color, color: item.color, item: "" }];
  if (item.kind === "rule") return [{ k: "line", x1: item.x1, y1: item.y1, x2: item.x2, y2: item.y2, wPt: TABLE_RULE_IN * 72, color: INK, item: "" }];
  return [{ k: "text", x: item.x, y: item.y, text: item.text, sizePt: item.sizePt, face: item.bold ? "bold" : "narrow", color: INK, item: "" }];
}

/** A detail Sheet's items (print-details.ts draws the same); a drawing's marks are its own, placed and scaled. */
function detailMarks(item: DetailItem, index: number): PageMark[] {
  const col = `col${index}`;
  if (item.kind === "rule") return [{ k: "line", x1: item.x1, y1: item.y1, x2: item.x2, y2: item.y2, wPt: DETAIL_RULE_IN * 72, color: INK, item: col }];
  if (item.kind === "box") return [{ k: "rect", x: item.x, y: item.y, w: item.w, h: item.h, wPt: 0.72, ...(item.dashed ? { dash: [0.08, 0.06] } : {}), color: item.dashed ? "#999999" : INK, item: col }];
  if (item.kind === "text") {
    const width = item.bold ? boldWidthIn(item.text, item.sizePt) : regularWidthIn(item.text, item.sizePt);
    return [{ k: "text", x: item.anchor === "middle" ? item.x - width / 2 : item.x, y: item.y, text: item.text, sizePt: item.sizePt, face: item.bold ? "bold" : "regular", color: INK, item: col }];
  }
  if (item.kind === "schedule") return item.items.flatMap(scheduleMark);
  // A picture keeps its own bytes and box: Detach makes it a picture Shape.
  if (item.kind === "image") {
    const { mimeType, bytesBase64, widthPx, heightPx } = item.image;
    return [{ k: "image", x: item.x, y: item.y, w: item.w, h: item.h, mimeType, bytesBase64, widthPx, heightPx, color: INK, item: col }];
  }
  const { drawing, box } = item.column;
  const s = item.scale;
  const X = (x: number) => item.x + (x - box.x) * s;
  const Y = (y: number) => item.y + (y - box.y) * s;
  const body: Face = drawing.face ?? "calibri";
  return drawing.prims.flatMap((p) => primMarks(p, X, Y, s, body, col));
}

const dashIn = (dash: readonly number[] | undefined, s: number) => (dash && dash.length ? { dash: dash.map((d) => (d / 72) * s) } : {});
const fillOf = (fill: string | undefined) => (fill && fill !== "none" ? { fill } : {});

function subpaths(segs: readonly PathSeg[], X: (x: number) => number, Y: (y: number) => number): { cubics: Cubic[]; closed: boolean }[] {
  const out: { cubics: Cubic[]; closed: boolean }[] = [];
  let start: Pt = { xIn: 0, yIn: 0 };
  let at: Pt = start;
  let cur: Cubic[] = [];
  const flush = (closed: boolean) => {
    if (cur.length) out.push({ cubics: cur, closed });
    cur = [];
  };
  for (const sg of segs) {
    if (sg[0] === "M") {
      flush(false);
      start = at = { xIn: X(sg[1]), yIn: Y(sg[2]) };
    } else if (sg[0] === "L") {
      const to = { xIn: X(sg[1]), yIn: Y(sg[2]) };
      cur.push({ p0: at, c1: at, c2: to, p1: to });
      at = to;
    } else if (sg[0] === "C") {
      const to = { xIn: X(sg[5]), yIn: Y(sg[6]) };
      cur.push({ p0: at, c1: { xIn: X(sg[1]), yIn: Y(sg[2]) }, c2: { xIn: X(sg[3]), yIn: Y(sg[4]) }, p1: to });
      at = to;
    } else {
      if (at.xIn !== start.xIn || at.yIn !== start.yIn) cur.push({ p0: at, c1: at, c2: start, p1: start });
      at = start;
      flush(true);
    }
  }
  flush(false);
  return out;
}

type Sub = { cubics: Cubic[]; closed: boolean };

/** A closed outline's points: a straight side by its corner, a curve by six points. */
export function outlinePoints(cubics: readonly Cubic[]): Pt[] {
  const at = (c: Cubic, t: number): Pt => {
    const u = 1 - t;
    const k = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t] as const;
    return { xIn: k[0] * c.p0.xIn + k[1] * c.c1.xIn + k[2] * c.c2.xIn + k[3] * c.p1.xIn, yIn: k[0] * c.p0.yIn + k[1] * c.c1.yIn + k[2] * c.c2.yIn + k[3] * c.p1.yIn };
  };
  const same = (a: Pt, b: Pt) => a.xIn === b.xIn && a.yIn === b.yIn;
  return cubics.flatMap((c) => (same(c.c1, c.p0) && same(c.c2, c.p1) ? [c.p0] : Array.from({ length: 6 }, (_, i) => at(c, i / 6))));
}

function areaOf(pts: readonly Pt[]): number {
  return pts.reduce((sum, p, i) => {
    const q = pts[(i + 1) % pts.length]!;
    return sum + p.xIn * q.yIn - q.xIn * p.yIn;
  }, 0) / 2;
}

function insideRing(p: Pt, ring: readonly Pt[]): boolean {
  let inside = false;
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    if (a.yIn > p.yIn !== b.yIn > p.yIn && p.xIn < ((b.xIn - a.xIn) * (p.yIn - a.yIn)) / (b.yIn - a.yIn) + a.xIn) inside = !inside;
  });
  return inside;
}

const side = (a: Pt, b: Pt): Cubic => ({ p0: a, c1: a, c2: b, p1: b });
const startOf = (one: Sub): Pt => one.cubics[0]!.p0;

/** A run brought back to where it began, as a fill paints it. */
function shut(one: Sub): Sub {
  const start = startOf(one);
  const end = one.cubics.at(-1)!.p1;
  return { closed: true, cubics: start.xIn === end.xIn && start.yIn === end.yIn ? one.cubics : [...one.cubics, side(end, start)] };
}

/**
 * One path's marks. A fill paints an open run as if it were closed (a leader's arrowhead, the white under a
 * bubble), and a run inside another cuts a hole in it (the letters on a board's picture). A Shape has one
 * outline, so a hole joins its outer run by a seam there and back; the lines then go on top as their own marks.
 */
export function pathMarks<B extends Paint & { readonly color: string; readonly item: string; readonly k: "curve" }>(runs: readonly Sub[], paint: { readonly fill: string | undefined; readonly evenOdd: boolean }, base: B): PageMark[] {
  const plain = (one: Sub): PageMark => ({ ...base, ...one });
  const { fill } = paint;
  if (!fill) return runs.map(plain);
  const whole = runs.map((one) => {
    const ring = shut(one);
    const pts = outlinePoints(ring.cubics);
    return { one, ring, pts, area: areaOf(pts) };
  });
  // The runs round each run. Even-odd: a run inside an odd number of others is a hole. Nonzero: one whose turns add up to none.
  const round = whole.map((inner, i) => whole.map((_, j) => j).filter((j) => j !== i && Math.abs(whole[j]!.area) > Math.abs(inner.area) && inner.pts[0] !== undefined && insideRing(inner.pts[0], whole[j]!.pts)));
  const isHole = whole.map((inner, i) => (paint.evenOdd ? round[i]!.length % 2 === 1 : round[i]!.length > 0 && round[i]!.reduce((sum, j) => sum + Math.sign(whole[j]!.area), Math.sign(inner.area)) === 0));
  const holes = new Map<number, number[]>();
  isHole.forEach((hole, i) => {
    const outer = hole ? round[i]!.filter((j) => !isHole[j]).sort((x, y) => Math.abs(whole[x]!.area) - Math.abs(whole[y]!.area))[0] : undefined;
    if (outer !== undefined) holes.set(outer, [...(holes.get(outer) ?? []), i]);
  });
  const lined = base.wPt > 0;
  return whole.flatMap((run, i): PageMark[] => {
    const cuts = holes.get(i) ?? [];
    const own = run.one.closed || run.ring.cubics === run.one.cubics;
    if (!isHole[i] && cuts.length === 0 && (own || !lined)) return [{ ...base, ...run.ring, fill }];
    const start = startOf(run.ring);
    const seamed = cuts.flatMap((j) => {
      const ring = whole[j]!.ring;
      return [side(start, startOf(ring)), ...ring.cubics, side(startOf(ring), start)];
    });
    const { dash: _dash, ...bare } = base;
    const filled: PageMark[] = isHole[i] ? [] : [{ ...bare, color: fill, wPt: 0, cubics: [...run.ring.cubics, ...seamed], closed: true, fill } as PageMark];
    return [...filled, ...(lined ? [plain(run.one)] : [])];
  });
}

function primMarks(p: Prim, X: (x: number) => number, Y: (y: number) => number, s: number, body: Face, col: string): PageMark[] {
  const base = { color: BLACK, item: col };
  switch (p.t) {
    case "line":
      return [{ ...base, k: "line", x1: X(p.x1), y1: Y(p.y1), x2: X(p.x2), y2: Y(p.y2), wPt: p.w * s, ...dashIn(p.dash, s) }];
    case "poly":
      return [{ ...base, k: "poly", pts: p.pts.map(([x, y]) => ({ xIn: X(x), yIn: Y(y) })), closed: Boolean(p.closed || p.fill), wPt: p.w * s, ...dashIn(p.dash, s), ...fillOf(p.fill) }];
    case "rect":
      return [{ ...base, k: "rect", x: X(p.x), y: Y(p.y), w: p.w * s, h: p.h * s, wPt: p.sw * s, ...dashIn(p.dash, s), ...fillOf(p.fill) }];
    case "circle":
      return [{ ...base, k: "ellipse", cx: X(p.cx), cy: Y(p.cy), rx: p.r * s, ry: p.r * s, wPt: p.sw * s, ...fillOf(p.fill) }];
    case "ellipse":
      return [{ ...base, k: "ellipse", cx: X(p.cx), cy: Y(p.cy), rx: p.rx * s, ry: p.ry * s, wPt: p.sw * s }];
    case "path":
      return pathMarks(subpaths(p.segs, X, Y), { fill: p.fill && p.fill !== "none" ? p.fill : undefined, evenOdd: Boolean(p.evenOdd) }, { ...base, color: p.stroke ?? BLACK, k: "curve" as const, wPt: p.w * s, ...dashIn(p.dash, s) });
    case "text": {
      const font = p.font ?? body;
      const head = textWidth(p.s, p.size, { font, bold: p.bold, italic: p.italic });
      // A lifted Verdana run is set to the width Schneider's Verdana set, as print-typical-gen.ts prints it.
      const stretch = font === "verdana" && p.len && head > 0 ? p.len / head : 1;
      const width = head * stretch + (p.tail ? textWidth(p.tail.s, p.size, { font: p.tail.font, bold: p.bold }) : 0);
      const start = p.anchor === "middle" ? -width / 2 : p.anchor === "end" ? -width : 0;
      const rad = ((p.rot ?? 0) * Math.PI) / 180;
      // A turned label (up a wire) starts along its own line, as print-typical-gen.ts sets it.
      const rot = p.rot ? { rot: p.rot } : {};
      const at = (along: number) => ({ x: X(p.x + along * Math.cos(rad)), y: Y(p.y + along * Math.sin(rad)) });
      // The words keep the page's typeface, weight and lean (Calibri on most typicals).
      const face: TextFace = p.bold ? "bold" : "regular";
      const lean = { ...(p.italic ? { italic: true as const } : {}), ...(p.halo ? { halo: true as const } : {}), ...(stretch !== 1 ? { stretch } : {}) };
      const words: PageMark[] = [{ ...base, k: "text", ...at(start), text: p.s, sizePt: p.size * s, face, family: font, ...lean, ...rot }];
      // A tail in another face (an ohm sign after a Calibri name) is its own word, right after.
      if (p.tail) words.push({ ...base, k: "text", ...at(start + head * stretch), text: p.tail.s, sizePt: p.size * s, face, family: p.tail.font ?? font, ...rot });
      return words;
    }
  }
}
