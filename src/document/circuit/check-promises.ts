import type { PartKind } from "../typical-gen/types.ts";
import type { CircuitProblem } from "./check.ts";
import type { Netlist, NetNode } from "./netlist.ts";
import { namedFailSecure, releasesOnFire } from "../typical-gen/lock-fail.ts";
import { partName } from "./plain.ts";
import { spread, type Moved } from "./walk.ts";

/**
 * What the door operation promises against what is wired, and a release
 * relay anyone can reach from outside (audit/edc-library-audit.md, B5, A7
 * and A9). Words follow docs/ui/writing-rules.md.
 */

type Out = CircuitProblem[];
const problem = (kind: CircuitProblem["kind"], key: string, text: string, start?: string): CircuitProblem => ({ kind, key, text, steps: [], edges: [], ...(start ? { start } : {}) });

const LOCKS = new Set<PartKind>(["lock", "strike", "maglock", "exitDevice"]);
const REX_PARTS = new Set<PartKind>(["rex", "pushButton", "exitDevice", "lock"]);
const RELAY = /^relay(NO|NC|C)$/;

/** The door operation's paragraph that starts with `label` ("Egress", "Fire Alarm Condition"). */
const paragraph = (net: Netlist, label: string) => net.spec.notes?.paragraphs.find((p) => p.startsWith(`${label}:`)) ?? "";

const reached = (net: Netlist, from: string, moved: Moved) => [...spread(net, from, moved, "power").keys()].map((id) => net.nodes.get(id)!);
const terminals = (net: Netlist, part: string) => [...net.nodes.values()].filter((n) => n.kind === "terminal" && n.part === part);

/** Is the part's + fed in this state? */
function fed(net: Netlist, part: string, moved: Moved): boolean {
  return terminals(net, part).some((t) => t.role === "power+" && reached(net, t.id, moved).some((n) => n.role === "source+" || n.role === "source~"));
}

/** The fire alarm paragraph says a lock lets people in: it must have a way to drop that lock's power. */
function fireRelease(net: Netlist, out: Out): void {
  const text = paragraph(net, "Fire Alarm Condition");
  if (!/free ingress|free both ways|unlocks?\b|releases?\b/i.test(text) || /^Fire Alarm Condition: For a fail-safe/i.test(text)) return;
  const fireParts = net.spec.parts.filter((p) => /fire alarm/i.test(`${p.label} ${p.keyText ?? ""}`));
  for (const lock of net.spec.parts.filter((p) => LOCKS.has(p.kind))) {
    const cables = net.spec.cables.filter((c) => c.conductors.some((k) => k.to.some((r) => r.part === lock.id)));
    // A lock power supply carries the fire alarm input (Altronix and the like); a wet access panel relay does not.
    const handled = cables.some((c) => c.fireRelease || /lock power supply/i.test(c.home ?? "")) || fireParts.length > 0;
    if (handled || !cables.some((c) => c.home)) continue;
    const name = partName(net.spec, lock.id);
    out.push(problem("unwired", `unwired:fire:${lock.id}`, `Not wired: the door operation says the ${name} releases on a fire alarm, but nothing cuts its power when the alarm goes off. Wire a fire alarm relay into its power, or change the words.`));
  }
}

/**
 * A fail-secure lock stays locked when a fire alarm cuts its power, so a Typical
 * that calls its lock fail secure cannot also say it unlocks on a fire alarm
 * (UI audit 12, Left 1). A sentence of the Fire Alarm Condition about a fail-safe lock
 * ("fail-safe lock allows free ingress", as A1 says) is not a promise about this one.
 */
