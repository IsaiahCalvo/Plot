import { pt } from "./geometry.ts";
import { partById } from "./parts.ts";
import { pinOf, type AvPlan } from "./av-wiring-layout.ts";
import type { AvLine, CableSpec, Terminal, TypicalSpec } from "./types.ts";

/**
 * The cables of an AV wiring diagram as physical runs. Each AvLine is a chain:
 * a home run from the top (or a device it starts from) into its first device,
 * then a cable from each device to the next, the way speakers are looped in
 * and out on their own terminals (Bogen's parallel drawing), never spliced in
 * free air. A line that goes on ("To Next Speaker") or starts at a device
 * ("To Zone Speakers") rises to its words at the top, as a home run does.
 */

export interface Stop {
  part: string;
  lands: (string | null)[];
}

export interface Span {
  id: string;
  line: number;
  cable: CableSpec;
  kind: "home" | "link" | "open";
  from?: Stop;
  to?: Stop;
  /** Words at the top of an open run ("To Next Speaker", "To Zone Speakers"). */
  words?: string;
}

/** Where one line meets one device: the cable comes in at xIn and leaves at xOut. */
export interface Port {
  xIn: number;
  xOut: number;
  /** The jack it plugs into, for a cord. */
  jack?: Terminal["jack"];
  /** Leftmost and rightmost pin it lands on. */
  lo: number;
  hi: number;
}

/** Half the gap between a line's cable in and its cable out on one device. */
const THROUGH = pt(13.5);

export const cableOf = (spec: TypicalSpec, l: AvLine): CableSpec => {
  const c = spec.cables.find((k) => k.id === l.cable);
  if (!c) throw new Error(`Typical ${spec.code}: no cable "${l.cable}"`);
  return c;
};

export function spansOf(spec: TypicalSpec): Span[] {
  const out: Span[] = [];
  (spec.avLines ?? []).forEach((l, li) => {
    const cable = cableOf(spec, l);
    const stops: Stop[] = [...(l.from ? [l.from] : []), ...l.drops];
    const add = (kind: Span["kind"], from?: Stop, to?: Stop, words?: string) =>
      out.push({ id: `${cable.id}-${out.length}`, line: li, cable, kind, ...(from ? { from } : {}), ...(to ? { to } : {}), ...(words ? { words } : {}) });
    if (!l.from) add("home", undefined, stops[0], cable.home);
    for (let i = 0; i + 1 < stops.length; i++) add("link", stops[i], stops[i + 1]);
    // The line goes on to the next device: it rises to the top like a home run, with its words and label box (SE-011's open ends).
    if (l.end) add("open", stops[stops.length - 1], undefined, l.end);
    else if (l.from && !l.drops.length) add("open", l.from, undefined, cable.home);
  });
  return out;
}

const terminalOf = (spec: TypicalSpec, part: string, name: string) => partById(spec, part).terminals.find((t) => t.name === name);

/** Port of every (line, device) pair: one column, or two side by side when the cable loops in and out. */
export function portsOf(spec: TypicalSpec, plan: AvPlan, spans: Span[]): Map<string, Port> {
  const ports = new Map<string, Port>();
  (spec.avLines ?? []).forEach((l, li) => {
    const cable = cableOf(spec, l);
    for (const st of [...(l.from ? [l.from] : []), ...l.drops]) {
      const names = st.lands.filter((t): t is string => !!t);
      const xs = names.map((t) => {
        const x = pinOf(plan, st.part, t);
        if (x === undefined) throw new Error(`Typical ${spec.code}: ${st.part} has no terminal "${t}"`);
        return x;
      });
      if (!xs.length) throw new Error(`Typical ${spec.code}: line ${cable.id} lands nowhere on ${st.part}`);
      const col = xs.reduce((a, b) => a + b, 0) / xs.length;
      const mine = spans.filter((s) => s.line === li);
      const inbound = mine.some((s) => s.to?.part === st.part);
      const outbound = mine.some((s) => s.from?.part === st.part);
      const jack = terminalOf(spec, st.part, names[0]!)?.jack;
      const through = cable.conductors.length > 0 && !jack && inbound && outbound;
      ports.set(`${li}:${st.part}`, { xIn: through ? col - THROUGH : col, xOut: through ? col + THROUGH : col, lo: Math.min(...xs), hi: Math.max(...xs), ...(jack ? { jack } : {}) });
    }
  });
  return spread(ports);
}

/** Two cables meeting one device never share a column: a wire cable that would sit on another's moves out past its own pins. */
function spread(ports: Map<string, Port>): Map<string, Port> {
  const MIN = pt(12);
  const byPart = new Map<string, Port[]>();
  for (const [k, p] of ports) byPart.set(k.split(":")[1]!, [...(byPart.get(k.split(":")[1]!) ?? []), p]);
  for (const list of byPart.values()) {
    for (const p of list) {
      if (p.jack || p.xIn !== p.xOut) continue;
      const near = (x: number) => list.some((q) => q !== p && (Math.abs(q.xIn - x) < MIN || Math.abs(q.xOut - x) < MIN));
      if (!near(p.xIn)) continue;
      const x = [p.lo - pt(14), p.hi + pt(14)].find((c) => !near(c));
      if (x !== undefined) p.xIn = p.xOut = x;
    }
  }
  return ports;
}

export const portKey = (s: Span, part: string) => `${s.line}:${part}`;
