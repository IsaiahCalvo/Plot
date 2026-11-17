import type { Closet } from "../closets.ts";
import type { CableItem } from "../device-links.ts";
import type { Device } from "../device.ts";
import { ROOF_FLOOR } from "../floor-label.ts";
import { boosterRuns } from "../systems/cellular.ts";
import { findTypical } from "../typicals.ts";
import type { DirectRun, HeadEnd, RiserGroup, RiserHost } from "./riser-model.ts";
import { tagRange } from "./riser-words.ts";

/**
 * A cellular booster on the riser (Black Horse Pike, job 169 gap 6). The amplifier is its closet's head end and
 * its antennas hang off it on coax trunks: one leg out of each INSIDE port it uses, tap to tap through the
 * antennas, ending on the last one. So a floor's antennas are one branch, "To Antennas (Typ. of 9)", and the
 * closet's feed carries the legs, "(4) J2", into the amplifier, never one cable per antenna into a patch panel.
 */

/** The legs each closet's boosters run out, and the coax they run in. */
function closetLegs(host: RiserHost, boosters: readonly Device[], antennas: number): { legs: number; code: string } {
  let legs = 0;
  let code = "";
  let left = antennas;
  for (const booster of boosters) {
    const typical = booster.typical?.kind === "ref" ? findTypical(host.typicals, booster.typical.typicalId) : undefined;
    const runs = boosterRuns(typical, left);
    legs += runs.legs;
    left -= runs.legs;
    code ||= runs.code;
  }
  return { legs, code };
}

/**
 * Each closet's antenna branches with the legs that feed them: a floor away from the closet takes one leg (EDC's
 * "Ran to 2nd Fl"), the closet's own floor the rest. A closet with no booster gives each branch one run.
 */
export function cellularBranches(host: RiserHost, groups: readonly RiserGroup[], boosters: ReadonlyMap<string, readonly Device[]>, closets: readonly Closet[]): RiserGroup[] {
  const devices = host.devices as readonly Device[];
  const out = new Map<string, RiserGroup>();
  const byCloset = new Map<string, RiserGroup[]>();
  for (const group of groups) if (group.system === "cellular") byCloset.set(group.closetId, [...(byCloset.get(group.closetId) ?? []), group]);
  for (const [closetId, mine] of byCloset) {
    const closet = closets.find((item) => item.id === closetId);
    const antennas = mine.reduce((sum, group) => sum + group.deviceIds.length, 0);
    const heads = boosters.get(closetId) ?? [];
    const found = closetLegs(host, heads, antennas);
    const code = found.code || "J2";
    const type = host.cableTypes.find((item) => item.code.toUpperCase() === code.toUpperCase());
    // The closet's own floor first; the other floors each take one leg while legs last.
    const own = (group: RiserGroup) => !!closet && group.floor === closet.buildingFloor;
    const order = [...mine].sort((a, b) => Number(own(b)) - Number(own(a)) || a.floor - b.floor);
    const share = new Map<string, number>();
    let legs = heads.length > 0 ? found.legs : mine.length;
    const away = order.filter((group) => !own(group));
    const home = order.filter(own);
    for (const group of away) {
      const give = legs > home.length ? 1 : 0;
      share.set(group.key, give);
      legs -= give;
    }
    home.forEach((group, at) => {
      const give = at === home.length - 1 ? legs : Math.min(1, legs);
      share.set(group.key, give);
      legs -= give;
    });
    for (const group of mine) {
      const list = group.deviceIds.map((id) => devices.find((device) => device.id === id)!).filter(Boolean);
      const series = [...new Set(list.map((device) => device.seriesId))].map((id) => list.filter((device) => device.seriesId === id)).sort((a, b) => a[0]!.name.localeCompare(b[0]!.name, undefined, { numeric: true }));
      const n = list.length;
      const count = share.get(group.key) ?? 0;
      const cables: CableItem[] = type && count > 0 ? [{ cableTypeId: type.id, count }] : [];
      const head = `To ${n === 1 ? "Antenna" : "Antennas"} (Typ. of ${n}):`;
      const tags = series.map(tagRange).join(", ");
      out.set(group.key, { ...group, head, tags, label: `${head} ${tags}`, codeText: `${code} (Trunk)`, missing: false, cables, cableText: count > 0 ? `(${count}) ${code}` : `${code} trunk from another floor`, side: "left" });
    }
  }
  return groups.map((group) => out.get(group.key) ?? group);
}

