import type { Point } from "./geom.ts";
import { planScaleOf } from "./plan-furniture.ts";
import type { Sheet } from "./sheet.ts";
import type { ScaleUv } from "./underlay.ts";

/**
 * How two floor plans of one building line up, pinned by the designer: a spot on this plan and the same spot of the
 * building on the other (a column grid crossing, a stair corner). Each plan keeps its own scale, so the two line up in
 * real feet, not page inches (KAL-612 fixes 102, blind test set 6 job 01 bug 1).
 *
 * Evidence: Battery Parking Garage's plans draw grade and level 1 at 1" = 30'-0" and levels 2 to the roof at
 * 1" = 40'-0" (the job's plans, SE-108 to SE-115, the same column grid on every level). Plot lined plans up only when they
 * stack on their pages (one scale, within a tenth), so IDF 3 on level 1 never linked to IDF 5 right above it on level 2,
 * and the fiber chain took a typed home run of 484 ft in its place. EDC's riser SE-201.00 chains each IDF to the one
 * below it.
 *
 * The spots are kept as fractions of each plan's page (`ScaleUv`), so moving or resizing a plan keeps the pin on the
 * building, as Devices and closet tags move with it.
 */
export type PlanLineUp = {
  /** The other plan Sheet. */
  readonly sheetId: string;
  /** The spot on this Sheet's plan, as a fraction of its page. */
  readonly at: ScaleUv;
  /** The same spot of the building on the other Sheet's plan. */
  readonly to: ScaleUv;
};

const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const uvOf = (value: unknown): ScaleUv | null => {
  if (!value || typeof value !== "object") return null;
  const record = value as { u?: unknown; v?: unknown };
  return finite(record.u) && finite(record.v) ? { u: record.u, v: record.v } : null;
};

/** Reads a stored line-up; a damaged one is dropped. */
export function lineUpField(value: unknown): { lineUp?: PlanLineUp } {
  if (!value || typeof value !== "object") return {};
  const record = value as { sheetId?: unknown; at?: unknown; to?: unknown };
  const at = uvOf(record.at);
  const to = uvOf(record.to);
  if (typeof record.sheetId !== "string" || !record.sheetId || !at || !to) return {};
  return { lineUp: { sheetId: record.sheetId, at, to } };
}

const viewportOf = (sheet: Sheet, uv: ScaleUv): Point | null => {
  const placement = sheet.viewport.underlay?.placement;
  if (!placement) return null;
  return { xIn: placement.xIn + uv.u * placement.widthIn, yIn: placement.yIn + uv.v * placement.heightIn };
};

/** The page fraction of a Viewport point on this Sheet's plan, or null when it has no plan. */
export function uvOnPlan(sheet: Sheet, point: Point): ScaleUv | null {
  const placement = sheet.viewport.underlay?.placement;
  if (!placement || placement.widthIn <= 0 || placement.heightIn <= 0) return null;
  return { u: (point.xIn - placement.xIn) / placement.widthIn, v: (point.yIn - placement.yIn) / placement.heightIn };
}

type Map = (point: Point) => Point;

/**
 * The map from a point on `one` to the same spot on `other` by the pin between them (either Sheet may hold it): the
 * offset from the pinned spot, in real inches at `one`'s scale, laid off from the pinned spot on `other` at its scale.
 * Null when neither holds a pin to the other, or either plan has no scale.
 */
function pinMap(one: Sheet, other: Sheet): Map | null {
  const own = one.lineUp?.sheetId === other.id ? { here: one.lineUp.at, there: one.lineUp.to } : null;
  const theirs = !own && other.lineUp?.sheetId === one.id ? { here: other.lineUp.to, there: other.lineUp.at } : null;
  const pin = own ?? theirs;
  const scaleA = planScaleOf(one);
  const scaleB = planScaleOf(other);
  if (!pin || !scaleA || !scaleB) return null;
  const a = viewportOf(one, pin.here);
  const b = viewportOf(other, pin.there);
  if (!a || !b) return null;
  const k = scaleB / scaleA;
  return (point) => ({ xIn: b.xIn + (point.xIn - a.xIn) * k, yIn: b.yIn + (point.yIn - a.yIn) * k });
}

const sameBuilding = (a: Sheet, b: Sheet): boolean => (a.building ?? "").trim().toLowerCase() === (b.building ?? "").trim().toLowerCase();

/**
 * The map from a point on `from` to the same spot on `to`, through the pins he set, and through plans of other floors
 * that already line up on their pages (`pageMap`, handed in by the caller): one pin from level 1 to level 2 lines level 1
 * up with every level above that stacks on level 2. Only a path with at least one pin counts, so jobs with no pin
 * measure as before. Null when no such path joins them.
 */
export function pinnedMap(sheets: readonly Sheet[], from: Sheet, to: Sheet, pageMap: (one: Sheet, other: Sheet) => Map | null): Map | null {
  if (from.id === to.id || !sameBuilding(from, to)) return null;
  if (!sheets.some((sheet) => sheet.lineUp)) return null;
  const pool = sheets.filter((sheet) => sheet.viewport.underlay && planScaleOf(sheet) && sameBuilding(sheet, from));
  type Step = { sheet: Sheet; map: Map; pinned: boolean };
  // Breadth first, two states a Sheet (reached with a pin on the way, or not yet), so the shortest pinned path wins.
  const seen = new Set<string>([`${from.id}|false`]);
  let front: Step[] = [{ sheet: from, map: (point) => point, pinned: false }];
  while (front.length) {
    const next: Step[] = [];
    for (const step of front) {
      for (const sheet of pool) {
        if (sheet.id === step.sheet.id) continue;
        const pin = pinMap(step.sheet, sheet);
        // A page match only between floors: two plans of one floor sit side by side, not stacked (bughunt 17).
        const page = pin || sheet.buildingFloor === step.sheet.buildingFloor ? null : pageMap(step.sheet, sheet);
        const edge = pin ?? page;
        if (!edge) continue;
        const pinned = step.pinned || Boolean(pin);
        const key = `${sheet.id}|${pinned}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const map: Map = (point) => edge(step.map(point));
        if (sheet.id === to.id && pinned) return map;
        next.push({ sheet, map, pinned });
      }
    }
    front = next;
  }
  return null;
}
