import type { CircuitProblem } from "./check.ts";
import { terminalId, type NetEdge, type Netlist } from "./netlist.ts";
import { partName } from "./plain.ts";
import { spread, type Moved } from "./walk.ts";

/**
 * End-of-line supervision (docs/spec/v2/circuit-tracing.md). A panel input
 * marked as a supervised loop (Terminal.zone: an intrusion zone, a bell
 * output) must read its end-of-line resistor at rest, through a resistor at
 * the far end of the run, never at the panel; and every device contact on the
 * loop must change that reading when it trips (open the loop or short it).
 * VISTA-21iP guide 800-25358V1A p. 8: "If the EOLR is not at the end of the
 * loop, the zone is not properly supervised."
 */

type Reading = { kind: "open" } | { kind: "short" } | { kind: "ohms"; ohms: number; edges: NetEdge[] };

/** What the panel reads across the loop: open, shorted, or the resistors joining its two sides. */
function read(net: Netlist, hi: string, lo: string, moved: Moved): Reading {
  const a = spread(net, hi, moved, "short");
  if (a.has(lo)) return { kind: "short" };
  const b = spread(net, lo, moved, "short");
  const bridges = net.edges.filter((e) => e.ohms && ((a.has(e.a) && b.has(e.b)) || (a.has(e.b) && b.has(e.a))));
  if (bridges.length) return { kind: "ohms", ohms: 1 / bridges.reduce((sum, e) => sum + 1 / e.ohms!, 0), edges: bridges };
  // Resistors in series (two devices each with a resistor): add up the ones on the path.
  const p = spread(net, hi, moved, "power");
  if (!p.has(lo)) {
    // A resistor across two terminals (a load edge) does not pass "power"; walk it here.
    const loads = net.edges.filter((e) => e.kind === "load" && e.ohms);
    for (const e of loads) if ((a.has(e.a) && b.has(e.b)) || (a.has(e.b) && b.has(e.a))) return { kind: "ohms", ohms: e.ohms!, edges: [e] };
    return { kind: "open" };
  }
  let at = lo;
  const edges: NetEdge[] = [];
  while (at !== hi) {
    const e = p.get(at)!;
    if (e.ohms) edges.push(e);
    at = e.a === at ? e.b : e.a;
  }
  return { kind: "ohms", ohms: edges.reduce((s, e) => s + e.ohms!, 0), edges };
}

const near = (r: Reading, ohms: number) => r.kind === "ohms" && Math.abs(r.ohms - ohms) <= ohms * 0.05;
const fmt = (n: number) => `${Math.round(n)} Ω`;

export function supervisionChecks(net: Netlist, states: Moved[]): CircuitProblem[] {
  const out: CircuitProblem[] = [];
  const spec = net.spec;
  for (const p of spec.parts) {
    const loops = new Map<string, { hi?: string; lo?: string; eol: number }>();
    for (const t of p.terminals) {
      if (!t.zone) continue;
      const z = loops.get(t.zone.loop) ?? { eol: t.zone.eolOhms };
      z[t.zone.end] = t.name;
      loops.set(t.zone.loop, z);
    }
    for (const [loop, z] of loops) {
      if (!z.hi || !z.lo) continue;
      const hi = terminalId(p.id, z.hi);
      const lo = terminalId(p.id, z.lo);
      // A loop with nothing landed on it is a spare input, not a fault.
      if ((net.adjacent.get(hi) ?? []).length === 0 && (net.adjacent.get(lo) ?? []).length === 0) continue;
      const key = (k: string) => `${k}:${p.id}:${loop}`;
      const add = (k: string, text: string, edges: NetEdge[] = []) => out.push({ kind: "supervision", key: key(k), text, steps: [], edges, start: hi });
      const rest = read(net, hi, lo, new Set());
      const name = loop.toLowerCase().startsWith("zone") ? loop.replace(/^zone/i, "zone") : `the ${loop.toLowerCase()} output`;
      if (rest.kind === "open") {
        add("zone-open", `Open loop: ${name} is open at rest, so the panel shows a fault. Close it through each device and a ${fmt(z.eol)} end-of-line resistor.`);
        continue;
      }
      if (rest.kind === "short") {
        add("zone-no-eol", `No end-of-line resistor: ${name} closes with no resistor, so a short on its wires reads as normal. Put a ${fmt(z.eol)} resistor at the last device.`);
        continue;
      }
      if (!near(rest, z.eol)) {
        add("zone-value", `Wrong resistor: ${name} reads ${fmt(rest.ohms)} at rest. The panel needs ${fmt(z.eol)} at the last device.`, rest.edges);
        continue;
      }
      // At the panel: the resistor's ends are the panel's own screws, so the run past it is not watched.
      const atPanel = rest.edges.some((e) => [e.a, e.b].every((n) => !net.nodes.get(n)?.part || net.nodes.get(n)?.part === p.id));
      if (atPanel) {
        add("zone-at-panel", `Resistor at the panel: ${name}'s ${fmt(z.eol)} resistor sits at the panel, so a cut wire still reads as normal. Move it to the last device.`, rest.edges);
        continue;
      }
      // Each switch on the loop must change the reading when it moves.
      const onLoop = new Set<string>();
      for (const id of spread(net, hi, new Set(), "power").keys()) for (const e of net.adjacent.get(id) ?? []) if (e.contact) onLoop.add(e.contact.switch);
      for (const sw of net.switches.filter((s) => onLoop.has(s.id))) {
        if (!states.some((m) => m.size === 1 && m.has(sw.id))) continue;
        if (near(read(net, hi, lo, new Set([sw.id])), z.eol)) {
          add(`zone-blind-${sw.id}`, `Not supervised: when the ${partName(spec, sw.part)} ${sw.action}, ${name} still reads normal, so the panel never sees it. Wire its alarm contact in series with the loop.`);
        }
      }
    }
  }
  return out;
}
