import polygonClipping, { type Polygon } from "polygon-clipping";

/**
 * Cone fills that do not stack. Each cone is a pale layer, and five cameras looking down one hall laid five
 * layers on it: the middle of Clifton's B02 printed a dark patch that buried the plan (hub look pass 22,
 * 2026-11-12). Cones of one color and tone fill once, as one shape; each cone keeps its own edge, so every
 * camera's reach still reads. Made by Claude; Isaiah may overrule.
 */

type Pt = { readonly xIn: number; readonly yIn: number };
export type ConeFill = { readonly rings: readonly (readonly Pt[])[]; readonly alpha: number; readonly color: string };

export function flatConeFills(cones: readonly ConeFill[]): ConeFill[] {
  const groups = new Map<string, ConeFill[]>();
  for (const cone of cones) {
    const key = `${cone.color}|${cone.alpha.toFixed(4)}`;
    groups.set(key, [...(groups.get(key) ?? []), cone]);
  }
  return [...groups.values()].flatMap((group): ConeFill[] => {
    const first = group[0]!;
    try {
      const polys = group.flatMap((cone) => cone.rings.filter((ring) => ring.length >= 3).map((ring): Polygon => [ring.map((pt): [number, number] => [pt.xIn, pt.yIn])]));
      if (polys.length < 2) return group;
      const merged = polygonClipping.union(polys[0]!, ...polys.slice(1));
      return [{ alpha: first.alpha, color: first.color, rings: merged.flatMap((poly) => poly.map((ring) => ring.map(([xIn, yIn]) => ({ xIn, yIn })))) }];
    } catch {
      // Shapes the clipper cannot join fill one by one, as before.
      return group;
    }
  });
}
