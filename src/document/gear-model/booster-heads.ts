import type { Device } from "../device.ts";
import { boosterRuns, cellularKind } from "../systems/cellular.ts";
import type { Typical } from "../typicals.ts";
import { GEAR, type Equipment } from "../wall-fields/catalog.ts";
import type { Closet, WallFieldHost } from "../wall-fields/closets.ts";

/**
 * A cellular booster's head end on its closet wall (Black Horse Pike, job 169 gap 6): the amplifier on the
 * plywood, as its Typical's amplifier part draws it, and the UPS it plugs into on a wall shelf under it. The
 * coax that comes in is the head end's own: one leg per INSIDE port it uses and one run from each donor
 * antenna on the roof. The antennas' cables are the trunk out in the building, so none of them counts.
 */

export type BoosterBox = { readonly equipment: Equipment; readonly tag: string; readonly deviceId?: string; readonly byOthers: boolean; readonly inTypical: boolean };
export type BoosterWall = { readonly boxes: readonly BoosterBox[]; readonly runs: ReadonlyMap<string, number>; readonly cellular: ReadonlySet<string> };

function typicalOf(host: WallFieldHost, device: Device): Typical | undefined {
  const link = device.typical;
  return link?.kind === "ref" ? host.typicals.find((item) => item.id === link.typicalId) : undefined;
}

/** The amplifier as its Typical's part names and sizes it (WilsonPro Enterprise 4330, 19 x 12 x 2.5 in). */
function amplifierOf(typical: Typical | undefined): Equipment {
  const part = typical?.wiring?.parts.find((item) => item.kind === "amplifier");
  const model = part?.productId.replace(/^WilsonPro\s+/i, "") ?? "";
  const number = /\b\d{6}\b/.exec(part?.keyText ?? "")?.[0] ?? model;
  const type = typical ? ` (Type ${typical.family}${typical.number})` : "";
  return {
    id: `BDA-${number || "AMP"}`, kind: "booster", label: "Cell Amplifier", maker: /wilson/i.test(part?.productId ?? "") ? "WilsonPro" : "",
    description: `${part?.label ?? "Cell Signal Amplifier"}${model ? `, ${model}` : ""}${type}`, partNumber: number,
    size: part ? { h: part.size.h, w: part.size.w, d: part.size.d ?? 0 } : { h: 12, w: 19, d: 2.5 },
    ...(part?.amps !== undefined ? { amps: part.amps } : { power: "On the UPS" }),
  };
}

/** The UPS the amplifier plugs into: a part its Typical lists, else the UPS its power cable names, which is by others when the Typical says so. */
function upsOf(typical: Typical | undefined): { equipment: Equipment; byOthers: boolean; inTypical: boolean } | null {
  const part = typical?.wiring?.parts.find((item) => item.kind === "ups");
  if (part) return { equipment: { ...GEAR.UPSW!, description: part.keyText ?? part.label, partNumber: /\b[A-Z0-9-]{5,}\b$/.exec(part.keyText ?? "")?.[0] ?? GEAR.UPSW!.partNumber }, byOthers: !!part.byOthers, inTypical: true };
  const power = typical?.wiring?.cables.find((cable) => /\bUPS\b/i.test(cable.home ?? ""));
  if (!power) return null;
  // The Typical names it either way, so the wall only shows where it sits: the Bill of Materials buys none for it.
  return { equipment: GEAR.UPSW!, byOthers: /by others/i.test(power.home ?? ""), inTypical: true };
}

/** The boosters homed to this closet: their boxes, the coax they bring in, and every cellular Device whose own runs do not count. */
export function boosterWall(host: WallFieldHost, closet: Closet): BoosterWall {
  const kinds = new Map(closet.field.map((device) => [device.id, cellularKind(host, device)] as const));
  const cellular = new Set([...kinds].filter(([, kind]) => kind).map(([id]) => id));
  const boosters = closet.field.filter((device) => kinds.get(device.id) === "booster").sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  let antennas = closet.field.filter((device) => kinds.get(device.id) && kinds.get(device.id) !== "booster").length;
  const runs = new Map<string, number>();
  const boxes: BoosterBox[] = [];
  boosters.forEach((device, at) => {
    const typical = typicalOf(host, device);
    const found = boosterRuns(typical, antennas);
    antennas -= found.legs;
    // The donor runs come in on their own outdoor coax (J3) when the Typical says so: "(3) J2, (2) J3" (KAL-698).
    if (found.code && found.legs) runs.set(found.code, (runs.get(found.code) ?? 0) + found.legs);
    if (found.donorCode && found.donors) runs.set(found.donorCode, (runs.get(found.donorCode) ?? 0) + found.donors);
    boxes.push({ equipment: amplifierOf(typical), tag: device.name, deviceId: device.id, byOthers: false, inTypical: true });
    const ups = upsOf(typical);
    if (ups) boxes.push({ equipment: ups.equipment, tag: `UPS-${at + 1}`, byOthers: ups.byOthers, inTypical: ups.inTypical });
  });
  return { boxes, runs, cellular };
}
