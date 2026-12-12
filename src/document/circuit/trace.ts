import { conductorId, terminalId, type NetEdge, type Netlist } from "./netlist.ts";
import { nodeWords, pathWords } from "./words.ts";
import { pathTo, spread } from "./walk.ts";

/**
 * Click a wire, see its whole circuit. From one node the trace follows every
 * conductor, splice, pass-through, jumper and contact that is closed at rest,
 * and stops at loads (a coil) as the drawing would. It returns the wiring
 * diagram's segment nets to light up and the path in plain words.
 */

export interface Trace {
  readonly start: string;
  readonly nodes: ReadonlySet<string>;
  readonly edges: readonly NetEdge[];
  /** Segment nets of the wiring diagram (`Segment.net`) on the traced circuit. */
  readonly nets: ReadonlySet<string>;
  /** "Lock Power Supply + → L4 Red → splice → … → Magnetic Lock Lock +". */
  readonly words: string;
  /** Every terminal and home end the circuit reaches, in words. */
  readonly reaches: readonly string[];
}

/** The node a wiring-diagram segment net stands for, or null when the segment is not one wire (a cable's sheath). */
export function nodeForSegment(net: Netlist, segment: string): string | null {
  const splice = /^splice#(\d+)$/.exec(segment);
  if (splice) return net.nodes.has(`S:${splice[1]}`) ? `S:${splice[1]}` : null;
  const jumper = /^jumper#(\d+)$/.exec(segment);
  if (jumper) return net.edges.find((e) => e.net === segment)?.a ?? null;
  const spare = /^spare:([^.]+)\.(.+)$/.exec(segment);
  if (spare) return net.nodes.has(terminalId(spare[1]!, spare[2]!)) ? terminalId(spare[1]!, spare[2]!) : null;
  const wire = /^(.+)#(\d+)(~.*)?$/.exec(segment);
  if (wire) {
    const id = conductorId(wire[1]!, Number(wire[2]));
    if (wire[3] === "~low" && net.nodes.has(`${id}:low`)) return `${id}:low`;
    return net.nodes.has(id) ? id : null;
  }
  const cable = net.spec.cables.find((c) => c.id === segment);
  if (cable?.plugTo) return net.edges.find((e) => e.kind === "plug" && e.cable === cable.id)?.b ?? null;
  return null;
}

/** Segment nets an edge or a conductor node is drawn with. */
function netsOf(net: Netlist, nodes: ReadonlySet<string>, edges: readonly NetEdge[]): Set<string> {
  const out = new Set<string>();
  for (const e of edges) if (e.net) out.add(e.net);
  for (const id of nodes) {
    const n = net.nodes.get(id)!;
    if (n.cable !== undefined && n.conductor !== undefined) {
      const base = `${n.cable}#${n.conductor}`;
      out.add(base).add(`${base}~lead`).add(`${base}~low`);
    }
    if (n.kind === "terminal") out.add(`spare:${n.part}.${n.terminal}`);
  }
  return out;
}

export function traceFrom(net: Netlist, start: string): Trace {
  const seen = spread(net, start, new Set(), "power");
  const nodes = new Set(seen.keys());
  const edges = net.edges.filter((e) => nodes.has(e.a) && nodes.has(e.b) && e.kind !== "load" && (!e.contact || e.contact.closedAtRest));
  const ends = [...nodes].filter((id) => ["terminal", "home"].includes(net.nodes.get(id)!.kind));
  // Read from a home end when there is one (the supply or the panel), out to the farthest device terminal.
  // An alarm zone reads round its loop, from the panel's return screw out through the device and back to its HI screw.
  const zoneLo = ends.find((id) => {
    const n = net.nodes.get(id)!;
    return net.spec.parts.find((p) => p.id === n.part)?.terminals.find((t) => t.name === n.terminal)?.zone?.end === "lo";
  });
  const from = ends.find((id) => net.nodes.get(id)!.kind === "home") ?? zoneLo ?? ends[0] ?? start;
  const walk = spread(net, from, new Set(), "power");
  const far = ends.filter((id) => id !== from).sort((a, b) => pathTo(walk, from, b).length - pathTo(walk, from, a).length)[0];
  const words = far ? pathWords(net, from, pathTo(walk, from, far)) : nodeWords(net.nodes.get(from)!) || "Nothing else on this wire";
  return { start, nodes, edges, nets: netsOf(net, nodes, edges), words, reaches: ends.map((id) => nodeWords(net.nodes.get(id)!)) };
}

/** The segment nets a problem's path is drawn with, to light it up. */
export function netsOfPath(net: Netlist, start: string | undefined, edges: readonly NetEdge[]): Set<string> {
  const nodes = new Set<string>(start ? [start] : []);
  for (const e of edges) nodes.add(e.a).add(e.b);
  return netsOf(net, nodes, edges);
}
