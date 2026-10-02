import type { PartSpec, TermRef, TypicalSpec } from "./typical-gen/types.ts";
import { terminalText, type Landing } from "./typical-wiring.ts";

/**
 * What the terminal editor warns about, in words for Isaiah: a conductor
 * landed nowhere (and not marked spare), two wires on one terminal, and a
 * wire still pointing at a terminal that is gone. Each carries enough to
 * offer its fix.
 */

export type WiringWarning =
  | { readonly kind: "unlanded"; readonly text: string; readonly cable: string; readonly conductor: number }
  | { readonly kind: "missing"; readonly text: string; readonly cable: string; readonly conductor: number }
  | { readonly kind: "twice"; readonly text: string; readonly part: string; readonly terminal: string };

/** Parts a conductor can land on: devices, not the box, the hinge or a jack-only outlet. */
export function landingParts(spec: TypicalSpec): PartSpec[] {
  return spec.parts.filter((p) => !p.role || p.role === "device");
}

function refWords(spec: TypicalSpec, ref: TermRef): string {
  const part = spec.parts.find((p) => p.id === ref.part);
  const terminal = part?.terminals.find((t) => t.name === ref.terminal);
  return `${terminal ? terminalText(terminal) : ref.terminal} on the ${part?.label ?? ref.part}`;
}

export function wiringWarnings(spec: TypicalSpec, onlyPart?: string): WiringWarning[] {
  const out: WiringWarning[] = [];
  const seen = new Map<string, string[]>();
  for (const cable of spec.cables) {
    if (cable.plugTo) continue;
    cable.conductors.forEach((conductor, index) => {
      const who = `${conductor.color} of ${cable.code}`;
      // A conductor joined at a junction-box splice is landed there (SE-011 B4's L2 onto the button's D1).
      const spliced = (spec.boxSplices ?? []).some((s) => s.ends.some((e) => e.cable === cable.id && e.color === conductor.color));
      if (conductor.to.length === 0 && !conductor.spare && !spliced) {
        out.push({ kind: "unlanded", text: `${who} is landed nowhere. Land it on a terminal or mark it spare.`, cable: cable.id, conductor: index });
      }
      for (const ref of conductor.to) {
        const part = spec.parts.find((p) => p.id === ref.part);
        if (!part?.terminals.some((t) => t.name === ref.terminal)) {
          out.push({ kind: "missing", text: `${who} is landed on ${ref.terminal}, which the ${part?.label ?? ref.part} no longer has.`, cable: cable.id, conductor: index });
          continue;
        }
        const key = `${ref.part}\u0000${ref.terminal}`;
        seen.set(key, [...(seen.get(key) ?? []), who]);
      }
    });
  }
  for (const [key, wires] of seen) {
    if (wires.length < 2) continue;
    const [part, terminal] = key.split("\u0000") as [string, string];
    out.push({ kind: "twice", text: `${refWords(spec, { part, terminal })} has ${wires.length} wires: ${wires.join(" and ")}.`, part, terminal });
  }
  if (!onlyPart) return out;
  // For one part: its own doubled terminals, and the cables that land on it (or that land nowhere yet).
  const touches = new Set(spec.cables.filter((c) => c.conductors.some((k) => k.to.some((r) => r.part === onlyPart)) || c.conductors.every((k) => k.to.length === 0)).map((c) => c.id));
  return out.filter((w) => (w.kind === "twice" ? w.part === onlyPart : touches.has(w.cable)));
}

/** A conductor's landing as the dropdown reads it. */
export function landingOf(spec: TypicalSpec, cable: string, conductor: number): Landing {
  const k = spec.cables.find((c) => c.id === cable)?.conductors[conductor];
  if (!k) return "none";
  if (k.to[0]) return k.to[0];
  return k.spare ? "spare" : "none";
}

export function landingKey(landing: Landing): string {
  return typeof landing === "string" ? landing : JSON.stringify([landing.part, landing.terminal]);
}

export function landingFromKey(key: string): Landing {
  if (key === "spare" || key === "none") return key;
  const [part, terminal] = JSON.parse(key) as [string, string];
  return { part, terminal };
}
