import { closetPlanOf, closetNameIn, type Closet } from "../closets.ts";
import { backboneCableFeet } from "../set-schedules/route-estimate.ts";
import { newFiberBackbones } from "../set-schedules/fiber-backbone.ts";
import type { SetScheduleHost } from "../set-schedules/table.ts";

/**
 * A hint, never a change (KAL-612 fixes 96, blind test set 6 job 01 gap 5): every closet of one building runs its own new
 * fiber to the main closet, and chaining each closet to the nearest one toward the main closet runs much less fiber.
 *
 * Evidence: EDC's garage riser SE-201.00 (Battery Parking Garage, 14 IDFs, two a level from grade to the roof) chains its
 * IDFs by fiber, each to the one below, grade level's IDF ADD-2 to the MDF; the bid buys 500 LF of fiber for all 14. The
 * home runs Plot drew from each IDF to the MDF ran 8,690 ft. Owner's call (rule-evidence-audit.md): a chain is a choice
 * the designer makes, since a break then cuts off every closet past it, so Plot only says what it saves.
 */

/** Fewer closets than this gain little from a chain. */
const MIN_CLOSETS = 3;
/** The chain must save at least this share of the fiber to be worth saying. */
const MIN_SAVING = 0.25;

export type FiberChainHint = {
  /** The closets in chain order, the main closet first. */
  readonly order: readonly string[];
  readonly starFt: number;
  readonly chainFt: number;
  readonly hint: string;
};

/** The chain hint for the job's new fiber backbones, or null when they are not a star to the main closet or a chain saves little. */
export function fiberChainHint(host: SetScheduleHost, job = "<job>"): FiberChainHint | null {
  const plan = closetPlanOf(host as never);
  const main = plan.closets.find((one) => one.id === plan.mainId);
  if (!main) return null;
  const fiber = newFiberBackbones(host);
  const lines = [...new Map(fiber.map((one) => [one.line.id, one.line] as const)).values()];
  if (lines.length < MIN_CLOSETS || lines.some((line) => line.toClosetId !== main.id)) return null;
  const byId = new Map(plan.closets.map((one) => [one.id, one] as const));
  const closets = lines.map((line) => byId.get(line.fromClosetId)).filter((one): one is Closet => Boolean(one));
  if (closets.length !== lines.length || closets.some((one) => (one.building ?? "").trim().toLowerCase() !== (main.building ?? "").trim().toLowerCase())) return null;
  let starFt = 0;
  for (const line of lines) {
    const feet = backboneCableFeet(host, line, true);
    if (feet === null) return null;
    starFt += feet;
  }
  // Nearest next: from the main closet, link the closet nearest the chain's last one, then the one nearest that.
  const chain: Closet[] = [main];
  const left = [...closets];
  let chainFt = 0;
  while (left.length) {
    const tail = chain.at(-1)!;
    let best = -1;
    let bestFt = Number.POSITIVE_INFINITY;
    // Measured as the edited backbone will be: from the new closet to the one before it, drop and loop at each end.
    left.forEach((one, k) => {
      const feet = backboneCableFeet(host, { fromClosetId: one.id, toClosetId: tail.id }, true);
      if (feet !== null && feet < bestFt) [best, bestFt] = [k, feet];
    });
    if (best < 0) return null;
    chain.push(left.splice(best, 1)[0]!);
    chainFt += bestFt;
  }
  if (chainFt > starFt * (1 - MIN_SAVING)) return null;
  const name = (one: Closet): string => closetNameIn(one, plan.closets);
  const order = chain.map(name);
  const ft = (feet: number): string => `${Math.round(feet).toLocaleString("en-US")} ft`;
  const first = order[1]!;
  const second = order[2]!;
  const hint = `Each of the ${lines.length} closets runs its own fiber to ${order[0]}: ${ft(starFt)}. Chained, each closet to the next toward ${order[0]}, the fiber runs about ${ft(chainFt)}, but a break then cuts off every closet past it. To chain them in this order (${order.join(", ")}), point each backbone at the closet before it: plot riser backbone edit ${job} --from "${second}" --new-to "${first}", and so on.`;
  return { order, starFt, chainFt, hint };
}
