import { isUnboughtCable } from "./cable-types.ts";
import { homeClosetOf } from "./links/index.ts";
import { EXTENDED_REACH_MAX_RUN_FT, isEthernet, isIndoorEthernet, isOutdoorEthernet, isOutdoorExtendedReach } from "./max-run.ts";
import { cableRunsOf } from "./set-schedules/cable.ts";
import { cableTypeOf, type SetScheduleHost } from "./set-schedules/table.ts";
import { allSheets } from "./sheet.ts";
import { insideRunOf } from "./site-work.ts";

/**
 * One site cable, not two (blind test 2 round 5, job 06 gap 4). On Hillsdale EDC runs one direct-burial cable to every
 * pole and buys 3 boxes of 1000 ft (Paige GameChanger 258320804, Parts Calculator). Plot kept outdoor CAT 6 (A7) on the
 * runs of 295 ft or less and extended-reach (A8) on the rest, and the two totals each rounded up to whole 1000 ft boxes
 * (set-schedules/bom.ts): 5 boxes where one cable needs 4. A hint, never a fault: the short runs may stay on A7 when that
 * buys no extra box.
 */
const BOX_FT = 1000;

const boxes = (feet: number): number => Math.ceil(feet / BOX_FT);

/**
 * `indoor`: runs on indoor CAT 6 that leave an outdoor enclosure (blind test 5 job 01, Red Bank Marine Park, round 7
 * bug 3: C-1-08 on the masonry building ran A1 from the camera enclosure, and the hint counted only the A7 runs). A run
 * out of an outdoor enclosure goes underground with the poles' runs (the bid's spare 2 in. conduits), so it is site cable.
 */
export type SiteCableMix = { readonly outdoor: string; readonly farther: string; readonly outdoorFt: number; readonly fartherFt: number; readonly tags: readonly string[]; readonly now: number; readonly one: number; readonly indoor?: { readonly codes: readonly string[]; readonly feet: number; readonly tags: readonly string[] } };

type Host = SetScheduleHost & Parameters<typeof homeClosetOf>[0];

/** Whether a Device homes to an outdoor enclosure. */
function homesOutdoors(host: Host, deviceId: string): boolean {
  const device = (host.devices as readonly { readonly id: string }[]).find((one) => one.id === deviceId);
  return !!device && homeClosetOf(host, device as never)?.closet.kind === "outdoor";
}

/**
 * Devices whose home run is drawn inside a building: a home run on a building plan with no hand-hole and no pole
 * (site-work.ts insideRunOf, the rule `pathway size` sizes as EMT). Their cable never goes underground, whatever
 * enclosure it leaves. Battery garage (blind test set 6, job 01 bug 5): the elevator cameras C-G-30 and C-G-31 home to an
 * outdoor enclosure in an open garage on drawn indoor home runs, and the hint told them to run direct-burial cable.
 */
function onIndoorRuns(host: SetScheduleHost): Set<string> {
  const doc = host as unknown as Parameters<typeof insideRunOf>[0] & Parameters<typeof allSheets>[0];
  if (!Array.isArray((doc as { sections?: unknown }).sections)) return new Set();
  return new Set(allSheets(doc).flatMap((sheet) => {
    const inside = insideRunOf(doc, sheet);
    return (sheet.pathways ?? []).flatMap((pathway) => (inside(pathway) ? pathway.deviceIds : []));
  }));
}

/**
 * Outdoor CAT 6 and extended-reach CAT 6 runs on one job whose separate boxes cost more than one cable's, or indoor CAT 6
 * runs that leave an outdoor enclosure beside the site's cable, else null.
 */
export function siteCableMix(host: SetScheduleHost): SiteCableMix | null {
  const outdoor = new Map<string, { feet: number; tags: Set<string>; longest: number }>();
  const farther = new Map<string, number>();
  const indoor = { codes: new Set<string>(), feet: 0, tags: new Set<string>() };
  let inBuilding: Set<string> | null = null;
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
    } else if (isIndoorEthernet(type) && homesOutdoors(host as Host, row.deviceId) && !(inBuilding ??= onIndoorRuns(host)).has(row.deviceId)) {
      indoor.codes.add(type.code);
      indoor.feet += row.feet;
      indoor.tags.add(row.device);
    }
  }
  const far = [...farther].sort((a, b) => b[1] - a[1])[0];
  const near = [...outdoor].sort((a, b) => b[1].feet - a[1].feet)[0];
  const inside = indoor.tags.size ? { codes: [...indoor.codes].sort(), feet: indoor.feet, tags: [...indoor.tags].sort() } : null;
  // The indoor runs move onto the site cable whatever the boxes: they need not save one to be wrong underground.
  if (inside && (far || near)) {
    const site = far ? { code: far[0], feet: far[1] } : { code: near![0], feet: near![1].feet };
    // The outdoor CAT 6 runs move too only when one cable buys fewer boxes, as below.
    const moving = far && near && near[1].longest <= EXTENDED_REACH_MAX_RUN_FT && boxes(far[1] + near[1].feet) < boxes(far[1]) + boxes(near[1].feet) ? near : null;
    const tags = [...(moving ? moving[1].tags : []), ...inside.tags].sort();
    const now = boxes(site.feet) + (moving ? boxes(moving[1].feet) : 0);
    const one = boxes(site.feet + (moving ? moving[1].feet : 0) + inside.feet);
    return { outdoor: moving ? moving[0] : inside.codes[0]!, farther: site.code, outdoorFt: moving ? moving[1].feet : 0, fartherFt: site.feet, tags, now, one, indoor: inside };
  }
  if (!far || !near || near[1].longest > EXTENDED_REACH_MAX_RUN_FT) return null;
  const now = boxes(far[1]) + boxes(near[1].feet);
  const one = boxes(far[1] + near[1].feet);
  if (one >= now) return null;
  return { outdoor: near[0], farther: far[0], outdoorFt: near[1].feet, fartherFt: far[1], tags: [...near[1].tags].sort(), now, one };
}

const ft = (feet: number): string => `${Math.round(feet).toLocaleString("en-US")} ft`;

const listWords = (items: readonly string[]): string => (items.length > 1 ? `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}` : items[0] ?? "");

/** The job check hint for a mixed site cable, with the command that moves the short runs onto the long runs' cable. */
export function siteCableHint(host: SetScheduleHost): string | null {
  const mix = siteCableMix(host);
  if (!mix) return null;
  const move = `plot device set <job> ${mix.tags.join(" ")} --cable ${mix.farther}.`;
  if (mix.indoor) {
    const ins = mix.indoor;
    const inWords = `${listWords(ins.tags)} ${ins.tags.length === 1 ? "runs" : "run"} ${ft(ins.feet)} of ${listWords([...ins.codes])}, indoor cable, out of an outdoor enclosure. A run that leaves an outdoor enclosure goes underground with the site's runs, so it takes the site cable.`;
    const boxWords = mix.outdoorFt > 0 ? ` The site also runs ${ft(mix.outdoorFt)} of ${mix.outdoor} beside ${ft(mix.fartherFt)} of ${mix.farther}; one cable on every run buys ${mix.one} boxes of 1000 ft.` : "";
    return `${inWords}${boxWords} To run ${mix.farther} on ${mix.tags.length === 1 ? "it" : "them"}: ${move}`;
  }
  return `The site runs ${ft(mix.outdoorFt)} of ${mix.outdoor} and ${ft(mix.fartherFt)} of ${mix.farther}, so the parts list buys ${mix.now} boxes of 1000 ft. One cable on every run buys ${mix.one}. A site job often runs one direct-burial cable to every pole. To do the same: ${move}`;
}
