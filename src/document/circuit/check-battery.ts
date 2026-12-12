import type { CircuitProblem } from "./check.ts";
import type { Netlist, NetNode } from "./netlist.ts";
import { homePhrase, partName, pathSteps, terminalName, terminalPhrase, whenWords } from "./plain.ts";
import { spread, pathTo, type Moved } from "./walk.ts";

/**
 * A supply's BAT terminals (roles battery+ and battery-). The supply charges a
 * standby battery on them and runs the load from it when mains power fails.
 * They are never a feed for a device, and never "No power" when left spare.
 *
 * - short: a part's own BAT + and BAT − joined;
 * - polarity: BAT + landed on a battery's − (or − on +);
 * - battery: a BAT terminal wired to a device or a supply output, or only one
 *   of the pair landed on the battery.
 */

const BATTERY = new Set(["battery+", "battery-"]);
const POWER = new Set(["power+", "power-", "power~", "source+", "source-", "source~", "ground"]);

const phrase = (net: Netlist, n: NetNode) => (n.kind === "home" ? homePhrase(net.spec, n) : terminalPhrase(net.spec, n));
const when = (net: Netlist, moved: Moved) => (moved.size ? ` ${whenWords(net, moved)}` : "");

function wrongEnds(net: Netlist, states: Moved[], out: Map<string, CircuitProblem>): void {
  const ends = [...net.nodes.values()].filter((n) => n.kind === "terminal" && n.role && BATTERY.has(n.role));
  for (const n of ends) {
    const other = n.role === "battery+" ? "battery-" : "battery+";
    for (const moved of states) {
      const seen = spread(net, n.id, moved, "short");
      for (const id of seen.keys()) {
        const m = net.nodes.get(id)!;
        if (id === n.id || !m.role) continue;
        const edges = pathTo(seen, n.id, id);
        const add = (kind: CircuitProblem["kind"], key: string, text: string) => {
          if (!out.has(key)) out.set(key, { kind, key, text, start: n.id, edges, steps: pathSteps(net, n.id, edges) });
        };
        if (m.role === other && m.part === n.part && n.role === "battery+") {
          const both = `the ${partName(net.spec, n.part)}'s ${terminalName(net.spec, n.part, n.terminal)} and ${terminalName(net.spec, m.part, m.terminal)}`;
          add("short", `battery-short:${n.id}|${id}`, moved.size ? `Short: ${both} connect${when(net, moved)}.` : `Short: ${both} are connected all the time.`);
        } else if (m.role === other && m.part !== n.part) {
          const key = `battery-polarity:${[n.id, id].sort().join("|")}`;
          add("polarity", key, `Wrong polarity: ${phrase(net, n)} lands on ${phrase(net, m)}${when(net, moved)}. Land + on + and − on −.`);
        } else if (POWER.has(m.role)) {
          add("battery", `battery:${n.id}|${id}`, `Battery wiring: ${phrase(net, n)} runs to ${phrase(net, m)}${when(net, moved)}. Battery terminals only charge a standby battery. Land a battery on them, or leave them spare.`);
        }
      }
    }
  }
}

/** Both of a pair go to the same battery, or neither does. */
function halfPairs(net: Netlist, out: Map<string, CircuitProblem>): void {
  const rest: Moved = new Set();
  const parts = [...net.spec.parts].sort((a, b) => Number(a.kind === "battery") - Number(b.kind === "battery"));
  for (const p of parts) {
    const plus = p.terminals.find((t) => t.role === "battery+");
    const minus = p.terminals.find((t) => t.role === "battery-");
    if (!plus || !minus) continue;
    const mate = (name: string, role: string) => {
      const node = [...net.nodes.values()].find((n) => n.kind === "terminal" && n.part === p.id && n.terminal === name)!;
      const hit = [...spread(net, node.id, rest, "short").keys()].map((id) => net.nodes.get(id)!).find((m) => m.part !== p.id && m.role === role);
      return { node, hit };
    };
    const a = mate(plus.name, "battery+");
    const b = mate(minus.name, "battery-");
    if (!!a.hit === !!b.hit) continue;
    const [done, missing, role] = a.hit ? [a, b, "−"] : [b, a, "+"];
    const key = `battery-half:${[p.id, done.hit!.part].sort().join("|")}`;
    if (out.has(key)) continue;
    const text = `Battery wiring: ${phrase(net, missing.node)} is not connected to the ${partName(net.spec, done.hit!.part)}'s ${role}. Land both, or leave both spare.`;
    out.set(key, { kind: "battery", key, text, start: missing.node.id, edges: [], steps: [] });
  }
}

export function batteryChecks(net: Netlist, states: Moved[]): CircuitProblem[] {
  const out = new Map<string, CircuitProblem>();
  wrongEnds(net, states, out);
  halfPairs(net, out);
  return [...out.values()];
}
