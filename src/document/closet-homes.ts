import { closetPlanOf, sameBuilding, type Closet, type ClosetPlan, type ClosetSource, type RiserSystem } from "./closets.ts";
import type { Closet as LinkCloset } from "./links/types.ts";
import { findBlock, findCategory, findSeries, type Device, type Stencil } from "./device.ts";
import type { Sheet } from "./sheet.ts";
import { findTypical, type Typical, type TypicalKind } from "./typicals.ts";

/**
 * Where each Device's cable runs (riser decision 4) and which system it
 * belongs to (decision 7: IP left, access control right).
 */

export type HomeHost = ClosetSource & {
  /* Closets: model-linking's lists and Project.riser, via ClosetSource. */
  readonly devices: readonly Device[];
  readonly stencil: Stencil;
  readonly typicals: readonly Typical[];
  readonly sections: readonly { readonly sheets: readonly Sheet[] }[];
};

export type HomeReason = "override" | "floor" | "nearest" | "main";
export type DeviceHomeInfo = { readonly closet: Closet; readonly reason: HomeReason };

/** The building a Device is in: its plan Sheet's. Unplaced Devices sit in the first building. */
export function deviceBuilding(host: Pick<HomeHost, "sections">, device: Device): string {
  if (device.placement.kind !== "placed") return "";
  const sheetId = device.placement.sheetId;
  for (const section of host.sections) {
    const sheet = section.sheets.find((item) => item.id === sheetId);
    if (sheet) return sheet.building ?? "";
  }
  return "";
}

/** The Closet a floor's rule or the nearest-closet rule gives (decision 4, levels 1 and 3). */
export function floorHome(plan: ClosetPlan, building: string, floor: number): DeviceHomeInfo | null {
  const rule = plan.floorRules.find((item) => sameBuilding(item.building, building) && item.buildingFloor === floor);
  const ruled = rule ? plan.closets.find((closet) => closet.id === rule.closetId) : undefined;
  if (ruled) return { closet: ruled, reason: "floor" };
  const here = plan.closets.filter((closet) => sameBuilding(closet.building, building));
  const below = here.filter((closet) => closet.buildingFloor <= floor).sort((a, b) => b.buildingFloor - a.buildingFloor || mainFirst(plan, a, b));
  const above = here.filter((closet) => closet.buildingFloor > floor).sort((a, b) => a.buildingFloor - b.buildingFloor || mainFirst(plan, a, b));
  const near = below[0] ?? above[0];
  if (near) return { closet: near, reason: "nearest" };
  const main = plan.closets.find((closet) => closet.id === plan.mainId) ?? plan.closets[0];
  return main ? { closet: main, reason: "main" } : null;
}

function mainFirst(plan: ClosetPlan, a: Closet, b: Closet): number {
  return Number(b.id === plan.mainId) - Number(a.id === plan.mainId) || plan.closets.indexOf(a) - plan.closets.indexOf(b);
}

/** The Closet a Device runs to, and why. Null when the job has no Closets. */
export function deviceHome(host: HomeHost, device: Device): DeviceHomeInfo | null {
  const plan = closetPlanOf(host);
  const own = plan.homes.find((home) => home.deviceId === device.id);
  const overridden = own ? plan.closets.find((closet) => closet.id === own.closetId) : undefined;
  if (overridden) return { closet: overridden, reason: "override" };
  return placedFloorHome(host, plan, device);
}

type PlanHost = { readonly closets?: readonly LinkCloset[]; readonly sections: readonly { readonly sheets: readonly Sheet[] }[] };

/** The floor rule, else the closet nearest the Device on its own plan, else the floor's first closet. */
export function placedFloorHome(host: PlanHost, plan: ClosetPlan, device: Pick<Device, "buildingFloor" | "placement">): DeviceHomeInfo | null {
  const home = floorHome(plan, deviceBuilding(host, device as Device), device.buildingFloor);
  if (home?.reason !== "nearest") return home;
  return nearestShown(host, plan, device, home.closet) ?? home;
}

const squash = (text: string): string => text.toLowerCase().replace(/[\s_-]+/g, "");

/** Where a room closet shows on this Sheet: its tag, else the end of a home run that names it (Viewport inches). */
function closetPointOnSheet(raw: LinkCloset | undefined, sheet: Sheet): { xIn: number; yIn: number } | null {
  if (!raw || (raw.kind && raw.kind !== "room")) return null;
  if (raw.spot?.sheetId === sheet.id) {
    const shape = sheet.shapes.find((item) => item.id === raw.spot!.shapeId);
    if (shape?.geom.kind === "text") return { xIn: shape.geom.origin.xIn + shape.geom.widthIn / 2, yIn: shape.geom.origin.yIn + shape.geom.heightIn / 2 };
  }
  const name = squash(raw.name);
  const names = (label: string | undefined): boolean => {
    const words = squash(label ?? "");
    return !!words && (words === name || words === squash(`${raw.name} (${raw.room})`) || words.replace(/\(.*\)$/, "") === name);
  };
  const run = (sheet.pathways ?? []).find((item) => item.kind === "homeRun" && item.points.length > 1 && names(item.toLabel));
  return run ? run.points.at(-1)! : null;
}

