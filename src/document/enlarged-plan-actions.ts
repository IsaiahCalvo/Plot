import type { Sheet } from "./sheet.ts";
import { boundsOf, cleanShape, isBoxShape, shapeProblem, toUv } from "./view-shape.ts";
import { paperToPlan, viewportOfPlan } from "./viewports.ts";
import {
  clampFrame,
  cleanViewOpacity,
  ENLARGED_DEFAULT_SCALE,
  ENLARGED_MIN_IN,
  EnlargedPlanError,
  enlargeFactor,
  enlargedBounds,
  enlargedScaleChoices,
  planScaleOf,
  type EnlargedPlan,
  type PlanRect,
} from "./enlarged-plans.ts";

/** The largest share of the Viewport a new frame takes, so the plan still shows. */
const MAX_SHARE = 0.45;

/** Every change to an enlarged plan is one undo step. */
export type EnlargedPlanOp =
  | {
      readonly op: "add";
      /** The new plan's id, so the command that made it can pick it. Fresh when missing. */
      readonly id?: string;
      readonly title: string;
      readonly closetId?: string;
      /** The box he dragged on the floor plan, Viewport inches. */
      readonly crop: PlanRect;
      /** A scale to use instead of the default 1/2" = 1'-0". */
      readonly paperInPerWorldIn?: number;
      /** The frame's top left, paper inches: the clear spot the desk found. Missing: the model picks one (view-spot.ts). */
      readonly at?: { readonly xIn: number; readonly yIn: number };
    }
  | { readonly op: "frame"; readonly id: string; readonly xIn: number; readonly yIn: number; readonly widthIn?: number; readonly heightIn?: number }
  | { readonly op: "scale"; readonly id: string; readonly paperInPerWorldIn: number }
  | { readonly op: "rename"; readonly id: string; readonly title: string; readonly closetId?: string | null }
  | { readonly op: "delete"; readonly id: string }
  /** Slide what the view shows: the plan point at its middle, Viewport inches. */
  | { readonly op: "center"; readonly id: string; readonly centerXIn: number; readonly centerYIn: number }
  /** Turn the content inside the frame, degrees clockwise. */
  | { readonly op: "rotate"; readonly id: string; readonly rotationDeg: number }
  | { readonly op: "lock"; readonly id: string; readonly locked: boolean }
  /** The layers this view hides (VP Freeze). */
  | { readonly op: "layers"; readonly id: string; readonly hiddenLayerIds: readonly string[] }
  /**
   * How shown each Layer is in this view only (Rayon's view overrides), the whole set: a Layer left out
   * shows at its own opacity. An empty set takes every override off.
   */
  | { readonly op: "opacity"; readonly id: string; readonly layerOpacity: Readonly<Record<string, number>> }
  /** Take off everything this view changes about its Layers: every Layer shown, at its own opacity. One undo step. */
  | { readonly op: "clearOverrides"; readonly id: string }
  /**
   * The frame's shape, point by point in paper inches (VPCLIP); null goes
   * back to the rectangle. The frame's box becomes the shape's bounds and the
   * plan holds still on the paper.
   */
  | { readonly op: "shape"; readonly id: string; readonly points: readonly { readonly xIn: number; readonly yIn: number }[] | null }
  /** The view's callout on the main plan: a box, a cloud, or none. */
  | { readonly op: "callout"; readonly id: string; readonly callout: "box" | "cloud" | null };

export type EnlargedPlanAction = { readonly type: "enlargedPlan"; readonly sheetId: string } & EnlargedPlanOp;

export const ENLARGED_PLAN_ACTION_LABELS: Readonly<Record<EnlargedPlanAction["type"], string>> = {
  enlargedPlan: "Change enlarged plan",
};

export function isEnlargedPlanAction(action: { readonly type: string }): action is EnlargedPlanAction {
  return action.type === "enlargedPlan";
}

/**
 * The scale a new enlarged plan takes: 1/2" = 1'-0", or the largest smaller
 * standard scale whose frame still fits beside the plan. Never the floor
 * plan's own scale or smaller: that would not be enlarged.
 */
