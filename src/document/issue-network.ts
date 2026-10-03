import type { PlotDocument } from "./model.ts";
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

/** What is wrong with a network cell, in words, or null when it reads right. */
export function networkCellProblem(key: string, value: string): string | null {
  const text = value.trim();
  if (!text) return null;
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
  if (!issuedSheets(document).some((sheet) => isPatchingSheet(sheet))) return [];
  const out: NetworkWarning[] = [];
  const devices = ipDevicesOf(document);
  const firstWithIp = new Map<string, string>();
  for (const device of devices) {
    for (const [key, label] of NETWORK_FIELDS) {
      const value = device.patch[key].trim();
      if (value && networkCellProblem(key, value)) out.push({ deviceId: device.id, tag: device.name, text: `${label} ${value} is not a real ${key === "mac" ? "MAC address" : key === "subnetMask" ? "subnet mask" : "IPv4 address"}.` });
    }
    const ip = device.patch.ip.trim();
    if (!ip) continue;
    const other = firstWithIp.get(ip);
    if (other) out.push({ deviceId: device.id, tag: device.name, text: `IP ${ip} is also ${other}'s.` });
    else firstWithIp.set(ip, device.name);
  }
  return out;
}
