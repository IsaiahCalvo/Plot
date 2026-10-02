import type { Block, Device } from "./device.ts";
import { insideAngle } from "./range-geometry.ts";
import { deviceCoverage, feetBetween, isWirelessLock, type Coverage } from "./range-resolve.ts";
import type { Sheet } from "./sheet.ts";
import type { Typical } from "./typicals.ts";

/**
 * The coverage checks (docs/ui/build-v4/TOOLS-2.md), on scaled plans only:
 * - a wireless lock outside every gateway's circle on its Sheet;
 * - two aimed radios too far apart, or one outside the other's beam.
 * They run whether or not the Coverage Layer shows.
 */

type Doc = {
  readonly typicals?: readonly Typical[];
  readonly stencil: { readonly blocks: readonly Block[] };
  readonly devices: readonly Device[];
};

export type CoverageGap =
  | { readonly kind: "lockOut"; readonly lock: string; readonly gateway: string; readonly feet: number; readonly reachFt: number }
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
  // A gateway typed down to 0 ft draws nothing and checks nothing.
  const gateways = here.filter((device) => gear.get(device.id)?.role === "gateway" && gear.get(device.id)!.reachFt > 0);
  for (const lock of here.filter((device) => isWirelessLock(document, device))) {
    let near: { device: Device; feet: number; reachFt: number } | null = null;
    let covered = false;
    for (const gateway of gateways) {
      const feet = feetBetween(sheet, lock, gateway);
      const reachFt = gear.get(gateway.id)!.reachFt;
      if (feet === null) continue;
      if (feet <= reachFt) covered = true;
      if (!near || feet < near.feet) near = { device: gateway, feet, reachFt };
    }
    if (!covered && near) out.push({ kind: "lockOut", lock: lock.name, gateway: near.device.name, feet: Math.round(near.feet), reachFt: Math.round(near.reachFt) });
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
    case "radioFar":
      return `Radios ${gap.radio} and ${gap.other} are ${ft(gap.feet)} apart. ${gap.radio} reaches ${ft(gap.reachFt)}.`;
    case "radioOffBeam":
      return `${gap.other} is outside ${gap.radio}'s beam. Use Aim at to point them at each other.`;
  }
}
