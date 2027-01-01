import type { Box, Shape } from "../document/shapes.ts";
import { CENTER_PIN, isCenterPin, pinFrom, type Pin } from "./handle-kit.ts";

/**
 * Where each pick's Visio pin sits, as fractions of its box. It lives on the
 * desk, not in the job: a Shape in Plot keeps no angle of its own, so the pin
 * is a working aid for the next turn or resize.
 *
 * A pick is keyed by what is in it, so moving a Shape keeps its pin (the
 * fractions ride with the box), and picking something else shows a fresh pin
 * in the center. A double-click on the pin puts it back (ruling 2).
 *
 * A turn about the pin leaves the pin where it was on the paper while the box
 * round the pick changes. `holdPinAt` records that spot, and the next read
 * with the new box turns it back into fractions.
 */

type Entry = { readonly pin: Pin } | { readonly at: { xIn: number; yIn: number }; readonly turning?: boolean };

const pins = new Map<string, Entry>();

/**
 * The pin each box a pick has had last read, so Undo and Redo of a turn put
 * the pin back where it was with the Shape, as Visio's pin goes back with its
 * shape. A turn changes the box round the pick; going back to that box brings
 * its pin back. A pin he places by hand starts the list afresh.
 */
const seen = new Map<string, Map<string, Pin>>();
/** The box the pick's pin was last read on. */
const readOn = new Map<string, string>();

const boxSig = (box: Box): string => [box.xIn, box.yIn, box.widthIn, box.heightIn].map((n) => n.toFixed(4)).join(",");

export function pinKey(items: readonly { kind: string; id: string }[]): string {
  return items.map((item) => `${item.kind}:${item.id}`).sort().join("|");
}

/** The pin for this pick, read against the box it is drawn on. */
export function pinFor(key: string, box?: Box): Pin {
  const sig = box ? boxSig(box) : null;
  const entry = pins.get(key);
  const before = sig && readOn.get(key) !== sig ? seen.get(key)?.get(sig) : undefined;
  if (before && !(entry && "at" in entry)) {
    pins.set(key, { pin: before });
    readOn.set(key, sig!);
    return before;
  }
  if (!entry) return CENTER_PIN;
  let pin: Pin;
  if ("pin" in entry) pin = entry.pin;
  else if (!box) return CENTER_PIN;
  else {
    pin = pinFrom(box, entry.at);
    // While the pick turns its box changes every frame; the pin holds its spot on the paper.
    if (entry.turning) return pin;
    pins.set(key, { pin });
  }
  if (sig) {
    readOn.set(key, sig);
    if (!seen.has(key)) seen.set(key, new Map());
    seen.get(key)!.set(sig, pin);
  }
  return pin;
}

/** He placed the pin: it holds from here, and older boxes forget theirs. */
export function setPin(key: string, pin: Pin): void {
  seen.delete(key);
  readOn.delete(key);
  if (isCenterPin(pin)) pins.delete(key);
  else pins.set(key, { pin });
}

/**
 * Keep the pin on this spot of the paper; the next read fits it to the new box.
 * `turning`: a turn is live, so every read fits it again until the turn ends
 * (Visio's pin stays put while the shape swings round it).
 */
export function holdPinAt(key: string, at: { xIn: number; yIn: number }, turning = false): void {
  if (pins.has(key)) pins.set(key, turning ? { at, turning } : { at });
}

/** The turn is over (dropped or called off): turning pins fit the box again on their next read. */
export function endTurnHolds(): void {
  for (const [key, entry] of pins) if ("at" in entry && entry.turning) pins.set(key, { at: entry.at });
}

export function resetPin(key: string): void {
  pins.delete(key);
  seen.delete(key);
  readOn.delete(key);
}

/** True once he has moved this pick's pin off the center. */
export function hasMovedPin(key: string): boolean {
  return pins.has(key);
}

/** A lone Shape's pin is saved on it (Shape.pin, shares of its framed box), as a Device's is. */
export function shapePin(shape: Shape): Pin {
  return shape.pin ?? CENTER_PIN;
}

/** Test hook: forget every pin. */
export function clearPins(): void {
  pins.clear();
  seen.clear();
  readOn.clear();
}
