import type { Device } from "../device.ts";
import type { Sheet } from "../sheet.ts";
import { busRouteWalk, spotInches, spotTreeWalk, type Point } from "./bus-route.ts";
import type { JobDoor } from "./doors.ts";

/**
 * Wireless lock hubs split over controllers by where they hang, not by tag (blind test 5 job 02 round 7, item 1). EDC
 * groups each closet's hubs into short chains along the corridor, four to a controller: South River ES design p.1, MDF
 * B206 "AC12 (1) GWE-13 -> 12 -> 11 -> 10" and "AC12 (3) GWE-14 -> 1 -> 2", IDF near 212 "AC12 (5) GWE-15 -> 7 -> 8 -> 9";
 * p.2, IDF near 106 "AC12 (9) GWE-16 -> 24 -> 23 -> 22". East Rockaway HS-MS p.1 note 2: "one linear bus per closet".
 *
 * The hubs go in the order the bus would walk them: along the drawn route (`busRouteOrder`), else along a tree through
 * their spots (`spotTreeOrder`). That order is cut into runs of at most `size` (a chain runs panel to first hub, then hub
 * to hub), the cuts taking the least cable with every chain in reach.
 */

export type HubGroups<T> = { readonly groups: readonly (readonly T[])[]; readonly chains: readonly number[] };

const spotOf = (device: Device, sheetId: string): Point | null => (device.placement.kind === "placed" && device.placement.sheetId === sheetId ? { x: device.placement.xIn, y: device.placement.yIn } : null);

/** A chain this long or shorter is in reach: five of EDC's average 100 ft hub runs (gateway-closet-hint.ts). */
export const CHAIN_REACH_FT = 500;

/**
 * `count` groups (at least enough for `size` each) of the hubs, by place. `leg` turns a leg's Sheet inches into what a
 * chain adds up (feet as the Cable Schedule estimates them); it defaults to the inches. With `limit` (in `leg`'s units),
 * the cuts take the least cable in all with every chain inside it, as EDC keeps each corridor's hubs on one controller
 * while the bus stays in reach; with no such cut, or no `limit`, the longest chain is made as short as it can be, then
 * the least cable within that. Null when the panel is not on a plan or no hub is on its Sheet.
 */
export function hubGroupsByPlace(panel: Device, doors: readonly JobDoor[], sheets: readonly Sheet[], size: number, count?: number, leg: (inches: number) => number = (inches) => inches, limit?: number): HubGroups<JobDoor> | null {
  if (panel.placement.kind !== "placed" || doors.length === 0 || size < 1) return null;
  const sheetId = panel.placement.sheetId;
  const sheet = sheets.find((one) => one.id === sheetId);
  const root = spotOf(panel, sheetId)!;
  const placed = doors.flatMap((door) => { const at = spotOf(door.lead, sheetId); return at ? [{ item: door, at }] : []; });
  if (placed.length === 0) return null;
  const spots = new Map<string, Point>([["#panel", root], ...placed.map((one) => [one.item.id, one.at] as const)]);
  const inches = spotInches(sheet, spots);
  // The walk that finishes the near branch first, and the one that takes the far branch first: a hub on the corridor
  // before a fork groups with the hubs past it on the far side too (South River ES round 8: GW-2-06 with the west wing).
  const tries = [false, true].flatMap((deep) => {
    const walk = busRouteWalk(panel, doors, sheets, deep) ?? spotTreeWalk(root, placed, deep);
    const cut = cutWalk(walk, placed.map((one) => one.item), inches, size, count, leg, limit);
    return cut ? [{ ...cut, deep }] : [];
  });
  // In reach first, then one side a chain, then the least cable; the near-branch-first walk on a tie, as before.
  const total = (one: (typeof tries)[number]) => Math.round(one.chains.reduce((sum, ft) => sum + ft, 0) * 1000);
  const rank = (one: (typeof tries)[number]) => [one.inReach ? 0 : 1, one.sided ? 0 : 1, total(one), one.deep ? 1 : 0];
  const best = tries.sort((a, b) => { const [x, y] = [rank(a), rank(b)]; return x.reduce((d, v, i) => d || v - y[i]!, 0); })[0];
  if (!best) return null;
  const { groups, chains } = { groups: best.groups.map((group) => [...group]), chains: [...best.chains] };
  const off = doors.filter((door) => !placed.some((one) => one.item === door));
  // Hubs on another plan cannot be placed by distance: they ride with the last group that has room, else their own.
  for (const door of off) {
    const room = groups.find((group) => group.length < size);
    if (room) room.push(door);
    else { groups.push([door]); chains.push(0); }
  }
  return { groups, chains };
}

type Cut = { readonly groups: readonly (readonly JobDoor[])[]; readonly chains: readonly number[]; readonly inReach: boolean; readonly sided: boolean };

/**
 * The walk's hubs cut into contiguous runs of at most `size`, `count` runs at least: in reach (`limit`) and one side of
 * the head a chain when it can be, then the least cable; with nothing in reach, the longest chain as short as it can be.
 */
