import type { CircuitProblem } from "./check.ts";
import { terminalId, type Netlist } from "./netlist.ts";
import { partName } from "./plain.ts";
import { spread } from "./walk.ts";

/**
 * Lightning on a cellular booster (WilsonPro Enterprise 1300 guide GDE000151
 * p. 5): a surge protector "installed outside the building at point of entry
 * connected to a suitable ground and in line between the Outside Antennas and
 * the Signal Amplifier". Every coax path from an outdoor (donor) antenna to
 * the amplifier must pass a surge protector whose ground lug is wired to a
 * ground. Coax runs are plug edges; a part passes signal between its own jacks.
 */

export function surgeChecks(net: Netlist): CircuitProblem[] {
  const out: CircuitProblem[] = [];
  const spec = net.spec;
  const kind = (id: string | undefined) => spec.parts.find((p) => p.id === id)?.kind;
  const grounded = (part: string) => {
    const p = spec.parts.find((x) => x.id === part)!;
    return p.terminals.some((t) => {
      if (t.role !== "ground") return false;
      const id = terminalId(part, t.name);
      return [...spread(net, id, new Set(), "power").keys()].some((n) => n !== id && (net.nodes.get(n)?.kind === "home" || net.nodes.get(n)?.role === "ground"));
    });
  };
  for (const donor of spec.parts.filter((p) => p.kind === "donorAntenna")) {
    // Walk the coax from the antenna; a grounded surge protector stops the walk, an ungrounded one does not.
    const seen = new Set<string>([donor.id]);
    const queue = [donor.id];
    const loose: string[] = [];
    let reached = false;
    while (queue.length) {
      const part = queue.shift()!;
      for (const e of net.edges.filter((x) => x.kind === "plug")) {
        const a = net.nodes.get(e.a)?.part;
        const b = net.nodes.get(e.b)?.part;
        const next = a === part ? b : b === part ? a : undefined;
        if (!next || seen.has(next)) continue;
        seen.add(next);
        if (kind(next) === "amplifier") reached = true;
        else if (kind(next) === "surgeProtector" && grounded(next)) continue;
        else {
          if (kind(next) === "surgeProtector") loose.push(next);
          queue.push(next);
        }
      }
    }
    if (!reached) continue;
    const name = partName(spec, donor.id);
    const text = loose.length
      ? `Ungrounded surge protector: the ${partName(spec, loose[0])} on the ${name}'s coax has no ground wire, so a lightning strike reaches the amplifier. Run its ground lug to the building ground.`
      : `No surge protector: the ${name}'s coax reaches the amplifier with no grounded surge protector on it. Put one where the coax enters the building and ground it.`;
    out.push({ kind: "unprotected", key: `unprotected:${donor.id}`, text, steps: [], edges: [] });
  }
  return out;
}
