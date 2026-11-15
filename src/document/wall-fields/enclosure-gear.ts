import type { Device } from "../device.ts";
import type { CableRun } from "../links/types.ts";
import type { Equipment } from "./catalog.ts";
import { homeRunsOf, isSwitchDevice, type Closet, type WallFieldHost } from "./closets.ts";
import { applyEdits, type ClosetGear, type GearItem, type Landing } from "./gear.ts";
import type { OverrideHost } from "../overrides.ts";
import { closetEdits } from "./gear-overrides.ts";
import { addedItems } from "./gear-edit.ts";
import { NETWAY_PORTS, poleSwitches } from "../pole-switch.ts";
import { deviceTypical } from "../view-cone-resolve.ts";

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

export const NETWAY: Equipment = {
  id: "NETWAY", kind: "networkSwitch", label: "NetWay", maker: "Altronix",
  description: "Outdoor PoE Switch and Enclosure, 4 PoE ports (802.3bt), SFP uplink, own power supply, with PMK2 Pole Mount Kit",
  partNumber: "NetWaySP4BTWPX", size: { h: 0, w: 0, d: 0 }, power: "Not published",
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
  id: "PS48", kind: "dcSupply", label: "Power Supply", maker: "", description: "Power Supply for the PoE Switch (typed part: size it to the switch)", partNumber: "", size: { h: 0, w: 0, d: 0 }, power: "Not published",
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
  // A Device whose Typical keys its own surge protector (the camera's Ditek, a radio's ETH-SP-G2) brings it: the box
  // adds none on top (Hillside rec, hub job 130 gap 5: six Ditek beside the radios' own surge). A row at qty 0 is a
  // surge he took off on purpose, and still means none.
  // The box's own Ditek keyed on a camera's Typical (library N12) is that same surge, drawn here and bought once.
  const boxDitek = (row: { partNumber: string; qty?: number }): boolean => row.partNumber.trim().toUpperCase() === DITEK_SURGE.partNumber.toUpperCase() && row.qty !== 0;
  const ownSurge = (device: Device): boolean => (deviceTypical(host as never, device)?.parts ?? []).some((row) => !boxDitek(row) && (/\bsurge\b|^DTK-|^ETH-SP/i.test(`${row.description} ${row.partNumber}`) || /^(DTK-|ETH-SP)/i.test(row.partNumber.trim())));
  const surge = cables.filter((cable) => !ownSurge(cable.device)).map((cable, n) => item(DITEK_SURGE, `surge:${n + 1}`, `SP-${n + 1}`, [{ deviceId: cable.device.id, tag: cable.device.name, code: cable.code, at: "IN" }]));
  const wall: GearItem[] = [];
  if (closet.enclosure === "pole") {
    // Each NetWay draws the cameras landed on its PoE ports (pole-switch.ts); a camera not landed yet takes the next free port.
    const netways = closet.implicit ? [] : poleSwitches(host, closet.key);
    const onNetway = (run: CableRun): number => (run.b.kind === "port" ? netways.findIndex((sw) => sw.id === (run.b as { equipmentId: string }).equipmentId) : -1);
    const runs = host.cableRuns ?? [];
    const slots: { name?: string; deviceId?: string; lands: Landing[] }[] = netways.map((sw) => ({ name: sw.name, ...(sw.deviceId ? { deviceId: sw.deviceId } : {}), lands: [] }));
    const waiting: { device: Device; code: string }[] = [];
    const used = new Set<string>();
    for (const cable of cables) {
      const run = runs.find((one) => !used.has(one.id) && one.a.kind === "device" && one.a.deviceId === cable.device.id && onNetway(one) >= 0);
      if (!run || run.b.kind !== "port") {
        waiting.push(cable);
        continue;
      }
      used.add(run.id);
      slots[onNetway(run)]!.lands.push({ deviceId: cable.device.id, tag: cable.device.name, code: cable.code, at: `PoE ${run.b.port}` });
    }
    for (const cable of waiting) {
      let slot = slots.find((one) => one.lands.length < NETWAY_PORTS);
      if (!slot) slots.push((slot = { lands: [] }));
      const open = slot;
      const free = Array.from({ length: NETWAY_PORTS }, (_, n) => `PoE ${n + 1}`).find((at) => !open.lands.some((land) => land.at === at))!;
      open.lands.push({ deviceId: cable.device.id, tag: cable.device.name, code: cable.code, at: free });
    }
    if (slots.length === 0) slots.push({ lands: [] });
    const first = netways[0]?.name ?? base;
    slots.forEach((slot, k) => {
      const device = switches[k];
      const lands = [...slot.lands].sort((a, b) => a.at.localeCompare(b.at, undefined, { numeric: true }));
      wall.push(item(NETWAY, `netway:${k + 1}`, slot.name ?? device?.name ?? (k === 0 ? first : `${first}-${k + 1}`), lands, slot.deviceId ?? device?.id));
    });
    const count = slots.length;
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
  // His changes to single boxes, as in a closet (Englewood, shared.md S25-1): gear set swaps or types a model, gear hide takes one off.
  const edits = closetEdits(host as OverrideHost, closet.key);
  const hidden: GearItem[] = [];
  if (edits.size > 0) {
    const kept = applyEdits(wall, edits, hidden, true);
    wall.length = 0;
    wall.push(...kept, ...addedItems(edits, new Set(kept.map((g) => g.tag)), false));
  }
  if (cables.length === 0) warnings.push(`No camera runs to ${closet.name} yet. Send cameras here from their card, or with plot device set --closet.`);
  const runs = new Map<string, number>();
  for (const cable of cables) runs.set(cable.code, (runs.get(cable.code) ?? 0) + 1);
  return { closet, wall, rack: null, ...(hidden.length ? { hidden } : {}), runs: [...runs].map(([code, count]) => ({ code, count })), warnings };
}
