import { uvOnPlan } from "../document/plan-line-up.ts";
import { planScaleOf } from "../document/plan-furniture.ts";
import { drawingNumber, type Sheet } from "../document/sheet.ts";
import type { PlotAction, PlotDocument } from "../document/model.ts";
import { ArgsError, arg, bool, flag, parsePairArg } from "./args.ts";
import { findSheetRef } from "./refs.ts";
import { write, type Command } from "./command-types.ts";

/**
 * `sheet line-up`: pin how two floor plans of one building line up, a spot on each, when their pages do not stack (one
 * drawn at 1" = 30'-0", the next at 1" = 40'-0"). Backbones and runs between them then measure in real feet, each plan
 * at its own scale (KAL-612 fixes 102, blind test set 6 job 01 bug 1).
 */

const USAGE = "plot sheet line-up <job> <sheet> --at x,y --to <sheet> --to-at x,y | --off";

/** The spot on a plan as a page fraction; refuses a spot off the plan. */
function spotOn(sheet: Sheet, point: { x: number; y: number }, name: string) {
  const uv = uvOnPlan(sheet, { xIn: point.x, yIn: point.y });
  if (!uv) throw new ArgsError(`${drawingNumber(sheet.id)} has no floor plan. Place one with sheet plan first.`);
  if (uv.u < -0.05 || uv.u > 1.05 || uv.v < -0.05 || uv.v > 1.05) throw new ArgsError(`--${name} ${point.x},${point.y} is off the floor plan on ${drawingNumber(sheet.id)}. Pick a spot on the plan (sheet list gives its box).`);
  return uv;
}

function ready(sheet: Sheet): void {
  const number = drawingNumber(sheet.id);
  if (!sheet.viewport.underlay) throw new ArgsError(`${number} has no floor plan. Place one with sheet plan first.`);
  if (!planScaleOf(sheet)) throw new ArgsError(`${number} has no scale. Set it with sheet scale first: each plan measures at its own scale.`);
}

export const LINE_UP_COMMANDS: Command[] = [
  {
    name: "sheet line-up",
    usage: USAGE,
    summary:
      "Pin how two floor plans of one building line up when their pages do not stack (drawn at two scales, or cropped two ways): --at is a spot on this plan and --to-at the same spot of the building on the other plan (a column grid crossing, a stair corner), Viewport inches. Each plan keeps its own scale, so one spot is enough. Backbones between closets on the two plans, and runs that ride the riser between them, then measure across the floor in real feet, and so does every plan of another floor that already lines up with either one. Two plans of one floor (a building and its addition) can be pinned too. One pin a Sheet: a new one takes its place. --off takes it away. One undo step.",
    run: (ctx, args) => {
      if (bool(args, "off")) {
        if (["at", "to", "to-at"].some((name) => flag(args, name) !== undefined)) throw new ArgsError("--off goes alone: plot sheet line-up <job> <sheet> --off.");
        const result = write(ctx, args, (doc) => [{ type: "setSheetLineUp", sheetId: findSheetRef(doc, arg(args, 1, "the Sheet, like B03")).id, lineUp: null }], "Take off plan line-up");
        return { ...result, note: `${drawingNumber(arg(args, 1, ""))} no longer lines up by a pin. Plans of other floors still line up when their pages stack.` };
      }
      const at = parsePairArg(args, "at", "a spot on this plan, x,y");
      const toAt = parsePairArg(args, "to-at", "the same spot on the other plan, x,y");
      const toRef = flag(args, "to");
      if (!toRef) throw new ArgsError(`Name the other plan with --to, like --to B04. ${USAGE}`);
      let pair: { one: Sheet; other: Sheet } | null = null;
      const steps = (doc: PlotDocument): PlotAction[] => {
        const one = findSheetRef(doc, arg(args, 1, "the Sheet, like B03"));
        const other = findSheetRef(doc, toRef);
        if (one.id === other.id) throw new ArgsError("Pick another plan to line this one up with.");
        ready(one);
        ready(other);
        if ((one.building ?? "").trim().toLowerCase() !== (other.building ?? "").trim().toLowerCase()) throw new ArgsError(`${drawingNumber(one.id)} and ${drawingNumber(other.id)} show two buildings. Line up plans of one building.`);
        pair = { one, other };
        return [{ type: "setSheetLineUp", sheetId: one.id, lineUp: { sheetId: other.id, at: spotOn(one, at, "at"), to: spotOn(other, toAt, "to-at") } }];
      };
      const result = write(ctx, args, steps, "Line up plans");
      const done = pair as { one: Sheet; other: Sheet } | null;
      const a = done ? drawingNumber(done.one.id) : arg(args, 1, "");
      const b = done ? drawingNumber(done.other.id) : toRef;
      return { ...result, lineUp: { sheet: a, to: b }, note: `${a} and ${b} now line up at that spot, each at its own scale. Backbones and runs between them measure across the floor: check riser show and the Cable Schedule.` };
    },
  },
];
