import { ALTRONIX_LOCK, ALTRONIX_LOCK_24, ALTRONIX_MAXIMAL33D, LSP_FPO250 } from "./catalog.ts";
import { doorLoads, onLockSupply, supplyLimitMa } from "./budget.ts";
import type { Landing, PanelBuild, PlacedSupply } from "./build.ts";

/**
 * Plot's own lock supplies at 12 VDC, smallest first: the AL600ULACM (8 outputs, 6 A), the Maximal33D (16 outputs, 11 A at 12 VDC)
 * and the LifeSafety FPO250 with two M8s (16 outputs, 20 A at 12 VDC). Real sets hang each: EDC's ClickUp jobs the
 * AL600ULACM (Isaiah, 2026-10-02), Schneider's 550 Madison a Maximal33D on its 16-door panels, and Schneider's Galaxy one
 * FPO250 a box (catalog.ts; KAL-612 fixes 158).
 */
const LADDER = [ALTRONIX_LOCK, ALTRONIX_MAXIMAL33D, LSP_FPO250] as const;
/**
 * At 24 VDC (every lock set for 24 V, the Class 2 AL600ULACMCB): the Maximal33D, each AL600ULXB set to 24 VDC on its
 * Class 2 ACM8CB outputs (catalog.ts: "each 12 or 24 VDC"). Never the FPO250 there: its 20 A is at 12 VDC (250 W).
 */
const LADDER_24 = [ALTRONIX_LOCK_24, { ...ALTRONIX_MAXIMAL33D, voltageSetting: "SW1 OFF (24 VDC), both AL600ULXB" }] as const;

type IntercomLock = NonNullable<PanelBuild["intercomLocks"]>[number];

/** What one lock supply carries: each door's lock (and the AUX parts on it), and each intercom door's strike. */
function lockLoadMa(supply: PlacedSupply, landings: readonly Landing[], intercoms: readonly IntercomLock[]): number {
  const doors = landings.filter((l) => l.lockOutput?.supply === supply).flatMap((l) => doorLoads(l).filter(onLockSupply));
  const strikes = intercoms.filter((item) => item.supply === supply).flatMap((item) => doorLoads({ door: item.door, board: null, port: 0, lockOutput: { supply, output: item.output }, dryLock: true }).filter(onLockSupply));
  return [...doors, ...strikes].reduce((sum, load) => sum + load.mA, 0);
}

/**
 * Plot's lock supply pick, made to pass its own load check: a supply Plot picked that would carry more than 80 percent of
 * its rating (budget.ts SUPPLY_LOAD_SHARE) takes the next one up with at least as many outputs that carries the load.
 * Blind test set 10 job 03 round 4: once each QEL counted on the lock supply (fix 170), `panel supply --plot` picked the
 * Maximal33D at 9,800 of 11,000 mA (89 percent) and Issue refused it; the FPO250-M8 carries it at 49 percent. A supply he
 * picked by hand (`picked`) stays his, and the check still tells him. `at24`: every lock runs at 24 VDC (build.ts locksAt24). With none big enough, Plot's pick stays and the
 * check says so.
 */
export function fitLockSupplies(
  supplies: readonly PlacedSupply[],
  landings: readonly Landing[],
  intercoms: readonly IntercomLock[],
  picked: (supply: PlacedSupply) => boolean,
  at24 = false,
): { supplies: PlacedSupply[]; landings: Landing[]; intercoms: IntercomLock[] } {
  const swap = new Map<PlacedSupply, PlacedSupply>();
  for (const supply of supplies) {
    if (supply.role !== "lock" || supply.inKit || supply.plot || picked(supply)) continue;
    const ladder: readonly (typeof LADDER)[number][] = at24 || supply.product.model === ALTRONIX_LOCK_24.model ? LADDER_24 : LADDER;
    const at = ladder.findIndex((one) => one.model === supply.product.model);
    if (at < 0) continue;
    const load = lockLoadMa(supply, landings, intercoms);
    if (load <= supplyLimitMa(supply.product.amps * 1000)) continue;
    const next = ladder.slice(at + 1).find((one) => one.outputs >= supply.product.outputs && load <= supplyLimitMa(one.amps * 1000));
    if (!next) continue;
    // A supply in its own box keeps the box Plot drew when the bigger one is a board inside it (the FPO250 in its cabinet).
    const product = supply.outside ? { ...next, h: Math.max(next.h, supply.product.h), w: Math.max(next.w, supply.product.w), d: Math.max(next.d ?? 0, supply.product.d ?? 0) || undefined } : next;
    swap.set(supply, { ...supply, product });
  }
  if (swap.size === 0) return { supplies: [...supplies], landings: [...landings], intercoms: [...intercoms] };
  const to = (supply: PlacedSupply): PlacedSupply => swap.get(supply) ?? supply;
  return {
    supplies: supplies.map(to),
    landings: landings.map((l) => (l.lockOutput && swap.has(l.lockOutput.supply) ? { ...l, lockOutput: { ...l.lockOutput, supply: to(l.lockOutput.supply) } } : l)),
    intercoms: intercoms.map((item) => (swap.has(item.supply) ? { ...item, supply: to(item.supply) } : item)),
  };
}