function failSecureRelease(net: Netlist, out: Out): void {
  const locks = net.spec.parts.filter((p) => LOCKS.has(p.kind));
  if (!namedFailSecure(locks)) return;
  const words = paragraph(net, "Fire Alarm Condition").replace(/^Fire Alarm Condition:\s*/, "");
  const promise = words.split(/(?<=\.)\s+/).filter((s) => !/fail[- ]?safe/i.test(s)).join(" ");
  const lock = locks.find((p) => namedFailSecure([p])) ?? locks[0]!;
  const cables = net.spec.cables.filter((c) => c.conductors.some((k) => k.to.some((r) => r.part === lock.id)));
  if (!releasesOnFire([], cables, promise)) return;
  const name = partName(net.spec, lock.id);
  out.push(problem("lockType", `lockType:${lock.id}`, `Lock type clash: the ${name} is fail secure, so it stays locked when a fire alarm cuts its power, but this Typical says it unlocks on a fire alarm. Use a fail-safe lock, or change the fire alarm words.`));
}

/** "provides request-to-exit signal": some REX contact must reach the panel. */
function rexSignal(net: Netlist, states: Moved[], out: Out): void {
  if (!/request-to-exit signal/i.test(paragraph(net, "Egress"))) return;
  const contacts = net.spec.parts.filter((p) => REX_PARTS.has(p.kind)).flatMap((p) => terminals(net, p.id).filter((t) => RELAY.test(t.role ?? "")));
  const wired = contacts.some((t) => states.some((moved) => reached(net, t.id, moved).some((n) => n.kind === "home")));
  if (!wired) out.push(problem("unwired", "unwired:rex-signal", "Not wired: the door operation says a request-to-exit device signals the panel, but no REX contact is wired to the panel."));
}

/** "break(s) power to the ... lock directly": some REX device's switch must drop the lock when it moves. */
function rexBreaksPower(net: Netlist, out: Out): void {
  if (!/break[s]? power to the/i.test(paragraph(net, "Egress"))) return;
  const rexSwitches = net.switches.filter((s) => REX_PARTS.has(net.spec.parts.find((p) => p.id === s.part)?.kind ?? "lock") && !LOCKS.has(net.spec.parts.find((p) => p.id === s.part)?.kind ?? "rex"));
  for (const lock of net.spec.parts.filter((p) => LOCKS.has(p.kind))) {
    if (!fed(net, lock.id, new Set())) continue;
    if (rexSwitches.some((s) => !fed(net, lock.id, new Set([s.id])))) continue;
    out.push(problem("unwired", `unwired:rex-power:${lock.id}`, `Not wired: the door operation says the REX breaks the ${partName(net.spec, lock.id)}'s power, but no REX contact is in its power.`));
  }
}

/** A relay on a part mounted on the unsecured side, wired to the panel or a lock: shorting it from outside opens the door. */
function exposedRelease(net: Netlist, states: Moved[], out: Out): void {
  for (const p of net.spec.parts.filter((q) => q.face === "entry")) {
    const relays = terminals(net, p.id).filter((t) => RELAY.test(t.role ?? ""));
    const hit = (t: NetNode) => states.some((moved) => reached(net, t.id, moved).some((n) => n.kind === "home" || (n.kind === "terminal" && n.part !== p.id && LOCKS.has(net.spec.parts.find((q) => q.id === n.part)?.kind ?? "rex"))));
    const t = relays.find(hit);
    if (!t) continue;
    const set = net.spec.parts.find((q) => q.id === p.id)?.terminals.find((x) => x.name === t.terminal)?.contact?.toLowerCase() ?? "relay";
    const name = partName(net.spec, p.id);
    out.push(problem("exposed", `exposed:${p.id}`, `Exposed release: the ${name}'s ${set} is on the unsecured side and wired to open the door. Anyone who takes the ${name} off the wall can short its wires and get in. Move the release relay to the secure side.`, t.id));
  }
}

export function promiseChecks(net: Netlist, states: Moved[]): Out {
  const out: Out = [];
  fireRelease(net, out);
  failSecureRelease(net, out);
  rexSignal(net, states, out);
  rexBreaksPower(net, out);
  exposedRelease(net, states, out);
  return out;
}
