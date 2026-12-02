import { findCableType } from "../cable-types.ts";
import { deviceField, type Device } from "../device.ts";
import { clockRole, wirelessKindOfModel } from "./clock-roles.ts";
import { typicalOfDevice, type SystemHost } from "./host.ts";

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

/** True when a repeater is set up to take the time over the network. */
export function isNetworkRepeater(host: SystemHost, device: Device): boolean {
  if (/\bnetwork\b/i.test(deviceField(device, "model"))) return true;
  const cable = device.cable;
  return cable?.kind === "list" && cable.items.some((item) => /^A\d/i.test(findCableType(host.cableTypes, item.cableTypeId)?.code ?? ""));
}

/** Each library Typical the new Devices (ids in `fresh`) should take, with the Devices that take it. */
export function newClockTypicalSwaps(host: SystemHost, fresh: ReadonlySet<string>): { libraryId: string; devices: Device[] }[] {
  const digital: Device[] = [];
  const network: Device[] = [];
  const bluetooth: Device[] = [];
  const wifi: Device[] = [];
  for (const device of host.devices) {
    if (!fresh.has(device.id)) continue;
    const role = clockRole(host, device);
    const typical = typicalOfDevice(host, device);
    if (role === "dw" && !typical) digital.push(device);
    else if ((role === "bt" || role === "wf") && (!typical || typical.library?.id === SAPLING_CLOCK_ID) && wirelessKindOfModel(deviceField(device, "model")) === role) (role === "bt" ? bluetooth : wifi).push(device);
    else if (role === "rpt" && (!typical || typical.library?.id === RADIO_REPEATER_ID) && isNetworkRepeater(host, device)) network.push(device);
  }
  return [
    ...(digital.length ? [{ libraryId: DIGITAL_CLOCK_ID, devices: digital }] : []),
    ...(network.length ? [{ libraryId: NETWORK_REPEATER_ID, devices: network }] : []),
    ...(bluetooth.length ? [{ libraryId: BLUETOOTH_CLOCK_ID, devices: bluetooth }] : []),
    ...(wifi.length ? [{ libraryId: WIFI_CLOCK_ID, devices: wifi }] : []),
  ];
}
