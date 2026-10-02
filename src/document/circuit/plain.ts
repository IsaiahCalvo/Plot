import type { PartKind, PartSpec, TypicalSpec } from "../typical-gen/types.ts";
import type { NetEdge, Netlist, NetNode, Switch } from "./netlist.ts";
import { homeName, nodeWords } from "./words.ts";

/**
 * Plain words for the checker's findings (docs/ui/writing-rules.md): a part
 * is "the push button", not "the Pneumatic Push Button"; a finding is one
 * headline sentence, and its path is a short list of steps, one hop each.
 */

const NAME: Partial<Record<PartKind, string>> = {
  cardReader: "card reader",
  doorContact: "door contact",
  rex: "REX sensor",
  lock: "lock",
  strike: "strike",
  maglock: "maglock",
  pushButton: "push button",
  exitDevice: "exit device",
  glassBreak: "break glass station",
  turnstile: "turnstile",
  powerSupply: "power supply",
  doorOperator: "door operator",
  actuator: "push plate",
  powerTransfer: "power transfer hinge",
  camera: "camera",
  intercom: "intercom",
  speaker: "speaker",
  horn: "horn",
  strobe: "strobe",
  siren: "siren",
  attenuator: "volume control",
  callSwitch: "call switch",
  amplifier: "amplifier",
  pagingInterface: "paging interface",
  surgeProtector: "surge protector",
  mediaConverter: "media converter",
  mainUnit: "main unit",
  donorAntenna: "donor antenna",
  serverAntenna: "dome antenna",
  splitter: "splitter",
  battery: "battery",
};

function kindName(p: PartSpec): string | undefined {
  if (p.kind === "rex" && /motion/i.test(p.label)) return "motion sensor";
  if (p.kind === "glassBreak" && /detector/i.test(p.label)) return "glass break detector";
  return NAME[p.kind];
}

/** "the push button"; the part's own label when two parts would share a name. */
export function partName(spec: TypicalSpec, partId: string | undefined): string {
  const p = spec.parts.find((x) => x.id === partId);
  if (!p) return "a part that is gone";
  const name = kindName(p);
  const shared = name && spec.parts.filter((x) => kindName(x) === name).length > 1;
  return name && !shared ? name : p.label;
}

export const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const sign = (s: string) => s.replace(/(^|\s)-$/, "$1−");

/** A terminal's short name: "+" for power, "relay 2 NC" for a relay, else its printed words ("NO 2", "REX NO", "RS-485 B"). */
export function terminalName(spec: TypicalSpec, partId: string | undefined, terminal: string | undefined): string {
  const t = spec.parts.find((x) => x.id === partId)?.terminals.find((x) => x.name === terminal);
  if (t?.role === "power+" || t?.role === "source+") return "+";
  if (t?.role === "power-" || t?.role === "source-") return "−";
  if (t?.role?.startsWith("relay") && t.contact) return t.name.replace(/^Relay\b/, "relay");
  return sign(t?.text ?? terminal ?? "");
}

/** "the push button's NO 2", "the maglock's +". */
export function terminalPhrase(spec: TypicalSpec, n: NetNode): string {
  return `the ${partName(spec, n.part)}'s ${terminalName(spec, n.part, n.terminal)}`;
}

/** "the access control panel" for a home end. */
export function homePhrase(spec: TypicalSpec, n: NetNode): string {
  const c = spec.cables.find((x) => x.id === n.cable);
  return `the ${homeName(c?.home ?? n.words).toLowerCase()}`;
}

/** "L2 Red" for a home end's or a conductor's wire. */
export function wireOf(spec: TypicalSpec, n: { cable?: string; conductor?: number }): string {
  const c = spec.cables.find((x) => x.id === n.cable);
  return `${c?.code ?? ""} ${c?.conductors[n.conductor ?? 0]?.color ?? ""}`.trim();
}