/** The run the closet's feed brings into its boosters: "(4) J2" onto "WP-1-03". Null when the closet has none. */
export function boosterRun(host: RiserHost, heads: readonly HeadEnd[], boosterIds: ReadonlySet<string>, left: readonly CableItem[]): DirectRun | null {
  const here = heads.filter((head) => boosterIds.has(head.id));
  if (here.length === 0) return null;
  const coax = left.filter((item) => /^J/i.test(host.cableTypes.find((type) => type.id === item.cableTypeId)?.code ?? ""));
  const code = coax.map((item) => `(${item.count}) ${host.cableTypes.find((type) => type.id === item.cableTypeId)?.code ?? "?"}`).join(", ");
  const devices = host.devices as readonly Device[];
  const typed = (head: HeadEnd): string => {
    const device = devices.find((item) => item.id === head.id);
    const typical = device?.typical?.kind === "ref" ? findTypical(host.typicals, device.typical.typicalId) : undefined;
    return typical ? `${head.name} (${typical.family}${typical.number})` : head.name;
  };
  return { code, lines: here.map(typed), here: true, heads: here.map((head) => head.id) };
}

/**
 * The donor antennas a head end's Typical holds, once placed on a plan (part-spots.ts: EXT-1 to EXT-8 on Black Horse
 * Pike's roof aerial), as one branch on the Roof level of the head end's closet: "To Donor Antennas (Typ. of 2):
 * EXT-1, EXT-2" on "(2) J3", the outdoor donor coax the Cable Schedule prints for them (KAL-698). C01 drew the indoor
 * trunks alone, so the riser showed no way in for the signal (KAL-709, app walk).
 */
export function donorBranches(host: RiserHost, boosters: ReadonlyMap<string, readonly Device[]>, closets: readonly Closet[]): RiserGroup[] {
  const out: RiserGroup[] = [];
  for (const [closetId, heads] of boosters) {
    const closet = closets.find((item) => item.id === closetId);
    if (!closet) continue;
    for (const head of heads) {
      const spots = [...(head.partSpots ?? [])].sort((a, b) => a.tag.localeCompare(b.tag, undefined, { numeric: true }));
      if (spots.length === 0) continue;
      const typical = head.typical?.kind === "ref" ? findTypical(host.typicals, head.typical.typicalId) : undefined;
      const code = boosterRuns(typical, 0).donorCode || "J3";
      const type = host.cableTypes.find((item) => item.code.toUpperCase() === code.toUpperCase());
      const n = spots.length;
      const headWords = `To Donor ${n === 1 ? "Antenna" : "Antennas"} (Typ. of ${n}):`;
      const tags = spots.map((spot) => spot.tag).filter(Boolean).join(", ");
      out.push({
        key: `donors|${head.id}`,
        building: closet.building,
        floor: ROOF_FLOOR,
        system: "cellular",
        side: "left",
        closetId,
        // No Blocks of its own: the donors are parts of the head end, which its closet already draws (as existing-zone does).
        deviceIds: [],
        label: `${headWords} ${tags}`,
        head: headWords,
        tags,
        codeText: `${code} (Typ.)`,
        missing: false,
        cables: type ? [{ cableTypeId: type.id, count: n }] : [],
        cableText: `(${n}) ${code}`,
        overrides: 0,
      });
    }
  }
  return out;
}
