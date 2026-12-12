import type { CircuitProblem } from "./check.ts";
import type { NetEdge, Netlist, NetNode } from "./netlist.ts";
import { pathSteps, terminalPhrase } from "./plain.ts";
import { pathTo, spread, type Moved } from "./walk.ts";

/**
 * Audio and video direction (roles audioOut and audioIn, videoOut and videoIn): a line out, a paging
 * interface's output and an amplifier's 70 V output drive; a line in, an
 * amplifier's TEL BAL input and a speaker's tap listen. Read at rest:
 *
 * - output into output: an audioOut reaching another part's audioOut;
 * - input into input: audioIn terminals on two parts joined with no output
 *   and no home run feeding them;
 * - not an input: an audioOut landed on a terminal with another role (a
 *   MUSIC MUTE input, a relay, a power terminal).
 */

/** The two flows Plot reads by direction: audio, and video (an HDMI out into an HDMI in, job 108). */
const FLOWS = [
  { out: "audioOut", in: "audioIn", word: "Audio", noun: "audio" },
  { out: "videoOut", in: "videoIn", word: "Video", noun: "video" },
] as const;

export function audioChecks(net: Netlist): CircuitProblem[] {
  const out = new Map<string, CircuitProblem>();
  for (const flow of FLOWS) flowChecks(net, flow, out);
  return [...out.values()];
}

function flowChecks(net: Netlist, flow: (typeof FLOWS)[number], out: Map<string, CircuitProblem>): void {
  const FLOW = new Set<string>([flow.out, flow.in]);
  const key = (k: string) => (flow.noun === "audio" ? k : `video-${k.replace(/^audio-/, "")}`);
  const rest: Moved = new Set();
  const add = (k: string, text: string, start: string, seen: Map<string, NetEdge | null>, end: string) => {
    const id = key(k);
    if (out.has(id)) return;
    const edges = pathTo(seen, start, end);
    out.set(id, { kind: "audio", key: id, text, start, edges, steps: pathSteps(net, start, edges) });
  };
  const terms = [...net.nodes.values()].filter((n) => n.kind === "terminal" && !!n.role && FLOW.has(n.role));
  const done = new Set<string>();
  for (const n of terms) {
    const seen = spread(net, n.id, rest, "power");
    const reached = [...seen.keys()].map((id) => net.nodes.get(id)!).filter((m) => m.id !== n.id);
    if (n.role === flow.out) {
      for (const m of reached) {
        if (m.kind !== "terminal" || !m.role || m.part === n.part) continue;
        if (m.role === flow.out) {
          add(`audio-out:${[n.id, m.id].sort().join("|")}`, `${flow.word} wiring: ${terminalPhrase(net.spec, n)} runs into ${terminalPhrase(net.spec, m)}. Two outputs drive each other. Land an output on an input.`, n.id, seen, m.id);
        } else if (!FLOW.has(m.role)) {
          add(`audio-into:${n.id}|${m.id}`, `${flow.word} wiring: ${terminalPhrase(net.spec, n)} runs to ${terminalPhrase(net.spec, m)}, which is not a${flow.noun === "audio" ? "n" : ""} ${flow.noun} input. Land the ${flow.noun} on an input.`, n.id, seen, m.id);
        }
      }
      continue;
    }
    if (done.has(n.id)) continue;
    const group = [n, ...reached];
    for (const m of group) done.add(m.id);
    const fed = group.some((m: NetNode) => m.role === flow.out || m.kind === "home");
    const other = reached.find((m) => m.kind === "terminal" && m.role === flow.in && m.part !== n.part);
    if (fed || !other) continue;
    add(`audio-in:${[n.id, other.id].sort().join("|")}`, `${flow.word} wiring: ${terminalPhrase(net.spec, n)} and ${terminalPhrase(net.spec, other)} are joined with no output feeding them. Land a${flow.noun === "audio" ? "n" : ""} ${flow.noun} output on them.`, n.id, seen, other.id);
  }
}
