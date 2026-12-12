import { closetNameIn, closetPlanOf, type Backbone } from "../closets.ts";
import { isUnboughtCable, type CableType } from "../cable-types.ts";
import type { SetScheduleHost } from "./table.ts";

/**
 * A new fiber backbone, read the way EDC's Fiber Optic Calculator reads one (Linde Keasbey 7/31/25 and Trenton
 * McKnight 6/11/2026, the same sheet: rows 17 to 47 ask for the cable, its feet, the runs, the strands terminated,
 * the boxes, the test and the patch cords). The Bill of Materials buys from it and the labor estimate counts it.
 */

/** Every cable "fiber" names: the fiber codes N1 to N4 and any Cable Type that says fiber, OM or OS. */
export const FIBER_WORDS = /fiber|fibre|optic|\bOM\d|\bOS\d|single.?mode|multimode/i;

/**
 * The service loop left at each end of a fiber backbone once it is terminated: 10 ft (BICSI TDMM, 3 m of slack in the
 * telecommunications room; LSU Division 27 backbone spec 27 13 00, 3.1 A.2 and 3.2 A.7: "allow for a 10-foot-long service
 * loop after the cable has been terminated").
 */
export const FIBER_LOOP_FT = 10;
/**
 * The drop at each end, from the J-hooks or tray at the ceiling down into the rack: Plot's 10 ft ceiling
 * (speaker-rooms.ts CEILING_FT) to a rack on the closet's plywood, which starts 6 in up and stands 8 ft (draw-wall.ts):
 * about 5 ft. EDC's calculator counts it: "Calculated Length of Average Run (includes up and down)", row 26.
 */
export const FIBER_DROP_FT = 5;
/** Feet a fiber run adds past its route: a drop and a service loop at each end. Replaces the 10 ft slack of a copper run. */
export const FIBER_ENDS_FT = 2 * (FIBER_DROP_FT + FIBER_LOOP_FT);
/**
 * EDC's calculator takes the average run as 85% of the cable bought (row 26: ROUND((0.85*D21)/D25,0)), so the cable
 * bought is the run over 0.85. Both calculators buy it in 50 ft steps (Linde 350 ft for a 298 ft run, Trenton 350 ft for
 * two 149 ft runs); an owner's call in docs/research/rule-evidence-audit.md.
 */
export const FIBER_RUN_SHARE = 0.85;
export const FIBER_BUY_STEP_FT = 50;

/** The feet of fiber to buy for runs that total `runFeet`. */
export function fiberBuyFeet(runFeet: number): number {
  if (runFeet <= 0) return 0;
  // The calculator rounds the run to the foot, so a run half a foot over a step stays in it: 350 ft bought shows a
  // 298 ft run (0.85 x 350 = 297.5), and 298 ft buys 350 ft again.
  return Math.ceil((runFeet - 0.5) / FIBER_RUN_SHARE / FIBER_BUY_STEP_FT) * FIBER_BUY_STEP_FT;
}

export type FiberMode = "Multimode" | "Single Mode";

export type FiberBackbone = {
  readonly line: Backbone;
  readonly type: CableType;
  /** Cables of this type on the backbone. */
  readonly count: number;
  readonly strands: number;
  readonly mode: FiberMode;
  /** "IDF 2 to IDF 1 (N1)". */
  readonly where: string;
  readonly from: string;
  readonly to: string;
};

export function isFiberType(type: Pick<CableType, "application" | "description"> | undefined): boolean {
  return Boolean(type && FIBER_WORDS.test(`${type.application} ${type.description}`));
}

export function strandsOf(type: Pick<CableType, "description"> | undefined): number {
  return Number(/(\d+)\s*(?:strand|fiber|fibre)/i.exec(type?.description ?? "")?.[1] ?? 0);
}

export function modeOf(type: Pick<CableType, "application" | "description">): FiberMode {
  return /single.?mode|\bOS\d/i.test(`${type.application} ${type.description}`) ? "Single Mode" : "Multimode";
}

/** Each new fiber cable on a backbone EDC pulls: not the owner's, not by others, with a strand count. */
export function newFiberBackbones(host: Pick<SetScheduleHost, "cableTypes"> & object): FiberBackbone[] {
  const plan = closetPlanOf(host as never);
  const name = (id: string): string => {
    const found = plan.closets.find((one) => one.id === id);
    return found ? closetNameIn(found, plan.closets) : id;
  };
  const out: FiberBackbone[] = [];
  for (const line of plan.backbones) {
    if (line.existing) continue;
    for (const item of line.cables) {
      const type = host.cableTypes.find((one) => one.id === item.cableTypeId);
      const strands = strandsOf(type);
      if (!type || item.count <= 0 || isUnboughtCable(type) || !isFiberType(type) || strands <= 0) continue;
      const from = name(line.fromClosetId);
      const to = name(line.toClosetId);
      out.push({ line, type, count: item.count, strands, mode: modeOf(type), where: `${from} to ${to} (${type.code})`, from, to });
    }
  }
  return out;
}
