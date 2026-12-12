import type { Netlist, NetNode, NodeRole } from "./netlist.ts";
import { pathTo, spread, switchStates, type Moved } from "./walk.ts";

/**
 * The far end of a home run is off the sheet (the panel, the lock power
 * supply). Unless the cable says what it is (`homeRoles`), it gives what the
 * conductor's own circuit takes: a conductor that reaches a lock's + at rest
 * is fed by a supply's +. A conductor that reaches + of one device and − of
 * another has no single answer, and that is reported as wrong polarity.
 */

const FEEDS: Partial<Record<NodeRole, NodeRole>> = { "power+": "source+", "power-": "source-", "power~": "source~", ground: "ground" };

export interface HomeConflict {
  readonly home: string;
  readonly plus: string;
  readonly minus: string;
  readonly moved: Moved;
}

function takes(net: Netlist, home: string, moved: Moved): Map<NodeRole, string> {
  const found = new Map<NodeRole, string>();
  for (const id of spread(net, home, moved, "power").keys()) {
    const n = net.nodes.get(id)!;
    const fed = n.kind === "terminal" && n.role ? FEEDS[n.role] : undefined;
    if (fed && !found.has(fed)) found.set(fed, id);
  }
  return found;
}

function pick(found: Map<NodeRole, string>): NodeRole | "both" | undefined {
  const plus = found.has("source+");
  const minus = found.has("source-");
  if (plus && minus) return "both";
  if (plus) return "source+";
  if (minus) return "source-";
  if (found.has("source~")) return "source~";
  if (found.has("ground")) return "ground";
  return undefined;
}

/** Fill each home end's role in place; returns the home runs that feed both + and −. */
export function deriveHomeRoles(net: Netlist): HomeConflict[] {
  const conflicts: HomeConflict[] = [];
  const homes = [...net.nodes.values()].filter((n): n is NetNode => n.kind === "home" && !n.role);
  const states = switchStates(net);
  for (const home of homes) {
    for (const moved of states) {
      const found = takes(net, home.id, moved);
      const role = pick(found);
      if (role === "both") {
        conflicts.push({ home: home.id, plus: found.get("source+")!, minus: found.get("source-")!, moved });
        break;
      }
      if (role) {
        home.role = role;
        break;
      }
    }
  }
  return conflicts;
}

export { pathTo };
