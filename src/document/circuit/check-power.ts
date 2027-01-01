import { classOf, currentWords, drawOf, kindsClash, outputAt, voltsFit, voltWords, type PowerKind } from "../part-ratings.ts";
import { withKnown } from "../part-ratings-known.ts";
import type { PartSpec, Terminal } from "../typical-gen/types.ts";
import { overloadText } from "./check-rules.ts";
import type { CircuitProblem } from "./check.ts";
import type { Netlist, NetNode } from "./netlist.ts";
import { homePhrase, partName } from "./plain.ts";
import { homeName } from "./words.ts";
import { spread, type Moved } from "./walk.ts";

/**
 * Volts and load, from what each part's sheet says it takes and gives
 * (PartSpec.ratings, KAL-1009):
 *
 * - volts: a 12 V part on a 24 V output, or DC into an AC part;
 * - overload: parts on a drawn supply's own output draw more than it gives,
 *   or more than all its outputs give together. (A home run's rated port is
 *   checked in check-rules.ts.)
 *
 * Only values somebody gave, or Plot knows for the product, are compared. A blank is never a finding here;
 * `powerNotes` says it is not known.
 */

const TAKES = new Set(["power+", "power~"]);
const byId = (net: Netlist, id: string | undefined): PartSpec | undefined => net.spec.parts.find((p) => p.id === id);

const INPUTS = new Set(["power+", "power~", "mains"]);
/** Which of a part's inputs a screw is: its battery leads, its AC (a transformer or the mains), or its DC. */
const inputOf = (t: Terminal): "battery" | "AC" | "DC" => (/^bat/i.test(t.name) ? "battery" : t.role !== "power+" || /^AC\d*\b/.test(t.name) ? "AC" : "DC");

/**
 * An alarm panel takes 16.5 V AC on two screws and a 12 V battery on two more. Its sheet's volts in are for one of
 * them, so a screw of another kind is not compared with them.
 */
function otherInput(part: PartSpec, terminal: string | undefined): boolean {
  const inputs = part.terminals.filter((t) => t.role && INPUTS.has(t.role));
  const at = inputs.find((t) => t.name === terminal);
  if (!at || new Set(inputs.map(inputOf)).size < 2) return false;
  const kind = withKnown(part).ratings?.inputKind;
  return kind === "AC" || kind === "DC" ? inputOf(at) !== kind : inputOf(at) === "battery";
}

/** Every part a supply node powers in any switch state. `other` collects the ones fed only on another input than the one their volts are for. */
function fedBy(net: Netlist, id: string, states: readonly Moved[], other?: Set<string>): PartSpec[] {
  const own = net.nodes.get(id)?.part;
  const out = new Map<string, PartSpec>();
  const main = new Set<string>();
  for (const moved of states) {
    for (const at of spread(net, id, moved, "power").keys()) {
      const n = net.nodes.get(at)!;
      const part = byId(net, n.part);
      if (part && part.id !== own && n.kind === "terminal" && n.role && TAKES.has(n.role)) {
        out.set(part.id, part);
        if (!otherInput(part, n.terminal)) main.add(part.id);
      }
    }
  }
  if (other) for (const at of out.keys()) if (!main.has(at)) other.add(at);
  return [...out.values()];
}

/** One supply end on the sheet: a home run's port, or a drawn part's own output. */
export interface Source {
  readonly node: NetNode;
  /** "the access control panel's reader port", "the lock power supply's Output 1". */
  readonly words: string;
  readonly volts?: string;
  readonly kind?: PowerKind;
  readonly mA?: number;
  /** Ends with one key share one rating. */
  readonly key: string;
  readonly part?: PartSpec;
  readonly fed: readonly PartSpec[];
  /** Fed parts whose rated volts are for another input (a battery on an alarm panel): their volts are not compared here. */
  readonly other: ReadonlySet<string>;
}

