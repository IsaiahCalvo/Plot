import type { PlotDocument } from "./model.ts";
import { isWork } from "./device-status.ts";
import { issuedSheets } from "./print.ts";
import { ipDevicesOf, isPatchingSheet } from "./patching.ts";

/**
 * Network cells Issue warns about (review 8: 10.20.1.300 printed on the
 * installer's sheet unmarked). Kept out of the desk's files so `plot job
 * issue` lists the same warnings the Issue dialog shows.
 */

const IPV4 = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;
const MAC = /^[0-9a-f]{2}([:-]?[0-9a-f]{2}){5}$/i;
const MAC_SAME_SEPARATOR = /^[0-9a-f]{12}$|^[0-9a-f]{2}(:[0-9a-f]{2}){5}$|^[0-9a-f]{2}(-[0-9a-f]{2}){5}$/i;

/**
 * A switch port as switches and Plot name them (bughunt 16): a number from 1
 * ("12"), a stack, slot and port ("1/1/12", "Gi1/0/12"), or a named port with
 * its number ("SFP 1", "SFP+ 2", "PoE 3" on a pole NetWay, "Uplink 1").
 */
const PORT_NUMBER = /^0*[1-9]\d{0,2}$/;
const PORT_STACK = /^(gi|te|fa|ge|xg|eth|ethernet|port)?\s*\d{1,3}(\/\d{1,3}){1,2}$/i;
const PORT_NAMED = /^(sfp\+?|sfp28|qsfp\+?|poe|uplink|port|lan|ge|gi|te|xg|eth|ethernet|x)\s*-?\s*0*[1-9]\d{0,2}$/i;

export function isSwitchPort(value: string): boolean {
  const text = value.trim();
  return PORT_NUMBER.test(text) || PORT_STACK.test(text) || PORT_NAMED.test(text);
}

/** What is wrong with a network cell, in words, or null when it reads right. */
export function networkCellProblem(key: string, value: string): string | null {
  const text = value.trim();
  if (!text) return null;
  if (key === "switchPort") return isSwitchPort(text) ? null : "Type a port number like 12, or a port name like SFP 1";
  if (key === "ip" || key === "gateway") return IPV4.test(text) ? null : "Type an IP address like 10.20.1.11";
  if (key === "subnetMask") return IPV4.test(text) ? null : "Type a subnet mask like 255.255.255.0";
  if (key === "mac") return MAC.test(text) && MAC_SAME_SEPARATOR.test(text) ? null : "Type a MAC address like 00:40:8C:AA:BB:01";
  return null;
}

/** A network cell the installer's sheet would print wrong. */
export type NetworkWarning = { readonly deviceId: string; readonly tag: string; readonly text: string };

const NETWORK_FIELDS = [
  ["ip", "IP"],
  ["subnetMask", "Subnet mask"],
  ["gateway", "Gateway"],
  ["mac", "MAC"],
] as const;

/** Impossible or repeated network cells on the Patching Sheets this Issue prints. */
export function networkWarnings(document: PlotDocument): NetworkWarning[] {
  // A switch port prints on the Camera Schedule and the wall layouts too, so it is checked on any set (bughunt 16).
  const ports: NetworkWarning[] = document.devices.filter(isWork).flatMap((device) => {
    const port = device.patch.switchPort.trim();
    return port && !isSwitchPort(port) ? [{ deviceId: device.id, tag: device.name, text: `Switch port "${port}" is not a port. Type a port number like 12, or a port name like SFP 1.` }] : [];
  });
  if (!issuedSheets(document).some((sheet) => isPatchingSheet(sheet))) return ports;
  const out: NetworkWarning[] = [...ports];
  const devices = ipDevicesOf(document);
  const firstWithIp = new Map<string, string>();
  const firstWithMac = new Map<string, string>();
  for (const device of devices) {
    for (const [key, label] of NETWORK_FIELDS) {
      const value = device.patch[key].trim();
      if (value && networkCellProblem(key, value)) out.push({ deviceId: device.id, tag: device.name, text: `${label} ${value} is not a real ${key === "mac" ? "MAC address" : key === "subnetMask" ? "subnet mask" : "IPv4 address"}.` });
    }
    // A MAC is one device's own: two rows with one MAC is a cell copied down in Excel (bughunt 38).
    const mac = device.patch.mac.trim();
    const macKey = MAC.test(mac) ? mac.replace(/[:-]/g, "").toLowerCase() : "";
    const twin = macKey ? firstWithMac.get(macKey) : undefined;
    if (twin) out.push({ deviceId: device.id, tag: device.name, text: `MAC ${mac} is also ${twin}'s.` });
    else if (macKey) firstWithMac.set(macKey, device.name);
    const ip = device.patch.ip.trim();
    if (!ip) continue;
    const other = firstWithIp.get(ip);
    if (other) out.push({ deviceId: device.id, tag: device.name, text: `IP ${ip} is also ${other}'s.` });
    else firstWithIp.set(ip, device.name);
  }
  return out;
}
