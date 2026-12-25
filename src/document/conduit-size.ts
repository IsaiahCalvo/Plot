import type { Point } from "./geom.ts";
import { existingConduitCables, nearestOnPolyline, type Pathway } from "./pathways.ts";
import type { Sheet } from "./sheet.ts";

/**
 * The trade size a site conduit needs for what it carries (blind test 2 round 5, job 06 gap 4: one 2" size everywhere,
 * where EDC's Hillsdale design runs a 2.5" trunk and 1.5" branches, p.1 legend).
 *
 * - Fill: NEC Chapter 9, Table 1 (one cable 53 %, two 31 %, over two 40 %) on Table 4's PVC Schedule 40 internal areas.
 * - Cable: 0.300 in across, Paige's GameChanger 258320804 data sheet (2.4.2, nominal jacket OD), the direct-burial CAT 6
 *   EDC buys for Hillsdale; one cable a Device.
 * - EDC's sizes as floors: a branch (one pole's run) at least 1-1/2", a trunk (two or more runs) at least 2-1/2"
 *   (Hillsdale p.1). The fill sizes up past them only on a bigger site.
 */

/** PVC Schedule 40, NEC Chapter 9 Table 4: trade size and total internal area in square inches. */
export const PVC40: readonly { readonly size: string; readonly areaIn2: number }[] = [
  { size: '1/2"', areaIn2: 0.285 },
  { size: '3/4"', areaIn2: 0.508 },
  { size: '1"', areaIn2: 0.832 },
  { size: '1-1/4"', areaIn2: 1.453 },
  { size: '1-1/2"', areaIn2: 1.986 },
  { size: '2"', areaIn2: 3.291 },
  { size: '2-1/2"', areaIn2: 4.695 },
  { size: '3"', areaIn2: 7.268 },
  { size: '3-1/2"', areaIn2: 9.737 },
  { size: '4"', areaIn2: 12.554 },
];

export const SITE_CABLE_OD_IN = 0.3;
export const BRANCH_MIN = '1-1/2"';
export const TRUNK_MIN = '2-1/2"';

/** NEC Chapter 9 Table 1: the share of the conduit's area its cables may fill. */
export const fillShare = (cables: number): number => (cables <= 1 ? 0.53 : cables === 2 ? 0.31 : 0.4);

/** The smallest PVC Schedule 40 size that holds `cables` cables within the fill rule; null past 4". */
export function fillSize(cables: number, odIn = SITE_CABLE_OD_IN): string | null {
  const need = (cables * Math.PI * (odIn / 2) ** 2) / fillShare(cables);
  return PVC40.find((one) => one.areaIn2 >= need)?.size ?? null;
}

const rank = (size: string): number => PVC40.findIndex((one) => one.size === size);

/** Metric designators (NEC 300.1(C)) for the trade sizes, so "21 mm" reads as 3/4". */
const METRIC: Readonly<Record<string, number>> = { 16: 0.5, 21: 0.75, 27: 1, 35: 1.25, 41: 1.5, 53: 2, 63: 2.5, 78: 3, 91: 3.5, 103: 4 };
const VULGAR: Readonly<Record<string, number>> = { "¼": 0.25, "½": 0.5, "¾": 0.75 };

/**
 * A conduit trade size in inches from how it is written: 3/4", 3/4 in., 1-1/4", 1 1/4", 1.25", 2", ¾", 21 mm. Null
 * when no size reads. A plain "3/4" once read as 3 in. (the whole number took the 3 before the fraction could), so
 * 4,919 ft of 3/4" conduit got no labor (blind test set 6 job 01, bug 3).
 */
export function tradeSizeInches(size: string | undefined | null): number | null {
  const text = (size ?? "").trim().replace(/[″”“]/g, '"');
  if (!text) return null;
  const metric = /^(\d+)\s*(mm\b|metric\b)/i.exec(text) ?? /^metric\s*(\d+)/i.exec(text);
  if (metric) return METRIC[metric[1]!] ?? null;
  const mixed = /^(\d+)\s*(?:-\s*|\s+)(\d+)\s*\/\s*(\d+)/.exec(text);
  const fraction = /^(\d+)\s*\/\s*(\d+)/.exec(text);
  const vulgar = /^(\d+)?\s*-?\s*([¼½¾])/.exec(text);
  const plain = /^(\d+(?:\.\d+)?|\.\d+)/.exec(text);
  const value = mixed
    ? Number(mixed[3]) > 0 ? Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3]) : NaN
    : fraction
      ? Number(fraction[2]) > 0 ? Number(fraction[1]) / Number(fraction[2]) : NaN
      : vulgar
        ? Number(vulgar[1] ?? 0) + VULGAR[vulgar[2]!]!
        : plain ? Number(plain[1]) : NaN;
  return Number.isFinite(value) && value > 0 ? value : null;
}

