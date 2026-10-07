import type { Box } from "../document/shapes.ts";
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

type Entry = { readonly pin: Pin } | { readonly at: { xIn: number; yIn: number } };

const pins = new Map<string, Entry>();

export function pinKey(items: readonly { kind: string; id: string }[]): string {
  return items.map((item) => `${item.kind}:${item.id}`).sort().join("|");
}

/** The pin for this pick, read against the box it is drawn on. */
export function pinFor(key: string, box?: Box): Pin {
  const entry = pins.get(key);
  if (!entry) return CENTER_PIN;
  if ("pin" in entry) return entry.pin;
  if (!box) return CENTER_PIN;
  const pin = pinFrom(box, entry.at);
  setPin(key, pin);
  return pin;
}

export function setPin(key: string, pin: Pin): void {
  if (isCenterPin(pin)) pins.delete(key);
  else pins.set(key, { pin });
}

/** Keep the pin on this spot of the paper; the next read fits it to the new box. */
export function holdPinAt(key: string, at: { xIn: number; yIn: number }): void {
  if (pins.has(key)) pins.set(key, { at });
}

export function resetPin(key: string): void {
  pins.delete(key);
}

/** True once he has moved this pick's pin off the center. */
export function hasMovedPin(key: string): boolean {
  return pins.has(key);
}

/** Test hook: forget every pin. */
export function clearPins(): void {
  pins.clear();
}
