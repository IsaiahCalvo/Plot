import { findCableType } from "../cable-types.ts";
import { deviceField, type Device } from "../device.ts";
import { clockRole, wirelessKindOfModel } from "./clock-roles.ts";
import { seriesPrefix, typicalOfDevice, type SystemHost } from "./host.ts";

/**
 * The clock Typicals a new Device takes that its Block cannot give it: a wireless digital clock (DW) with no Typical
 * takes Z9, and a repeater on the Z6 radio repeater that is set up as a network repeater (its Model says so, or it runs
 * a CAT6) takes Z10 (Sapling Network Repeater spec V3.1; docs/reference/clock-design.md 2). Brigantine's 77 digital
 * clocks were drawn as analog Z2 and its network repeater failed on Z6's wiring (blind test set 4, job 04 gaps).
 */

export const DIGITAL_CLOCK_ID = "lib-clock-z9";
export const NETWORK_REPEATER_ID = "lib-clock-z10";
const RADIO_REPEATER_ID = "lib-clock-z6";
/** Primex's Bluetooth and Wi-Fi clocks (clock-primex.ts): a CW whose Model says so takes one of these, not Sapling's Z2. */
export const BLUETOOTH_CLOCK_ID = "lib-clock-z11";
export const WIFI_CLOCK_ID = "lib-clock-z13";
const SAPLING_CLOCK_ID = "lib-clock-z2";
/**
 * A gym clock (CWG) whose Model says Bluetooth or Wi-Fi takes Primex's guarded Z14 or Z15, not Sapling's Z3: Baxter ES
 * (blind test set 9 job 02 bug 1) typed one Primex beside Primex Bluetooth clocks, it stayed on Z3, and check failed
 * "one clock maker". Z11 by hand dropped the guard.
 */
export const BLUETOOTH_GUARD_ID = "lib-clock-z14";
export const WIFI_GUARD_ID = "lib-clock-z15";
const SAPLING_GUARD_ID = "lib-clock-z3";
/** The guarded Typical each plain clock Typical has: what a clock moved onto the CWG Block takes. */
const GUARD_OF: Readonly<Record<string, string>> = { [SAPLING_CLOCK_ID]: SAPLING_GUARD_ID, [BLUETOOTH_CLOCK_ID]: BLUETOOTH_GUARD_ID, [WIFI_CLOCK_ID]: WIFI_GUARD_ID };

/**
 * True when a Device sits on the wire guard clock Block (CWG). A Primex clock on Z11 reads as "bt" by its Typical even
 * there, so the Block says it wants the guard: Baxter ES moved CW-1-08 in the MPR onto CWG and it stayed on Z11 (blind
 * test set 9 job 02 round 4 bug 1).
 */
function onGuardBlock(host: SystemHost, device: Device): boolean {
  const block = host.stencil.blocks.find((one) => one.id === device.blockId);
  return device.blockId === "block-cwg" || (!!block && seriesPrefix(host, { ...device, seriesId: block.seriesId }).toUpperCase() === "CWG");
}

/** True when a repeater is set up to take the time over the network. */
export function isNetworkRepeater(host: SystemHost, device: Device): boolean {
  if (/\bnetwork\b/i.test(deviceField(device, "model"))) return true;
  const cable = device.cable;
  return cable?.kind === "list" && cable.items.some((item) => /^A\d/i.test(findCableType(host.cableTypes, item.cableTypeId)?.code ?? ""));
}

/** Each library Typical the new or retyped Devices (ids in `fresh`) should take, with the Devices that take it. */
export function newClockTypicalSwaps(host: SystemHost, fresh: ReadonlySet<string>): { libraryId: string; devices: Device[] }[] {
  const digital: Device[] = [];
  const network: Device[] = [];
  const bluetooth: Device[] = [];
  const wifi: Device[] = [];
  const guardedBt: Device[] = [];
  const guardedWf: Device[] = [];
  const saplingGuard: Device[] = [];
  for (const device of host.devices) {
    if (!fresh.has(device.id)) continue;
    const role = clockRole(host, device);
    const typical = typicalOfDevice(host, device);
    if (role === "dw" && !typical) digital.push(device);
    else if ((role === "bt" || role === "wf") && (!typical || typical.library?.id === SAPLING_CLOCK_ID) && wirelessKindOfModel(deviceField(device, "model")) === role) (role === "bt" ? bluetooth : wifi).push(device);
    else if (role === "cwg" && (!typical || typical.library?.id === SAPLING_GUARD_ID || typical.library?.id === SAPLING_CLOCK_ID) && wirelessKindOfModel(deviceField(device, "model"))) (wirelessKindOfModel(deviceField(device, "model")) === "bt" ? guardedBt : guardedWf).push(device);
    // A plain clock moved onto the CWG Block takes the guarded twin of its Typical: Z11 to Z14, Z13 to Z15, Z2 to Z3.
    else if (typical?.library && GUARD_OF[typical.library.id] && onGuardBlock(host, device)) {
      const guard = GUARD_OF[typical.library.id]!;
      (guard === BLUETOOTH_GUARD_ID ? guardedBt : guard === WIFI_GUARD_ID ? guardedWf : saplingGuard).push(device);
    }
    else if (role === "rpt" && (!typical || typical.library?.id === RADIO_REPEATER_ID) && isNetworkRepeater(host, device)) network.push(device);
  }
  return [
    ...(digital.length ? [{ libraryId: DIGITAL_CLOCK_ID, devices: digital }] : []),
    ...(network.length ? [{ libraryId: NETWORK_REPEATER_ID, devices: network }] : []),
    ...(bluetooth.length ? [{ libraryId: BLUETOOTH_CLOCK_ID, devices: bluetooth }] : []),
    ...(wifi.length ? [{ libraryId: WIFI_CLOCK_ID, devices: wifi }] : []),
    ...(guardedBt.length ? [{ libraryId: BLUETOOTH_GUARD_ID, devices: guardedBt }] : []),
    ...(guardedWf.length ? [{ libraryId: WIFI_GUARD_ID, devices: guardedWf }] : []),
    ...(saplingGuard.length ? [{ libraryId: SAPLING_GUARD_ID, devices: saplingGuard }] : []),
  ];
}
