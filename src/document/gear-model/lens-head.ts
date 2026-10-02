import type { Device } from "../device.ts";
import type { Equipment } from "../wall-fields/catalog.ts";
import { EXP_CAB, LENS_CAB, LENS2_CAB } from "../typical-gen/presets/lens-parts.ts";
import { isHead, isStrobe, lensDevices, type LensDevice } from "../systems/lens-roles.ts";
import { lensPower, type LensPower } from "../systems/lens-power.ts";

/**
 * LENS on the wall layouts (ruling 2026-10-02): the real cabinets, in one
 * closet. The LENS IP head end is the cabinet X7 to X9 draw (AL400ULXB2,
 * D-1384, Fusion server, IP-1522LRs, K-202-DVA, 9 Ah battery; 24 x 30 x 8 in),
 * or the LENS-2 cabinet on a LENS-2 job. When the strobes need more than the
 * head end's supply holds at 80%, LENS expansions (EXP: AL1012ULXB and ACM8 in
 * a BC400) hang beside it, as many as lens-power.ts says. Every strobe home
 * runs to its supply there, so no other closet gets a LENS box.
 */

// Each cabinet plugs into the 1500 VA UPS (lens-power.ts); Plot has no input current on file for them, so the column says where they plug in.
const UPS = "On the UPS";

export const LENS_IP_HEAD: Equipment = {
  id: "LENS-IP", kind: "lensHead", label: "LENS IP", maker: "Eastern DataComm", description: "LENS IP Head End Cabinet (Altronix-Built)", partNumber: "LENS IP",
  size: { h: LENS_CAB.size.h, w: LENS_CAB.size.w, d: LENS_CAB.size.d ?? 8 }, power: UPS, drops: 4,
};

export const LENS_2_HEAD: Equipment = {
  ...LENS_IP_HEAD, id: "LENS-2", label: "LENS-2", description: "LENS-2 Controller Cabinet (Altronix-Built)", partNumber: "LENS-2", size: { h: LENS2_CAB.size.h, w: LENS2_CAB.size.w, d: LENS2_CAB.size.d ?? 8 }, drops: 1,
};

export const LENS_EXP: Equipment = {
  id: "LENSEXP-2", kind: "lensHead", label: "EXP", maker: "Eastern DataComm", description: "LENS Expansion: Altronix AL1012ULXB and ACM8 in a BC400 Box", partNumber: "LENSEXP-2",
  size: { h: EXP_CAB.size.h, w: EXP_CAB.size.w, d: EXP_CAB.size.d ?? 4.5 }, power: UPS,
};

export type LensLand = { readonly deviceId: string; readonly tag: string; readonly code: string; readonly at: string };
export type LensBox = { readonly equipment: Equipment; readonly tag: string; readonly deviceId?: string; readonly lands: readonly LensLand[] };
export type LensWall = { readonly closetKey: string; readonly boxes: readonly LensBox[] };

type ClosetLike = { readonly key: string; readonly floor: number; readonly field: readonly Device[]; readonly headEnds: readonly Device[] };
type Host = Parameters<typeof lensDevices>[0];

const MAX_EXP = 20;

/** A stand-in expansion for the power math: a copy of a LENS Device with a new tag and no fields. */
function virtualExp(like: Device, tag: string): LensDevice {
  return { device: { ...like, id: `virtual:${tag}`, name: tag, fields: {} } as Device, role: "exp" };
}

const over = (power: LensPower) => power.loads.some((l) => l.totalA > l.model.ratingA * 0.8 + 1e-9 || l.outputAmps.some((a) => a > l.model.outputA + 1e-9)) || power.orphans.length > 0;

/** The closet that holds the LENS cabinet: the one the head end is homed to, else the one with the most LENS Devices (lowest floor on a tie). */
function homeCloset<C extends ClosetLike>(closets: readonly C[], list: readonly LensDevice[]): C | undefined {
  const ids = new Set(list.map((x) => x.device.id));
  const heads = new Set(list.filter((x) => isHead(x.role)).map((x) => x.device.id));
  const has = (c: C, set: Set<string>) => [...c.field, ...c.headEnds].filter((d) => set.has(d.id)).length;
  const withHead = closets.find((c) => has(c, heads) > 0);
  if (withHead) return withHead;
  return [...closets].sort((a, b) => has(b, ids) - has(a, ids) || a.floor - b.floor)[0];
}

/** Where the LENS cabinets go and what lands on each; null when the job has no LENS. */
export function lensWall<C extends ClosetLike>(host: Host, closets: readonly C[]): LensWall | null {
  const list = lensDevices(host);
  if (list.length === 0) return null;
  const closet = homeCloset(closets, list);
  if (!closet) return null;
  const floor = closet.floor;
  const heads = list.filter((x) => isHead(x.role));
  const head2 = heads.length > 0 && heads.every((x) => x.role === "head2");
  // No head end on the plan yet: the power math still needs one.
  const headDevice = heads[0]?.device ?? { ...list[0]!.device, id: "virtual:head", name: `LENS-${floor}-01`, fields: {} };
  const work: LensDevice[] = heads.length ? [...list] : [{ device: headDevice as Device, role: "headIp" }, ...list];
  const placed = list.filter((x) => x.role === "exp").length;
  let power = lensPower(work);
  const added: string[] = [];
  while (over(power) && added.length < MAX_EXP && list.some((x) => isStrobe(x.role))) {
    const tag = `EXP-${floor}-${String(placed + added.length + 1).padStart(2, "0")}`;
    added.push(tag);
    work.push(virtualExp(headDevice as Device, tag));
    power = lensPower(work);
  }
  const lands = (supply: Device): LensLand[] => (power.loads.find((l) => l.supply.device.id === supply.id)?.strobes ?? []).map((s) => ({ deviceId: s.id, tag: s.name, code: "S1", at: "Strobe output" }));
  const real = (d: Device) => (d.id.startsWith("virtual:") ? {} : { deviceId: d.id });
  const wired = list.filter((x) => x.role === "ldbWired" || x.role === "bb2" || x.role === "bb4" || x.role === "rss").map((x) => ({ deviceId: x.device.id, tag: x.device.name, code: "S2", at: "Input" }));
  const boxes: LensBox[] = [{ equipment: head2 ? LENS_2_HEAD : LENS_IP_HEAD, tag: headDevice.name, ...real(headDevice as Device), lands: [...wired, ...lands(headDevice as Device)] }];
  for (const x of power.loads.filter((l) => l.supply.role === "exp")) boxes.push({ equipment: LENS_EXP, tag: x.supply.device.name, ...real(x.supply.device), lands: lands(x.supply.device) });
  return { closetKey: closet.key, boxes };
}
