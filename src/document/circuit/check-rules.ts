import { defaultCableTypes } from "../cable-types.ts";
import type { CableSpec, PartSpec } from "../typical-gen/types.ts";
import type { CircuitProblem } from "./check.ts";
import type { Netlist } from "./netlist.ts";
import { drawOf } from "../part-ratings.ts";
import { cap, homePhrase, partName } from "./plain.ts";
import { homeName } from "./words.ts";
import { spread, type Moved } from "./walk.ts";

/**
 * Checks for mistakes that are not a broken circuit but still fail on site
 * (found in the EDC library audit, audit/edc-library-audit.md):
 *
 * - no wires: a discrete-wire cable (F1, L4, E1 ...) with no conductors;
 * - overload: devices on one supply port draw more than the port gives;
 * - not wired: the door operation promises a function nothing is wired to do;
 * - exposed release: a relay on the unsecured side wired to open the door.
 *
 * Each headline follows docs/ui/writing-rules.md: the label, then one plain sentence.
 */

type Out = CircuitProblem[];
const problem = (kind: CircuitProblem["kind"], key: string, text: string, start?: string): CircuitProblem => ({ kind, key, text, steps: [], edges: [], ...(start ? { start } : {}) });

/** Codes in the cable table that are separate conductors (2C, 4C, a pair), not a cord, coax or fiber. */
const DISCRETE = new Set(defaultCableTypes().filter((t) => /\d+[CP]\b/.test(t.description) && !/Ethernet|Coax|Fiber|Cat5e|CAT ?6/i.test(`${t.application} ${t.description}`)).map((t) => t.code));

/** "the power supply", "the access control panel": where a cable's ends are. */
function endWords(net: Netlist, c: CableSpec): string {
  const ids = [c.from, c.plugTo, ...c.conductors.flatMap((k) => k.to.map((r) => r.part))].filter((x): x is string => !!x);
  const ends = [...new Set(ids)].map((id) => `the ${partName(net.spec, id)}`);
  if (c.home) ends.unshift(`the ${homeName(c.home).toLowerCase()}`);
  if (ends.length > 1) return ` from ${ends[0]} to ${ends[1]}`;
  return ends.length ? ` ${c.from && !c.home ? "from" : "to"} ${ends[0]}` : "";
}

function noConductors(net: Netlist, out: Out): void {
  for (const c of net.spec.cables) {
    if (c.conductors.length || c.plugTo || !DISCRETE.has(c.code)) continue;
    out.push(problem("wires", `wires:${c.id}`, `No wires: ${c.code} runs${endWords(net, c)} with no conductors. Add each conductor the cable has, so you can land it.`));
  }
}

/** A supply port at a home end and every part it feeds in some state (the panel's 12V AUX output and the REX sensors on it). */
export interface PortFeed {
  /** "Access Control Panel|12V AUX output": two home ends naming the same port share it. */
  readonly key: string;
  readonly port: string;
  readonly mA: number;
  /** "the access control panel's 12V AUX output". */
  readonly words: string;
  readonly fed: readonly PartSpec[];
}

/** Each rated home port and the parts it powers, in any switch state. */
function portFeeds(net: Netlist, states: Moved[]): PortFeed[] {
  const ports = new Map<string, { port: string; mA: number; volts?: string; homes: string[]; words: string }>();
  for (const n of net.nodes.values()) {
    if (n.kind !== "home" || n.role !== "source+") continue;
    const c = net.spec.cables.find((x) => x.id === n.cable);
    const rating = c?.homeRatings?.[c.conductors[n.conductor ?? 0]?.color ?? ""];
    if (!c || !rating) continue;
    const key = `${homeName(c.home ?? "")}|${rating.port}`;
    const p = ports.get(key) ?? { port: rating.port, mA: rating.mA, volts: rating.volts, homes: [], words: `${homePhrase(net.spec, n)}'s ${rating.port}` };
    p.mA = Math.min(p.mA, rating.mA);
    p.homes.push(n.id);
    ports.set(key, p);
  }
  return [...ports].map(([key, p]) => {
    const fed = new Map<string, PartSpec>();
    for (const moved of states) {
      for (const h of p.homes) {
        for (const id of spread(net, h, moved, "power").keys()) {
          const t = net.nodes.get(id)!;
          const part = net.spec.parts.find((q) => q.id === t.part);
          if (t.kind !== "terminal" || t.role !== "power+" || !part) continue;
          // A part whose sheet gives watts draws them over the port's volts (part-ratings.ts).
          const drawMa = drawOf(part, p.volts);
          if (drawMa) fed.set(part.id, part.drawMa ? part : { ...part, drawMa });
        }
      }
    }
    return { key, port: p.port, mA: p.mA, words: p.words, fed: [...fed.values()] };
  });
}

/**
 * "Overload: the panel's reader port feeds the card reader (250 mA) and the motion sensor (65 mA), 315 mA in all. It gives
 * 250 mA at most. ..." The advice is to move one, or to give a part its own supply when that part alone is too much.
 */
function overloadText(net: Netlist, words: string, fed: readonly PartSpec[], mA: number, plural = false): string {
  const total = fed.reduce((s, q) => s + q.drawMa!, 0);
  const list = fed.map((q) => `the ${partName(net.spec, q.id)} (${q.drawMa} mA)`);
  const who = list.length > 1 ? `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}` : list[0];
  const big = fed.filter((q) => q.drawMa! > mA);
  const fix = big.length ? `Give the ${big.map((q) => partName(net.spec, q.id)).join(" and the ")} ${big.length > 1 ? "their" : "its"} own power supply.` : "Power one of them from another output.";
  return `Overload: ${words} ${plural ? "feed" : "feeds"} ${who}${list.length > 1 ? `, ${total} mA in all` : ""}. ${plural ? "They give" : "It gives"} ${mA} mA at most. ${fix}`;
}

function overload(net: Netlist, states: Moved[], out: Out): void {
  for (const p of portFeeds(net, states)) {
    const total = p.fed.reduce((s, q) => s + q.drawMa!, 0);
    if (total <= p.mA) continue;
    out.push({ ...problem("overload", `overload:${p.key}`, overloadText(net, p.words, p.fed, p.mA)), parts: p.fed.map((q) => q.id) });
  }
}

export { DISCRETE, overloadText, noConductors, overload, portFeeds, endWords };
