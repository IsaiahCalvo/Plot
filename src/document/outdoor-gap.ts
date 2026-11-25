import { deviceField, type Device } from "./device.ts";

/**
 * Wireless locks across an outdoor gap from their gateway (blind test set 4 job 01, gap 2). Schlage gives the
 * PIM400-485 200 ft "through normal walls", inside one building and on the same floor (PIM400-485 user guide
 * 24303034 p.5; data sheet 104447), and 1,000 ft only with a clear line of sight. A lock in a modular classroom, a
 * portable or a detached building talks through two outside walls and the gap between, which no feet figure covers:
 * Schlage sells remote antennas and repeaters for those paths (ANT400-REM, REPTR400 data sheet 104015: "remote
 * locations"). EDC's Murrayville design added a fourth hub "for radio reach" to its modulars and detached building after
 * the plan showed every lock inside 200 ft (Rev B, SOW 5.2: "Modular classrooms ... and the detached structure require
 * RF range validation"), and the SOW lists an ANT400-REM-HALL as the fallback.
 *
 * So a lock whose Location names a separate structure counts as reached only by a gateway on that side: one whose own
 * Location names a separate structure too. A gateway out there may still serve main-building locks in its reach, as
 * EDC's PIM-4 serves the modulars and the east 300 wing.
 */
const SEPARATE = /\b(modular|modulars|portables?|trailers?|detached|outbuildings?|out-buildings?)\b/i;

/** The Device's Location (or Description) names a building apart from the main one. */
export function inSeparateStructure(device: Device): boolean {
  return SEPARATE.test(deviceField(device, "location")) || SEPARATE.test(deviceField(device, "description"));
}

/** The radio path from this gateway to this lock crosses outdoors: the lock is out there, the gateway is not. */
export function acrossOutdoorGap(lock: Device, gateway: Device): boolean {
  return inSeparateStructure(lock) && !inSeparateStructure(gateway);
}
