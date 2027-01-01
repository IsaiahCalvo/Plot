import type { TypicalSpec } from "../typical-gen/types.ts";
import { withCatalogRoles } from "./catalog.ts";
import { deriveHomeRoles } from "./homes.ts";
import { buildNetlist, type NetEdge, type Netlist, type NodeRole } from "./netlist.ts";
import { conductorChecks } from "./check-conductors.ts";
import { noConductors, overload } from "./check-rules.ts";
import { powerChecks } from "./check-power.ts";
import { promiseChecks } from "./check-promises.ts";
import { supervisionChecks } from "./check-supervision.ts";
import { surgeChecks } from "./check-surge.ts";
import { batteryChecks } from "./check-battery.ts";
import { audioChecks } from "./check-audio.ts";
import { homePhrase, partName, pathSteps, terminalPhrase, whenWords, wireOf } from "./plain.ts";
import { pathTo, spread, switchStates, type Moved } from "./walk.ts";

/**
 * The circuit checker. Every contact is tried in each of its states (all at
 * rest, then each switch moved, and combinations for small circuits). Each
 * finding is one plain headline ("Short: the motion sensor's + and − connect
 * when you press the push button.") and the path it follows as steps:
 *
 * - short: a supply's + and − joined with nothing in between;
 * - unpowered: a device's power input that no state joins to a matching supply,
 *   or that only a moved switch on the sheet joins to one (off at rest);
 * - floating / open: a conductor that ends nowhere or reaches no device
 *   (a spare cut in the box is meant to);
 * - polarity: a supply's + reaching a device's − (or − reaching +);
 * - wires: a discrete-wire cable drawn with no conductors (check-rules.ts);
 * - overload: devices on one supply port draw more than it gives;
 * - volts: a part on an output that gives other volts than it takes, by both
 *   parts' own sheets (check-power.ts);
 * - unwired: the door operation promises a function nothing is wired to do
 *   (check-promises.ts);
 * - exposed: a release relay on the unsecured side, wired to open the door;
 * - supervision: a supervised loop (alarm zone, bell output) that does not read
 *   its end-of-line resistor at rest, has it at the panel, or has a device that
 *   does not change it (check-supervision.ts);
 * - unprotected: an outdoor antenna's coax that reaches the amplifier with no
 *   grounded surge protector on it (check-surge.ts);
 * - battery: a supply's BAT terminals wired to anything but a battery, or a
 *   battery landed on one side only (check-battery.ts);
 * - audio: an audio output into another output or into a terminal that is not
 *   an audio input, or inputs joined with nothing feeding them (check-audio.ts).
 *
 * - lockType: a lock its own words call fail secure that the Typical says
 *   releases on a fire alarm (check-promises.ts, UI audit 12).
 *
 * A part's factoryWiring joins its terminals inside the box like a conductor.
 */

export type ProblemKind = "short" | "unpowered" | "floating" | "open" | "polarity" | "wires" | "overload" | "volts" | "unwired" | "exposed" | "supervision" | "unprotected" | "battery" | "audio" | "lockType";

export interface CircuitProblem {
  readonly kind: ProblemKind;
  /** Stable key for `TypicalSpec.circuitExceptions`. */
  readonly key: string;
  /** One plain headline: "Short: …", "Wrong polarity: …". The words before the colon are its label. */
  readonly text: string;
  /** The path, one hop per line, shown behind Show. */
  readonly steps: readonly string[];
  /** Where the path starts and the edges it follows, for the trace view. */
  readonly start?: string;
  readonly edges: readonly NetEdge[];
  /** Power findings (volts, overload): the parts they are about, so each part's specs can say it. */
  readonly parts?: readonly string[];
  /** Kept on purpose: the typical's own reason. */
  readonly excepted?: string;
}

export interface CircuitReport {
  readonly net: Netlist;
  readonly problems: CircuitProblem[];
}

