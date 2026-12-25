import type { Point } from "./shapes.ts";
import type { PlanTextBox } from "./plan-text.ts";

/**
 * Highlight the plan's own words. In Okular and in PDF.js's editor a
 * highlight drawn over a line of text lands on the text: a clean band from
 * the first word to the last, as tall as the letters, not a wobbly swipe.
 * Plot does the same with its Highlighter when the stroke runs along the
 * architect's words on a PDF plan (plan-text-read.ts). A stroke that wanders
 * off the line, or crosses no words, stays as drawn. Plot's own code: nothing
 * is copied. Pure: the stroke and the plan's word boxes in, a band or nothing out.
 */

export type WordBand = { readonly a: Point; readonly b: Point; readonly weightIn: number };

/** The band stands this much taller than the word box, so it covers the letters' tops and tails. */
/** A band this tall covers the words; past it, it covers their middle. */
const TALLEST_BAND_IN = 50 / 72;
const BAND_GROW = 1.25;
/** A word counts as on the line when its middle is within this share of the line's height. */
const SAME_LINE = 0.5;
/** A stroke that strays further than this many word heights off the line is not a highlight of it. */
const WANDER = 1.6;
/** Words shorter than this are dust (a stray letter, a tick mark): too small to snap to. */
const SMALLEST_IN = 0.02;
/** The words must fill at least this share of the swipe's length. */
const FILLS = 0.6;
/** A band shorter than this is too small to keep (Plot keeps no ink under 0.08 in, ink.ts). */
const SHORTEST_BAND_IN = 0.1;

type Box = { x0: number; y0: number; x1: number; y1: number; text: string };

function median(values: number[]): number {
  const sorted = [...values].sort((p, q) => p - q);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

/** Evenly spaced points along the stroke, so a fast swipe still touches each word it crosses. */
function along(points: readonly Point[], stepIn: number): Point[] {
  const out: Point[] = [];
  for (let i = 0; i < points.length; i += 1) {
    const p = points[i]!;
    const q = points[i + 1];
    out.push(p);
    if (!q) break;
    const steps = Math.floor(Math.hypot(q.xIn - p.xIn, q.yIn - p.yIn) / stepIn);
    for (let s = 1; s < steps; s += 1) out.push({ xIn: p.xIn + ((q.xIn - p.xIn) * s) / steps, yIn: p.yIn + ((q.yIn - p.yIn) * s) / steps });
  }
  return out;
}

/**
 * Where a word starts or ends inside a run. A PDF run can hold a whole line
 * ("ELEC 104 STORAGE"); the letters are spread evenly over its width, so the
 * band can stop at the word the stroke stopped in, not the end of the run.
 */
function wordEdge(box: Box, at: number, side: "start" | "end"): number {
  const n = box.text.length;
  if (n <= 1) return side === "start" ? box.x0 : box.x1;
  const each = (box.x1 - box.x0) / n;
  const index = Math.min(n - 1, Math.max(0, Math.floor((at - box.x0) / each)));
  let i = index;
  if (side === "start") {
    while (i > 0 && box.text[i - 1] !== " ") i -= 1;
    return box.x0 + i * each;
  }
  while (i < n - 1 && box.text[i + 1] !== " ") i += 1;
  return box.x0 + (i + 1) * each;
}

/** Turn x and y about, so a column of words up the page reads like a row. */
function flip(p: Point): Point {
  return { xIn: p.yIn, yIn: p.xIn };
}
function flipBox(b: PlanTextBox): Box {
  return { x0: b.y0, y0: b.x0, x1: b.y1, y1: b.x1, text: b.text };
}

function bandAlongRow(stroke: readonly Point[], boxes: readonly Box[], splitRuns: boolean): WordBand | null {
  const heights = boxes.map((b) => b.y1 - b.y0).filter((h) => h > SMALLEST_IN);
  if (heights.length === 0) return null;
  const step = Math.max(0.01, median(heights) / 4);
  const samples = along(stroke, step);
  const hit = boxes.filter((b) => b.y1 - b.y0 > SMALLEST_IN && samples.some((p) => p.xIn >= b.x0 && p.xIn <= b.x1 && p.yIn >= b.y0 - (b.y1 - b.y0) * 0.25 && p.yIn <= b.y1 + (b.y1 - b.y0) * 0.25));
  if (hit.length === 0) return null;
  const lineMid = median(hit.map((b) => (b.y0 + b.y1) / 2));
  const lineHeight = median(hit.map((b) => b.y1 - b.y0));
  const row = hit.filter((b) => Math.abs((b.y0 + b.y1) / 2 - lineMid) <= lineHeight * SAME_LINE);
  if (row.length === 0) return null;
  const ys = samples.map((p) => p.yIn);
  if (Math.max(...ys) - Math.min(...ys) > lineHeight * WANDER) return null;
  const xs = samples.map((p) => p.xIn);
  const from = Math.min(...xs);
  const to = Math.max(...xs);
  // Each end lands on a word: the word it stopped in, else the first word the stroke reached.
  const startIn = row.find((b) => from >= b.x0 && from <= b.x1);
  const endIn = row.find((b) => to >= b.x0 && to <= b.x1);
  const left = startIn ? (splitRuns ? wordEdge(startIn, from, "start") : startIn.x0) : Math.min(...row.filter((b) => b.x0 >= from).map((b) => b.x0));
  const right = endIn ? (splitRuns ? wordEdge(endIn, to, "end") : endIn.x1) : Math.max(...row.filter((b) => b.x1 <= to).map((b) => b.x1));
  if (!Number.isFinite(left) || !Number.isFinite(right) || right - left < SHORTEST_BAND_IN) return null;
  // Words that fill only a little of the swipe (a scale bar's lone digits) are not what it meant to mark.
  if (right - left < (to - from) * FILLS) return null;
  const top = Math.min(...row.map((b) => b.y0));
  const bottom = Math.max(...row.map((b) => b.y1));
  const mid = (top + bottom) / 2;
  // Title words can stand taller than the band goes; it then covers their middle.
  const weightIn = Math.min(TALLEST_BAND_IN, (bottom - top) * BAND_GROW);
  // The band's ends are round: pull them in by half its height so it stops at the words' edges.
  const inset = Math.max(0, Math.min(weightIn / 2, (right - left - SHORTEST_BAND_IN) / 2));
  return { a: { xIn: left + inset, yIn: mid }, b: { xIn: right - inset, yIn: mid }, weightIn };
}

/**
 * The band a Highlighter stroke makes over the plan's words, or null when it
 * isn't over a line of them. Words Plot prints itself (door numbers, tags)
 * are not the architect's and are left out.
 */
export function wordHighlight(stroke: readonly Point[], words: readonly PlanTextBox[]): WordBand | null {
  if (stroke.length < 2) return null;
  const theirs = words.filter((w) => !w.own && w.text.trim().length > 0);
  if (theirs.length === 0) return null;
  const xs = stroke.map((p) => p.xIn);
  const ys = stroke.map((p) => p.yIn);
  const across = Math.max(...xs) - Math.min(...xs) >= Math.max(...ys) - Math.min(...ys);
  if (across) {
    return bandAlongRow(stroke, theirs.map((w) => ({ x0: w.x0, y0: w.y0, x1: w.x1, y1: w.y1, text: w.text })), true);
  }
  // Words set up the page: the same reading with x and y swapped, swapped back after. Which way
  // such a run reads (up or down) isn't known from its box, so the band takes whole runs.
  const band = bandAlongRow(stroke.map(flip), theirs.map(flipBox), false);
  return band ? { a: flip(band.a), b: flip(band.b), weightIn: band.weightIn } : null;
}
