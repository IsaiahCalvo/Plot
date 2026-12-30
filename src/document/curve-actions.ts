import { distanceToSegment, type Point } from "./geom.ts";
import type { FillStyle } from "./fill-style.ts";
import type { TanObj } from "./curve-tangent.ts";
import { ttr } from "./curve-tangent.ts";
import { ttt } from "./curve-ttt.ts";
import { drawCircleOn, type DrawStrokeInput } from "./draw.ts";
import { allCornersOnPolyline } from "./fillet-polyline-all.ts";
import { geomSegments, type Shape } from "./shapes.ts";
import type { Sheet } from "./sheet.ts";

/**
 * The curve tools' document actions: Fillet and Chamfer with the Polyline
 * option (every corner at once), and a Circle drawn tangent to Shapes he
 * clicks: two and a radius (AutoCAD's TTR), or three (TTT).
 */
export type TangentPick = { readonly shapeId: string; readonly at: Point };

export type CurveAction =
  | { readonly type: "filletPolyline"; readonly sheetId: string; readonly shapeId: string; readonly radiusIn: number }
  | { readonly type: "chamferPolyline"; readonly sheetId: string; readonly shapeId: string; readonly distanceIn: number }
  /** Two picks and a radius: TTR. Three picks and no radius: TTT. */
  | { readonly type: "drawTangentCircle"; readonly sheetId: string; readonly picks: readonly TangentPick[]; readonly radiusIn?: number; readonly stroke?: DrawStrokeInput; readonly fillStyle?: FillStyle; readonly border?: "cloud" };

export const CURVE_ACTION_TYPES = ["filletPolyline", "chamferPolyline", "drawTangentCircle"] as const;

export function isCurveAction(action: { readonly type: string }): action is CurveAction {
  return (CURVE_ACTION_TYPES as readonly string[]).includes(action.type);
}

/** What a circle can touch on this Shape near the click: a Line's line, a Polyline's nearest side, an Arc's circle. */
export function tangentTarget(shape: Shape, at: Point): TanObj | null {
  const geom = shape.geom;
  if (geom.kind === "circle" || geom.kind === "arc") return { kind: "circle", cx: geom.cx, cy: geom.cy, r: geom.r };
  if (geom.kind !== "line" && geom.kind !== "polyline" && geom.kind !== "rectangle") return null;
  let best: [Point, Point] | null = null;
  let bestDistance = Infinity;
  for (const seg of geomSegments(geom)) {
    const d = distanceToSegment(at, seg[0], seg[1]);
    if (d < bestDistance && Math.hypot(seg[1].xIn - seg[0].xIn, seg[1].yIn - seg[0].yIn) > 1e-9) {
      bestDistance = d;
      best = seg;
    }
  }
  return best ? { kind: "line", a: best[0], b: best[1] } : null;
}

const TOUCH_ASK = "A tangent Circle touches Lines, Polyline sides, Arcs and Circles";

function drawTangentCircleOn(sheet: Sheet, action: Extract<CurveAction, { type: "drawTangentCircle" }>): Sheet {
  const ttrMode = action.picks.length === 2;
  if (!ttrMode && action.picks.length !== 3) throw new Error("Pick two Annotations and type a radius, or pick three Annotations");
  const targets = action.picks.map((pick) => {
    const shape = sheet.shapes.find((candidate) => candidate.id === pick.shapeId);
    const target = shape ? tangentTarget(shape, pick.at) : null;
    if (!target) throw new Error(TOUCH_ASK);
    return [target, pick.at] as const;
  });
  let circle;
  if (ttrMode) {
    const r = action.radiusIn ?? NaN;
    if (!(r > 0) || !Number.isFinite(r)) throw new Error("Type a radius above 0");
    circle = ttr(targets[0]![0], targets[0]![1], targets[1]![0], targets[1]![1], r);
    if (!circle) throw new Error("No Circle of that radius touches both. Type another radius.");
  } else {
    circle = ttt([targets[0]!, targets[1]!, targets[2]!]);
    if (!circle) throw new Error("No Circle touches all three");
  }
  const center = { xIn: circle.cx, yIn: circle.cy };
  return drawCircleOn(sheet, { construction: "radius", points: [center, { xIn: circle.cx + circle.r, yIn: circle.cy }], stroke: action.stroke });
}

export function applyCurveAction(sheet: Sheet, action: CurveAction): Sheet {
  if (action.type === "filletPolyline") return allCornersOnPolyline(sheet, { shapeId: action.shapeId, tool: "fillet", size: action.radiusIn });
  if (action.type === "chamferPolyline") return allCornersOnPolyline(sheet, { shapeId: action.shapeId, tool: "chamfer", size: action.distanceIn });
  return drawTangentCircleOn(sheet, action);
}