const PLUS = new Set<NodeRole>(["source+"]);
const MINUS = new Set<NodeRole>(["source-", "ground"]);
const roleOf = (net: Netlist, id: string) => net.nodes.get(id)?.role;
const sources = (net: Netlist, set: Set<NodeRole>) => [...net.nodes.values()].filter((n) => n.role && set.has(n.role)).map((n) => n.id);

/** "the access control panel" for a home end, "the power supply" for a device's own output. */
function sourcePhrase(net: Netlist, id: string): string {
  const n = net.nodes.get(id)!;
  return n.kind === "home" ? homePhrase(net.spec, n) : `the ${partName(net.spec, n.part)}`;
}

/**
 * Whose + and − a short joins: "the motion sensor's + and −" when one
 * supply's two sides meet (named for the one device it powers, if just one),
 * or "the access control panel's + and the lock power supply's −" when two
 * supplies meet.
 */
function shortWhat(net: Netlist, plus: string, minus: string): string {
  const a = sourcePhrase(net, plus);
  const b = sourcePhrase(net, minus);
  if (a !== b) return `${a}'s + and ${b}'s −`;
  const fed = new Set<string>();
  for (const id of spread(net, plus, new Set(), "power").keys()) {
    const n = net.nodes.get(id)!;
    if (n.kind === "terminal" && n.role === "power+" && n.part) fed.add(n.part);
  }
  return `${fed.size === 1 ? `the ${partName(net.spec, [...fed][0])}` : a}'s + and −`;
}

function shorts(net: Netlist, states: Moved[], out: Map<string, CircuitProblem>): void {
  for (const moved of states) {
    for (const plus of sources(net, PLUS)) {
      const seen = spread(net, plus, moved, "short");
      for (const id of seen.keys()) {
        if (!MINUS.has(roleOf(net, id)!)) continue;
        const key = `short:${plus}|${id}`;
        if (out.has(key)) continue;
        const edges = pathTo(seen, plus, id);
        const what = shortWhat(net, plus, id);
        const text = moved.size ? `Short: ${what} connect ${whenWords(net, moved)}.` : `Short: ${what} are connected all the time.`;
        out.set(key, { kind: "short", key, start: plus, edges, steps: pathSteps(net, plus, edges), text });
      }
    }
  }
}

function polarity(net: Netlist, states: Moved[], out: Map<string, CircuitProblem>): void {
  const pairs: [Set<NodeRole>, Set<NodeRole>, NodeRole][] = [[PLUS, MINUS, "power-"], [MINUS, PLUS, "power+"]];
  for (const moved of states) {
    for (const [from, other, wrong] of pairs) {
      for (const src of sources(net, from)) {
        if (roleOf(net, src) === "ground") continue;
        const seen = spread(net, src, moved, "power");
        // A supply joined to its other side is a short, already reported; its polarity is moot.
        if ([...seen.keys()].some((id) => other.has(roleOf(net, id)!))) continue;
        for (const id of seen.keys()) {
          if (roleOf(net, id) !== wrong || net.nodes.get(id)!.kind !== "terminal") continue;
          const key = `polarity:${src}|${id}`;
          if (out.has(key)) continue;
          const edges = pathTo(seen, src, id);
          const wire = edges.find((e) => e.kind === "conductor")?.words;
          const when = moved.size ? ` ${whenWords(net, moved)}` : "";
          const text = `Wrong polarity: ${terminalPhrase(net.spec, net.nodes.get(id)!)} gets ${wrong === "power-" ? "+" : "−"} from ${sourcePhrase(net, src)}${wire ? ` on ${wire}` : ""}${when}.`;
          out.set(key, { kind: "polarity", key, start: src, edges, steps: pathSteps(net, src, edges), text });
        }
      }
    }
  }
}

const MATCH: Record<string, Set<NodeRole>> = {
  "power+": new Set(["source+", "source~"]),
  "power-": new Set(["source-", "source~"]),
  "power~": new Set(["source+", "source-", "source~"]),
};

