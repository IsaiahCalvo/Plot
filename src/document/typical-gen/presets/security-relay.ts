import type { CableSpec, PartSpec, TypicalSpec } from "../types.ts";

/**
 * Verkada's security relay (ACC-IOX-RELAY) drawn on an intercom door whose Bill of Materials buys one (KAL-612 fixes 36,
 * blind test 2 job 09 bug 2: the BOM bought it, the detail did not draw it). EDC buys one IOX relay a Verkada intercom
 * door: Berje Carteret (hub job 136 gap 5), Hardyston (129), OLSS (138), Union Catholic (147), Beaufort (blind test 2
 * job 01, A39).
 *
 * Verkada ACC-IOX-RELAY install guide (docs.verkada.com, read 2026-11-23): p.7 "install it on the secure side of the
 * door, on its mount plate or in a junction box"; p.10 it talks to the intercom over RS-485 only, White = A, Green = B;
 * p.6 12 VDC in, 20 W max, from its own supply; its output is dry at 1 A, 30 VDC with the output switch set to dry.
 * So the relay sits in the door's junction box above the ceiling, on the intercom's RS-485, and its dry contact takes
 * the place of the intercom's relay 1 on the release pair. The release pair's home run, its code and its far end stay
 * as they were, so the Cable Schedule and the device's cables agree with the drawing.
 */

export const SECURITY_RELAY: PartSpec = {
  id: "SR",
  kind: "other",
  label: "Security Relay",
  nameLines: ["Security", "Relay"],
  keyText: "Security Relay, Verkada ACC-IOX-RELAY, in the junction box on the secure side",
  productId: "Verkada ACC-IOX-RELAY",
  byOthers: false,
  // ACC-IOX-RELAY datasheet p.1: 3.1 x 1.2 in, 1.9 in long.
  size: { w: 1.2, h: 3.1, d: 1.9 },
  mount: { heightIn: -18, ref: "ceiling" },
  slot: "aboveCeiling",
  face: "exit",
  // In this order, first in the wiring row, the release pair and the RS-485 pair cross least.
  terminals: [
    { name: "NO", role: "relayNO", contact: "Output" },
    { name: "COM", role: "relayC", contact: "Output" },
    { name: "B", role: "signal" },
    { name: "A", role: "signal" },
  ],
  internals: [{ kind: "contactNO", terminals: ["NO", "COM"], caption: "Output" }],
};

const RELAY_TERMINAL = /^(relay 1 )?(no|com|nc)$/i;

/** The release pair: a home-run cable whose conductors land on the intercom's relay 1. */
function releaseCable(spec: TypicalSpec): CableSpec | undefined {
  return spec.cables.find((cable) => !!cable.home && cable.conductors.length > 0 && cable.conductors.every((k) => k.to.length > 0 && k.to.every((to) => to.part === "IC" && RELAY_TERMINAL.test(to.terminal))));
}

/**
 * True when the intercom's own relay releases something: a conductor lands on one of its relay terminals, or a security
 * relay is drawn in its place or a run homes to one. An intercom on PoE alone that unlocks a panel door through Command wires no relay, so it
 * buys no security relay and runs no relay into that door (blind test set 4 job 02, bugs 1 and 2).
 */
export function intercomWiresRelay(spec: Pick<TypicalSpec, "parts" | "cables" | "jumpers">): boolean {
  if (spec.parts.some((part) => part.id === "SR" || /ACC-IOX-RELAY/i.test(part.productId ?? ""))) return true;
  // A39: the security relay hangs in the closet and the lock run homes to it.
  if (spec.cables.some((cable) => /security relay|ACC-IOX-RELAY/i.test(cable.home ?? ""))) return true;
  const relayTerminals = new Map(spec.parts.filter((part) => part.kind === "intercom").map((part) => [part.id, new Set(part.terminals.filter((t) => /^relay(NO|NC|C)$/.test(t.role ?? "")).map((t) => t.name))]));
  return spec.cables.some((cable) => cable.conductors.some((k) => k.to.some((to) => relayTerminals.get(to.part)?.has(to.terminal) ?? false)))
    || (spec.jumpers ?? []).some((j) => [j.a, j.b].some((end) => relayTerminals.get(end.part)?.has(end.terminal) ?? false));
}

