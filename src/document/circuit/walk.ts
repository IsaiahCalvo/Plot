import type { NetEdge, Netlist } from "./netlist.ts";

/**
 * Following the netlist in one state of its switches. `moved` holds the
 * switches that are operated (a button pressed, a relay tripped); every other
 * contact sits at rest. A short follows only what has no resistance; a trace
 * and the power checks also pass a series end-of-line resistor.
 */

export type Moved = ReadonlySet<string>;
export type Reach = "short" | "power";

export function conducts(e: NetEdge, moved: Moved, reach: Reach): boolean {
  if (e.kind === "load") return false;
  if (e.kind === "resistor") return reach === "power";
  if (e.contact) return moved.has(e.contact.switch) ? !e.contact.closedAtRest : e.contact.closedAtRest;
  return true;
}

/** Breadth-first from `start`: every node reached, with the edge it was reached by. */
export function spread(net: Netlist, start: string, moved: Moved, reach: Reach): Map<string, NetEdge | null> {
  const seen = new Map<string, NetEdge | null>([[start, null]]);
  const queue = [start];
  while (queue.length) {
    const at = queue.shift()!;
    for (const e of net.adjacent.get(at) ?? []) {
      if (!conducts(e, moved, reach)) continue;
      const next = e.a === at ? e.b : e.a;
      if (seen.has(next)) continue;
      seen.set(next, e);
      queue.push(next);
    }
  }
  return seen;
}

/** The edges from `start` to `end` in a spread from `start`, in walking order. */
export function pathTo(seen: Map<string, NetEdge | null>, start: string, end: string): NetEdge[] {
  const out: NetEdge[] = [];
  let at = end;
  while (at !== start) {
    const e = seen.get(at);
    if (!e) return [];
    out.unshift(e);
    at = e.a === at ? e.b : e.a;
  }
  return out;
}

/**
 * The states to check: everything at rest, each switch moved on its own, and
 * every combination when there are few switches (six or fewer: 64 states);
 * otherwise every pair.
 */
export function switchStates(net: Netlist): Moved[] {
  const ids = net.switches.map((s) => s.id);
  if (ids.length <= 6) {
    const out: Moved[] = [];
    for (let mask = 0; mask < 1 << ids.length; mask++) out.push(new Set(ids.filter((_, i) => mask & (1 << i))));
    return out.sort((a, b) => a.size - b.size);
  }
  const out: Moved[] = [new Set()];
  for (const a of ids) out.push(new Set([a]));
  for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) out.push(new Set([ids[i]!, ids[j]!]));
  return out;
}
