import { generateTypical, type Drawing, type Prim, type TypicalSpec } from "./typical-gen/index.ts";
import { textWidth, type Face } from "./typical-gen/geometry.ts";
import { typicalGenInput } from "./typical-gen-input.ts";
import type { Typical } from "./typicals.ts";
import type { JobHeights } from "./mounting-heights.ts";
import { vendorArtGeneration } from "./typical-gen/symbols/products/vendor.ts";
import { artReady } from "./typical-gen/art.ts";

/**
 * A generated Typical's drawing for its detail column: the generator's
 * column without its own title (the detail Sheet prints the title, wrapped
 * like every other column), and the box its ink fills, in paper inches.
 *
 * Cached by the input's content, so a 60-sheet set does not regenerate on
 * every paint and an edit (a new input) always draws afresh. The key holds
 * the vendor art's generation too: the makers' art arrives after boot, and a
 * column drawn plain before it came must draw again with the faces.
 */

export type GeneratedColumn = {
  readonly drawing: Drawing;
  /** The ink's extent, text included, in the drawing's inches. */
  readonly box: { readonly x: number; readonly y: number; readonly w: number; readonly h: number };
  readonly hash: string;
};

export type GeneratedResult = { readonly ok: true; readonly column: GeneratedColumn } | { readonly ok: false; readonly reason: string };

const CACHE_MAX = 96;
const cache = new Map<string, GeneratedResult>();
const byTypical = new WeakMap<Typical, { gen: number; heights: JobHeights | undefined; result: GeneratedResult }>();
let builds = 0;

/** How many times the generator ran (tests read it to prove the cache). */
export function generatedBuilds(): number {
  return builds;
}

/** FNV-1a over the input's JSON: cheap, stable, and enough to key a cache. */
export function contentHash(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return `${(h >>> 0).toString(16)}-${text.length.toString(16)}`;
}

/** A landing on a part that is gone would stop the generator: leave it out, as the editor preview does. */
function drawable(spec: TypicalSpec): TypicalSpec {
  const ids = new Set(spec.parts.map((p) => p.id));
  return { ...spec, cables: spec.cables.map((c) => ({ ...c, conductors: c.conductors.map((k) => ({ ...k, to: k.to.filter((r) => ids.has(r.part)) })) })) };
}

export function inkBox(prims: readonly Prim[], face: Face): GeneratedColumn["box"] {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const add = (x: number, y: number): void => {
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
  };
  for (const p of prims) {
    if (p.t === "line") { add(p.x1, p.y1); add(p.x2, p.y2); }
    else if (p.t === "poly") p.pts.forEach(([x, y]) => add(x, y));
    else if (p.t === "rect") { add(p.x, p.y); add(p.x + p.w, p.y + p.h); }
    else if (p.t === "circle") { add(p.cx - p.r, p.cy - p.r); add(p.cx + p.r, p.cy + p.r); }
    else if (p.t === "ellipse") { add(p.cx - p.rx, p.cy - p.ry); add(p.cx + p.rx, p.cy + p.ry); }
    else if (p.t === "path") for (const sg of p.segs) for (let i = 1; i + 1 < sg.length; i += 2) add(sg[i] as number, sg[i + 1] as number);
    else if (p.t === "text") {
      const w = p.len ?? textWidth(p.s, p.size, { font: p.font ?? face, bold: p.bold, italic: p.italic });
      const size = p.size / 72;
      const start = p.anchor === "middle" ? -w / 2 : p.anchor === "end" ? -w : 0;
      if (p.rot === -90 || p.rot === 270) { add(p.x - size, p.y - start - w); add(p.x + size * 0.25, p.y - start); }
      else if (p.rot === 90) { add(p.x - size * 0.25, p.y + start); add(p.x + size, p.y + start + w); }
      else { add(p.x + start, p.y - size); add(p.x + start + w, p.y + size * 0.25); }
    }
  }
  return x0 === Infinity ? { x: 0, y: 0, w: 1, h: 1 } : { x: x0, y: y0, w: Math.max(0.01, x1 - x0), h: Math.max(0.01, y1 - y0) };
}

function build(spec: TypicalSpec, hash: string): GeneratedResult {
  builds += 1;
  try {
    const out = generateTypical(drawable(spec));
    const face = out.drawing.face ?? spec.font ?? "calibri";
    // The sheet prints the title itself; a lifted scene's sheet border and column rules (tag "frame") are the sheet's too.
    const prims = out.drawing.prims.filter((p) => p.tag !== "title" && p.tag !== "frame");
    const drawing: Drawing = { ...out.drawing, prims, face };
    return { ok: true, column: { drawing, box: inkBox(prims, face), hash } };
  } catch (error) {
    return { ok: false, reason: error instanceof Error ? error.message : String(error) };
  }
}

/**
 * Does the Typical print a real drawing (a picture, another firm's detail, or
 * a generated column that draws)? One that does not prints "Typical to be
 * issued", and its Devices' bubbles say TBD until it does.
 */
export function typicalHasForm(typical: Typical): boolean {
  if (typical.drawing.kind === "image" || typical.drawing.kind === "reference") return true;
  // The test site's art is still loading (typical-gen/art.ts): the bubble keeps its code, not a TBD that flips back in a second.
  if (!artReady()) return true;
  return generatedColumn(typical)?.ok === true;
}

/**
 * The generated column for a Typical whose drawing is generated; null for any
 * other drawing. The job's mounting heights (T14) move its parts; a new set of
 * heights is a new object, so it draws afresh.
 */
export function generatedColumn(typical: Typical, heights?: JobHeights): GeneratedResult | null {
  if (typical.drawing.kind !== "generated") return null;
  // Nothing draws or caches until the drawing art is here (the test site loads it after its first screen).
  if (!artReady()) return { ok: false, reason: "Plot is still loading its drawings." };
  const gen = vendorArtGeneration();
  const seen = byTypical.get(typical);
  if (seen !== undefined && seen.gen === gen && seen.heights === heights) return seen.result;
  const spec = typicalGenInput(typical, heights);
  if (!spec) {
    const none: GeneratedResult = { ok: false, reason: "No wiring to draw from yet" };
    byTypical.set(typical, { gen, heights, result: none });
    return none;
  }
  const hash = `${contentHash(JSON.stringify(spec))}-v${gen}`;
  let hit = cache.get(hash);
  if (!hit) {
    hit = build(spec, hash);
    cache.set(hash, hit);
    if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value!);
  }
  byTypical.set(typical, { gen, heights, result: hit });
  return hit;
}
