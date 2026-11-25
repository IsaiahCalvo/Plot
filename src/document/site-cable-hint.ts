import { isUnboughtCable } from "./cable-types.ts";
import { EXTENDED_REACH_MAX_RUN_FT, isEthernet, isOutdoorEthernet, isOutdoorExtendedReach } from "./max-run.ts";
import { cableRunsOf } from "./set-schedules/cable.ts";
import { cableTypeOf, type SetScheduleHost } from "./set-schedules/table.ts";

/**
 * One site cable, not two (blind test 2 round 5, job 06 gap 4). On Hillsdale EDC runs one direct-burial cable to every
 * pole and buys 3 boxes of 1000 ft (Paige GameChanger 258320804, Parts Calculator). Plot kept outdoor CAT 6 (A7) on the
 * runs of 295 ft or less and extended-reach (A8) on the rest, and the two totals each rounded up to whole 1000 ft boxes
 * (set-schedules/bom.ts): 5 boxes where one cable needs 4. A hint, never a fault: the short runs may stay on A7 when that
 * buys no extra box.
 */
const BOX_FT = 1000;

const boxes = (feet: number): number => Math.ceil(feet / BOX_FT);

export type SiteCableMix = { readonly outdoor: string; readonly farther: string; readonly outdoorFt: number; readonly fartherFt: number; readonly tags: readonly string[]; readonly now: number; readonly one: number };

/** Outdoor CAT 6 and extended-reach CAT 6 runs on one job whose separate boxes cost more than one cable's, else null. */
export function siteCableMix(host: SetScheduleHost): SiteCableMix | null {
  const outdoor = new Map<string, { feet: number; tags: Set<string>; longest: number }>();
  const farther = new Map<string, number>();
  for (const row of cableRunsOf(host)) {
    if (row.existing || row.byOthers || row.feet === null || row.feet <= 0) continue;
    const type = cableTypeOf(host, row.code);
    if (!type || isUnboughtCable(type) || !isEthernet(type)) continue;
    if (isOutdoorExtendedReach(type)) farther.set(type.code, (farther.get(type.code) ?? 0) + row.feet);
    else if (isOutdoorEthernet(type)) {
      const one = outdoor.get(type.code) ?? { feet: 0, tags: new Set<string>(), longest: 0 };
      one.feet += row.feet;
      one.tags.add(row.device);
      one.longest = Math.max(one.longest, row.feet);
      outdoor.set(type.code, one);
    }
  }
  const far = [...farther].sort((a, b) => b[1] - a[1])[0];
  const near = [...outdoor].sort((a, b) => b[1].feet - a[1].feet)[0];
  if (!far || !near || near[1].longest > EXTENDED_REACH_MAX_RUN_FT) return null;
  const now = boxes(far[1]) + boxes(near[1].feet);
  const one = boxes(far[1] + near[1].feet);
  if (one >= now) return null;
  return { outdoor: near[0], farther: far[0], outdoorFt: near[1].feet, fartherFt: far[1], tags: [...near[1].tags].sort(), now, one };
}

const ft = (feet: number): string => `${Math.round(feet).toLocaleString("en-US")} ft`;

/** The job check hint for a mixed site cable, with the command that moves the short runs onto the long runs' cable. */
export function siteCableHint(host: SetScheduleHost): string | null {
  const mix = siteCableMix(host);
  if (!mix) return null;
  return `The site runs ${ft(mix.outdoorFt)} of ${mix.outdoor} and ${ft(mix.fartherFt)} of ${mix.farther}, so the parts list buys ${mix.now} boxes of 1000 ft. One cable on every run buys ${mix.one}. A site job often runs one direct-burial cable to every pole. To do the same: plot device set <job> ${mix.tags.join(" ")} --cable ${mix.farther}.`;
}
