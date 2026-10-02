import type { PartSpec, Terminal } from "../typical-gen/types.ts";
import type { NetEdge, Netlist, NetNode } from "./netlist.ts";

/**
 * Plain words for the circuit checker: a terminal is "Electric Strike +",
 * a home run's far end is "Lock Power Supply", and a path reads
 * "Lock Power Supply + → L4 Red → splice → E1 Red → ...".
 */

export const ARROW = " → ";

/** "To Lock Power Supply" -> "Lock Power Supply". */
export function homeName(home: string): string {
  return home.replace(/^To\s+/i, "").trim();
}

export function terminalWords(part: PartSpec | undefined, terminal: Terminal | undefined, name: string): string {
  let words = (terminal?.text ?? name).replace(/(^|\s)-$/, "$1−");
  // "Normal Closed (NC)" is printed on both of a sensor's relays: say which.
  if (terminal?.contact && !words.includes(terminal.contact)) words = `${terminal.contact} ${words}`;
  return `${part?.label ?? "a part that is gone"} ${words}`;
}

const SIGN: Record<string, string> = { "source+": " +", "source-": " −", "source~": "" };

/** A node as a path step: a home end carries its sign, a conductor's middle has no words. */
export function nodeWords(n: NetNode): string {
  // A home terminal printed "+" or "-" (a Verkada reader port) already says its sign.
  if (n.kind === "home") return /\s[+-]$/.test(n.words) ? n.words.replace(/-$/, "−") : `${n.words}${SIGN[n.role ?? ""] ?? ""}`;
  return n.words;
}

/** "NO contact, pressed" when the switch is moved in this state, "NC contact, closed at rest" otherwise. */
export function edgeWords(net: Netlist, e: NetEdge, moved: ReadonlySet<string>): string {
  if (!e.contact) return e.words;
  const sw = net.switches.find((s) => s.id === e.contact!.switch);
  return moved.has(e.contact.switch) ? `${e.words}, ${sw?.action.replace(/^is |^bar is /, "") ?? "operated"}` : `${e.words}, closed at rest`;
}

/** A walk of nodes and edges as one line, dropping empty words and repeats. */
export function pathWords(net: Netlist, start: string, edges: readonly NetEdge[], moved: ReadonlySet<string> = new Set()): string {
  const out: string[] = [];
  const push = (s: string) => {
    if (s && out[out.length - 1] !== s) out.push(s);
  };
  let at = start;
  push(nodeWords(net.nodes.get(at)!));
  for (const e of edges) {
    push(edgeWords(net, e, moved));
    at = e.a === at ? e.b : e.a;
    push(nodeWords(net.nodes.get(at)!));
  }
  return out.join(ARROW);
}

/** "When the Pneumatic Push Button is pressed: " for a state with moved switches, "" at rest. */
export function stateWords(net: Netlist, moved: ReadonlySet<string>): string {
  if (moved.size === 0) return "";
  const parts = net.switches.filter((s) => moved.has(s.id)).map((s) => `the ${s.words} ${s.action}`);
  const list = parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}` : parts[0]!;
  return `When ${list}: `;
}
