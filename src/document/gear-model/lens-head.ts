import { floorLabel } from "../floor-label.ts";
import type { Device } from "../device.ts";
import type { Equipment } from "../wall-fields/catalog.ts";
import { EXP_CAB, LENS_CAB, LENS2_CAB } from "../typical-gen/presets/lens-parts.ts";
import { isHead, isLens3, lensDevices, type LensDevice } from "../systems/lens-roles.ts";
import { lensPlan } from "../systems/lens-power.ts";
import { deviceHome, type HomeHost } from "../closet-homes.ts";

/**
 * LENS on the wall layouts (ruling 2026-10-02): the real cabinets, in one
 * closet. The LENS IP head end is the cabinet X7 to X9 draw (AL400ULXB2,
 * D-1384, Fusion server, IP-1522LRs, K-202-DVA, 9 Ah battery; 24 x 30 x 8 in),
 * or the LENS-2 cabinet on a LENS-2 job. When the strobes need more than the
 * head end's supply holds at 80%, LENS expansions (EXP: AL1012ULXB and ACM8 in
 * a BC400) hang beside it, as many as lensPlan (lens-power.ts) says. Every strobe home
 * runs to its supply there, so no other closet gets a LENS box, with one
 * exception: an expansion he placed on the plan and homed to another closet
 * hangs in that closet, where the riser and the Cable Schedule already put it
 * (CPC High Point, EXP-1-02 in IDF HS).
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

/**
 * LENS-3: EDC's LENSBASE3A, the LENS-2 controller cabinet with the wireless notification base station (Amity LENS-3
 * quote, 2025-05-27). Drawn at the LENS-2 cabinet's size: the base station's size is not published.
 */
export const LENS_3_HEAD: Equipment = {
  ...LENS_2_HEAD, id: "LENS-3", label: "LENS-3", description: "LENS-3 Controller Cabinet with Wireless Notification Base Station", partNumber: "LENSBASE3A",
};

export const LENS_EXP: Equipment = {
  id: "LENSEXP-2", kind: "lensHead", label: "EXP", maker: "Eastern DataComm", description: "LENS Expansion: Altronix AL1012ULXB and ACM8 in a BC400 Box", partNumber: "LENSEXP-2",
  size: { h: EXP_CAB.size.h, w: EXP_CAB.size.w, d: EXP_CAB.size.d ?? 4.5 }, power: UPS,
};

export type LensLand = { readonly deviceId: string; readonly tag: string; readonly code: string; readonly at: string };
/** `closetKey`: the closet whose wall the box hangs on. */
export type LensBox = { readonly equipment: Equipment; readonly tag: string; readonly deviceId?: string; readonly closetKey: string; readonly lands: readonly LensLand[] };
export type LensWall = { readonly closetKey: string; readonly boxes: readonly LensBox[] };

type ClosetLike = { readonly key: string; readonly floor: number; readonly field: readonly Device[]; readonly headEnds: readonly Device[] };
type Host = Parameters<typeof lensDevices>[0];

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
  const headDevice = heads[0]?.device ?? { ...list[0]!.device, id: "virtual:head", name: `LENS-${floorLabel(floor)}-01`, fields: {} };
  const work: LensDevice[] = heads.length ? [...list] : [{ device: headDevice as Device, role: "headIp" }, ...list];
  // One expansion count for the job (lens-power.ts lensPlan): the checker, schedule and riser read the same.
  const power = lensPlan(work, heads.length ? undefined : floor);
  const lands = (supply: Device): LensLand[] => (power.loads.find((l) => l.supply.device.id === supply.id)?.strobes ?? []).map((s) => ({ deviceId: s.id, tag: s.name, code: "S1", at: "Strobe output" }));
  const real = (d: Device) => (d.id.startsWith("virtual:") ? {} : { deviceId: d.id });
  const wired = list.filter((x) => x.role === "ldbWired" || x.role === "bb2" || x.role === "bb4" || x.role === "rss").map((x) => ({ deviceId: x.device.id, tag: x.device.name, code: "S2", at: "Input" }));
  // Each head end hangs in its own closet, and lands its own site's buttons and strobes: three schools' head ends all
  // sat in the first school's closet with every expansion (Great Meadows, hub job 163).
  const homeOf = (d: Device) => (d.id.startsWith("virtual:") ? undefined : deviceHome(host as unknown as HomeHost, d)?.closet.id);
  const headCloset = (d: Device) => closets.find((c) => c.headEnds.some((h) => h.id === d.id) || c.field.some((f) => f.id === d.id))?.key ?? closets.find((c) => c.key === homeOf(d))?.key ?? closet.key;
  const realHeads: LensDevice[] = heads.length ? heads : [{ device: headDevice as Device, role: head2 ? "head2" : "headIp" }];
  const headFor = (x: { readonly site?: string; readonly building?: string }) => (realHeads.length === 1 ? realHeads[0]! : realHeads.find((h) => (h.site ?? "") === (x.site ?? "") && (h.building ?? "") === (x.building ?? "")) ?? realHeads.find((h) => (h.site ?? "") === (x.site ?? "")) ?? realHeads[0]!);
  // An expansion on the plan hangs in the closet it is homed to; one the power math added hangs beside its head end.
  const closetOf = (x: LensDevice) => closets.find((c) => c.key === homeOf(x.device))?.key ?? headCloset(headFor(x).device);
  const wiredAll = list.filter((x) => x.role === "ldbWired" || x.role === "bb2" || x.role === "bb4" || x.role === "rss");
  const boxes: LensBox[] = realHeads.map((h) => ({ equipment: h.role === "head2" ? (isLens3(h.device) ? LENS_3_HEAD : LENS_2_HEAD) : LENS_IP_HEAD, tag: h.device.name, ...real(h.device), closetKey: headCloset(h.device), lands: [...wired.filter((w) => headFor(wiredAll.find((x) => x.device.id === w.deviceId)!) === h), ...lands(h.device)] }));
  for (const x of power.loads.filter((l) => l.supply.role === "exp")) boxes.push({ equipment: LENS_EXP, tag: x.supply.device.name, ...real(x.supply.device), closetKey: closetOf(x.supply), lands: lands(x.supply.device) });
  return { closetKey: closet.key, boxes };
}
