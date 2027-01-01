import { drawnReaderWire, type ReaderWire } from "./reader-models.ts";
import type { Conductor, PartSpec, TypicalSpec } from "./typical-gen/types.ts";

/**
 * A reader's cable follows the wire the reader is landed for (KAL-612 fixes 152). Fox Lane MS (blind test set 9 job 01,
 * round 2 bug 5 and round 3 bug 2): A5's OSDP reader swapped for A2's Wiegand reader landed White on Data 1 and Green on
 * Data 0, but the cable stayed L1, "Card Reader (OSDP, RS-485)", and the door's composite stayed L, "Access Control Card
 * Reader Door (OSDP)", on the Cable Schedule and the BOM.
 *
 * The codes are Plot's own (docs/spec/v2/cable-codes.md): L1 is the four-conductor OSDP reader cable (SE-011's 22/1P +
 * 18/2), L5 the six-conductor Wiegand one (22 AWG, 3 pair: Schneider's L1 on 550 Madison and Columbia), and the
 * composites are L (L1, L2, L3, L4) and LW (L5, L2, L3, L4). L5's two more conductors land on the reader's LEDs, as A2's
 * own L5 does (door-a1.ts L5_WIEGAND: Orange green LED, Brown red LED, from HID's Signo install guide PLT-03704 p.3).
 * A job's own cable codes (G4, a typed code) are its own and stay.
 */
export const READER_CABLE: Record<ReaderWire, string> = { osdp: "L1", wiegand: "L5" };
export const READER_COMPOSITE: Record<ReaderWire, string> = { osdp: "L", wiegand: "LW" };

/** The LED leads a Wiegand reader cable adds, by colour, and the terminal each lands on when the reader has it. */
const WIEGAND_LEDS: readonly (readonly [string, string])[] = [
  ["Orange", "LED (GRN)"],
  ["Brown", "LED (RED)"],
];

/** The wire a swap moved a reader from and to, or null when it is no reader or the wire stays. */
export function readerWireChange(was: PartSpec, now: PartSpec): { from: ReaderWire; to: ReaderWire } | null {
  if (was.kind !== "cardReader" || now.kind !== "cardReader") return null;
  const from = drawnReaderWire(was);
  const to = drawnReaderWire(now);
  return from && to && from !== to ? { from, to } : null;
}

/**
 * The wiring after a reader swap, with the reader's own cable recoded to the new wire's: L1 to L5 with the two LED
 * leads added, or L5 to L1 with the leads that landed on terminals the new reader lacks taken off. The same spec back
 * when the wire stays.
 */
export function withReaderCable(spec: TypicalSpec, was: PartSpec, now: PartSpec): TypicalSpec {
  const change = readerWireChange(was, now);
  if (!change) return spec;
  const fromCode = READER_CABLE[change.from];
  const toCode = READER_CABLE[change.to];
  const names = new Set(now.terminals.map((t) => t.name));
  const onReader = (k: Conductor) => k.to.some((at) => at.part === now.id);
  let changed = false;
  const cables = spec.cables.map((cable) => {
    if (cable.code.toUpperCase() !== fromCode || !cable.conductors.some(onReader)) return cable;
    changed = true;
    if (change.to === "osdp") {
      // A lead whose only landing was on the old reader's terminal has nowhere to go on an RS-485 reader.
      const kept = cable.conductors.filter((k) => !(k.to.length > 0 && k.to.every((at) => at.part === now.id && !names.has(at.terminal))));
      return { ...cable, code: toCode, conductors: kept };
    }
    const landed = new Set(spec.cables.flatMap((c) => c.conductors.flatMap((k) => k.to.filter((at) => at.part === now.id).map((at) => at.terminal))));
    const colors = new Set(cable.conductors.map((k) => k.color.toLowerCase()));
    const leds: Conductor[] = WIEGAND_LEDS.filter(([color, terminal]) => !colors.has(color.toLowerCase()) && names.has(terminal) && !landed.has(terminal)).map(([color, terminal]) => ({ color, to: [{ part: now.id, terminal }] }));
    return { ...cable, code: toCode, conductors: [...cable.conductors, ...leds] };
  });
  return changed ? { ...spec, cables } : spec;
}
