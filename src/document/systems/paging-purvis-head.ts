import type { Device } from "../device.ts";
import type { CableSpec, PartSpec } from "../typical-gen/types.ts";
import type { Typical } from "../typicals.ts";
import { typicalOfDevice, type SystemHost } from "./host.ts";

/**
 * Purvis fire station alerting as its own paging system (KAL-612 fixes 178 item 2; blind test set 11 job 03). A Purvis
 * head end is no Bogen one: its Station Control Unit plays the page through Purvis's own 250 W amplifier into an
 * Audio/Relay Expansion Module (ARXM), whose zone outputs feed the zones and whose relays light the beacons; a Dorm
 * Remote Gateway (DRG) serves the dorm remotes (purvis.com, "FSAS equipment": "ARXM ... adds audio zones and dry contact
 * relays", 4 or 8 zones and 8 or 16 relays a module, "more modules can be added"; "DRG ... communication path between
 * the SCU and the Dorm Remotes"). This file only tells the parts apart, so paging-zones.ts can ask it with no loop.
 */

type Host = Pick<SystemHost, "typicals" | "stencil">;

const words = (part: PartSpec): string => `${part.productId ?? ""} ${part.keyText ?? ""} ${part.label}`;

/** The ARXM part number stem in Purvis's bills (315-442000-131-8/8, -12/8): the part that makes a head end Purvis's. */
const ARXM = /\bARXM\b|\b315-442000\b/i;

/** A Typical that draws Purvis's ARXM among its own parts (library V48): a Purvis station alerting head end. */
export function isPurvisHeadTypical(typical: Typical | null | undefined): boolean {
  return !!typical?.wiring?.parts.some((part) => part.role !== "remote" && !part.byOthers && /\bPurvis\b/i.test(words(part)) && ARXM.test(words(part)));
}

export function isPurvisHead(host: Host, device: Device): boolean {
  return isPurvisHeadTypical(typicalOfDevice(host, device));
}

/** The cables a Device's own Typical runs home (not a cord in a rack or a run drawn for the far Device). */
function ownHomeRuns(typical: Typical | null | undefined): CableSpec[] {
  return (typical?.wiring?.cables ?? []).filter((cable) => !!cable.home && !cable.inRack && !cable.inBox && !cable.fieldRun);
}

/** A dorm remote: its own cable runs home to a Dorm Remote Gateway port (library V46: "To Dorm Remote Gateway (DRG) Port"). */
export function isDormRemote(host: Host, device: Device): boolean {
  return ownHomeRuns(typicalOfDevice(host, device)).some((cable) => /\bdorm remote gateway\b|\bDRG\b/i.test(cable.home ?? ""));
}

/** An ambient noise sensor: its own pair runs home to a noise sensor input (library V47: "To Station Alerting ARXM, Noise Sensor Input"). */
export function isNoiseSensor(host: Host, device: Device): boolean {
  return ownHomeRuns(typicalOfDevice(host, device)).some((cable) => /\bnoise sens/i.test(cable.home ?? ""));
}

/** A beacon light whose pair runs home to an ARXM relay (library V45: "To Station Alerting ARXM, Light Output"). */
export function isArxmBeacon(host: Host, device: Device): boolean {
  return ownHomeRuns(typicalOfDevice(host, device)).some((cable) => /\bARXM\b.*\blight output\b/i.test(cable.home ?? ""));
}
