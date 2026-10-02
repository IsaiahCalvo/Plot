import type { CableType } from "../cable-types.ts";
import { deviceBuilding, deviceHome, deviceSystem, isHeadEnd, type HomeHost } from "../closet-homes.ts";
import { closetPlanOf, sameBuilding, type Backbone, type Closet, type RiserSystem } from "../closets.ts";
import { findCableType } from "../cable-types.ts";
import { cableSpecText, type CableItem } from "../device-links.ts";
import { findBlock, findCategory, findSeries, type Device } from "../device.ts";
import { addCables, cableCountText, groupWord, missingCableText, specItems, tagRange } from "./riser-words.ts";

/**
 * The riser as data (riser decisions 2, 6, 7): one group per kind of Device,
 * per floor, per home Closet, per cable. Every line keeps the ids it came
 * from, so each count traces back to real Devices and real backbone cables.
 */

export type RiserHost = HomeHost & { readonly cableTypes: readonly CableType[] };
export type RiserSide = "left" | "right";

export type RiserGroup = {
  readonly key: string;
  readonly building: string;
  readonly floor: number;
  readonly system: RiserSystem;
  readonly side: RiserSide;
  readonly closetId: string;
  readonly deviceIds: readonly string[];
  /** "To Cameras (Typ. of 4): C-4-01 thru C-4-04". */
  readonly label: string;
  /** The label's first line, "To Cameras (Typ. of 4):", and its tag list. */
  readonly head: string;
  readonly tags: string;
  /** What the branch's tick says, Schneider's way: "A1 (Typ.)", "L,D1 (Typ.)", or "Cable not set". */
  readonly codeText: string;
  /** True when the Devices have no cable code at all, so the riser flags it. */
  readonly missing: boolean;
  /** Every run on the branch, summed: (4) A1. */
  readonly cables: readonly CableItem[];
  /** "(4) A1", or "Cable TBD" when the Devices have no code. */
  readonly cableText: string;
  /** Devices sent here by hand, not by the floor rule. */
  readonly overrides: number;
};

export type RiserClosetInfo = {
  readonly closet: Closet;
  readonly main: boolean;
  /** Head-end Devices homed here (ACP-1-01), drawn inside the box with their cable codes. */
  readonly headEnd: readonly HeadEnd[];
  /** All field runs into the Closet, per side: (47) A1. */
  readonly bundles: { readonly [S in RiserSide]: readonly CableItem[] };
};

export type HeadEnd = { readonly id: string; readonly name: string; readonly codes: string };

export type RiserBuilding = { readonly name: string; readonly floors: readonly number[] };

export type RiserModel = {
  readonly buildings: readonly RiserBuilding[];
  readonly closets: readonly RiserClosetInfo[];
  readonly groups: readonly RiserGroup[];
  readonly backbones: readonly Backbone[];
  readonly hidden: readonly RiserSystem[];
};

function groupHead(host: RiserHost, devices: readonly Device[]): string {
  const first = devices[0]!;
  const series = findSeries(host.stencil, first.seriesId);
  const prefix = series?.pieces.find((piece) => piece.kind === "text")?.value ?? series?.name ?? "";
  const block = findBlock(host.stencil, first.blockId);
  const category = block?.categoryId ? findCategory(host.stencil, block.categoryId) : undefined;
  const word = groupWord(prefix, category?.name ?? block?.name ?? "");
  return `To ${word} (Typ. of ${devices.length}):`;
}

/** "A1", "L,D1", "(2) A1": one Device's codes, as the tick on its branch says them. */
export function codesText(items: readonly CableItem[], types: RiserHost["cableTypes"]): string {
  return items.map((item) => `${item.count > 1 ? `(${item.count}) ` : ""}${findCableType(types, item.cableTypeId)?.code ?? "?"}`).join(",");
}

