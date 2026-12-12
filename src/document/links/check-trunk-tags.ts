import { findCableType } from "../cable-types.ts";
import { deviceById } from "../device-index.ts";
import { tagBuildingOf } from "../tag-buildings.ts";
import { cableRunsOf } from "../set-schedules/cable.ts";
import { deviceChains } from "../set-schedules/device-chain.ts";
import { BOOSTER_COAX } from "../set-schedules/coax-rows.ts";
import { finding, type CheckHost, type ModelFinding } from "./check-refs.ts";
import { runsOf, type CableRun } from "./types.ts";

/**
 * A booster's coax trunk prints rows of its own, not one per link run (set-schedules/coax-rows.ts): a tap antenna's
 * THRU is no row and the head end prints its donor runs. Its tags are checked as the Cable Schedule prints them, so
 * two donor runs under one tag are caught; read off the link runs, one Device's two J2 runs looked like its "(2)J2"
 * and passed (Black Horse Pike, hub job 169 gap 3).
 */

const COAX = /^J2$/i;

function hasCoax(host: CheckHost): boolean {
  // A part-built host (a test's) has no Sheets for the Cable Schedule to read.
  if (!host.sections) return false;
  return runsOf(host).some((run) => !!run.cableTypeId && COAX.test(findCableType(host.cableTypes, run.cableTypeId)?.code ?? ""));
}

/** True for a coax link run of a Device on a trunk: the tags check reads its printed row instead. */
export function trunkRun(host: CheckHost): (run: CableRun) => boolean {
  if (!hasCoax(host)) return () => false;
  const chains = deviceChains(host as never);
  return (run) =>
    run.a.kind === "device" &&
    (chains.heads.has(run.a.deviceId) || chains.antennas.has(run.a.deviceId)) &&
    !!run.cableTypeId &&
    COAX.test(findCableType(host.cableTypes, run.cableTypeId)?.code ?? "");
}

/** "Two cables share tag DN-01-32." for each tag two trunk rows print, inside one Building. */
export function trunkTagFindings(host: CheckHost, countWord: (n: number) => string): ModelFinding[] {
  if (!hasCoax(host)) return [];
  const chains = deviceChains(host as never);
  const tags = new Map<string, { tag: string; deviceIds: string[] }>();
  for (const row of cableRunsOf(host as never)) {
    // The donor runs print on their own outdoor coax (J3, KAL-698): their tags are checked with the trunk's.
    if (!BOOSTER_COAX.test(row.code) || !(chains.heads.has(row.deviceId) || chains.antennas.has(row.deviceId))) continue;
    const tag = row.tag.trim();
    if (!tag) continue;
    const owner = deviceById(host.devices, row.deviceId);
    const building = owner ? tagBuildingOf(owner, host.sections).replace(/\s+/g, " ").toUpperCase() : "";
    const key = `${building}|${tag.toUpperCase()}`;
    const same = tags.get(key) ?? { tag, deviceIds: [] };
    same.deviceIds.push(row.deviceId);
    tags.set(key, same);
  }
  return [...tags.values()]
    .filter((same) => same.deviceIds.length > 1)
    .map((same) => finding("Tag", `trunktag:${same.tag}`, `${countWord(same.deviceIds.length)} cables share tag ${same.tag}. Give each its own label.`, { deviceId: same.deviceIds[0]! }));
}
