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
  /**
   * A second spot on this plan and the same spot on the other (KAL-612 fixes 106): two spots fix the scale and the turn
   * between the plans together, for plans drawn turned against each other. Battery Parking Garage draws its original
   * garage (SE-100, grid A to E across the page) turned against the addition (SE-108, grid 1 to 12 across): their key
   * maps and the original garage's corner on SE-110 show it. One spot alone maps the scale only, with no turn.
   */
  readonly at2?: ScaleUv;
  readonly to2?: ScaleUv;
  /** Degrees the other plan is drawn turned from this one, clockwise on the page, when one spot and the turn are known. */
  readonly turnDeg?: number;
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
  const record = value as { sheetId?: unknown; at?: unknown; to?: unknown; at2?: unknown; to2?: unknown; turnDeg?: unknown };
  const at = uvOf(record.at);
  const to = uvOf(record.to);
  if (typeof record.sheetId !== "string" || !record.sheetId || !at || !to) return {};
  // A second spot counts only as a pair; a turn only with one spot.
  const at2 = uvOf(record.at2);
  const to2 = uvOf(record.to2);
  const second = at2 && to2 ? { at2, to2 } : {};
  const turn = !at2 && finite(record.turnDeg) && record.turnDeg !== 0 ? { turnDeg: record.turnDeg } : {};
  return { lineUp: { sheetId: record.sheetId, at, to, ...second, ...turn } };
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

/** A turn and scale as one number pair: a point offset times it is the offset on the other plan (complex product). */
type Spin = { readonly re: number; readonly im: number };

const times = (p: Point, c: Spin): Point => ({ xIn: p.xIn * c.re - p.yIn * c.im, yIn: p.xIn * c.im + p.yIn * c.re });

/**
 * The pin a Sheet holds to another, as a spot on each plan and the turn and scale from the holder's plan to the other's.
 * One spot: the plans' own scales and the turn he gave (none by default). Two spots: the spots fix both. Viewport inches
 * run down the page, so a positive turn is clockwise. Null when the plans lack a scale, or the two spots sit on one point.
 */
function pinSpin(holder: Sheet, other: Sheet, pin: PlanLineUp): { a: Point; b: Point; c: Spin } | null {
  const scaleA = planScaleOf(holder);
  const scaleB = planScaleOf(other);
  const a = viewportOf(holder, pin.at);
  const b = viewportOf(other, pin.to);
  if (!scaleA || !scaleB || !a || !b) return null;
  if (pin.at2 && pin.to2) {
    const a2 = viewportOf(holder, pin.at2);
    const b2 = viewportOf(other, pin.to2);
    if (!a2 || !b2) return null;
    const da = { xIn: a2.xIn - a.xIn, yIn: a2.yIn - a.yIn };
    const db = { xIn: b2.xIn - b.xIn, yIn: b2.yIn - b.yIn };
    const size = da.xIn * da.xIn + da.yIn * da.yIn;
    if (size < 1e-9) return null;
    return { a, b, c: { re: (db.xIn * da.xIn + db.yIn * da.yIn) / size, im: (db.yIn * da.xIn - db.xIn * da.yIn) / size } };
  }
  const k = scaleB / scaleA;
  const turn = ((pin.turnDeg ?? 0) * Math.PI) / 180;
  return { a, b, c: { re: k * Math.cos(turn), im: k * Math.sin(turn) } };
}

/**
 * The map from a point on `one` to the same spot on `other` by the pin between them (either Sheet may hold it): the
 * offset from the pinned spot, in real inches at `one`'s scale, laid off from the pinned spot on `other` at its scale,
 * turned when the plans are drawn turned. Null when neither holds a pin to the other, or either plan has no scale.
 */
export function lineUpMap(one: Sheet, other: Sheet): Map | null {
  const own = one.lineUp?.sheetId === other.id ? one.lineUp : null;
  const theirs = !own && other.lineUp?.sheetId === one.id ? other.lineUp : null;
  if (own) {
    const spin = pinSpin(one, other, own);
    if (!spin) return null;
    const { a, b, c } = spin;
    return (point) => {
      const off = times({ xIn: point.xIn - a.xIn, yIn: point.yIn - a.yIn }, c);
      return { xIn: b.xIn + off.xIn, yIn: b.yIn + off.yIn };
    };
  }
  if (!theirs) return null;
  const spin = pinSpin(other, one, theirs);
  if (!spin) return null;
  // Held by the other Sheet: run its map backward.
  const { a, b, c } = spin;
  const size = c.re * c.re + c.im * c.im;
  const back = { re: c.re / size, im: -c.im / size };
  return (point) => {
    const off = times({ xIn: point.xIn - b.xIn, yIn: point.yIn - b.yIn }, back);
    return { xIn: a.xIn + off.xIn, yIn: a.yIn + off.yIn };
  };
}

const sameBuilding = (a: Sheet, b: Sheet): boolean => (a.building ?? "").trim().toLowerCase() === (b.building ?? "").trim().toLowerCase();

/**
 * The map from a point on `from` to the same spot on `to`, through the pins he set, and through plans of other floors
 * that already line up on their pages (`pageMap`, handed in by the caller): one pin from level 1 to level 2 lines level 1
 * up with every level above that stacks on level 2. Only a path with at least one pin counts, so jobs with no pin
 * measure as before. A path of pins alone wins over one through a page match. Null when no such path joins them, or
 * when the two plans are of other floors and line up on their own pages with no pin between them (the caller's page
 * match measures them).
 */
export function pinnedMap(sheets: readonly Sheet[], from: Sheet, to: Sheet, pageMap: (one: Sheet, other: Sheet) => Map | null): Map | null {
  if (from.id === to.id || !sameBuilding(from, to)) return null;
  if (!sheets.some((sheet) => sheet.lineUp)) return null;
  // Pins alone first: each is a spot he matched by eye, where a page match only guesses that two pages of one size
  // stack. St. Joseph High School (blind test set 7 job 04, T106A to T107E): lower floor B and main floor A share a
  // page size and scale but show two units of the school, so the path through that page match put a closet 380 ft off,
  // where his pins (main floor A to main floor C to lower floor A) measured right.
  const pins = pathOf(sheets, from, to, () => null);
  if (pins) return pins;
  // Two plans of other floors that line up on their own pages need no detour through somebody else's pin: the caller's
  // page match measures them, as in a job with no pin. A path that strings page matches through an unrelated pin only
  // stacks more guesses. Community School 35 (blind test set 7 job 02, round 2): the main first floor (page 2) stacks on
  // the basement (page 1, the MDF), but the path went page 2 to the community wing's basement (page 6), through his pin
  // to the wing's first floor and back to page 1, and its runs came out about 157 ft long.
  if (from.buildingFloor !== to.buildingFloor && pageMap(from, to)) return null;
  return pathOf(sheets, from, to, pageMap);
}

function pathOf(sheets: readonly Sheet[], from: Sheet, to: Sheet, pageMap: (one: Sheet, other: Sheet) => Map | null): Map | null {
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
        const pin = lineUpMap(step.sheet, sheet);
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