export function buildRiserModel(host: RiserHost): RiserModel {
  const plan = closetPlanOf(host);
  const hidden = new Set(plan.hiddenSystems);
  const buckets = new Map<string, { building: string; floor: number; system: RiserSystem; closetId: string; devices: Device[]; overrides: number }>();
  const headEnd = new Map<string, HeadEnd[]>();
  const floorsOf = new Map<string, Set<number>>();
  const addFloor = (building: string, floor: number): void => {
    const key = [...floorsOf.keys()].find((name) => sameBuilding(name, building)) ?? building;
    floorsOf.set(key, (floorsOf.get(key) ?? new Set()).add(floor));
  };
  for (const closet of plan.closets) addFloor(closet.building, closet.buildingFloor);
  for (const device of host.devices) {
    const system = deviceSystem(host, device);
    if (!system || hidden.has(system)) continue;
    const home = deviceHome(host, device);
    if (!home) continue;
    if (isHeadEnd(host, device)) {
      headEnd.set(home.closet.id, [...(headEnd.get(home.closet.id) ?? []), { id: device.id, name: device.name, codes: codesText(specItems(device.cable), host.cableTypes) }]);
      continue;
    }
    const building = deviceBuilding(host, device);
    addFloor(building, device.buildingFloor);
    const cableKey = cableSpecText(device.cable, host.cableTypes);
    const key = [building.toLowerCase(), device.buildingFloor, system, home.closet.id, device.seriesId, cableKey].join("|");
    const bucket = buckets.get(key) ?? { building, floor: device.buildingFloor, system, closetId: home.closet.id, devices: [], overrides: 0 };
    bucket.devices.push(device);
    if (home.reason === "override") bucket.overrides += 1;
    buckets.set(key, bucket);
  }
  const groups: RiserGroup[] = [...buckets.entries()].map(([key, bucket]) => {
    const cables = bucket.devices.reduce<CableItem[]>((sum, device) => addCables(sum, specItems(device.cable)), []);
    const kind = bucket.devices[0]!.cable?.kind;
    const head = groupHead(host, bucket.devices);
    const tags = tagRange(bucket.devices);
    const one = specItems(bucket.devices[0]!.cable);
    return {
      key,
      building: bucket.building,
      floor: bucket.floor,
      system: bucket.system,
      side: bucket.system === "access" ? "right" : "left",
      closetId: bucket.closetId,
      deviceIds: bucket.devices.map((device) => device.id),
      label: `${head} ${tags}`,
      head,
      tags,
      codeText: one.length > 0 ? `${codesText(one, host.cableTypes)} (Typ.)` : missingCableText(kind),
      missing: one.length === 0 && kind !== "none" && kind !== "tbd",
      cables,
      cableText: cables.length > 0 ? cableCountText(cables, host.cableTypes) : missingCableText(kind),
      overrides: bucket.overrides,
    };
  });
  groups.sort((a, b) => a.floor - b.floor || a.side.localeCompare(b.side) || a.label.localeCompare(b.label, undefined, { numeric: true }));
  const closets = plan.closets.map((closet): RiserClosetInfo => {
    const mine = groups.filter((group) => group.closetId === closet.id);
    const sum = (side: RiserSide): CableItem[] => mine.filter((group) => group.side === side).reduce<CableItem[]>((all, group) => addCables(all, group.cables), []);
    return { closet, main: closet.id === plan.mainId, headEnd: headEnd.get(closet.id) ?? [], bundles: { left: sum("left"), right: sum("right") } };
  });
  const buildings = [...floorsOf.entries()]
    .map(([name, floors]): RiserBuilding => {
      const low = Math.min(...floors);
      const high = Math.max(...floors);
      // Empty floors between are still drawn (Columbia's 5th floor).
      return { name, floors: Array.from({ length: high - low + 1 }, (_, index) => high - index) };
    })
    .sort((a, b) => Number(hasMain(b.name)) - Number(hasMain(a.name)) || a.name.localeCompare(b.name));
  function hasMain(name: string): boolean {
    return plan.closets.some((closet) => closet.id === plan.mainId && sameBuilding(closet.building, name));
  }
  return { buildings, closets, groups, backbones: plan.backbones, hidden: [...hidden] };
}

/** Riser decision 1: a job with more than one Closet gets a riser. */
export function wantsRiser(host: Pick<RiserHost, "closets">): boolean {
  return closetPlanOf(host).closets.length > 1;
}
