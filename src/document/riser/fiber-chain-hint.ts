import { closetPlanOf, closetNameIn, type Closet } from "../closets.ts";
import { backboneCableFeet, typedBackboneFeet } from "../set-schedules/route-estimate.ts";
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
  /** The closets in the order the chain takes them in, the main closet first. */
  readonly order: readonly string[];
  /** Each closet's link: its backbone points at the closet nearest it already on the chain. */
  /** `typed`: the leg is a length he typed on a backbone between the two closets, not one Plot measured. */
  readonly links: readonly { readonly from: string; readonly to: string; readonly feet: number; readonly typed?: true }[];
  readonly starFt: number;
  readonly chainFt: number;
  readonly hint: string;
};

/**
 * The cheapest links that join every closet to the main closet: each step adds the closet nearest any closet already on
 * the chain (KAL-612 fixes 100, job 01 bug 1). EDC's SE-201.00 runs two columns of IDFs, each IDF to the one below it, so a
 * closet links to the one under it, not to the last one taken. Legs Plot measured first; then a length he typed on a
 * backbone between the two closets (KAL-612 fixes 102: a home run he typed to the main closet is a home run, so it no
 * longer beats the closet one floor down once the plans line up); last a leg between floors whose plans do not line up,
 * which is a guess (the rise alone).
 */
function cheapestLinks(host: SetScheduleHost, main: Closet, closets: readonly Closet[]): { chain: Closet[]; links: { from: Closet; to: Closet; feet: number; typed: boolean }[] } | null {
  const chain: Closet[] = [main];
  const links: { from: Closet; to: Closet; feet: number; typed: boolean }[] = [];
  const left = [...closets];
  while (left.length) {
    let pick: { k: number; to: Closet; feet: number; typed: boolean } | null = null;
    for (const known of ["measured", true, false] as const) {
      left.forEach((one, k) => {
        for (const on of chain) {
          // Measured as the edited backbone will be: from the new closet to the one on the chain, drop and loop at each end.
          const feet = backboneCableFeet(host, { fromClosetId: one.id, toClosetId: on.id }, true, known);
          const typed = known !== "measured" && typedBackboneFeet(host, one, on) !== null;
          if (feet !== null && (!pick || feet < pick.feet)) pick = { k, to: on, feet, typed };
        }
      });
      if (pick) break;
    }
    if (!pick) return null;
    const { k, to, feet, typed } = pick as { k: number; to: Closet; feet: number; typed: boolean };
    const from = left.splice(k, 1)[0]!;
    chain.push(from);
    links.push({ from, to, feet, typed });
  }
  return { chain, links };
}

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
  const built = cheapestLinks(host, main, closets);
  if (!built) return null;
  const chainFt = built.links.reduce((sum, link) => sum + link.feet, 0);
  if (chainFt > starFt * (1 - MIN_SAVING)) return null;
  const name = (one: Closet): string => closetNameIn(one, plan.closets);
  const order = built.chain.map(name);
  const links = built.links.map((link) => ({ from: name(link.from), to: name(link.to), feet: link.feet, ...(link.typed ? { typed: true as const } : {}) }));
  const ft = (feet: number): string => `${Math.round(feet).toLocaleString("en-US")} ft`;
  // A job name with a space must be quoted for the command to paste.
  const jobWord = job === "<job>" || !/\s/.test(job) ? job : `"${job}"`;
  const step = links[1] ?? links[0]!;
  const pairs = links.map((link) => `${link.from} to ${link.to}${link.typed ? " (your typed length)" : ""}`).join(", ");
  const typedLinks = links.filter((link) => link.typed);
  // A typed leg is his number, not one Plot measured: say so, and how to let Plot measure it (KAL-612 fixes 102).
  const typedWords = typedLinks.length === 0 ? "" : ` ${typedLinks.length === 1 ? `The link ${typedLinks[0]!.from} to ${typedLinks[0]!.to} uses the length you typed` : `${typedLinks.length} links use lengths you typed`}, since Plot can't measure a closer link there. If their floor plans don't line up on the page and both show one spot (a column or a stair corner), pin them together there and Plot measures each floor: plot sheet line-up ${jobWord} <sheet> --at x,y --to <sheet> --to-at x,y.`;
  const hint = `Each of the ${lines.length} closets runs its own fiber to ${order[0]}: ${ft(starFt)}. Chained, each closet to the nearest closet toward ${order[0]}, the fiber runs about ${ft(chainFt)}, but a break then cuts off every closet past it. To chain them (${pairs}), point each backbone at the closet it links to: plot riser backbone edit ${jobWord} --from "${step.from}" --new-to "${step.to}", and so on.${typedWords}`;
  return { order, links, starFt, chainFt, hint };
}
