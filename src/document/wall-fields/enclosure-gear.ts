import type { Device } from "../device.ts";
import type { Equipment } from "./catalog.ts";
import { homeRunsOf, isSwitchDevice, type Closet, type WallFieldHost } from "./closets.ts";
import type { ClosetGear, GearItem, Landing } from "./gear.ts";

/**
 * What a pole or outdoor enclosure holds (bughunt 14, left 2), from the
 * Devices homed to it. A pole enclosure is EDC's pole switch, the Altronix
 * NetWaySP4BTWPX on its PMK2 pole kit (Isaiah, 2026-10-02): it is its own
 * outdoor box with its own power supply, four 802.3bt PoE ports and an SFP
 * uplink; a fifth camera takes a second one. Each camera cable lands on a
 * Ditek DTK-MRJPOE surge protector in the box, then on a PoE port. An
 * outdoor enclosure on a building wall is a NEMA 4X box with a hardened PoE
 * switch and its power supply: no catalog part yet, so they print as typed
 * parts for him to choose. The 120 VAC is the electrician's either way.
 */

const NETWAY_PORTS = 4;

export const NETWAY: Equipment = {
  id: "NETWAY", kind: "networkSwitch", label: "NetWay", maker: "Altronix",
  description: "Outdoor PoE Switch and Enclosure, 4 PoE ports (802.3bt), SFP uplink, own power supply, with PMK2 Pole Mount Kit",
  partNumber: "NetWaySP4BTWPX", size: { h: 0, w: 0, d: 0 }, power: "120 VAC, by the electrician",
};

export const DITEK_SURGE: Equipment = {
  id: "DTK-MRJPOE", kind: "surge", label: "Surge", maker: "Ditek", description: "PoE Surge Protector", partNumber: "DTK-MRJPOE", size: { h: 0, w: 0, d: 0 },
};

const NEMA_BOX: Equipment = {
  id: "NEMA4X", kind: "outdoorEnclosure", label: "NEMA 4X", maker: "", description: "NEMA 4X Outdoor Enclosure (typed part: choose the maker and size)", partNumber: "", size: { h: 0, w: 0, d: 0 },
};

const HARDENED_SWITCH: Equipment = {
  id: "HARDENED", kind: "networkSwitch", label: "PoE Switch", maker: "", description: "Hardened PoE Switch with SFP Uplink (typed part: choose the model)", partNumber: "", size: { h: 0, w: 0, d: 0 },
};

const SWITCH_SUPPLY: Equipment = {
  id: "PS48", kind: "dcSupply", label: "Power Supply", maker: "", description: "Power Supply for the PoE Switch (typed part: size it to the switch)", partNumber: "", size: { h: 0, w: 0, d: 0 }, power: "120 VAC, by the electrician",
};

const COPPER = /^A\d+$/i;

const item = (eq: Equipment, key: string, tag: string, lands: Landing[] = [], deviceId?: string): GearItem => ({ ...eq, key, tag, byOthers: false, lands, ...(deviceId ? { deviceId } : {}) });

/** The copper data cables homed here, one per cable, in tag order. */
function cameraCables(host: WallFieldHost, closet: Closet): { device: Device; code: string }[] {
  return closet.field.flatMap((device) => homeRunsOf(host, device).flatMap((run) => (COPPER.test(run.code) ? Array.from({ length: run.count }, () => ({ device, code: run.code })) : [])));
}

export function enclosureGear(host: WallFieldHost, closet: Closet): ClosetGear {
  const cables = cameraCables(host, closet);
  const switches = closet.headEnds.filter((d) => isSwitchDevice(host.stencil, d));
  const base = switches[0]?.name ?? `SW-${closet.name.split(" (")[0]}`;
  const warnings: string[] = [];
  const surge = cables.map((cable, n) => item(DITEK_SURGE, `surge:${n + 1}`, `SP-${n + 1}`, [{ deviceId: cable.device.id, tag: cable.device.name, code: cable.code, at: "IN" }]));
  const wall: GearItem[] = [];
  if (closet.enclosure === "pole") {
    const count = Math.max(1, Math.ceil(cables.length / NETWAY_PORTS));
    for (let k = 0; k < count; k += 1) {
      const mine = cables.slice(k * NETWAY_PORTS, (k + 1) * NETWAY_PORTS);
      const lands = mine.map((cable, n) => ({ deviceId: cable.device.id, tag: cable.device.name, code: cable.code, at: `PoE ${n + 1}` }));
      const device = switches[k];
      wall.push(item(NETWAY, `netway:${k + 1}`, device?.name ?? (k === 0 ? base : `${base}-${k + 1}`), lands, device?.id));
    }
    if (count > 1) warnings.push(`${closet.name} feeds ${cables.length} cameras. One NetWaySP4BTWPX has ${NETWAY_PORTS} PoE ports, so the pole takes ${count}.`);
  } else {
    wall.push(item(NEMA_BOX, "enclosure", `ENC-${closet.name.split(" (")[0]}`));
    const lands = cables.map((cable, n) => ({ deviceId: cable.device.id, tag: cable.device.name, code: cable.code, at: `Port ${n + 1}` }));
    const device = switches[0];
    const model = device?.fields?.model?.trim();
    const sw = model ? { ...HARDENED_SWITCH, description: "Hardened PoE Switch with SFP Uplink", partNumber: model } : HARDENED_SWITCH;
    wall.push(item(sw, "switch", base, lands, device?.id));
    wall.push(item(SWITCH_SUPPLY, "supply", `PS-${closet.name.split(" (")[0]}`));
  }
  wall.push(...surge);
  if (cables.length === 0) warnings.push(`No camera runs to ${closet.name} yet. Send cameras here from their card, or with plot device set --closet.`);
  const runs = new Map<string, number>();
  for (const cable of cables) runs.set(cable.code, (runs.get(cable.code) ?? 0) + 1);
  return { closet, wall, rack: null, runs: [...runs].map(([code, count]) => ({ code, count })), warnings };
}
