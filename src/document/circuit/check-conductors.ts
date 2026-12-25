import type { CircuitProblem } from "./check.ts";
import { conductorId, terminalId, type Netlist } from "./netlist.ts";
import { terminalPhrase } from "./plain.ts";
import { spread, type Moved } from "./walk.ts";

/**
 * Floating and open conductors. A conductor must land on a terminal or join
 * a splice; one that starts in the junction box must reach something at both
 * ends; and whatever it joins must reach a device terminal in some state.
 * A spare (cut and left in the box on purpose) is exempt.
 */

export function conductorChecks(net: Netlist, states: Moved[]): CircuitProblem[] {
  const out: CircuitProblem[] = [];
  const splices = (net.spec.boxSplices ?? []).flatMap((s) => s.ends);
  for (const c of net.spec.cables) {
    if (c.plugTo) continue;
    c.conductors.forEach((k, i) => {
      if (k.spare) return;
      const who = `${c.code} ${k.color}`;
      const id = conductorId(c.id, i);
      const ends = splices.filter((e) => e.cable === c.id && e.color === k.color);
      const problem = (kind: "floating" | "open", text: string) =>
        out.push({ kind, key: `${kind}:${c.id}#${i}`, start: id, edges: [], steps: [], text });
      if (k.to.length === 0 && ends.length === 0) {
        problem("floating", `Loose wire: ${who} ends nowhere. Land it on a terminal, splice it, or mark it spare.`);
        return;
      }
      const stop = ends.some((e) => e.part === "stop");
      const resume = ends.some((e) => e.part === "resume");
      if (stop && !resume && k.to.length > 0) {
        const to = k.to.map((r) => net.nodes.get(terminalId(r.part, r.terminal))).map((n, j) => (n ? terminalPhrase(net.spec, n) : k.to[j]!.terminal));
        problem("open", `Open wire: ${who} stops at a splice, so nothing feeds its run to ${to.join(" and ")}.`);
        return;
      }
      if (!c.home && !c.from && k.to.length + ends.length < 2) {
        const n = k.to[0] ? net.nodes.get(terminalId(k.to[0].part, k.to[0].terminal)) : undefined;
        problem("open", `Open wire: ${who} runs from ${n ? terminalPhrase(net.spec, n) : "a splice"} and stops in the junction box.`);
        return;
      }
      const reaches = states.some((moved) => [...spread(net, id, moved, "power").keys()].some((n) => net.nodes.get(n)?.kind === "terminal"));
      if (!reaches) problem("open", `Open wire: ${who} reaches no device.`);
    });
  }
  return out;
}