export function fittingScale(sheet: Sheet, crop: PlanRect, wanted = ENLARGED_DEFAULT_SCALE): number {
  const base = planScaleOf(sheet);
  if (!base) return wanted;
  const b = enlargedBounds(sheet);
  const fits = (scale: number): boolean => crop.widthIn * (scale / base) <= b.w * MAX_SHARE && crop.heightIn * (scale / base) <= b.h * MAX_SHARE;
  const choices = enlargedScaleChoices(sheet).filter((choice) => choice.paperInPerWorldIn <= wanted * 1.0001).reverse();
  return choices.find((choice) => fits(choice.paperInPerWorldIn))?.paperInPerWorldIn ?? choices.at(-1)?.paperInPerWorldIn ?? wanted;
}

/**
 * The scales a new view may take, largest first: the fitting scale, then each
 * smaller standard one still larger than the floor plan's own. The first whose
 * frame finds clear paper wins (enlarged-plan-command.ts).
 */
export function viewScalesToTry(sheet: Sheet, crop: PlanRect): number[] {
  const first = fittingScale(sheet, crop);
  const base = planScaleOf(sheet) ?? 0;
  const smaller = enlargedScaleChoices(sheet)
    .map((choice) => choice.paperInPerWorldIn)
    .filter((scale) => scale < first * 0.9999 && scale > base * 1.0001)
    .sort((a, b) => b - a);
  return [first, ...smaller];
}

/** A new view's scale and frame size for the box he dragged. */
export function newViewSize(sheet: Sheet, crop: PlanRect, scale?: number): { paperInPerWorldIn: number; widthIn: number; heightIn: number } {
  const paperInPerWorldIn = scale ?? fittingScale(sheet, crop);
  const k = enlargeFactor(sheet, { paperInPerWorldIn });
  return { paperInPerWorldIn, widthIn: Math.max(ENLARGED_MIN_IN, crop.widthIn * k), heightIn: Math.max(ENLARGED_MIN_IN, crop.heightIn * k) };
}

export function addEnlargedPlan(sheet: Sheet, input: Extract<EnlargedPlanOp, { op: "add" }>): Sheet {
  const crop = input.crop;
  if (!(crop.widthIn > 0.05 && crop.heightIn > 0.05)) throw new EnlargedPlanError("Drag a box around the closet first");
  const { paperInPerWorldIn, widthIn, heightIn } = newViewSize(sheet, crop, input.paperInPerWorldIn);
  const b = enlargedBounds(sheet);
  // The clear spot found for it (view-spot.ts); with none given, the top right of the Viewport.
  const at = input.at && Number.isFinite(input.at.xIn) && Number.isFinite(input.at.yIn) ? input.at : { xIn: b.x + b.w - widthIn - 0.35, yIn: b.y + 0.35 };
  const frame = clampFrame(sheet, { ...at, widthIn, heightIn });
  const plan: EnlargedPlan = {
    id: input.id ?? crypto.randomUUID(),
    title: input.title.trim(),
    ...(input.closetId ? { closetId: input.closetId } : {}),
    centerXIn: crop.xIn + crop.widthIn / 2,
    centerYIn: crop.yIn + crop.heightIn / 2,
    ...frame,
    paperInPerWorldIn,
  };
  return { ...sheet, enlargedPlans: [...(sheet.enlargedPlans ?? []), plan] };
}

function withPlan(sheet: Sheet, id: string, change: (plan: EnlargedPlan) => EnlargedPlan | null): Sheet {
  const plans = sheet.enlargedPlans ?? [];
  if (!plans.some((plan) => plan.id === id)) throw new EnlargedPlanError("That enlarged plan is not on this Page");
  const next = plans.flatMap((plan) => {
    if (plan.id !== id) return [plan];
    const changed = change(plan);
    return changed ? [changed] : [];
  });
  if (next.length > 0) return { ...sheet, enlargedPlans: next };
  // The last one gone: drop the field, so the Sheet saves as it did before.
  const { enlargedPlans: _gone, ...rest } = sheet;
  return rest;
}

/** A locked view keeps its scale and what it shows; say how to change that. */
function unlocked(plan: EnlargedPlan, what: "scale" | "view"): EnlargedPlan {
  if (plan.locked) throw new EnlargedPlanError(`${plan.title.trim() || "This view"} is locked. Unlock it to change its ${what === "scale" ? "scale" : "view"}.`);
  return plan;
}

/**
 * A new outline for the view. The box becomes the shape's bounds; the plan
 * point drawn at the new box's middle becomes the view's middle, so what the
 * view shows holds still on the paper while its edge changes.
 */
