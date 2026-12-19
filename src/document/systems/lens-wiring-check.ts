import type { PartSpec, TypicalSpec } from "../typical-gen/types.ts";
import { finding, type SystemFinding, type SystemHost } from "./host.ts";

/**
 * Two LENS wiring rules read off a Typical's own conductors
 * (docs/reference/lens-design.md 8, checks 10 and 11):
 * - wetting: an IP-1522LR input is optically isolated and needs 4 to 26 VDC,
 *   so a dry button on In+ must reach the module's Vout (or a fused 12 V +)
 *   through its contact, and In− must reach Gnd (or the supply's −);
 * - lamp: a Stopper's LED pair never lands on a contact input or on the ATS
 *   integrator.
 */

type Node = string;
const key = (part: string, terminal: string): Node => `${part}\u0000${terminal}`;

function graph(spec: TypicalSpec, throughContacts: boolean): Map<Node, Set<Node>> {
  const g = new Map<Node, Set<Node>>();
  const link = (a: Node, b: Node) => {
    if (a === b) return;
    (g.get(a) ?? g.set(a, new Set()).get(a)!).add(b);
    (g.get(b) ?? g.set(b, new Set()).get(b)!).add(a);
  };
  for (const cable of spec.cables) {
    for (const c of cable.conductors) {
      const ends = c.to.map((t) => key(t.part, t.terminal));
      for (let i = 1; i < ends.length; i += 1) link(ends[0]!, ends[i]!);
    }
  }
  for (const j of spec.jumpers ?? []) link(key(j.a.part, j.a.terminal), key(j.b.part, j.b.terminal));
  for (const p of spec.parts) {
    for (const f of p.factoryWiring ?? []) link(key(p.id, f.from), key(p.id, f.to));
    // A button's contact closes when pressed: the wetting voltage passes through it.
    if (throughContacts && p.kind !== "pagingInterface") {
      const sets = new Map<string, string[]>();
      for (const t of p.terminals) if (t.role === "relayC" || t.role === "relayNO" || t.role === "relayNC") sets.set(t.contact ?? "", [...(sets.get(t.contact ?? "") ?? []), t.name]);
      for (const names of sets.values()) for (let i = 1; i < names.length; i += 1) link(key(p.id, names[0]!), key(p.id, names[i]!));
    }
  }
  return g;
}

function reach(g: Map<Node, Set<Node>>, from: Node): Set<Node> {
  const seen = new Set([from]);
  const todo = [from];
  while (todo.length) for (const next of g.get(todo.pop()!) ?? []) if (!seen.has(next)) { seen.add(next); todo.push(next); }
  return seen;
}

const isIo = (p: PartSpec) => /1522LR/i.test(p.productId);
const roleOf = (spec: TypicalSpec, n: Node) => {
  const [part, terminal] = n.split("\u0000");
  return spec.parts.find((p) => p.id === part)?.terminals.find((t) => t.name === terminal)?.role;
};

/** Problems in one Typical's wiring, as plain sentences. */
export function lensWiringProblems(spec: TypicalSpec): string[] {
  const out: string[] = [];
  const wet = graph(spec, true);
  const direct = graph(spec, false);
  for (const io of spec.parts.filter(isIo)) {
    for (const n of [1, 2]) {
      const plus = key(io.id, `In${n}+`);
      if (!wet.has(plus)) continue;
      const seen = reach(wet, plus);
      const fed = seen.has(key(io.id, "Vout")) || [...seen].some((x) => roleOf(spec, x) === "source+");
      if (!fed) out.push(`No wetting voltage: ${io.label} In${n}+ reaches no Vout or 12 V +, so its dry contact never reads.`);
      const minus = reach(wet, key(io.id, `In${n}-`));
      const back = minus.has(key(io.id, "Gnd")) || [...minus].some((x) => roleOf(spec, x) === "source-");
      if (!back) out.push(`Open input: ${io.label} In${n}− is not tied to Gnd, so In${n} never closes.`);
    }
  }
  for (const p of spec.parts) {
    for (const t of p.terminals.filter((x) => /^LED/i.test(x.name))) {
      const seen = reach(direct, key(p.id, t.name));
      const bad = [...seen].find((x) => /^In\d[+-]$|^IN ?\d/i.test(x.split("\u0000")[1] ?? ""));
      if (bad) out.push(`Lamp on an input: the ${p.label}'s ${t.name} lands on ${bad.split("\u0000")[1]}. Feed the LED from the strobe circuit, never a contact input.`);
    }
  }
  return out;
}

/** The same rules over every LENS Typical a job uses. */
export function lensWiringFindings(host: Pick<SystemHost, "typicals">): SystemFinding[] {
  const out: SystemFinding[] = [];
  for (const t of host.typicals) {
    if (t.kind !== "lens" || !t.wiring) continue;
    for (const text of lensWiringProblems(t.wiring)) out.push(finding("lens", "fail", `wiring-${t.id}-${out.length}`, `LENS Type ${t.family}${t.number}: ${text}`));
  }
  return out;
}
