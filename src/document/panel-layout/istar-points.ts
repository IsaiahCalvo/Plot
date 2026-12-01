import type { CableSpec, Conductor, TypicalSpec } from "../typical-gen/types.ts";
import { ISTAR_I8, ISTAR_R8, type Board } from "./catalog.ts";

/**
 * Door alarms (E4) and door monitor points (E1) on a Software House iSTAR panel land on I/8 inputs and R/8 relays in a
 * termination box beside the panel, never on a reader port (catalog.ts ISTAR_I8; Yonkers Community School 35, SE-705
 * p. 24: each iLDA's ALARM and BYPASS on two I/8 inputs, SHUNT/SILENCE on an R/8 relay, power from lock power).
 */

/** What one home-run conductor of a monitor door carries to the panel. */
export interface PointRole {
  readonly kind: "input" | "relay" | "power";
  /** The point's name on the door's part: "Alarm", "Bypass", "Shunt", "Contact". */
  readonly name: string;
  /** The pair's second wire: the relay's C, the input's return, the supply's minus. */
  readonly second: boolean;
}

/** The role of a conductor, read from the terminal it lands on at the door. Null for a spare. */
export function pointRole(spec: TypicalSpec, k: Conductor): PointRole | null {
  if (k.spare || k.to.length === 0) return null;
  const at = k.to[0]!;
  const part = spec.parts.find((p) => p.id === at.part);
  const term = part?.terminals?.find((t) => t.name === at.terminal);
  const role = term?.role ?? "";
  if (role === "power+" || role === "power-") return { kind: "power", name: "Power", second: role === "power-" };
  if (role === "relayNO" || role === "relayNC" || role === "relayC") return { kind: "input", name: term?.contact ?? at.terminal.replace(/\s+(NO|NC|C)$/, ""), second: role === "relayC" };
  // A relay output from the panel that silences or shunts the door's alarm (iLDA SHUNT/SILENCE).
  if (/shunt|silence/i.test(at.terminal)) return { kind: "relay", name: "Shunt", second: /com/i.test(at.terminal) };
  // A door contact on its own run: one input, its two wires.
  if (part?.kind === "doorContact") return { kind: "input", name: "Contact", second: /^c(om)?$/i.test(at.terminal) || /black|green/i.test(k.color) };
  return null;
}

/** The home-run cables of a monitor door that reach the panel. */
const homeCables = (spec: TypicalSpec): CableSpec[] => spec.cables.filter((c) => c.home && !c.plugTo);

/** The inputs and relays one monitor door takes, by name, in conductor order. */
export function doorPoints(spec: TypicalSpec | null | undefined): { readonly inputs: string[]; readonly relays: string[] } {
  const inputs: string[] = [];
  const relays: string[] = [];
  if (!spec) return { inputs: ["Contact"], relays };
  for (const cable of homeCables(spec)) {
    for (const k of cable.conductors) {
      const role = pointRole(spec, k);
      if (role?.kind === "input" && !inputs.includes(role.name)) inputs.push(role.name);
      if (role?.kind === "relay" && !relays.includes(role.name)) relays.push(role.name);
    }
  }
  return { inputs: inputs.length > 0 || relays.length > 0 ? inputs : ["Contact"], relays };
}

/** The I/8 and R/8 modules a panel's monitor doors need, eight points to a module. */
export function istarPointBoards(specs: readonly (TypicalSpec | null | undefined)[]): Board[] {
  const points = specs.map(doorPoints);
  const inputs = points.reduce((sum, p) => sum + p.inputs.length, 0);
  const relays = points.reduce((sum, p) => sum + p.relays.length, 0);
  const each = (board: Board) => board.points ?? 8;
  return [
    ...Array.from({ length: Math.ceil(inputs / each(ISTAR_I8)) }, () => ISTAR_I8),
    ...Array.from({ length: Math.ceil(relays / each(ISTAR_R8)) }, () => ISTAR_R8),
  ];
}