/** Two written trade sizes are the same size: '3/4"' and "3/4 in.", '1-1/4"' and '1 1/4"'. */
export function sameTradeSize(a: string | undefined | null, b: string | undefined | null): boolean {
  const x = tradeSizeInches(a);
  const y = tradeSizeInches(b);
  if (x !== null && y !== null) return Math.abs(x - y) < 1e-6;
  return (a ?? "").replace(/\s+/g, "") === (b ?? "").replace(/\s+/g, "");
}

/**
 * Conduit inside a building: EMT, NEC Chapter 9 Table 4 total internal areas. A home run drawn with a size on a floor
 * plan runs in the building's own raceway, not a GC trench (blind test 6 job 01: 1" RGS trunks in an open garage with
 * up to 8 CAT6, where gc asked for 2-1/2" by the direct-burial rule). RMC (RGS) is a little roomier size for size, so
 * EMT's areas are the safe default.
 */
export const EMT: readonly { readonly size: string; readonly areaIn2: number }[] = [
  { size: '1/2"', areaIn2: 0.304 },
  { size: '3/4"', areaIn2: 0.533 },
  { size: '1"', areaIn2: 0.864 },
  { size: '1-1/4"', areaIn2: 1.496 },
  { size: '1-1/2"', areaIn2: 2.036 },
  { size: '2"', areaIn2: 3.356 },
  { size: '2-1/2"', areaIn2: 5.858 },
  { size: '3"', areaIn2: 8.846 },
  { size: '3-1/2"', areaIn2: 11.545 },
  { size: '4"', areaIn2: 14.753 },
];

/** Plain building CAT 6: 0.235 in across (Belden 2412 data sheet, nominal OD). */
export const BUILDING_CABLE_OD_IN = 0.235;

/** TIA-569 sets 3/4" (metric 21) as the smallest conduit for a horizontal data run. */
export const BUILDING_MIN = '3/4"';

/** The EMT size a run inside a building needs for `cables` CAT 6: NEC fill, at least 3/4". */
export function buildingConduitSizeFor(cables: number): string {
  const n = Math.max(1, cables);
  const need = (n * Math.PI * (BUILDING_CABLE_OD_IN / 2) ** 2) / fillShare(n);
  const fill = EMT.find((one) => one.areaIn2 >= need)?.size ?? EMT.at(-1)!.size;
  return rank(fill) > rank(BUILDING_MIN) ? fill : BUILDING_MIN;
}

/** The size a stretch carrying `cables` runs needs: the fill size, at least EDC's branch or trunk size. */
export function conduitSizeFor(cables: number): string {
  const floor = cables >= 2 ? TRUNK_MIN : BRANCH_MIN;
  const fill = fillSize(Math.max(1, cables)) ?? PVC40.at(-1)!.size;
  return rank(fill) > rank(floor) ? fill : floor;
}

/** A pathway that is site conduit: a conduit, or a home run drawn with a trade size (it runs in conduit). */
export function isSiteConduit(pathway: Pick<Pathway, "kind" | "size">): boolean {
  // "none" saved by an older `pathway edit --size none` is no conduit (blind test set 8 job 03 bug 3).
  return pathway.kind === "conduit" || (pathway.kind === "homeRun" && !!pathway.size?.trim() && !/^(none|no|-)$/i.test(pathway.size.trim()));
}

/** How close two routes run, in paper inches, to be one trench (site-work.ts). */
const SAME_TRENCH_IN = 0.08;

/** Slices a stretch is read in, in paper inches, and at most how many a segment. */
const SLICE_IN = 0.25;
const MAX_SLICES = 80;

const pointAt = (a: Point, b: Point, t: number): Point => ({ xIn: a.xIn + (b.xIn - a.xIn) * t, yIn: a.yIn + (b.yIn - a.yIn) * t });

