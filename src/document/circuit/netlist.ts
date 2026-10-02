import type { CableSpec, Conductor, PartSpec, TerminalRole, TypicalSpec } from "../typical-gen/types.ts";
import { addContacts } from "./contacts.ts";
import { homeName, terminalWords } from "./words.ts";

/**
 * A Typical's wiring as a graph Plot can follow end to end. Nodes are device
 * terminals, the far ends of home runs, conductors, splices and the pins of
 * pass-through parts (a power transfer hinge). Edges are what joins them:
 * a conductor, a splice, the hinge, a device's own contact, coil or jumper.
 * Pure: a spec in, a netlist out (docs/spec/v2/circuit-tracing.md).
 */

export type NodeKind = "terminal" | "home" | "wire" | "splice" | "via" | "jack";

/** A home end's role: a terminal role, or a supply that feeds either way round. */
export type NodeRole = TerminalRole | "source~";

export interface NetNode {
  readonly id: string;
  readonly kind: NodeKind;
  /** Plain words for a path step; empty for a conductor's own middle. */
  readonly words: string;
  readonly part?: string;
  readonly terminal?: string;
  readonly cable?: string;
  readonly conductor?: number;
  role?: NodeRole;
}

/**
 * conductor, splice, via, jumper, clip, factory, plug and a closed contact join two
 * points with no resistance between them. resistor: an end-of-line resistor
 * in series. load: a coil or a resistor across two terminals; it carries
 * current but never shorts a supply. factory: wiring the maker puts inside
 * a part (PartSpec.factoryWiring).
 */
export type EdgeKind = "conductor" | "splice" | "via" | "contact" | "jumper" | "clip" | "factory" | "resistor" | "load" | "plug";

export interface NetEdge {
  readonly id: number;
  readonly a: string;
  readonly b: string;
  readonly kind: EdgeKind;
  readonly words: string;
  /** The wiring diagram's segment net this edge is drawn as (wiring.ts `Segment.net`). */
  readonly net?: string;
  readonly cable?: string;
  readonly conductor?: number;
  /** A contact: which switch moves it, and whether it is closed at rest. */
  readonly contact?: { readonly switch: string; readonly closedAtRest: boolean };
  /** A resistor's value (series end-of-line, or across two terminals). */
  readonly ohms?: number;
}

/** One thing that moves contacts together: a button's plunger, a relay, a door switch. */
export interface Switch {
  readonly id: string;
  readonly part: string;
  /** "Pneumatic Push Button", "Request-to-Exit Motion Detector Relay 2". */
  readonly words: string;
  /** "is pressed", "trips". */
  readonly action: string;
}

export interface Netlist {
  readonly spec: TypicalSpec;
  readonly nodes: Map<string, NetNode>;
  readonly edges: NetEdge[];
  readonly adjacent: Map<string, NetEdge[]>;
  readonly switches: Switch[];
}

export const terminalId = (part: string, terminal: string) => `T:${part}:${terminal}`;
export const conductorId = (cable: string, index: number) => `W:${cable}#${index}`;

export class NetBuilder {
  readonly nodes = new Map<string, NetNode>();
  readonly edges: NetEdge[] = [];
  readonly switches: Switch[] = [];
  readonly spec: TypicalSpec;
  constructor(spec: TypicalSpec) {
    this.spec = spec;
  }
  node(n: NetNode): string {
    if (!this.nodes.has(n.id)) this.nodes.set(n.id, n);
    return n.id;
  }
  edge(e: Omit<NetEdge, "id">): void {
    this.edges.push({ ...e, id: this.edges.length });
  }
  part(id: string): PartSpec | undefined {
    return this.spec.parts.find((p) => p.id === id);
  }
  /** A terminal's node; a terminal the part no longer has still gets one, so the trace shows the dangling wire. */
  terminal(part: string, terminal: string): string {
    const p = this.part(part);
    const t = p?.terminals.find((x) => x.name === terminal);
    return this.node({ id: terminalId(part, terminal), kind: "terminal", words: terminalWords(p, t, terminal), part, terminal, role: t?.role });
  }
}

/** Where splices cut a conductor: the run from home stops at one splice and the run to the device resumes at another. */
function splitAt(spec: TypicalSpec, cable: string, color: string): { stop: boolean; resume: boolean } {
  const ends = (spec.boxSplices ?? []).flatMap((s) => s.ends).filter((e) => e.cable === cable && e.color === color);
  return { stop: ends.some((e) => e.part === "stop"), resume: ends.some((e) => e.part === "resume") };
}