export function powerSources(net: Netlist, states: readonly Moved[]): Source[] {
  const out: Source[] = [];
  for (const node of net.nodes.values()) {
    if (node.role !== "source+") continue;
    const other = new Set<string>();
    const fed = fedBy(net, node.id, states, other);
    if (node.kind === "home") {
      const c = net.spec.cables.find((x) => x.id === node.cable);
      const rating = c?.homeRatings?.[c.conductors[node.conductor ?? 0]?.color ?? ""];
      out.push({ node, words: `${homePhrase(net.spec, node)}${rating ? `'s ${rating.port}` : ""}`, key: `${homeName(c?.home ?? "")}|${rating?.port ?? node.id}`, fed, other, ...(rating ? { mA: rating.mA, kind: "DC" as const, ...(rating.volts ? { volts: rating.volts } : {}) } : {}) });
    } else if (node.kind === "terminal") {
      const part = byId(net, node.part);
      const row = part ? outputAt(part, node.terminal ?? "") : undefined;
      // "4 outputs, 1 A each" with no terminal named: each supply terminal is one of them. One output with several screws shares its rating.
      const each = row && !row.terminal && (row.count ?? 1) > 1;
      const name = `the ${partName(net.spec, node.part)}`;
      out.push({ node, part, words: row ? `${name}'s ${each ? node.terminal : row.name}` : name, key: `part:${node.part}|${row && !each ? row.name : node.terminal}`, volts: row?.volts, kind: row?.kind, mA: row?.mA, fed, other });
    }
  }
  return out;
}

const found = (kind: CircuitProblem["kind"], key: string, text: string, parts: readonly (string | undefined)[], start?: string): CircuitProblem => ({ kind, key, text, steps: [], edges: [], parts: parts.filter((id) => id !== undefined), ...(start ? { start } : {}) });

/** The parts on some ends, once each, with the current each draws. Parts with none known are left out. */
function loads(sources: readonly Source[]): PartSpec[] {
  const out = new Map<string, PartSpec>();
  for (const s of sources) {
    for (const p of s.fed) {
      const drawMa = drawOf(p, s.volts);
      if (drawMa) out.set(p.id, { ...p, drawMa });
    }
  }
  return [...out.values()];
}
const sum = (parts: readonly PartSpec[]): number => parts.reduce((n, p) => n + (p.drawMa ?? 0), 0);

export function powerChecks(net: Netlist, states: readonly Moved[]): CircuitProblem[] {
  const out = new Map<string, CircuitProblem>();
  const sources = powerSources(net, states);
  for (const s of sources) {
    for (const part of s.fed) {
      if (s.other.has(part.id)) continue;
      const takes = withKnown(part).ratings;
      const wrong = s.volts && takes?.inputVolts ? !voltsFit(s.volts, takes.inputVolts) : false;
      if (!wrong && !kindsClash(s.kind, takes?.inputKind)) continue;
      const key = `volts:${s.key}|${part.id}`;
      if (out.has(key)) continue;
      const name = partName(net.spec, part.id);
      const gives = s.volts ? voltWords(s.volts, s.kind) : `${s.kind}`;
      const wants = takes?.inputVolts ? voltWords(takes.inputVolts, takes.inputKind) : `${takes?.inputKind}`;
      out.set(key, found("volts", key, `Wrong volts: ${s.words} gives ${gives}, but the ${name} takes ${wants}. Use an output that gives ${wants}, or give the ${name} its own power supply.`, [s.part?.id, part.id], s.node.id));
    }
  }
  const groups = new Map<string, Source[]>();
  for (const s of sources) if (s.part && s.mA) groups.set(s.key, [...(groups.get(s.key) ?? []), s]);
  for (const [key, group] of groups) {
    const fed = loads(group);
    const { words, mA, node } = group[0]!;
    if (sum(fed) > mA!) out.set(`overload:${key}`, found("overload", `overload:${key}`, overloadText(net, words, fed, mA!), [group[0]!.part?.id, ...fed.map((p) => p.id)], node.id));
  }
  for (const part of net.spec.parts) {
    const most = withKnown(part).ratings?.outputMa;
    if (!most) continue;
    const fed = loads(sources.filter((s) => s.part?.id === part.id));
    const key = `overload:part:${part.id}`;
    // One output over its own rating already says it.
    if (sum(fed) <= most || [...out.keys()].some((k) => k.startsWith(`${key}|`))) continue;
    out.set(key, found("overload", key, overloadText(net, `all outputs of the ${partName(net.spec, part.id)}`, fed, most, true).replace("from another output", "from another power supply"), [part.id, ...fed.map((p) => p.id)]));
  }
  return [...out.values()];
}

/** The editor's lines under a part's specs: where its power comes from, or what is on its outputs. */
export function powerNotes(net: Netlist, states: readonly Moved[], partId: string): string[] {
  const raw = byId(net, partId);
  if (!raw) return [];
  const part = withKnown(raw);
  const sources = powerSources(net, states);
  const out: string[] = [];
  for (const s of new Map(sources.filter((x) => x.fed.some((p) => p.id === partId)).map((x) => [x.key, x])).values()) {
    const gives = [s.volts ? voltWords(s.volts, s.kind) : "", s.mA ? `${currentWords(s.mA)} at most` : ""].filter(Boolean).join(", ");
    out.push(`Power comes from ${s.words}${gives ? `: ${gives}.` : ". What it gives is not known."}`);
  }
  const mine = new Map<string, Source[]>();
  for (const s of sources) if (s.part?.id === partId && s.fed.length) mine.set(s.key, [...(mine.get(s.key) ?? []), s]);
  for (const group of mine.values()) {
    const fed = [...new Map(group.flatMap((s) => s.fed).map((p) => [p.id, p])).values()];
    const total = sum(loads(group));
    const blank = fed.filter((p) => !drawOf(p, group[0]!.volts)).map((p) => `the ${partName(net.spec, p.id)}`);
    const names = fed.map((p) => `the ${partName(net.spec, p.id)}`).join(", ");
    const load = total ? `, ${currentWords(total)}${group[0]!.mA ? ` of ${currentWords(group[0]!.mA)}` : ""}` : "";
    const words = group[0]!.words.replace(/^the /, "The ");
    out.push(`${words} feeds ${names}${load}.${blank.length ? ` Not counted: ${blank.join(", ")}, current not known.` : ""}`);
  }
  if (!out.length && part.poe) out.push(`It takes its power from the network cable: PoE class ${part.poe.class}, ${part.poe.watts} W at most.`);
  if (!out.length && classOf(part) === "networkSwitch" && part.ratings?.poeBudgetW) out.push(`It gives ${part.ratings.poeBudgetW} W of PoE in all.`);
  return out;
}
