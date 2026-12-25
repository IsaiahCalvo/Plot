import { shift, type Prim } from "./geometry.ts";
import { dashedBox } from "./symbols.ts";
import { wiringDiagram, type WiringOut } from "./wiring.ts";
import type { TypicalSpec } from "./types.ts";

/**
 * A multi-jack data outlet's wiring, N1's way for each jack: its home run
 * (words, label box, code tag) onto its jack in the one junction box, side by
 * side; the patch cord and the user's device under the first jack only.
 * Each jack is drawn by the shared wiring generator as a one-outlet typical,
 * then the columns are set a pitch apart in one dashed box.
 */

const PITCH = 0.95;

/** Bottom of a prim, paper inches. */
function bottom(p: Prim): number {
  if (p.t === "line") return Math.max(p.y1, p.y2);
  if (p.t === "poly") return Math.max(...p.pts.map((q) => q[1]));
  if (p.t === "rect") return p.y + p.h;
  if (p.t === "text") return p.y;
  if (p.t === "circle") return p.cy + p.r;
  if (p.t === "ellipse") return p.cy + p.ry;
  return Math.max(...p.segs.filter((g) => g[0] !== "Z").map((g) => g[2] as number));
}

export function outletWiring(spec: TypicalSpec): WiringOut {
  const jacks = spec.parts.filter((p) => /^JK\d+$/.test(p.id));
  if (jacks.length < 2) return wiringDiagram(spec);
  const box = spec.parts.find((p) => p.id === "JB")!;
  const device = spec.parts.find((p) => p.id === "DEV");
  const pc = spec.cables.find((c) => c.id === "PC");
  const prims: Prim[] = [];
  let first: WiringOut | null = null;
  let x0 = 0;
  let height = 0;
  let width = 0;
  jacks.forEach((j, k) => {
    const run = spec.cables.find((c) => c.plugTo === j.id)!;
    const sub: TypicalSpec = {
      ...spec,
      parts: [{ ...j, keyAs: undefined, label: j.label }, box, ...(device ? [device] : [])],
      cables: [run, ...(pc ? [{ ...pc, from: j.id }] : [])],
      ...(k === 0 ? {} : { labelLegend: undefined }),
    };
    const w = wiringDiagram(sub);
    const home = w.prims.find((p): p is Extract<Prim, { t: "text" }> => p.t === "text" && p.tag === "home")!;
    if (k === 0) {
      first = w;
      x0 = home.x;
    }
    const dx = x0 + k * PITCH - home.x;
    // The patch cord and device are drawn once, under the first jack: the others stop at their jack's plug.
    const cut = w.junctionBox ? w.junctionBox.y + w.junctionBox.h : Infinity;
    const keep = (p: Prim) => p.tag !== "junctionBox" && (k === 0 || (p.tag !== "jbLabel" && bottom(p) <= cut));
    prims.push(...shift(w.prims.filter(keep), dx, 0));
    height = Math.max(height, w.height);
    width = Math.max(width, w.width + dx);
  });
  const jb = (first as WiringOut | null)!.junctionBox!;
  const big = { ...jb, w: jb.w + (jacks.length - 1) * PITCH };
  prims.push(dashedBox(big.x, big.y, big.w, big.h));
  return { ...(first as unknown as WiringOut), prims, width: Math.max(width, big.x + big.w + 0.1), height, junctionBox: big, segments: [] };
}