function addConductor(b: NetBuilder, c: CableSpec, k: Conductor, i: number): void {
  const words = `${c.code} ${k.color}`.trim(); // an in-cabinet wire has no code: "Red", not " Red"
  const net = `${c.id}#${i}`;
  const base = { cable: c.id, conductor: i };
  const top = b.node({ id: conductorId(c.id, i), kind: "wire", words: "", ...base });
  if (c.home && !c.plugTo) {
    const role = c.homeRoles?.[k.color];
    const at = c.homeTerminals?.[k.color];
    const home = b.node({ id: `H:${c.id}#${i}`, kind: "home", words: at ? `${homeName(c.home)} ${at}` : homeName(c.home), ...base, role });
    b.edge({ a: home, b: top, kind: "conductor", words, net: c.id, ...base });
  }
  const cut = splitAt(b.spec, c.id, k.color);
  let low = top;
  if (cut.stop) low = b.node({ id: `${conductorId(c.id, i)}:low`, kind: "wire", words: "", ...base });
  let field = low;
  for (const via of c.via ?? []) {
    const label = b.part(via)?.label ?? via;
    const pin = b.node({ id: `V:${via}:${c.id}#${i}`, kind: "via", words: "", part: via, ...base });
    b.edge({ a: field, b: pin, kind: "via", words: label, net, ...base });
    field = pin;
  }
  if (c.assembly) {
    const after = b.node({ id: `${conductorId(c.id, i)}:eol`, kind: "wire", words: "", ...base });
    b.edge({ a: field, b: after, kind: "resistor", words: "end-of-line resistor assembly", net, ...base });
    field = after;
  }
  k.to.forEach((ref, n) => {
    const t = b.terminal(ref.part, ref.terminal);
    const series = n === 0 && k.resistor?.mode === "series";
    b.edge({ a: field, b: t, kind: series ? "resistor" : "conductor", words: series ? `${k.resistor!.ohms} Ω resistor` : words, net, ...base, ...(series ? { ohms: k.resistor!.ohms } : {}) });
  });
  const first = k.to[0];
  if (first && k.resistor?.mode === "parallel" && k.resistor.across) {
    b.edge({ a: b.terminal(first.part, first.terminal), b: b.terminal(first.part, k.resistor.across), kind: "load", words: `${k.resistor.ohms} Ω resistor`, net: `${net}~r`, ohms: k.resistor.ohms });
  }
}

function addSplices(b: NetBuilder): void {
  (b.spec.boxSplices ?? []).forEach((s, k) => {
    const id = b.node({ id: `S:${k}`, kind: "splice", words: "splice" });
    for (const e of s.ends) {
      const c = b.spec.cables.find((x) => x.id === e.cable);
      const i = c?.conductors.findIndex((x) => x.color === e.color) ?? -1;
      if (!c || i < 0) continue;
      const wire = e.part === "resume" ? `${conductorId(c.id, i)}:low` : conductorId(c.id, i);
      if (!b.nodes.has(wire)) continue;
      b.edge({ a: wire, b: id, kind: "splice", words: "splice", net: `splice#${k}`, cable: c.id, conductor: i });
    }
  });
}

/** A cord with no conductors (RJ45, coax, a sensor cable): one link from part to part. */
function addPlug(b: NetBuilder, c: CableSpec): void {
  const jack = (part: string) => {
    const p = b.part(part);
    const t = p?.terminals.find((x) => x.jack) ?? p?.terminals.find((x) => x.role === "data") ?? p?.terminals[0];
    return t ? b.terminal(part, t.name) : b.node({ id: `J:${part}`, kind: "jack", words: p?.label ?? part, part });
  };
  const words = c.tickText ?? `${c.code} cable`;
  // A drawn line names the jack at each end (an amplifier's inside port, a splitter's output); else the part's first jack.
  const line = (b.spec.avLines ?? []).find((l) => l.cable === c.id);
  const port = (part: string, land: string | null | undefined) => (land && b.part(part)?.terminals.some((t) => t.name === land) ? b.terminal(part, land) : jack(part));
  const drop = line?.drops.find((d) => d.part === c.plugTo);
  const end = port(c.plugTo!, c.plugJack ?? drop?.lands[0]);
  const start = c.from ? port(c.from, line?.from?.part === c.from ? line.from.lands[0] : undefined) : c.home ? b.node({ id: `H:${c.id}`, kind: "home", words: homeName(c.home), cable: c.id }) : null;
  if (start) b.edge({ a: start, b: end, kind: "plug", words, net: c.id, cable: c.id });
}

export function buildNetlist(spec: TypicalSpec): Netlist {
  const b = new NetBuilder(spec);
  for (const p of spec.parts) for (const t of p.terminals) b.terminal(p.id, t.name);
  for (const c of spec.cables) {
    if (c.plugTo) addPlug(b, c);
    c.conductors.forEach((k, i) => addConductor(b, c, k, i));
  }
  addSplices(b);
  (spec.jumpers ?? []).forEach((j, i) => {
    b.edge({ a: b.terminal(j.a.part, j.a.terminal), b: b.terminal(j.b.part, j.b.terminal), kind: "jumper", words: j.color ? `${j.color} jumper` : "jumper", net: `jumper#${i}` });
  });
  for (const p of spec.parts) {
    if (p.clip) b.edge({ a: b.terminal(p.id, p.clip[0]), b: b.terminal(p.id, p.clip[1]), kind: "clip", words: "shorting clip" });
    for (const f of p.factoryWiring ?? []) b.edge({ a: b.terminal(p.id, f.from), b: b.terminal(p.id, f.to), kind: "factory", words: f.note ?? "factory wiring" });
    addContacts(b, p);
  }
  const adjacent = new Map<string, NetEdge[]>();
  for (const e of b.edges) {
    adjacent.set(e.a, [...(adjacent.get(e.a) ?? []), e]);
    adjacent.set(e.b, [...(adjacent.get(e.b) ?? []), e]);
  }
  const net: Netlist = { spec, nodes: b.nodes, edges: b.edges, adjacent, switches: b.switches };
  return net;
}
