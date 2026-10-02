import { findBlock, deviceField, type Device } from "../device.ts";
import type { Typical } from "../typicals.ts";
import { GEAR, type Equipment } from "./catalog.ts";
import { homeRunsOf, isSwitchDevice, type Closet, type WallFieldHost } from "./closets.ts";
import { rackFor } from "./rack-fill.ts";

/**
 * What one closet needs, from the Devices homed to it: the access
 * controllers for its doors, lock power for the locks a supply powers, an
 * alarm panel, and the rack with 24-port panels around 48-port switches
 * (decision 6), sized from the drops. Each item carries the Devices that land
 * on it and where (the terminations), so a change on the plan changes the
 * wall field in the same step.
 */

export type Landing = { readonly deviceId: string; readonly tag: string; readonly code: string; readonly at: string };

export type GearItem = Equipment & {
  /** Unique in the closet. */
  readonly key: string;
  /** The tag printed on it: the plan Device's tag when it is one. */
  readonly tag: string;
  readonly deviceId?: string;
  readonly byOthers: boolean;
  readonly rackU?: { readonly at: number; readonly units: number };
  readonly lands: readonly Landing[];
};

export type ClosetGear = {
  readonly closet: Closet;
  /** On the plywood, left to right. */
  readonly wall: readonly GearItem[];
  readonly rack: { readonly frame: GearItem; readonly items: readonly GearItem[]; readonly onWall: boolean } | null;
  /** Home runs coming in, by cable code. */
  readonly runs: readonly { readonly code: string; readonly count: number }[];
  /** Plain words for him to act on. */
  readonly warnings: readonly string[];
};

const DOOR = /^L(W|\d)?$/;
const CAT6 = /^A[17]$/;
const NOT_VERKADA_CAMERA = /i-?pro|wv-|hanwha|axis|hikvision|eagle ?eye|avigilon|bosch|pelco/i;

function typicalOf(host: WallFieldHost, device: Device): Typical | undefined {
  const link = device.typical;
  return link?.kind === "ref" ? host.typicals.find((t) => t.id === link.typicalId) : undefined;
}

export function isVerkadaDoor(typical: Typical | undefined): boolean {
  if (!typical?.wiring) return true; // EDC's usual door
  return typical.wiring.parts.some((p) => /verkada/i.test(p.productId));
}

export function lockOnSupply(typical: Typical | undefined): boolean {
  return !!typical?.wiring?.cables.some((c) => c.home === "To Lock Power Supply");
}

/** Verkada controllers for `n` doors: AC62s by sixteen, then AC42s by four, an AC12 for one. */
export function controllersFor(n: number): Equipment[] {
  const out: Equipment[] = [];
  let left = n;
  while (left >= 16) { out.push(GEAR.AC62!); left -= 16; }
  if (left > 8) out.push(GEAR.AC62!);
  else if (left >= 2) for (let k = 0; k < Math.ceil(left / 4); k += 1) out.push(GEAR.AC42!);
  else if (left === 1) out.push(GEAR.AC12!);
  return out;
}

function nonVerkadaCamera(host: WallFieldHost, device: Device): boolean {
  if (findBlock(host.stencil, device.blockId)?.categoryId !== "cameras") return false;
  const words = [deviceField(device, "model"), ...(typicalOf(host, device)?.wiring?.parts.map((p) => p.productId) ?? [])].join(" ");
  return NOT_VERKADA_CAMERA.test(words) && !/verkada/i.test(deviceField(device, "model"));
}

const item = (eq: Equipment, key: string, tag: string, byOthers: boolean, lands: Landing[] = [], deviceId?: string): GearItem => ({ ...eq, key, tag, byOthers, lands, ...(deviceId ? { deviceId } : {}) });

/** Fill controllers in order, a Door number each. */
function landDoors(doors: readonly Device[], perBox: readonly number[], code: string): Landing[][] {
  const out: Landing[][] = perBox.map(() => []);
  let box = 0;
  for (const door of doors) {
    while (box < perBox.length && out[box]!.length >= perBox[box]!) box += 1;
    if (box >= perBox.length) break;
    out[box]!.push({ deviceId: door.id, tag: door.name, code, at: `Door ${out[box]!.length + 1}` });
  }
  return out;
}