/** "you press the push button", "the motion sensor's relay 2 trips". */
function switchClause(spec: TypicalSpec, s: Switch): string {
  const p = spec.parts.find((x) => x.id === s.part);
  const name = partName(spec, s.part);
  const set = s.words.match(/\b(Relay \d+)$/)?.[1]?.toLowerCase();
  if (p?.kind === "pushButton" || p?.kind === "actuator") return `you press the ${name}`;
  if (p?.kind === "exitDevice") return `you push the ${name}'s bar`;
  if (p?.kind === "doorContact") return "the door opens";
  if (p?.kind === "rex" || p?.kind === "glassBreak") return `the ${name}${set ? `'s ${set}` : ""} trips`;
  return `the ${name}'s switch moves`;
}

/** "when you press the push button", or "all the time" with nothing moved. */
export function whenWords(net: Netlist, moved: ReadonlySet<string>): string {
  if (moved.size === 0) return "all the time";
  const parts = net.switches.filter((s) => moved.has(s.id)).map((s) => switchClause(net.spec, s));
  return `when ${parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}` : parts[0]}`;
}

/** One step for a node on a path, or "" for a conductor's own middle. */
function stepWords(net: Netlist, n: NetNode): string {
  if (n.kind === "terminal") return `${cap(partName(net.spec, n.part))} ${terminalName(net.spec, n.part, n.terminal)}`;
  if (n.kind === "home") {
    // A controller's own terminal reads after the sign: "Access Control Panel +, NC terminal".
    const c = net.spec.cables.find((x) => x.id === n.cable);
    const at = c?.homeTerminals?.[c.conductors[n.conductor ?? 0]?.color ?? ""];
    if (!at || /^[+-]$/.test(at) || !c?.home) return nodeWords(n);
    const sign = n.role === "source+" ? " +" : n.role === "source-" ? " −" : "";
    return `${homeName(c.home)}${sign}, ${at} terminal`;
  }
  if (n.kind === "splice") return "Splice in the junction box";
  if (n.kind === "jack") return cap(partName(net.spec, n.part));
  return "";
}

const WIRES = new Set(["conductor", "splice", "plug"]);

/** A path as steps, one hop per line: "Access Control Panel + (L2 Red)", "Splice in the junction box (D1 Green to L2 Black)". */
export function pathSteps(net: Netlist, start: string, edges: readonly NetEdge[]): string[] {
  const out: string[] = [];
  let at = start;
  let wireIn = "";
  const wireAfter = (i: number) => {
    for (let j = i; j < edges.length; j++) {
      const e = edges[j]!;
      if (e.kind === "conductor") return e.words;
      if (!WIRES.has(e.kind)) return "";
    }
    return "";
  };
  const visit = (n: NetNode, i: number) => {
    const words = stepWords(net, n);
    if (!words) return;
    const out1 = wireAfter(i);
    const wires = n.kind === "splice" ? (wireIn && out1 && wireIn !== out1 ? `${wireIn} to ${out1}` : "") : wireIn || out1;
    out.push(wires ? `${words} (${wires})` : words);
    wireIn = "";
  };
  visit(net.nodes.get(at)!, 0);
  edges.forEach((e, i) => {
    if (e.kind === "conductor") wireIn = e.words;
    if (e.kind === "contact") {
      const t = net.nodes.get(e.a)!;
      const set = net.spec.parts.find((p) => p.id === t.part)?.terminals.find((x) => x.name === t.terminal)?.contact;
      out.push(`Through the ${partName(net.spec, t.part)}'s ${set ? `${set.toLowerCase()} ` : ""}${e.words}`);
    }
    if (e.kind === "factory") out.push(`Through the ${partName(net.spec, net.nodes.get(e.a)?.part)}'s ${e.words}`);
    if (e.kind === "via") out.push(cap(partName(net.spec, net.nodes.get(e.b)?.part ?? net.nodes.get(e.a)?.part)));
    if (e.kind === "resistor") out.push(cap(e.words));
    at = e.a === at ? e.b : e.a;
    visit(net.nodes.get(at)!, i + 1);
  });
  return out.filter((s, i) => s !== out[i - 1]);
}
