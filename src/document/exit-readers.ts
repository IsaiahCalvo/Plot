import type { TypicalSpec } from "./typical-gen/types.ts";
import { keyNumbers } from "./typical-gen/parts.ts";
import type { Typical, TypicalPart } from "./typicals.ts";

/**
 * An exit reader is a door's second reader: it reads out of a door that already has its lock, contact, REX and box
 * (Lopatcong MS, blind test round 2 bug 1: two readers at D-1-01, both given B5, bought two maglocks, two push buttons,
 * three REX and three contacts for one door, and the "D-1-01 Exit" row printed a whole hardware set). Whatever Typical
 * it carries, it takes only that Typical's reader: its own reader port, its reader cable and its reader. One door has one
 * set of hardware, whether it reads in, out or both (EDC's Lopatcong layout: "a reader on both sides of the door";
 * Haledon 98 and Hardyston 129, whose exit readers EDC drew as readers only).
 */

const READER_KINDS: ReadonlySet<string> = new Set(["cardReader"]);

/** The reader parts of a Typical's wiring, and the boxes they sit in. Empty when it draws no reader. */
function readerPartIds(wiring: TypicalSpec): Set<string> {
  const readers = wiring.parts.filter((part) => READER_KINDS.has(part.kind));
  return new Set([...readers.map((part) => part.id), ...readers.flatMap((part) => (part.within ? [part.within] : []))]);
}

/**
 * The wiring an exit reader lands: its Typical's reader parts and the cables that reach them, nothing of the door's
 * lock, contact, REX or box. A Typical that draws no reader is left whole.
 */
export function exitReaderWiring(wiring: TypicalSpec | undefined): TypicalSpec | undefined {
  if (!wiring) return wiring;
  const keep = readerPartIds(wiring);
  if (keep.size === 0) return wiring;
  const parts = wiring.parts.filter((part) => keep.has(part.id));
  const cables = wiring.cables.filter((cable) => cable.conductors.some((conductor) => conductor.to.some((end) => keep.has(end.part))));
  const deviceOrder = wiring.deviceOrder?.filter((id) => keep.has(id));
  return { ...wiring, parts, cables, ...(deviceOrder ? { deviceOrder } : {}), ...(wiring.boxSplices ? { boxSplices: [] } : {}) };
}

/** The cable codes an exit reader pulls: those that reach its Typical's reader. Null when its Typical draws no reader. */
export function exitReaderCableCodes(typical: Typical | null | undefined): ReadonlySet<string> | null {
  const wiring = typical?.wiring;
  if (!wiring || readerPartIds(wiring).size === 0) return null;
  return new Set(exitReaderWiring(wiring)!.cables.map((cable) => cable.code));
}

/** Whether an exit reader buys this row of its Typical: the reader's own rows, never the door's hardware. */
export function exitReaderBuys(typical: Typical, part: TypicalPart): boolean {
  const wiring = typical.wiring;
  if (wiring && readerPartIds(wiring).size > 0) {
    const keys = keyNumbers(wiring);
    const drawn = wiring.parts.filter((one) => keys.get(one.id) === part.key);
    if (drawn.length > 0) return drawn.some((one) => readerPartIds(wiring).has(one.id));
  }
  return /\breader\b/i.test(part.description);
}