const along = (route: readonly Point[], a: Point, b: Point): boolean =>
  route.length > 1 && [0, 0.25, 0.5, 0.75, 1].every((t) => nearestOnPolyline(route, pointAt(a, b, t)).distance <= SAME_TRENCH_IN);

export type ConduitNeed = { readonly pathwayId: string; readonly cables: number; readonly trunk: boolean; readonly size: string };

/**
 * Each site conduit's need on one Sheet: the most cables any stretch of its own carries (its own: not along a route
 * drawn before it, as the GC count reads it). A stretch carries the cables of the home runs drawn along it, one a
 * Device, and at least one run for each site conduit along it: a `--joins` branch is one pole's run riding its trunk.
 * A conduit's own Devices are not its cables (a branch lists the trunk's far pole and the hand-holes it passes).
 */
export function conduitNeeds(sheet: Pick<Sheet, "pathways">, inside: (pathway: Pathway) => boolean = () => false): ConduitNeed[] {
  const all = (sheet.pathways ?? []).filter((pathway) => pathway.points.length > 1);
  const routes = all.filter((pathway) => isSiteConduit(pathway));
  const homeRuns = all.filter((pathway) => pathway.kind === "homeRun");
  const carried = (self: Pathway, a: Point, b: Point): number => {
    const cables = new Set(homeRuns.filter((route) => route === self || along(route.points, a, b)).flatMap((route) => route.deviceIds)).size;
    const runs = routes.filter((route) => route === self || along(route.points, a, b)).length;
    return Math.max(cables, runs);
  };
  return routes.map((pathway, index) => {
    const earlier = routes.slice(0, index).map((one) => one.points);
    let own = 0;
    let most = 0;
    let anyOwn = false;
    for (let i = 1; i < pathway.points.length; i += 1) {
      const a = pathway.points[i - 1]!;
      const b = pathway.points[i]!;
      const length = Math.hypot(b.xIn - a.xIn, b.yIn - a.yIn);
      if (length <= 0) continue;
      // Read the stretch in short slices: a branch that joins partway rides only part of a long trunk segment.
      const slices = Math.min(MAX_SLICES, Math.max(1, Math.ceil(length / SLICE_IN)));
      for (let k = 0; k < slices; k += 1) {
        const p = pointAt(a, b, k / slices);
        const q = pointAt(a, b, (k + 1) / slices);
        const count = carried(pathway, p, q);
        most = Math.max(most, count);
        if (earlier.some((route) => along(route, p, q))) continue;
        anyOwn = true;
        own = Math.max(own, count);
      }
    }
    // A route that only repeats earlier ones (a conduit drawn over the home runs in it) adds no trench: it takes the
    // most any of its stretches carries.
    const cables = Math.max(1, anyOwn ? own : most);
    return { pathwayId: pathway.id, cables, trunk: cables >= 2, size: inside(pathway) ? buildingConduitSizeFor(cables) : conduitSizeFor(cables) };
  });
}

export type ExistingFill = { readonly pathwayId: string; readonly size: string; readonly cables: number; readonly fillPct: number | null; readonly overFill: boolean };

/**
 * How full each existing conduit runs: the most home-run cables along any stretch of it, and that share of its trade
 * size's area (NEC Chapter 9, Table 1 and Table 4), so a reused conduit too small for its cables shows (EDC's
 * Carteret INT p.2 labels each existing run with its CAT6 count and "EST 44% Conduit Fill"). Null fill: no size given.
 */
export function existingConduitFill(sheet: Pick<Sheet, "pathways">): ExistingFill[] {
  const all = sheet.pathways ?? [];
  // The same cables the Cable Schedule and pathway list name for it (pathways.ts existingConduitCables).
  const carried = existingConduitCables(all);
  return all.filter((pathway) => pathway.kind === "existingConduit" && pathway.points.length > 1).map((pathway) => {
    const most = carried.get(pathway.id)?.most ?? 0;
    const area = PVC40.find((one) => sameTradeSize(one.size, pathway.size))?.areaIn2;
    const used = most * Math.PI * (SITE_CABLE_OD_IN / 2) ** 2;
    const fillPct = area ? Math.round((used / area) * 100) : null;
    return { pathwayId: pathway.id, size: pathway.size?.trim() || "No size", cables: most, fillPct, overFill: area !== undefined && most > 0 && used > area * fillShare(most) };
  });
}