function cutWalk(walk: { readonly order: readonly JobDoor[]; readonly branch: ReadonlyMap<JobDoor, number> }, placed: readonly JobDoor[], inches: (a: string, b: string) => number, size: number, count: number | undefined, leg: (inches: number) => number, limit: number | undefined): Cut | null {
  const order = [...walk.order.filter((door) => placed.includes(door)), ...placed.filter((door) => !walk.order.includes(door))];
  const n = order.length;
  const k = Math.min(n, Math.max(count ?? 0, Math.ceil(n / size)));
  // A chain with hubs on two sides of the head runs back past it (bus-route.ts busRouteWalk): no such chain while a cut
  // without one exists (blind test 5 job 02 round 8: GW-2-09, 10, 11 east of the MDF and GW-2-06 west on one AC12).
  const side = order.map((door) => walk.branch.get(door) ?? -1);
  const oneSide = (from: number, to: number): boolean => new Set(side.slice(from, to).filter((arm) => arm >= 0)).size <= 1;
  const memo = new Map<string, number>();
  const chainOf = (from: number, to: number): number => {
    const key = `${from}|${to}`;
    if (memo.has(key)) return memo.get(key)!;
    let total = leg(inches("#panel", order[from]!.id));
    for (let i = from + 1; i < to; i += 1) total += leg(inches(order[i - 1]!.id, order[i]!.id));
    memo.set(key, total);
    return total;
  };
  /** Contiguous cuts into k groups of at most `size`, by `score` folded with `join`; cut[g][i] where the last group starts. */
  const solve = (join: (sofar: number, chain: number) => number, cap = Number.POSITIVE_INFINITY, sided = false) => {
    const best = Array.from({ length: k + 1 }, () => new Array<number>(n + 1).fill(Number.POSITIVE_INFINITY));
    const cut = Array.from({ length: k + 1 }, () => new Array<number>(n + 1).fill(-1));
    best[0]![0] = 0;
    for (let g = 1; g <= k; g += 1) {
      for (let i = 1; i <= n; i += 1) {
        for (let j = Math.max(0, i - size); j < i; j += 1) {
          const chain = chainOf(j, i);
          if (!Number.isFinite(best[g - 1]![j]!) || chain > cap + 1e-9 || (sided && !oneSide(j, i))) continue;
          const score = join(best[g - 1]![j]!, chain);
          if (score < best[g]![i]! - 1e-9) { best[g]![i] = score; cut[g]![i] = j; }
        }
      }
    }
    return Number.isFinite(best[k]![n]!) ? { score: best[k]![n]!, cut } : null;
  };
  const sum = (sofar: number, chain: number) => sofar + chain;
  const shortest = (sided: boolean) => {
    const longest = solve(Math.max, Number.POSITIVE_INFINITY, sided);
    return longest ? solve(sum, longest.score, sided) : null;
  };
  const sidedInReach = limit !== undefined ? solve(sum, limit, true) : null;
  const inReach = sidedInReach ?? (limit !== undefined ? solve(sum, limit) : null);
  const cuts = inReach ?? shortest(false);
  if (!cuts) return null;
  const groups: JobDoor[][] = [];
  const chains: number[] = [];
  for (let g = k, i = n; g > 0; g -= 1) {
    const j = cuts.cut[g]![i]!;
    groups.unshift(order.slice(j, i));
    chains.unshift(chainOf(j, i));
    i = j;
  }
  let at = 0;
  const sided = groups.every((group) => { const ok = oneSide(at, at + group.length); at += group.length; return ok; });
  return { groups, chains, inReach: inReach !== null && (limit === undefined || chains.every((ft) => ft <= limit + 1e-9)), sided };
}

/**
 * Which panel takes which group: each group goes to the panel already holding most of its hubs, so the fewest hubs move.
 * `now` maps each panel tag to the hub names it holds, in the order to prefer on a tie.
 */
export function panelsForGroups(groups: readonly (readonly string[])[], now: ReadonlyMap<string, readonly string[]>): string[] {
  const free = new Set(now.keys());
  const pairs = groups.flatMap((group, g) => [...now].map(([panel, hubs]) => ({ g, panel, kept: group.filter((name) => hubs.includes(name)).length })));
  const order = [...now.keys()];
  pairs.sort((a, b) => b.kept - a.kept || a.g - b.g || order.indexOf(a.panel) - order.indexOf(b.panel));
  const out = new Array<string>(groups.length).fill("");
  for (const pair of pairs) {
    if (out[pair.g] || !free.has(pair.panel)) continue;
    out[pair.g] = pair.panel;
    free.delete(pair.panel);
  }
  return out;
}

/** "GW-1-01", "GW-1-01 and GW-1-02", "GW-1-01, GW-1-02 and GW-1-03". */
export function namesListed(items: readonly string[]): string {
  return items.length > 1 ? `${items.slice(0, -1).join(", ")} and ${items.at(-1)}` : (items[0] ?? "");
}
