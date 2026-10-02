import type { CircuitProblem } from "./check.ts";
import type { NetEdge, Netlist, NetNode } from "./netlist.ts";
import { pathSteps, terminalPhrase } from "./plain.ts";
import { pathTo, spread, type Moved } from "./walk.ts";

/**
 * Audio direction (roles audioOut and audioIn): a line out, a paging
 * interface's output and an amplifier's 70 V output drive; a line in, an
 * amplifier's TEL BAL input and a speaker's tap listen. Read at rest:
 *
 * - output into output: an audioOut reaching another part's audioOut;
 * - input into input: audioIn terminals on two parts joined with no output
 *   and no home run feeding them;
 * - not an input: an audioOut landed on a terminal with another role (a
 *   MUSIC MUTE input, a relay, a power terminal).
 */

const AUDIO = new Set(["audioOut", "audioIn"]);

export function audioChecks(net: Netlist): CircuitProblem[] {
  const out = new Map<string, CircuitProblem>();
  const rest: Moved = new Set();
  const add = (key: string, text: string, start: string, seen: Map<string, NetEdge | null>, end: string) => {
    if (out.has(key)) return;
    const edges = pathTo(seen, start, end);
    out.set(key, { kind: "audio", key, text, start, edges, steps: pathSteps(net, start, edges) });
  };
  const terms = [...net.nodes.values()].filter((n) => n.kind === "terminal" && (n.role === "audioOut" || n.role === "audioIn"));
  const done = new Set<string>();
  for (const n of terms) {
    const seen = spread(net, n.id, rest, "power");
    const reached = [...seen.keys()].map((id) => net.nodes.get(id)!).filter((m) => m.id !== n.id);
    if (n.role === "audioOut") {
      for (const m of reached) {
        if (m.kind !== "terminal" || !m.role || m.part === n.part) continue;
        if (m.role === "audioOut") {
          add(`audio-out:${[n.id, m.id].sort().join("|")}`, `Audio wiring: ${terminalPhrase(net.spec, n)} runs into ${terminalPhrase(net.spec, m)}. Two outputs drive each other. Land an output on an input.`, n.id, seen, m.id);
        } else if (!AUDIO.has(m.role)) {
          add(`audio-into:${n.id}|${m.id}`, `Audio wiring: ${terminalPhrase(net.spec, n)} runs to ${terminalPhrase(net.spec, m)}, which is not an audio input. Land the audio on an input.`, n.id, seen, m.id);
        }
      }
      continue;
    }
    if (done.has(n.id)) continue;
    const group = [n, ...reached];
    for (const m of group) done.add(m.id);
    const fed = group.some((m: NetNode) => m.role === "audioOut" || m.kind === "home");
    const other = reached.find((m) => m.kind === "terminal" && m.role === "audioIn" && m.part !== n.part);
    if (fed || !other) continue;
    add(`audio-in:${[n.id, other.id].sort().join("|")}`, `Audio wiring: ${terminalPhrase(net.spec, n)} and ${terminalPhrase(net.spec, other)} are joined with no output feeding them. Land an audio output on them.`, n.id, seen, other.id);
  }
  return [...out.values()];
}
