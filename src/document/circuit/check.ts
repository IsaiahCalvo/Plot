import type { TypicalSpec } from "../typical-gen/types.ts";
import { withCatalogRoles } from "./catalog.ts";
import { deriveHomeRoles } from "./homes.ts";
import { buildNetlist, type NetEdge, type Netlist, type NodeRole } from "./netlist.ts";
import { conductorChecks } from "./check-conductors.ts";
import { nodeWords, pathWords, stateWords } from "./words.ts";
import { pathTo, spread, switchStates, type Moved } from "./walk.ts";

/**
 * The circuit checker. Every contact is tried in each of its states (all at
 * rest, then each switch moved, and combinations for small circuits), and
 * each finding is one plain line with the path it follows:
 *
 * - short: a supply's + and − joined with nothing in between;
 * - unpowered: a device's power input that no state joins to a matching supply;
 * - floating / open: a conductor that ends nowhere or reaches no device
 *   (a spare cut in the box is meant to);
 * - polarity: a supply's + reaching a device's − (or − reaching +).
 */

export type ProblemKind = "short" | "unpowered" | "floating" | "open" | "polarity";

export interface CircuitProblem {
  readonly kind: ProblemKind;
  /** Stable key for `TypicalSpec.circuitExceptions`. */
  readonly key: string;
  /** One plain line, with the traced path. */
  readonly text: string;
  /** Where the path starts and the edges it follows, for the trace view. */
  readonly start?: string;
  readonly edges: readonly NetEdge[];
  /** Kept on purpose: the typical's own reason. */
  readonly excepted?: string;
}

export interface CircuitReport {
  readonly net: Netlist;
  readonly problems: CircuitProblem[];
}

const PLUS = new Set<NodeRole>(["source+"]);
const MINUS = new Set<NodeRole>(["source-", "ground"]);
const roleOf = (net: Netlist, id: string) => net.nodes.get(id)?.role;
const sources = (net: Netlist, set: Set<NodeRole>) => [...net.nodes.values()].filter((n) => n.role && set.has(n.role)).map((n) => n.id);

function shorts(net: Netlist, states: Moved[], out: Map<string, CircuitProblem>): void {
  for (const moved of states) {
    for (const plus of sources(net, PLUS)) {
      const seen = spread(net, plus, moved, "short");
      for (const id of seen.keys()) {
        if (!MINUS.has(roleOf(net, id)!)) continue;
        const key = `short:${plus}|${id}`;
        if (out.has(key)) continue;
        const edges = pathTo(seen, plus, id);
        out.set(key, { kind: "short", key, start: plus, edges, text: `Short. ${stateWords(net, moved)}${pathWords(net, plus, edges, moved)}.` });
      }
    }
  }
}

function polarity(net: Netlist, states: Moved[], out: Map<string, CircuitProblem>): void {
  const pairs: [Set<NodeRole>, Set<NodeRole>, NodeRole][] = [[PLUS, MINUS, "power-"], [MINUS, PLUS, "power+"]];
  for (const moved of states) {
    for (const [from, other, wrong] of pairs) {
      for (const src of sources(net, from)) {
        if (roleOf(net, src) === "ground") continue;
        const seen = spread(net, src, moved, "power");
        // A supply joined to its other side is a short, already reported; its polarity is moot.
        if ([...seen.keys()].some((id) => other.has(roleOf(net, id)!))) continue;
        for (const id of seen.keys()) {
          if (roleOf(net, id) !== wrong || net.nodes.get(id)!.kind !== "terminal") continue;
          const key = `polarity:${src}|${id}`;
          if (out.has(key)) continue;
          const edges = pathTo(seen, src, id);
          out.set(key, { kind: "polarity", key, start: src, edges, text: `Wrong polarity. ${stateWords(net, moved)}${pathWords(net, src, edges, moved)}.` });
        }
      }
    }
  }
}

const MATCH: Record<string, Set<NodeRole>> = {
  "power+": new Set(["source+", "source~"]),
  "power-": new Set(["source-", "source~"]),
  "power~": new Set(["source+", "source-", "source~"]),
};

function unpowered(net: Netlist, states: Moved[], out: Map<string, CircuitProblem>): void {
  for (const n of net.nodes.values()) {
    const want = n.kind === "terminal" && n.role ? MATCH[n.role] : undefined;
    if (!want) continue;
    const fed = states.some((moved) => [...spread(net, n.id, moved, "power").keys()].some((id) => want.has(roleOf(net, id)!)));
    if (fed) continue;
    const key = `unpowered:${n.id}`;
    const side = n.role === "power+" ? "+" : n.role === "power-" ? "−" : "";
    out.set(key, { kind: "unpowered", key, start: n.id, edges: [], text: `Unpowered. ${nodeWords(n)} has no path to a power supply${side ? ` ${side}` : ""} in any state.` });
  }
}

export function checkCircuit(spec: TypicalSpec): CircuitReport {
  const net = buildNetlist(withCatalogRoles(spec));
  const out = new Map<string, CircuitProblem>();
  for (const c of deriveHomeRoles(net)) {
    const seen = spread(net, c.plus, c.moved, "power");
    const edges = pathTo(seen, c.plus, c.minus);
    const key = `polarity:${c.home}`;
    const home = net.nodes.get(c.home)!;
    const wire = net.spec.cables.find((x) => x.id === home.cable);
    const who = `${wire?.code ?? ""} ${wire?.conductors[home.conductor ?? 0]?.color ?? ""}`.trim();
    out.set(key, { kind: "polarity", key, start: c.plus, edges, text: `Wrong polarity. ${stateWords(net, c.moved)}${who} from the ${nodeWords(home)} feeds a + and a −: ${pathWords(net, c.plus, edges, c.moved)}.` });
  }
  const states = switchStates(net);
  shorts(net, states, out);
  polarity(net, states, out);
  unpowered(net, states, out);
  for (const p of conductorChecks(net, states)) if (!out.has(p.key)) out.set(p.key, p);
  const why = new Map((spec.circuitExceptions ?? []).map((x) => [x.key, x.why]));
  const problems = [...out.values()].map((p) => (why.has(p.key) ? { ...p, excepted: why.get(p.key) } : p));
  return { net, problems };
}