/**
 * Two closets on one floor, each on its own plan Sheet (a store's MDF on the
 * sales floor plan, its warehouse IDF on the warehouse plan): a Device runs to
 * the one closet its own Sheet shows, by the closet's tag or a home run that
 * names it (bughunt 16, made by Claude, Isaiah may overrule). A Sheet that
 * shows two or more of them, or none, keeps the floor's first closet, the MDF
 * first, and he sends Devices to the other by hand, as before.
 */
function nearestShown(host: PlanHost, plan: ClosetPlan, device: Pick<Device, "placement">, first: Closet): DeviceHomeInfo | null {
  if (device.placement.kind !== "placed") return null;
  const peers = plan.closets.filter((closet) => closet.buildingFloor === first.buildingFloor && sameBuilding(closet.building, first.building));
  if (peers.length < 2) return null;
  const sheetId = device.placement.sheetId;
  const sheet = host.sections.flatMap((section) => section.sheets).find((item) => item.id === sheetId);
  if (!sheet) return null;
  const shown = peers.filter((closet) => closetPointOnSheet(host.closets?.find((raw) => raw.id === closet.id), sheet) !== null);
  return shown.length === 1 ? { closet: shown[0]!, reason: "nearest" } : null;
}

const KIND_SYSTEM: Partial<Record<TypicalKind, RiserSystem>> = {
  door: "access",
  camera: "video",
  intercom: "intercom",
  av: "paging",
  network: "network",
  lens: "lens",
  clock: "clock",
};

/** What a Device's Category reads as. Null for things no cable runs to (furniture). */
function systemFromWords(words: string): RiserSystem | null {
  const text = words.toLowerCase();
  if (/furniture|chair|table|sofa/.test(text)) return null;
  if (/camera|cctv|video|nvr|lpr/.test(text)) return "video";
  if (/intercom|call station|aor/.test(text)) return "intercom";
  if (/\blens\b|lockdown|strobe|\bldb\b|\bats\b/.test(text)) return "lens";
  if (/clock/.test(text)) return "clock";
  if (/speaker|paging|page|horn|siren|amplifier|bogen/.test(text)) return "paging";
  if (/door|reader|contact|motion|button|rex|lock|acp|access|panel|keypad|alarm/.test(text)) return "access";
  if (/switch|wap|wi-?fi|access point|data|network|outlet|rack/.test(text)) return "network";
  return null;
}

export function deviceSystem(host: Pick<HomeHost, "stencil" | "typicals">, device: Device): RiserSystem | null {
  const typical = device.typical?.kind === "ref" ? findTypical(host.typicals, device.typical.typicalId) : undefined;
  const fromKind = typical ? KIND_SYSTEM[typical.kind] : undefined;
  if (fromKind) return fromKind;
  const block = findBlock(host.stencil, device.blockId);
  const category = block?.categoryId ? findCategory(host.stencil, block.categoryId) : undefined;
  // A Block he made with no Category ("GW" on M4) reads by its Typical's title and subtitle too: "Wireless Lock Gateway" is
  // access, so the riser lists the gateway (bughunt 8). The Category still wins when it names a system.
  return systemFromWords(`${category?.id ?? ""} ${category?.name ?? ""} ${block?.name ?? ""}`) ?? (typical ? systemFromWords(`${typical.title} ${typical.subtitle ?? ""}`) : null);
}

/**
 * Head-end gear that lives inside the Closet (an ACP, a switch, an NVR): the
 * riser lists it in the Closet box, not as a field group.
 */
export function isHeadEnd(host: Pick<HomeHost, "stencil">, device: Device): boolean {
  if (systemHead(host, device)) return true;
  const block = findBlock(host.stencil, device.blockId);
  const category = block?.categoryId ? findCategory(host.stencil, block.categoryId) : undefined;
  const words = `${category?.id ?? ""} ${category?.name ?? ""}`.toLowerCase();
  return /\bacp\b|switches|\bswitch\b|\bnvr\b|controller/.test(words);
}

/** School-system gear that sits in the closet: the LENS head end and its expansions, the paging amplifier and adapter, the master clock. */
export type SystemHead = "lens" | "amp" | "pa" | "mc";

const HEAD_BLOCKS: Readonly<Record<string, SystemHead>> = {
  "block-lens-ip": "lens", "block-lens-2": "lens", "block-exp": "lens", "block-amp": "amp", "block-pa": "pa", "block-mc": "mc",
};
const HEAD_PREFIXES: Readonly<Record<string, SystemHead>> = { LENS: "lens", EXP: "lens", AMP: "amp", PA: "pa", MC: "mc" };

/** Which school-system head end a Device is, by its Block, else its tag prefix; null for field Devices. */
export function systemHead(host: Pick<HomeHost, "stencil">, device: Device): SystemHead | null {
  const byBlock = HEAD_BLOCKS[device.blockId];
  if (byBlock) return byBlock;
  const series = findSeries(host.stencil, device.seriesId);
  const prefix = (series?.pieces.find((piece) => piece.kind === "text")?.value ?? "").toUpperCase();
  return HEAD_PREFIXES[prefix] ?? null;
}
