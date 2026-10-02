import type { CircuitProblem } from "./check.ts";
import { conductorId, terminalId, type Netlist } from "./netlist.ts";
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
        out.push({ kind, key: `${kind}:${c.id}#${i}`, start: id, edges: [], text });
      if (k.to.length === 0 && ends.length === 0) {
        problem("floating", `Floating conductor. ${who} ends nowhere: land it on a terminal, splice it, or mark it spare.`);
        return;
      }
      const stop = ends.some((e) => e.part === "stop");
      const resume = ends.some((e) => e.part === "resume");
      if (stop && !resume && k.to.length > 0) {
        problem("open", `Open conductor. ${who} stops at a splice, so its run to ${k.to.map((r) => net.nodes.get(terminalId(r.part, r.terminal))?.words ?? r.terminal).join(" and ")} starts nowhere.`);
        return;
      }
      if (!c.home && !c.from && k.to.length + ends.length < 2) {
        const at = k.to[0] ? net.nodes.get(terminalId(k.to[0].part, k.to[0].terminal))?.words : "a splice";
        problem("open", `Open conductor. ${who} runs from ${at} and stops in the box.`);
        return;
      }
      const reaches = states.some((moved) => [...spread(net, id, moved, "power").keys()].some((n) => net.nodes.get(n)?.kind === "terminal"));
      if (!reaches) problem("open", `Open conductor. ${who} reaches no device terminal.`);
    });
  }
  return out;
}
