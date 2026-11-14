import { TEXT, WEIGHT, bounds, getBodyFace, pt, shift, type Box, type Prim } from "./geometry.ts";
import { textBox } from "./collisions.ts";
import { partById } from "./parts.ts";
import { avDevices, planAvWiring } from "./av-wiring-layout.ts";
import type { Segment, WiringOut } from "./wiring.ts";
import type { AvLine, PartSpec, TypicalSpec } from "./types.ts";

/**
 * A wide AV wiring diagram wraps onto two or more rows, so a long device row
 * (a booster's donor, surge, amplifier, taps and domes; a rack of nine units)
 * no longer shrinks the whole detail Page under 4.5 pt (ClickUp rebuild jobs
 * 103, 106, 108; library M7). Each row is drawn as its own diagram, the
 * devices kept in their order. A cable that runs from a device in one row to
 * a device in another rises out of the top of its row, runs out to a lane
 * beside the diagram, along it to the other row, over the top of that row and
 * down onto its device: it passes no box and no words. A rack split across
 * rows prints "(Continued)" on its later dashed boxes.
 */

/** Room between rows, and between lanes of the cables that cross from row to row. */
const ROW_GAP = pt(22);
const LANE = pt(9);
const GUTTER = pt(12);
/** Each cable crossing between rows costs as much as this much more row width (inches) when choosing where to break. */
export const CUT_COST = 1.2;

/**
 * Joined ends of a row's line: the line came from another row (home) or goes on to one (open).
 * `homeWords` are the words over a home end that comes from the other detail Page.
 */
export const JOINS = new WeakMap<AvLine, { home?: string; open?: string; homeWords?: string; openPage?: boolean }>();

/**
 * A detail too big for one Page (detail.ts splitDetail): rows before `split` print on its first Page with
 * the views and notes, the rest on the next. A cable between the two ends in words that name the other
 * Page ("To Tap, -10 dB, See M02"), as Schneider continues a drawing.
 */
export interface AvPage {
  split: number;
  part: 1 | 2;
  /** The other Page's drawing number ("M02"); blank while the Pages are still being counted. */
  other: string;
}

/** "See M02", or a stand-in of the same length while the Pages are counted. */
export const seeWords = (other: string) => `See_${other || "M00"}`;
/** Placeholder end words on a line that goes on to another row (av-wiring.ts prints none for a joined end). */
export const JOIN_END = "⁠";

export interface RowOut extends WiringOut {
  /** Where each joined end leaves the top of its row: join id, column, top of its run. */
  joins: { id: string; x: number; y: number }[];
}

type Stop = { part: string; lands: (string | null)[] };
const stopsOf = (l: AvLine): Stop[] => [...(l.from ? [l.from] : []), ...l.drops];

/** Device ids per row, or null when the diagram fits on one row. */
export function avRows(spec: TypicalSpec, left: number, maxW: number, cutCost = CUT_COST): string[][] | null {
  if (!Number.isFinite(maxW)) return null;
  const plan = planAvWiring(spec, left);
  const n = plan.devices.length;
  if (n < 2 || plan.width <= maxW) return null;
  const ids = plan.devices.map((d) => d.part.id);
  const x0 = plan.devices.map((d) => d.box.x);
  const x1 = plan.devices.map((d) => d.box.x + d.box.w);
  const rowW = (i: number, j: number) => x1[j]! - x0[i]! + left + pt(60);
  const lines = spec.avLines ?? [];
  const cuts = (rowOf: Map<string, number>) =>
    lines.reduce((sum, l) => {
      const rows = stopsOf(l).map((s) => rowOf.get(s.part));
      return sum + rows.filter((r, k) => k > 0 && r !== rows[k - 1]).length;
    }, 0);
  for (let k = 2; k <= n; k++) {
    let best: { cost: number; breaks: number[] } | null = null;
    // Every way to cut the row into k pieces (devices stay in order): at most a few hundred for a real Typical.
    const walk = (start: number, pieces: number, breaks: number[]) => {
      if (pieces === 1) {
        const all = [...breaks, n];
        const widths = all.map((end, r) => rowW(r === 0 ? 0 : all[r - 1]!, end - 1));
        const widest = Math.max(...widths);
        if (widest > maxW && k < n) return;
        const rowOf = new Map<string, number>();
        all.forEach((end, r) => ids.slice(r === 0 ? 0 : all[r - 1]!, end).forEach((id) => rowOf.set(id, r)));
        const cost = widest + cutCost * cuts(rowOf);
        if (!best || cost < best.cost - 1e-9) best = { cost, breaks: all };
        return;
      }
      for (let b = start + 1; b <= n - pieces + 1; b++) walk(b, pieces - 1, [...breaks, b]);
    };
    walk(0, k, []);
    if (best) {
      const all = (best as { breaks: number[] }).breaks;
      return all.map((end, r) => ids.slice(r === 0 ? 0 : all[r - 1]!, end));
    }
  }
  return null;
}