export function closetGear(host: WallFieldHost, closet: Closet, closetCount: number): ClosetGear {
  const warnings: string[] = [];
  const runs = new Map<string, number>();
  const verkadaDoors: Device[] = [], otherDoors: Device[] = [], supplyLocks: Device[] = [], cat6: Device[] = [], cat6a: Device[] = [], paging: Device[] = [], alarm: Device[] = [];
  let fiber = false, nvr = false;
  for (const device of closet.field) {
    const typical = typicalOf(host, device);
    for (const run of homeRunsOf(host, device)) {
      runs.set(run.code, (runs.get(run.code) ?? 0) + run.count);
      if (DOOR.test(run.code)) {
        (isVerkadaDoor(typical) ? verkadaDoors : otherDoors).push(device);
        if (isVerkadaDoor(typical) && lockOnSupply(typical)) supplyLocks.push(device);
      } else if (CAT6.test(run.code)) for (let k = 0; k < run.count; k += 1) cat6.push(device);
      else if (run.code === "A4") for (let k = 0; k < run.count; k += 1) cat6a.push(device);
      else if (/^U\d$/.test(run.code)) paging.push(device);
      else if (run.code === "D3") alarm.push(device);
      else if (/^N\d$/.test(run.code)) fiber = true;
    }
    if (nonVerkadaCamera(host, device)) nvr = true;
  }
  const acps = closet.headEnds.filter((d) => !isSwitchDevice(host.stencil, d));
  const switches = closet.headEnds.filter((d) => isSwitchDevice(host.stencil, d));
  const wall: GearItem[] = [];
  // Access: Verkada controllers, then unified enclosures for the other doors. ACPs on the plan take them in order.
  const boxes = [...controllersFor(unique(verkadaDoors).length), ...Array.from({ length: Math.ceil(unique(otherDoors).length / 16) }, () => GEAR.LSP16!)];
  const doorCode = (d: Device) => homeRunsOf(host, d).find((r) => DOOR.test(r.code))?.code ?? "L";
  const vk = boxes.filter((b) => b.kind === "controller");
  const landed = [...landDoors(unique(verkadaDoors), vk.map((b) => b.doors!), "L"), ...landDoors(unique(otherDoors), boxes.filter((b) => b.kind === "unified").map(() => 16), "L")];
  boxes.forEach((eq, k) => {
    const plan = acps[k];
    const lands = landed[k]!.map((l) => ({ ...l, code: doorCode(closet.field.find((d) => d.id === l.deviceId)!) }));
    wall.push(item(eq, `acp${k}`, plan?.name ?? `ACP ${k + 1}`, false, lands, plan?.id));
    if (!plan) warnings.push(`${eq.partNumber} for ${lands.length === 1 ? "1 door" : `${lands.length} doors`} has no ACP on the plan. Put an ACP in ${closet.name} to give it a tag.`);
  });
  for (const extra of acps.slice(boxes.length)) warnings.push(`${extra.name} has no doors homed to it.`);
  const lockGroups = Math.ceil(unique(supplyLocks).length / 8);
  for (let k = 0; k < lockGroups; k += 1) {
    const lands = unique(supplyLocks).slice(k * 8, k * 8 + 8).map((d, n) => ({ deviceId: d.id, tag: d.name, code: "L4", at: `Output ${n + 1}` }));
    wall.push(item(GEAR.AL600!, `lps${k}`, `LPS-${closet.floor}-${String(k + 1).padStart(2, "0")}`, false, lands));
  }
  if (alarm.length > 0) wall.push(item(GEAR.BP52!, "alarm", `AP-${closet.floor}-01`, false, unique(alarm).map((d, n) => ({ deviceId: d.id, tag: d.name, code: "D3", at: `Zone ${n + 1}` }))));
  // Network: the drops, and the gear's own.
  const own = wall.filter((g) => g.drops).map((g) => ({ tag: g.tag, ...(g.deviceId ? { deviceId: g.deviceId } : {}) }));
  if (nvr) own.push({ tag: "NVR-1" });
  const net = rackFor({ closet, cat6, cat6a, own, switches, nvr, paging: unique(paging), fiber: fiber || closetCount > 1, byOthers: closet.setting.network === "others" });
  if (net) wall.unshift(...(net.onWall ? [net.frame] : []));
  if (closet.implicit) warnings.unshift("No ACP or switch is on the plan, so Plot made one closet for the whole job. Put one in the closet's room to name it.");
  if (net && switches.length > 0 && switches.length < net.items.filter((i) => i.kind === "networkSwitch").length) warnings.push(`The drops need more switches than the ${switches.length} on the plan.`);
  return { closet, wall, rack: net, runs: [...runs].map(([code, count]) => ({ code, count })).sort((a, b) => a.code.localeCompare(b.code)), warnings };
}

function unique(list: readonly Device[]): Device[] {
  return [...new Map(list.map((d) => [d.id, d])).values()];
}

