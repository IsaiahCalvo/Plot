import type { Block, Device } from "./device.ts";
import { insideAngle } from "./range-geometry.ts";
import { deviceCoverage, feetBetween, isWirelessLock, type Coverage } from "./range-resolve.ts";
import { feetAcrossSheets, sheetsOfSameDrawing } from "./plan-space.ts";
import type { Sheet } from "./sheet.ts";
import type { Typical } from "./typicals.ts";
import { acrossOutdoorGap } from "./outdoor-gap.ts";

/**
 * The coverage checks (docs/ui/build-v4/TOOLS-2.md), on scaled plans only:
 * - a wireless lock outside every gateway's circle on its Sheet, or on the next Sheet cut from the same floor plan;
 * - two aimed radios too far apart, or one outside the other's beam.
 * They run whether or not the Coverage Layer shows.
 */

type Doc = {
  readonly typicals?: readonly Typical[];
  readonly stencil: { readonly blocks: readonly Block[] };
  readonly devices: readonly Device[];
  readonly sections?: readonly { readonly sheets: readonly Sheet[] }[];
};

export type CoverageGap =
  | { readonly kind: "lockOut"; readonly lock: string; readonly gateway: string; readonly feet: number; readonly reachFt: number }
  /** Inside a gateway's feet, but across an outdoor gap from every gateway that reaches it (outdoor-gap.ts). */
  | { readonly kind: "lockOutdoors"; readonly lock: string; readonly gateway: string; readonly feet: number }
  | { readonly kind: "radioFar"; readonly radio: string; readonly other: string; readonly feet: number; readonly reachFt: number }
  | { readonly kind: "radioOffBeam"; readonly radio: string; readonly other: string };

const placedOn = (device: Device, sheet: Sheet): boolean => device.placement.kind === "placed" && device.placement.sheetId === sheet.id;
const at = (device: Device): { xIn: number; yIn: number } =>
  device.placement.kind === "placed" ? { xIn: device.placement.xIn, yIn: device.placement.yIn } : { xIn: 0, yIn: 0 };

export function coverageGapsOn(document: Doc, sheet: Sheet): CoverageGap[] {
  const here = document.devices.filter((device) => placedOn(device, sheet));
  const gear = new Map<string, Coverage>();
  for (const device of here) {
    const coverage = deviceCoverage(document, device);
    if (coverage) gear.set(device.id, coverage);
  }
  const out: CoverageGap[] = [];
  // One floor plan cut over several Sheets: a gateway just past the cut line still serves this Sheet's locks.
  const sheets = [sheet, ...sheetsOfSameDrawing((document.sections ?? []).flatMap((section) => section.sheets), sheet)];
  const reachOf = new Map<string, number>();
  for (const device of sheets.length > 1 ? document.devices : here) {
    const p = device.placement;
    if (p.kind !== "placed" || !sheets.some((one) => one.id === p.sheetId)) continue;
    const coverage = gear.get(device.id) ?? deviceCoverage(document, device);
    // A gateway typed down to 0 ft draws nothing and checks nothing.
    if (coverage?.role === "gateway" && coverage.reachFt > 0) reachOf.set(device.id, coverage.reachFt);
  }
  const gateways = document.devices.filter((device) => reachOf.has(device.id));
  for (const lock of here.filter((device) => isWirelessLock(document, device))) {
    let near: { device: Device; feet: number; reachFt: number } | null = null;
    let covered = false;
    let outdoors: { device: Device; feet: number } | null = null;
    for (const gateway of gateways) {
      const feet = placedOn(gateway, sheet) ? feetBetween(sheet, lock, gateway) : feetAcrossSheets(sheets, lock, gateway);
      const reachFt = reachOf.get(gateway.id)!;
      if (feet === null) continue;
      if (feet <= reachFt && acrossOutdoorGap(lock, gateway)) {
        if (!outdoors || feet < outdoors.feet) outdoors = { device: gateway, feet };
      } else if (feet <= reachFt) covered = true;
      if (!near || feet < near.feet) near = { device: gateway, feet, reachFt };
    }
    if (!covered && outdoors) out.push({ kind: "lockOutdoors", lock: lock.name, gateway: outdoors.device.name, feet: Math.round(outdoors.feet) });
    else if (!covered && near) out.push({ kind: "lockOut", lock: lock.name, gateway: near.device.name, feet: Math.round(near.feet), reachFt: Math.round(near.reachFt) });
  }
  const seen = new Set<string>();
  for (const radio of here) {
    const mine = gear.get(radio.id);
    const otherId = radio.range?.linkTo;
    if (!mine || mine.kind !== "beam" || !otherId) continue;
    const other = here.find((device) => device.id === otherId);
    const theirs = other ? gear.get(other.id) : undefined;
    if (!other || !theirs) continue;
    const key = [radio.id, other.id].sort().join("|");
    const feet = feetBetween(sheet, radio, other);
    if (feet === null) continue;
    if (!seen.has(key)) {
      seen.add(key);
      const reach = Math.min(mine.reachFt, theirs.reachFt);
      const short = mine.reachFt <= theirs.reachFt ? radio : other;
      if (feet > reach) out.push({ kind: "radioFar", radio: short.name, other: (short === radio ? other : radio).name, feet: Math.round(feet), reachFt: Math.round(reach) });
    }
    if (!insideAngle(at(radio), mine.headingDeg, mine.angleDeg, at(other))) out.push({ kind: "radioOffBeam", radio: radio.name, other: other.name });
  }
  return out;
}

function ft(n: number): string {
  return `${n.toLocaleString("en-US")} ft`;
}

/** One plain sentence per gap. */
export function coverageGapText(gap: CoverageGap): string {
  switch (gap.kind) {
    case "lockOut":
      return `Lock ${gap.lock} is ${ft(gap.feet)} from its nearest gateway, ${gap.gateway}, which reaches only ${ft(gap.reachFt)}.`;
    case "lockOutdoors":
      return `Lock ${gap.lock} is ${ft(gap.feet)} from ${gap.gateway}, but in a separate building, so the radio goes through two outside walls. The maker's reach holds inside one building only. Put a gateway on its side, or test the radio on site before you count on it.`;
    case "radioFar":
      return `Radios ${gap.radio} and ${gap.other} are ${ft(gap.feet)} apart. ${gap.radio} reaches ${ft(gap.reachFt)}.`;
    case "radioOffBeam":
      return `${gap.other} is outside ${gap.radio}'s beam. Use Aim at to point them at each other.`;
  }
}
