import { lineUpMap, uvOnPlan } from "../document/plan-line-up.ts";
import { planScaleOf } from "../document/plan-furniture.ts";
import type { Point } from "../document/geom.ts";
import { closetSpotsOf, closetsOf, closetTagPoint, type Closet } from "../document/links/types.ts";
import { drawingNumber, type Sheet } from "../document/sheet.ts";
import type { PlotDocument } from "../document/model.ts";
import { closetName } from "./refs.ts";

/**
 * Where each closet on one of two lined-up plans lands on the other, so a designer can check a pin without rendering
 * the pages and working out Viewport inches by hand (KAL-612 fixes 106, blind test set 6 job 01, round 5 limit 2).
 */
export type ClosetLanding = {
  readonly closet: string;
  /** The plan the closet's tag is on, and the tag's spot there (Viewport inches). */
  readonly on: string;
  readonly at: string;
  /** The other plan, and where the same spot of the building falls on it. */
  readonly to: string;
  readonly lands: string;
  /** True when that spot falls off the other plan's page. */
  readonly offPlan?: true;
  /** The closet on the other plan nearest where it lands, and how far off, real feet at that plan's scale. */
  readonly nearest?: string;
  readonly feetOff?: number;
};

const xy = (point: Point): string => `${point.xIn.toFixed(3)},${point.yIn.toFixed(3)}`;

type Tag = { readonly closet: Closet; readonly at: Point };

/** The closets' own tags on a Sheet (a riser tag marks a closet of another floor, not where it stands). */
function tagsOn(document: PlotDocument, sheet: Sheet): Tag[] {
  return closetsOf(document as never).flatMap((closet) =>
    closetSpotsOf(closet)
      .filter((spot) => spot.sheetId === sheet.id && !spot.riser)
      .flatMap((spot) => {
        const at = closetTagPoint(sheet.shapes.find((shape) => shape.id === spot.shapeId));
        return at ? [{ closet, at }] : [];
      }),
  );
}

function landingsFrom(document: PlotDocument, from: Sheet, to: Sheet): ClosetLanding[] {
  const map = lineUpMap(from, to);
  const scale = planScaleOf(to);
  if (!map || !scale) return [];
  const there = tagsOn(document, to);
  return tagsOn(document, from).map(({ closet, at }) => {
    const lands = map(at);
    const uv = uvOnPlan(to, lands);
    const off = !uv || uv.u < 0 || uv.u > 1 || uv.v < 0 || uv.v > 1;
    // Its own tag there, when it has one, is the best check of all.
    const near = there
      .map((one) => ({ one, inches: Math.hypot(one.at.xIn - lands.xIn, one.at.yIn - lands.yIn) }))
      .sort((p, q) => p.inches - q.inches)[0];
    return {
      closet: closetName(closet),
      on: drawingNumber(from.id),
      at: xy(at),
      to: drawingNumber(to.id),
      lands: xy(lands),
      ...(off ? { offPlan: true as const } : {}),
      ...(near ? { nearest: closetName(near.one.closet), feetOff: Math.round(near.inches / scale / 12) } : {}),
    };
  });
}

/** Every closet tag on either plan, landed on the other through the pin between them. */
export function closetLandings(document: PlotDocument, one: Sheet, other: Sheet): ClosetLanding[] {
  return [...landingsFrom(document, one, other), ...landingsFrom(document, other, one)];
}