function shapePlan(sheet: Sheet, plan: EnlargedPlan, points: readonly { xIn: number; yIn: number }[] | null): EnlargedPlan {
  const { clip: _old, ...rest } = plan;
  if (points === null) return rest;
  if (!Array.isArray(points)) throw new EnlargedPlanError("Give the shape's points");
  const clean = cleanShape(points);
  const problem = shapeProblem(clean);
  if (problem) throw new EnlargedPlanError(problem);
  const box = boundsOf(clean);
  const vp = viewportOfPlan(sheet, plan, 2);
  const mid = paperToPlan(vp, { xIn: box.xIn + box.widthIn / 2, yIn: box.yIn + box.heightIn / 2 });
  const frame = clampFrame(sheet, box);
  return {
    ...rest,
    ...frame,
    centerXIn: mid.xIn,
    centerYIn: mid.yIn,
    ...(isBoxShape(clean) ? {} : { clip: toUv(clean, box) }),
  };
}

export function applyEnlargedPlanAction(sheet: Sheet, action: EnlargedPlanOp): Sheet {
  switch (action.op) {
    case "add":
      return addEnlargedPlan(sheet, action);
    case "frame":
      return withPlan(sheet, action.id, (plan) => ({
        ...plan,
        ...clampFrame(sheet, { xIn: action.xIn, yIn: action.yIn, widthIn: action.widthIn ?? plan.widthIn, heightIn: action.heightIn ?? plan.heightIn }),
      }));
    case "scale": {
      const scale = action.paperInPerWorldIn;
      if (!(typeof scale === "number" && Number.isFinite(scale) && scale > 0)) throw new EnlargedPlanError("Pick a scale from the list");
      return withPlan(sheet, action.id, (plan) => ({ ...unlocked(plan, "scale"), paperInPerWorldIn: scale }));
    }
    case "center": {
      const x = action.centerXIn;
      const y = action.centerYIn;
      if (!Number.isFinite(x) || !Number.isFinite(y)) throw new EnlargedPlanError("The middle of the view needs two numbers");
      return withPlan(sheet, action.id, (plan) => ({ ...unlocked(plan, "view"), centerXIn: x, centerYIn: y }));
    }
    case "rotate": {
      if (!Number.isFinite(action.rotationDeg)) throw new EnlargedPlanError("The turn needs a number of degrees");
      const deg = ((action.rotationDeg % 360) + 360) % 360;
      return withPlan(sheet, action.id, (plan) => {
        const { rotationDeg: _old, ...rest } = unlocked(plan, "view");
        return deg === 0 ? rest : { ...rest, rotationDeg: deg };
      });
    }
    case "lock":
      return withPlan(sheet, action.id, (plan) => {
        const { locked: _old, ...rest } = plan;
        return action.locked ? { ...rest, locked: true } : rest;
      });
    case "layers": {
      const ids = [...new Set(action.hiddenLayerIds.filter((id) => typeof id === "string" && id.length > 0))];
      return withPlan(sheet, action.id, (plan) => {
        const { hiddenLayerIds: _old, ...rest } = plan;
        return ids.length ? { ...rest, hiddenLayerIds: ids } : rest;
      });
    }
    case "opacity": {
      const clean = cleanViewOpacity(action.layerOpacity);
      return withPlan(sheet, action.id, (plan) => {
        const { layerOpacity: _old, ...rest } = plan;
        return Object.keys(clean).length ? { ...rest, layerOpacity: clean } : rest;
      });
    }
    case "clearOverrides":
      return withPlan(sheet, action.id, (plan) => {
        const { layerOpacity: _fades, hiddenLayerIds: _hidden, ...rest } = plan;
        return rest;
      });
    case "rename":
      return withPlan(sheet, action.id, (plan) => {
        const { closetId: _old, ...rest } = plan;
        const closetId = action.closetId === undefined ? plan.closetId : action.closetId;
        return { ...rest, title: action.title.trim(), ...(closetId ? { closetId } : {}) };
      });
    case "delete":
      return withPlan(sheet, action.id, () => null);
    case "shape":
      return withPlan(sheet, action.id, (plan) => shapePlan(sheet, plan, action.points));
    case "callout": {
      const style = action.callout;
      if (style !== null && style !== "box" && style !== "cloud") throw new EnlargedPlanError("A callout is a box, a cloud, or none");
      return withPlan(sheet, action.id, (plan) => {
        const { callout: _old, ...rest } = plan;
        return style ? { ...rest, callout: style } : rest;
      });
    }
  }
}