/** Cables that cross from a split detail's first Page to its second when its first `split` rows print on the first. */
export function pageCuts(spec: TypicalSpec, rows: string[][], split: number): number {
  const rowOf = new Map(rows.flatMap((ids, k) => ids.map((id) => [id, k] as const)));
  return (spec.avLines ?? []).reduce((sum, l) => {
    const pages = stopsOf(l).map((st) => ((rowOf.get(st.part) ?? 0) >= split ? 2 : 1));
    return sum + pages.filter((p, k) => k > 0 && p !== pages[k - 1]).length;
  }, 0);
}

/** The Typical cut down to one row's devices and the pieces of each line that land in it. */
function rowSpec(spec: TypicalSpec, rows: string[][], r: number, legendRow: number, page?: AvPage): TypicalSpec {
  const pageOf = (row: number) => (page && row >= page.split ? 2 : 1);
  const rowOf = new Map(rows.flatMap((ids, k) => ids.map((id) => [id, k] as const)));
  const mine = new Set(rows[r]);
  const lines: AvLine[] = [];
  (spec.avLines ?? []).forEach((l, li) => {
    const stops = stopsOf(l);
    // Runs of consecutive stops in one row.
    const runs: { row: number; stops: Stop[]; first: number }[] = [];
    stops.forEach((s, k) => {
      const row = rowOf.get(s.part) ?? 0;
      const last = runs[runs.length - 1];
      if (last && last.row === row) last.stops.push(s);
      else runs.push({ row, stops: [s], first: k });
    });
    runs.forEach((run, k) => {
      if (run.row !== r) return;
      const isFirst = k === 0;
      const isLast = k === runs.length - 1;
      const sub: AvLine = isFirst && l.from ? { cable: l.cable, from: run.stops[0]!, drops: run.stops.slice(1) } : { cable: l.cable, drops: run.stops };
      if (isFirst && !l.from && l.outlet) {
        sub.outlet = true;
        if (l.outletLabel) sub.outletLabel = l.outletLabel;
      }
      const join: { home?: string; open?: string; homeWords?: string; openPage?: boolean } = {};
      const label = (st: Stop) => partById(spec, st.part).label;
      if (!isFirst) {
        // From the other Page: words name where it comes from; from another row of this Page: a drawn join.
        const prev = runs[k - 1]!;
        if (pageOf(prev.row) !== pageOf(run.row)) join.homeWords = `From ${label(prev.stops[prev.stops.length - 1]!)}, ${seeWords(page!.other)}`;
        else join.home = `${li}:${k - 1}`;
      }
      if (!isLast) {
        const next = runs[k + 1]!;
        const words = pageOf(next.row) !== pageOf(run.row) ? `To ${label(next.stops[0]!)}, ${seeWords(page!.other)}` : undefined;
        if (!words) join.open = `${li}:${k}`;
        // A line from a device with no drops in this row rises to the top on its own; else it needs end words.
        if (words) {
          sub.end = words;
          join.openPage = true;
        } else if (sub.drops.length || !sub.from) sub.end = JOIN_END;
      } else if (l.end) sub.end = l.end;
      if (join.home || join.open || join.homeWords || join.openPage) JOINS.set(sub, join);
      lines.push(sub);
    });
  });
  // A rack split across rows: its later boxes say so.
  const earlier = new Set(rows.slice(0, r).flat().map((id) => partById(spec, id).within).filter((w): w is string => !!w));
  const parts: PartSpec[] = spec.parts.map((p) => (p.role === "enclosure" && earlier.has(p.id) && rows[r]!.some((id) => partById(spec, id).within === p.id) ? { ...p, label: `${p.label} (Continued)` } : p));
  const out: TypicalSpec = {
    ...spec,
    parts,
    avLines: lines,
    deviceOrder: avDevices(spec).map((p) => p.id).filter((id) => mine.has(id)),
    jumpers: (spec.jumpers ?? []).filter((j) => mine.has(j.a.part) && mine.has(j.b.part)),
  };
  if (r !== legendRow) delete out.labelLegend;
  return out;
}

