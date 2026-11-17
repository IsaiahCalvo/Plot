import type { Device } from "../device.ts";
import type { Typical } from "../typicals.ts";
import type { CableSpec as WiringCable } from "../typical-gen/types.ts";
import { numberedFor } from "../links/pim-number.ts";
import type { ResolveHost } from "../links/resolve.ts";
import { cableTag, type SetScheduleHost } from "./table.ts";
import { deviceChains } from "./device-chain.ts";
import { labelOf, type CableRun } from "./cable.ts";

/**
 * The Cable Schedule rows of a booster's coax trunk (device-chain.ts, coax-legs.ts), Black Horse Pike, hub job 169:
 * - an antenna runs one coax, its IN: a tap antenna's THRU is the next antenna's IN, which that antenna's row prints
 *   (gap 1: each tap antenna printed its THRU as a second row with the same ends, 2,320 ft of phantom cable);
 * - the head end prints one row for each donor run, each with its own tag, and no row for its INSIDE legs, which
 *   their first antennas' rows print (gap 3: two donor runs shared DN-01-32 and IN-01-32-J2 printed with no far end).
 */

const COAX = /^J2$/i;

/** A trunk antenna keeps its first coax run, its IN; the others its bubble counts are its tap's THRU and drop. */
export function oneTrunkRun(host: SetScheduleHost, device: Device, runs: CableRun[]): CableRun[] {
  if (!deviceChains(host).antennas.has(device.id)) return runs;
  let seen = false;
  return runs.filter((run) => {
    if (!COAX.test(run.code)) return true;
    if (seen) return false;
    seen = true;
    return true;
  });
}

/**
 * The head end's donor runs, read off its Typical: each coax run that starts at a donor and reaches the amplifier
 * (through its surge protector, an unlabeled cable that goes on from where the labeled one ends) is one row. Two
 * donor runs under one label rule take letters, DN-01-32A and DN-01-32B, as a zone's later home runs do.
 */
export function donorRuns(host: SetScheduleHost, device: Device, typical: Typical | null, runs: CableRun[]): CableRun[] {
  const wiring = typical?.wiring;
  const at = runs.findIndex((run) => COAX.test(run.code));
  if (!typical || !wiring || at < 0) return runs;
  const lead = wiring.leadPart ?? wiring.cables.find((cable) => COAX.test(cable.code) && !cable.plugTo)?.from;
  const groups: WiringCable[][] = [];
  for (const cable of wiring.cables) {
    if (!COAX.test(cable.code) || !cable.from || !cable.plugTo) continue;
    const group = groups[groups.length - 1];
    const last = group?.[group.length - 1];
    if (!cable.label && group && last?.plugTo === cable.from) group.push(cable);
    else groups.push([cable]);
  }
  const donors = groups.filter((group) => group[0]!.from !== lead && group[group.length - 1]!.plugTo === lead);
  const names = new Map<string, string>();
  for (const part of wiring.parts) {
    const same = wiring.parts.filter((one) => one.label === part.label);
    names.set(part.id, same.length > 1 ? `${part.label} ${same.indexOf(part) + 1}` : part.label);
  }
  const name = (id: string): string => names.get(id) ?? id;
  const first = runs[at]!;
  const rule = typical.cableLabelRule ?? "";
  const tags = donors.map((group) => {
    const label = labelOf(group[0]!, rule, device);
    return label ? cableTag(label, numberedFor(host as unknown as ResolveHost, device, label)) : first.tag;
  });
  const lettered = new Map<string, number>();
  const rows = donors.map((group, i): CableRun => {
    let tag = tags[i]!;
    if (tags.filter((one) => one === tag).length > 1) {
      const n = lettered.get(tag) ?? 0;
      lettered.set(tag, n + 1);
      tag = `${tag}${String.fromCharCode(65 + Math.min(n, 25))}`;
    }
    const ends = [group[0]!.from!, ...group.map((cable) => cable.plugTo!)].map(name);
    return { ...first, code: group[0]!.code, composite: "", tag, to: ends[0]!, terminations: ends.join(" to "), fromWiring: true, runId: undefined, part: undefined };
  });
  return [...runs.slice(0, at), ...rows, ...runs.slice(at + 1).filter((run) => !COAX.test(run.code))];
}
