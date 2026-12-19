import type { PlanLineUp } from "../document/plan-line-up.ts";
import { uvOnPlan } from "../document/plan-line-up.ts";
import { planScaleOf } from "../document/plan-furniture.ts";
import { drawingNumber, type Sheet } from "../document/sheet.ts";
import type { PlotAction, PlotDocument } from "../document/model.ts";
import { ArgsError, arg, bool, flag, type Args } from "./args.ts";
import { findSheetRef } from "./refs.ts";
import { write, type Command } from "./command-types.ts";
import { closetLandings, type ClosetLanding } from "./line-up-lands.ts";

/**
 * `sheet line-up`: pin how two floor plans of one building line up, a spot on each, when their pages do not stack (one
 * drawn at 1" = 30'-0", the next at 1" = 40'-0"). Backbones and runs between them then measure in real feet, each plan
 * at its own scale (KAL-612 fixes 102, blind test set 6 job 01 bug 1). A second spot, or --turn, lines up plans drawn
 * turned against each other, and the reply says where each closet lands on the other plan (KAL-612 fixes 106).
 */

const USAGE = "plot sheet line-up <job> <sheet> --at x,y --to <sheet> --to-at x,y [--at x,y --to-at x,y | --turn deg] | --off";

/** Two spots must be this far apart on each plan, real feet, to fix a turn. */
const MIN_SPREAD_FT = 10;

type Pair = { x: number; y: number };

function pairsOf(args: Args, name: string): Pair[] {
  return (args.flags.get(name) ?? []).map((value) => {
    const parts = value.split(/[,\s]+/).filter(Boolean).map(Number);
    if (value === "true" || parts.length !== 2 || parts.some((n) => !Number.isFinite(n))) throw new ArgsError(`--${name} takes two numbers, like 12.5,8`);
    return { x: parts[0]!, y: parts[1]! };
  });
}