/** The intercom's RS-485 terminals, A then B, or null when it has none. */
function rs485(spec: TypicalSpec): [string, string] | null {
  const terminals = spec.parts.find((part) => part.id === "IC")?.terminals ?? [];
  const a = terminals.find((t) => /^RS-485 A/i.test(t.name));
  const b = terminals.find((t) => /^RS-485 B/i.test(t.name));
  return a && b ? [a.name, b.name] : null;
}

/** True when this intercom door can draw the relay: a release pair on relay 1, RS-485 on the intercom, and no relay drawn yet. */
export function takesSecurityRelay(spec: TypicalSpec): boolean {
  if (spec.parts.some((part) => part.id === "SR" || /ACC-IOX-RELAY/i.test(part.productId ?? ""))) return false;
  // An existing intercom (A40) keeps its own relay: the job buys no security relay for it. A new one on a reused pair
  // (A22) still takes one, its output on the old pair.
  if (spec.parts.some((part) => part.id === "IC" && (part.existing || part.byOthers))) return false;
  if (spec.cables.some((cable) => /security relay|ACC-IOX-RELAY/i.test(cable.home ?? ""))) return false;
  return !!releaseCable(spec) && !!rs485(spec);
}

/** The door with the relay in its box: RS-485 from the intercom to the relay, and the release pair on the relay's dry output. */
export function withSecurityRelay(spec: TypicalSpec): TypicalSpec {
  const release = releaseCable(spec);
  const link = rs485(spec);
  if (!takesSecurityRelay(spec) || !release || !link) return spec;
  const onRelay = (terminal: string) => (/nc$/i.test(terminal) ? "COM" : /no$/i.test(terminal) ? "NO" : "COM");
  const moved: CableSpec = { ...release, conductors: release.conductors.map((k) => ({ ...k, to: k.to.map((to) => ({ part: "SR", terminal: onRelay(to.terminal) })) })) };
  // A short pair in the box, the intercom's RS-485 to the relay (p.10: White = A, Green = B).
  const bus = [
    { a: { part: "IC", terminal: link[0] }, b: { part: "SR", terminal: "A" }, color: "White" },
    { a: { part: "IC", terminal: link[1] }, b: { part: "SR", terminal: "B" }, color: "Green" },
  ];
  const box = spec.parts.findIndex((part) => part.id === "JB");
  const parts = box < 0 ? [...spec.parts, SECURITY_RELAY] : [...spec.parts.slice(0, box), SECURITY_RELAY, ...spec.parts.slice(box)];
  const words = [
    `Security Relay Terminations (ACC-IOX-RELAY install guide pp.6-11), in the junction box on the secure side: White A, Green B from the intercom's RS-485. ${release.code}: Red NO, Black COM. Set its output switch to dry.`,
    "Security Relay Power: 12 VDC, 20 W max, from its own 12 VDC supply (by others), such as Verkada's ACC-WA-30W/12V (install guide p.6).",
  ];
  return {
    ...spec,
    parts,
    cables: spec.cables.map((cable) => (cable === release ? moved : cable)),
    jumpers: [...(spec.jumpers ?? []), ...bus],
    ...(spec.deviceOrder ? { deviceOrder: ["SR", ...spec.deviceOrder] } : {}),
    ...(spec.notes ? { notes: { ...spec.notes, paragraphs: [...spec.notes.paragraphs, ...words] } } : {}),
    // The intercom no longer switches the lock: the relay on the secure side does (Verkada's reason for the relay).
    circuitExceptions: (spec.circuitExceptions ?? []).filter((exception) => exception.key !== "exposed:IC"),
  };
}