function unpowered(net: Netlist, states: Moved[], out: Map<string, CircuitProblem>): void {
  for (const n of net.nodes.values()) {
    const want = n.kind === "terminal" && n.role ? MATCH[n.role] : undefined;
    if (!want) continue;
    // A reversed device is already told as wrong polarity; "no power" would say it twice.
    if ([...out.keys()].some((k) => k.startsWith("polarity:") && k.endsWith(`|${n.id}`))) continue;
    const feeds = (moved: Moved) => [...spread(net, n.id, moved, "power").keys()].some((id) => want.has(roleOf(net, id)!));
    const side = n.role === "power+" ? " +" : n.role === "power-" ? " −" : "";
    const first = states.find(feeds);
    if (first && first.size > 0 && !states.some((moved) => moved.size === 0 && feeds(moved))) {
      // Fed only when a switch on this sheet moves, so the device is off at rest:
      // a lock's power landed on a sensor relay's NO instead of its NC.
      const key = `unpowered-at-rest:${n.id}`;
      const seen = spread(net, n.id, first, "power");
      const supply = [...seen.keys()].find((id) => want.has(roleOf(net, id)!))!;
      // Show lights the path the power takes once the switch moves, read from the supply.
      const edges = pathTo(seen, n.id, supply).reverse();
      const device = partName(net.spec, n.part);
      const text = `No power at rest: ${terminalPhrase(net.spec, n)} gets power only ${whenWords(net, first)}, so the ${device} is off the rest of the time.`;
      out.set(key, { kind: "unpowered", key, start: supply, edges, steps: pathSteps(net, supply, edges), text });
      continue;
    }
    if (first) continue;
    const key = `unpowered:${n.id}`;
    out.set(key, { kind: "unpowered", key, start: n.id, edges: [], steps: [], text: `No power: nothing connects ${terminalPhrase(net.spec, n)} to a power supply${side ? `'s${side}` : ""}.` });
  }
}

export function checkCircuit(spec: TypicalSpec): CircuitReport {
  const net = buildNetlist(withCatalogRoles(spec));
  const out = new Map<string, CircuitProblem>();
  for (const c of deriveHomeRoles(net)) {
    const seen = spread(net, c.plus, c.moved, "power");
    const edges = pathTo(seen, c.plus, c.minus);
    const key = `polarity:${c.home}`;
    const home = net.nodes.get(c.home)!;
    const when = c.moved.size ? ` ${whenWords(net, c.moved)}` : "";
    const text = `Wrong polarity: ${wireOf(spec, home)} from ${homePhrase(spec, home)} feeds both ${terminalPhrase(spec, net.nodes.get(c.plus)!)} and ${terminalPhrase(spec, net.nodes.get(c.minus)!)}${when}.`;
    out.set(key, { kind: "polarity", key, start: c.plus, edges, steps: pathSteps(net, c.plus, edges), text });
  }
  const states = switchStates(net);
  shorts(net, states, out);
  polarity(net, states, out);
  unpowered(net, states, out);
  for (const p of conductorChecks(net, states)) if (!out.has(p.key)) out.set(p.key, p);
  for (const p of batteryChecks(net, states)) if (!out.has(p.key)) out.set(p.key, p);
  for (const p of audioChecks(net)) if (!out.has(p.key)) out.set(p.key, p);
  const rules: CircuitProblem[] = [];
  noConductors(net, rules);
  overload(net, states, rules);
  rules.push(...powerChecks(net, states));
  rules.push(...promiseChecks(net, states));
  rules.push(...supervisionChecks(net, states));
  rules.push(...surgeChecks(net));
  for (const p of rules) if (!out.has(p.key)) out.set(p.key, p);
  const why = new Map((spec.circuitExceptions ?? []).map((x) => [x.key, x.why]));
  const problems = [...out.values()].map((p) => (why.has(p.key) ? { ...p, excepted: why.get(p.key) } : p));
  return { net, problems };
}
