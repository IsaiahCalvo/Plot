import type { PartKind, PartSpec } from "../typical-gen/types.ts";
import type { NetBuilder } from "./netlist.ts";

/**
 * A device's own paths: its contacts (from the pictures in its box, and from
 * relay roles on its terminals), its coil, and which switch moves each
 * contact. Contacts that share a terminal move together (a form C switch);
 * a form Z button's two poles share one plunger.
 */

const ACTION: Partial<Record<PartKind, string>> = {
  pushButton: "is pressed",
  actuator: "is pressed",
  rex: "trips",
  doorContact: "changes over",
  exitDevice: "bar is pushed",
  lock: "is operated",
  maglock: "is operated",
  glassBreak: "trips",
};

type Pair = { a: string; b: string; closedAtRest: boolean; group: string; words: string };

/** Contacts drawn in the box: contactNO / contactNC, and a form Z button's NO and NC poles. */
function drawnPairs(p: PartSpec): Pair[] {
  const out: Pair[] = [];
  for (const inner of p.internals ?? []) {
    const [a, b, c, d] = inner.terminals;
    if (inner.kind === "pushButtonZ" && a && b && c && d) {
      out.push({ a, b, closedAtRest: false, group: "plunger", words: "NO contact" });
      out.push({ a: c, b: d, closedAtRest: true, group: "plunger", words: "NC contact" });
    } else if ((inner.kind === "contactNO" || inner.kind === "contactNC") && a && b) {
      const closed = inner.kind === "contactNC";
      out.push({ a, b, closedAtRest: closed, group: "", words: closed ? "NC contact" : "NO contact" });
    }
  }
  return out;
}

/** Contacts from relay roles: C with NO, C with NC, per contact set. */
function rolePairs(p: PartSpec): Pair[] {
  const sets = new Map<string, { c?: string; no?: string; nc?: string }>();
  for (const t of p.terminals) {
    if (t.role !== "relayC" && t.role !== "relayNO" && t.role !== "relayNC") continue;
    const key = t.contact ?? "";
    const s = sets.get(key) ?? {};
    if (t.role === "relayC") s.c = t.name;
    else if (t.role === "relayNO") s.no = t.name;
    else s.nc = t.name;
    sets.set(key, s);
  }
  const out: Pair[] = [];
  for (const [key, s] of sets) {
    if (!s.c) continue;
    const group = `relay:${key}`;
    if (s.no) out.push({ a: s.c, b: s.no, closedAtRest: false, group, words: "NO contact" });
    if (s.nc) out.push({ a: s.c, b: s.nc, closedAtRest: true, group, words: "NC contact" });
  }
  return out;
}

/** Group pairs that share a terminal (or a named group) into one switch each. */
function groups(pairs: Pair[]): Map<Pair, string> {
  const parent = new Map<string, string>();
  const find = (x: string): string => {
    const p = parent.get(x) ?? x;
    if (p === x) return x;
    const r = find(p);
    parent.set(x, r);
    return r;
  };
  const join = (x: string, y: string) => parent.set(find(x), find(y));
  for (const p of pairs) {
    join(`t:${p.a}`, `t:${p.b}`);
    if (p.group) join(`t:${p.a}`, `g:${p.group}`);
  }
  return new Map(pairs.map((p) => [p, find(`t:${p.a}`)]));
}

export function addContacts(b: NetBuilder, p: PartSpec): void {
  const drawn = drawnPairs(p);
  const covered = (x: Pair) => drawn.some((d) => (d.a === x.a && d.b === x.b) || (d.a === x.b && d.b === x.a));
  const pairs = [...drawn, ...rolePairs(p).filter((x) => !covered(x))];
  const root = groups(pairs);
  const ids = new Map<string, string>();
  for (const pair of pairs) {
    const r = root.get(pair)!;
    let id = ids.get(r);
    if (!id) {
      id = `${p.id}:${ids.size + 1}`;
      ids.set(r, id);
      const set = p.terminals.find((t) => t.name === pair.a || t.name === pair.b)?.contact;
      b.switches.push({ id, part: p.id, words: set ? `${p.label} ${set}` : p.label, action: ACTION[p.kind] ?? "operates" });
    }
    b.edge({ a: b.terminal(p.id, pair.a), b: b.terminal(p.id, pair.b), kind: "contact", words: pair.words, contact: { switch: id, closedAtRest: pair.closedAtRest } });
  }
  for (const inner of p.internals ?? []) {
    const [a, c] = inner.terminals;
    if (inner.kind === "coil" && a && c) b.edge({ a: b.terminal(p.id, a), b: b.terminal(p.id, c), kind: "load", words: `${inner.caption ?? p.label} coil` });
  }
}
