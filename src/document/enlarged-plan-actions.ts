import type { Sheet } from "./sheet.ts";
import {
  clampFrame,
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
    }
  | { readonly op: "frame"; readonly id: string; readonly xIn: number; readonly yIn: number; readonly widthIn?: number; readonly heightIn?: number }
  | { readonly op: "scale"; readonly id: string; readonly paperInPerWorldIn: number }
  | { readonly op: "rename"; readonly id: string; readonly title: string; readonly closetId?: string | null }
  | { readonly op: "delete"; readonly id: string };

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

export function addEnlargedPlan(sheet: Sheet, input: Extract<EnlargedPlanOp, { op: "add" }>): Sheet {
  const crop = input.crop;
  if (!(crop.widthIn > 0.05 && crop.heightIn > 0.05)) throw new EnlargedPlanError("Drag a box around the closet first");
  const paperInPerWorldIn = input.paperInPerWorldIn ?? fittingScale(sheet, crop);
  const k = enlargeFactor(sheet, { paperInPerWorldIn });
  const b = enlargedBounds(sheet);
  const widthIn = Math.max(ENLARGED_MIN_IN, crop.widthIn * k);
  const heightIn = Math.max(ENLARGED_MIN_IN, crop.heightIn * k);
  // A new frame goes to the top right of the Viewport, away from the title block's edge.
  const frame = clampFrame(sheet, { xIn: b.x + b.w - widthIn - 0.35, yIn: b.y + 0.35, widthIn, heightIn });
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
  if (!plans.some((plan) => plan.id === id)) throw new EnlargedPlanError("That enlarged plan is not on this Sheet");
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
      return withPlan(sheet, action.id, (plan) => ({ ...plan, paperInPerWorldIn: scale }));
    }
    case "rename":
      return withPlan(sheet, action.id, (plan) => {
        const { closetId: _old, ...rest } = plan;
        const closetId = action.closetId === undefined ? plan.closetId : action.closetId;
        return { ...rest, title: action.title.trim(), ...(closetId ? { closetId } : {}) };
      });
    case "delete":
      return withPlan(sheet, action.id, () => null);
  }
}
