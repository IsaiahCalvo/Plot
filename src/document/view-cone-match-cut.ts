import polygonClipping, { type Polygon } from "polygon-clipping";
import type { Device } from "./device.ts";
import { sheetMatchLines } from "./plan-words-shown.ts";
import type { Sheet } from "./sheet.ts";

type At = { readonly xIn: number; readonly yIn: number };
type Box = { readonly text: string; readonly x0: number; readonly y0: number; readonly x1: number; readonly y1: number; readonly turned?: boolean };
export type ConeRings = readonly (readonly At[])[];

/** Big enough to hold any plan, Viewport inches. */
const FAR_IN = 1000;

/** A convex ring cut to the side of the line a to b where the cross product's sign is `own` (Sutherland–Hodgman). */
function cutRing(ring: readonly At[], a: At, b: At, own: number): At[] {
  const side = (p: At) => own * ((b.xIn - a.xIn) * (p.yIn - a.yIn) - (b.yIn - a.yIn) * (p.xIn - a.xIn));
  const out: At[] = [];
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length]!;
    const [sp, sq] = [side(p), side(q)];
    if (sp >= 0) out.push(p);
    if ((sp >= 0) !== (sq >= 0)) {
      const t = sp / (sp - sq);
      out.push({ xIn: p.xIn + t * (q.xIn - p.xIn), yIn: p.yIn + t * (q.yIn - p.yIn) });
    }
  });
  return out;
}

/**
 * The cut that keeps camera view cones on this Sheet's side of its match lines: the ones you drew and the ones the plan's
 * labels give (plan-words-shown.ts). Past a match line the plan goes on on the next Sheet, so a cone drawn on there ran
 * into the blank margin (blind test 6 job 02, Galaxy C2: the studio cameras on B02 drew past the match line). The match
 * line itself explains the straight edge, where a cut at a plan's plain crop had nothing to explain it (view-cone-colors.ts).
 * Returns null when the Sheet has no match line with a side.
 */
export function matchLineCut(sheet: Sheet, words: readonly Box[], devices: readonly Device[]): ((rings: ConeRings) => At[][]) | null {
  const at = devices.flatMap((device) => (device.placement.kind === "placed" && device.placement.sheetId === sheet.id ? [{ xIn: device.placement.xIn, yIn: device.placement.yIn }] : []));
  const lines = sheetMatchLines(sheet, words, at).filter((line) => line.own !== 0);
  if (lines.length === 0) return null;
  let keep: At[] = [{ xIn: -FAR_IN, yIn: -FAR_IN }, { xIn: FAR_IN, yIn: -FAR_IN }, { xIn: FAR_IN, yIn: FAR_IN }, { xIn: -FAR_IN, yIn: FAR_IN }];
  for (const line of lines) keep = cutRing(keep, line.a, line.b, line.own);
  if (keep.length < 3) return null;
  const keepPoly: Polygon = [keep.map((p) => [p.xIn, p.yIn] as [number, number])];
  return (rings) => {
    if (rings.length === 0) return [];
    const polys = rings.filter((ring) => ring.length >= 3).map((ring): Polygon => [ring.map((p) => [p.xIn, p.yIn] as [number, number])]);
    if (polys.length === 0) return [];
    // Each ring alone, so a multi-head camera keeps one ring a head, as it came.
    return polys.flatMap((poly) => polygonClipping.intersection(poly, keepPoly).flatMap((part) => part.map((ring) => ring.slice(0, -1).map(([xIn, yIn]) => ({ xIn, yIn })))));
  };
}
