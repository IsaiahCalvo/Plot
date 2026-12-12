import { deviceField, NO_LOCK, READER_SWAP_ONLY, type Device } from "./device.ts";

/**
 * A takeover door: it keeps its lock, contact, REX, box, power and wiring and takes only a new reader, said on its
 * Hardware field ("Existing, reader swap only", "Takeover"). Pinelands (hub job 161 gaps 1-2): 42 such doors bought
 * DS160s, contacts, boxes and AL600s, and their old REX sensors overloaded an AC42's AUX.
 */
export function readerSwapOnly(device: Device): boolean {
  return READER_SWAP_ONLY.test(deviceField(device, "hardware").trim());
}

/**
 * A door with no lock: an intercom that only shows the door and alerts on its contact, Hardware "No lock" or "Monitor
 * only" (Paterson, hub job 164 gap 2: two TD33s with no lock bought an IOX relay and an AL600 output each).
 */
export function doorHasNoLock(device: Device): boolean {
  return NO_LOCK.test(deviceField(device, "hardware").trim());
}