/** The spot on a plan as a page fraction; refuses a spot off the plan. */
function spotOn(sheet: Sheet, point: Pair, name: string) {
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

/** Degrees in (-180, 180], one decimal. */
const tidyDeg = (deg: number): number => {
  const turned = ((((deg + 180) % 360) + 360) % 360) - 180;
  return Math.round((turned === -180 ? 180 : turned) * 10) / 10;
};

const turnWords = (deg: number): string => (deg === 0 ? "not turned" : `turned ${Math.abs(deg)}° ${deg > 0 ? "clockwise" : "counterclockwise"}`);

type Pinned = { one: Sheet; other: Sheet; lineUp: PlanLineUp; turnDeg?: number; warning?: string };

/** The second spot's checks: far enough apart to fix a turn, and how far the spots and the plans' scales agree. */
function secondSpot(one: Sheet, other: Sheet, at: Pair[], toAt: Pair[]): { turnDeg: number; warning?: string } {
  const feet = (pair: Pair[], sheet: Sheet) => Math.hypot(pair[1]!.x - pair[0]!.x, pair[1]!.y - pair[0]!.y) / planScaleOf(sheet)! / 12;
  const here = feet(at, one);
  const there = feet(toAt, other);
  for (const [sheet, ft] of [[one, here], [other, there]] as const) {
    if (ft < MIN_SPREAD_FT) throw new ArgsError(`The two spots on ${drawingNumber(sheet.id)} are ${Math.round(ft)} ft apart. Pick two spots at least ${MIN_SPREAD_FT} ft apart, so they fix the turn between the plans.`);
  }
  const turnDeg = tidyDeg(((Math.atan2(toAt[1]!.y - toAt[0]!.y, toAt[1]!.x - toAt[0]!.x) - Math.atan2(at[1]!.y - at[0]!.y, at[1]!.x - at[0]!.x)) * 180) / Math.PI);
  const off = Math.abs(there / here - 1);
  const warning = off > 0.1 ? `The two spots are ${Math.round(here)} ft apart on ${drawingNumber(one.id)} and ${Math.round(there)} ft apart on ${drawingNumber(other.id)}, at each plan's scale. Plot lines the plans up by the spots. Check that each spot is the same point of the building on both plans, or check each plan's scale with sheet scale.` : undefined;
  return { turnDeg, ...(warning ? { warning } : {}) };
}

function landingNote(lands: readonly ClosetLanding[]): string {
  if (lands.length === 0) return "";
  const far = lands.filter((one) => one.offPlan);
  return far.length ? ` ${far.map((one) => one.closet).join(", ")} ${far.length === 1 ? "lands" : "land"} off the other plan. That is right when that plan shows only part of the floor; if not, check the spots.` : " Check lands: where each closet falls on the other plan, and the closet nearest there.";
}

export const LINE_UP_COMMANDS: Command[] = [
  {
    name: "sheet line-up",
    usage: USAGE,
    summary:
      "Pin how two floor plans of one building line up when their pages do not stack (drawn at two scales, cropped two ways, or turned): --at is a spot on this plan and --to-at the same spot of the building on the other plan (a column grid crossing, a stair corner), Viewport inches. The spot must be one both plans show. Each plan keeps its own scale, so one spot is enough when the plans face the same way. When one plan is drawn turned, give --at and --to-at twice (two spots both plans show, at least 10 ft apart: they fix the turn and the scale), or one spot and --turn 90 (the other plan turned that many degrees clockwise). Backbones between closets on the two plans, and runs that ride the riser between them, then measure across the floor in real feet, and so does every plan of another floor that already lines up with either one. Two plans of one floor (a building and its addition) can be pinned too. The reply's lands gives where each closet on either plan falls on the other, and the closet nearest there, to check the pin. One pin a Sheet: a new one takes its place. --off takes it away. One undo step.",
    run: (ctx, args) => {
      if (bool(args, "off")) {
        if (["at", "to", "to-at", "turn"].some((name) => flag(args, name) !== undefined)) throw new ArgsError("--off goes alone: plot sheet line-up <job> <sheet> --off.");
        const result = write(ctx, args, (doc) => [{ type: "setSheetLineUp", sheetId: findSheetRef(doc, arg(args, 1, "the Sheet, like B03")).id, lineUp: null }], "Take off plan line-up");
        return { ...result, note: `${drawingNumber(arg(args, 1, ""))} no longer lines up by a pin. Plans of other floors still line up when their pages stack.` };
      }
      const at = pairsOf(args, "at");
      const toAt = pairsOf(args, "to-at");
      if (at.length === 0) throw new ArgsError("Give --at (a spot on this plan, x,y)");
      if (toAt.length === 0) throw new ArgsError("Give --to-at (the same spot on the other plan, x,y)");
      if (at.length !== toAt.length || at.length > 2) throw new ArgsError(`Give one --to-at for each --at: one spot, or two when one plan is drawn turned. ${USAGE}`);
      const turnText = flag(args, "turn");
      const turn = turnText === undefined ? undefined : Number(turnText.replace(/°$/, ""));
      if (turn !== undefined && !Number.isFinite(turn)) throw new ArgsError(`--turn takes degrees clockwise, like 90 or -12.5, not "${turnText}"`);
      if (turn !== undefined && at.length === 2) throw new ArgsError("Two spots set the turn themselves. Leave out --turn, or give one spot.");
      const toRef = flag(args, "to");
      if (!toRef) throw new ArgsError(`Name the other plan with --to, like --to B04. ${USAGE}`);
      let done: (Pinned & { lands: ClosetLanding[] }) | null = null;
      const steps = (doc: PlotDocument): PlotAction[] => {
        const one = findSheetRef(doc, arg(args, 1, "the Sheet, like B03"));
        const other = findSheetRef(doc, toRef);
        if (one.id === other.id) throw new ArgsError("Pick another plan to line this one up with.");
        ready(one);
        ready(other);
        if ((one.building ?? "").trim().toLowerCase() !== (other.building ?? "").trim().toLowerCase()) throw new ArgsError(`${drawingNumber(one.id)} and ${drawingNumber(other.id)} show two buildings. Line up plans of one building.`);
        const base = { sheetId: other.id, at: spotOn(one, at[0]!, "at"), to: spotOn(other, toAt[0]!, "to-at") };
        let pinned: Pinned;
        if (at.length === 2) {
          const check = secondSpot(one, other, at, toAt);
          pinned = { one, other, lineUp: { ...base, at2: spotOn(one, at[1]!, "at"), to2: spotOn(other, toAt[1]!, "to-at") }, ...check };
        } else {
          const turnDeg = turn === undefined ? 0 : tidyDeg(turn);
          pinned = { one, other, lineUp: turnDeg ? { ...base, turnDeg } : base, ...(turn === undefined ? {} : { turnDeg }) };
        }
        done = { ...pinned, lands: closetLandings(doc, { ...one, lineUp: pinned.lineUp }, other) };
        return [{ type: "setSheetLineUp", sheetId: one.id, lineUp: pinned.lineUp }];
      };
      const result = write(ctx, args, steps, "Line up plans");
      const pin = done as (Pinned & { lands: ClosetLanding[] }) | null;
      const a = pin ? drawingNumber(pin.one.id) : arg(args, 1, "");
      const b = pin ? drawingNumber(pin.other.id) : toRef;
      const lands = pin?.lands ?? [];
      const extra = { ...(lands.length ? { lands } : {}), ...(pin?.warning ? { warning: pin.warning } : {}) };
      if (at.length === 2 || turn !== undefined) {
        const turnDeg = pin?.turnDeg ?? 0;
        const how = at.length === 2 ? "at those two spots" : "at that spot";
        return { ...result, lineUp: { sheet: a, to: b, spots: at.length, turnDeg }, ...extra, note: `${a} and ${b} now line up ${how}, ${b} ${turnWords(turnDeg)} from ${a}. Backbones and runs between them measure across the floor: check riser show and the Cable Schedule.${landingNote(lands)}` };
      }
      return { ...result, lineUp: { sheet: a, to: b }, ...extra, note: `${a} and ${b} now line up at that spot, each at its own scale. Backbones and runs between them measure across the floor: check riser show and the Cable Schedule.${landingNote(lands)}` };
    },
  },
];