/** Ink box of a drawing: words by their real extent. */
function inkBounds(prims: Prim[]): Box {
  const face = getBodyFace();
  const boxes = prims.map((p) => (p.t === "text" ? textBox(p, face) : bounds([p])));
  const x0 = Math.min(...boxes.map((b) => b.x));
  const y0 = Math.min(...boxes.map((b) => b.y));
  const x1 = Math.max(...boxes.map((b) => b.x + b.w));
  const y1 = Math.max(...boxes.map((b) => b.y + b.h));
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

const moveSeg = (s: Segment, dx: number, dy: number): Segment => ({ ...s, x1: s.x1 + dx, y1: s.y1 + dy, x2: s.x2 + dx, y2: s.y2 + dy });

/**
 * The wiring diagram on several rows when one row would be too wide; null when it fits on one.
 * `row` draws one row's diagram (av-wiring.ts).
 */
export function wrapAvRows(spec: TypicalSpec, left: number, row: (s: TypicalSpec) => RowOut, maxW: number, cutCost?: number, page?: AvPage): WiringOut | null {
  const allRows = avRows(spec, left, maxW, cutCost);
  if (!allRows) return null;
  // On a detail split over two Pages, only this Page's rows.
  const first = page?.part === 2 ? page.split : 0;
  const rows = page ? (page.part === 1 ? allRows.slice(0, page.split) : allRows.slice(page.split)) : allRows;
  if (!rows.length) return null;
  // The cable label legend prints once a Page, by the first row with a label box.
  const labelled = (ids: string[]) => (spec.avLines ?? []).some((l) => !!spec.cables.find((c) => c.id === l.cable)?.label && stopsOf(l).some((s) => ids.includes(s.part)));
  const legendRow = first + Math.max(0, rows.findIndex(labelled));
  const outs = rows.map((_, r) => row(rowSpec(spec, allRows, first + r, legendRow, page)));
  const inks = outs.map((o) => inkBounds(o.prims));

  // The joins: two ends each, in their rows.
  const ends = new Map<string, { r: number; x: number; y: number }[]>();
  outs.forEach((o, r) => o.joins.forEach((j) => ends.set(j.id, [...(ends.get(j.id) ?? []), { r, x: j.x, y: j.y }])));
  const joins = [...ends.entries()].filter(([, e]) => e.length === 2).map(([id, e]) => {
    const [a, b] = [...e].sort((p, q) => p.r - q.r) as [{ r: number; x: number; y: number }, { r: number; x: number; y: number }];
    return { id, a, b };
  });

  // Lanes over each row: one per join touching it.
  const lanesIn = rows.map((_, r) => joins.filter((j) => j.a.r === r || j.b.r === r).length);
  const offsets: number[] = [];
  let y = 0;
  outs.forEach((o, r) => {
    const top = inks[r]!.y;
    const room = lanesIn[r]! ? pt(8) + lanesIn[r]! * LANE : 0;
    const oy = (r === 0 ? room : y + ROW_GAP + room) - top;
    offsets.push(oy);
    y = oy + Math.max(o.height, inks[r]!.y + inks[r]!.h);
  });

  // The lane side beside the rows: the one with the shorter runs over the tops.
  const leftEdge = Math.min(...inks.map((b) => b.x)) - GUTTER;
  const rightEdge = Math.max(...inks.map((b) => b.x + b.w)) + GUTTER;
  const run = (g: number) => joins.reduce((s, j) => s + Math.abs(j.a.x - g) + Math.abs(j.b.x - g), 0);
  const onRight = run(rightEdge) < run(leftEdge);
  // Nearest the lane side first: the innermost lane, and the lowest level over its upper row.
  const order = [...joins].sort((p, q) => (onRight ? q.a.x - p.a.x : p.a.x - q.a.x));
  const gutterOf = new Map(order.map((j, k) => [j.id, onRight ? rightEdge + k * LANE : leftEdge - k * LANE]));
  const levelOf = new Map<string, number>();
  rows.forEach((_, r) => {
    const here = order.filter((j) => j.a.r === r || j.b.r === r);
    // Runs leaving this row take the levels nearest it in lane order; runs coming in take the levels above, the innermost lane highest, so none cross.
    const key = (j: (typeof joins)[number]) => (j.a.r === r ? order.indexOf(j) : 1000 - order.indexOf(j));
    [...here].sort((p, q) => key(p) - key(q)).forEach((j, k) => levelOf.set(`${j.id}@${r}`, offsets[r]! + inks[r]!.y - pt(8) - k * LANE));
  });

  const prims: Prim[] = [];
  const segments: Segment[] = [];
  const deviceBoxes: { id: string; box: Box }[] = [];
  outs.forEach((o, r) => {
    prims.push(...shift(o.prims, 0, offsets[r]!));
    segments.push(...o.segments.map((s) => moveSeg(s, 0, offsets[r]!)));
    deviceBoxes.push(...o.deviceBoxes.map((d) => ({ id: d.id, box: { ...d.box, y: d.box.y + offsets[r]! } })));
  });
  for (const j of joins) {
    const line = (spec.avLines ?? [])[Number(j.id.split(":")[0])]!;
    const cable = spec.cables.find((c) => c.id === line.cable);
    const w = cable && (cable.conductors.length || cable.plugTo || cable.code) ? WEIGHT.cable : WEIGHT.box;
    const g = gutterOf.get(j.id)!;
    const la = levelOf.get(`${j.id}@${j.a.r}`)!;
    const lb = levelOf.get(`${j.id}@${j.b.r}`)!;
    const pts: [number, number][] = [[j.a.x, j.a.y + offsets[j.a.r]!], [j.a.x, la], [g, la], [g, lb], [j.b.x, lb], [j.b.x, j.b.y + offsets[j.b.r]!]];
    const net = `${line.cable}-row${j.id.replace(":", "-")}`;
    for (let i = 1; i < pts.length; i++) {
      const [[x1, y1], [x2, y2]] = [pts[i - 1]!, pts[i]!];
      prims.push({ t: "line", x1, y1, x2, y2, w, tag: `net:${net}` });
      segments.push({ net, x1, y1, x2, y2 });
    }
  }
  if (page) {
    // Where the wiring goes on and comes from, in bold under or over it (Schneider's continuation note).
    const ink = inkBounds(prims);
    const other = page.other || "M00";
    if (page.part === 1) prims.push({ t: "text", x: ink.x, y: ink.y + ink.h + pt(16), s: `Wiring continues on ${other}`, size: TEXT.body, bold: true, tag: "continued" });
    else prims.push({ t: "text", x: ink.x, y: ink.y - pt(10), s: `Wiring continued from ${other}`, size: TEXT.body, bold: true, tag: "continued" });
  }
  const all = inkBounds(prims);
  // The diagram's top is its origin, as a one-row diagram's is.
  const dy = -Math.min(0, all.y);
  const height = Math.max(all.y + all.h, ...outs.map((o, r) => offsets[r]! + o.height)) + dy;
  return {
    prims: dy ? shift(prims, 0, dy) : prims,
    width: Math.max(all.x + all.w, ...outs.map((o) => o.width)),
    height,
    segments: dy ? segments.map((s) => moveSeg(s, 0, dy)) : segments,
    deviceBoxes: dy ? deviceBoxes.map((d) => ({ id: d.id, box: { ...d.box, y: d.box.y + dy } })) : deviceBoxes,
    junctionBox: null,
    resistors: outs.flatMap((o, r) => o.resistors.map((q) => ({ ...q, y: q.y + offsets[r]! + dy }))),
  };
}
