import type { CableSpec, PartSpec, TypicalSpec } from "../src/document/typical-gen/index.ts";
import { applyWiringEdit } from "../src/document/typical-wiring-edit.ts";

/** Test helper: grow a part by one terminal the way the terminal editor does. */

const COLORS = ["Blue", "Orange", "Yellow", "Violet", "Gray", "Brown", "Pink", "Tan", "Red", "Black"];

/** Add one terminal; when `wire` is set, land a new conductor of the part's first cable on it. */
export function growPart(spec: TypicalSpec, partId: string, wire: boolean): TypicalSpec {
  const before = spec.parts.find((p) => p.id === partId)!;
  let next = applyWiringEdit(spec, { op: "addTerminal", part: partId });
  const added = next.parts.find((p) => p.id === partId)!.terminals.at(-1)!;
  next = { ...next, parts: next.parts.map((p): PartSpec => (p.id === partId ? { ...p, showAllTerminals: true } : p)) };
  if (!wire) return next;
  // Wire it from the cable on the nearest terminal before it: a cable whose pins
  // straddle another cable's cannot fan out without a crossing, on paper or in Schneider's sets.
  const lands = (c: CableSpec, name: string) => c.conductors.some((k) => k.to.some((t) => t.part === partId && t.terminal === name));
  const near = [...before.terminals].reverse().find((t) => next.cables.some((c) => lands(c, t.name)));
  const cable = near && next.cables.find((c) => lands(c, near.name));
  if (!cable) return next;
  const color = COLORS[(before.terminals.length + cable.conductors.length) % COLORS.length]!;
  const grown: CableSpec = { ...cable, conductors: [...cable.conductors, { color, to: [{ part: partId, terminal: added.name }] }] };
  return { ...next, cables: next.cables.map((c) => (c.id === cable.id ? grown : c)) };
}

