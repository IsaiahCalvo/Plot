import { deviceHome, type HomeHost } from "./closet-homes.ts";
import { closetLabelIn, closetPlanOf, type ClosetSource } from "./closets.ts";
import type { Device } from "./device.ts";
import { switchByOfContents } from "./closet-network.ts";
import type { Sheet } from "./sheet.ts";

/**
 * The Patching Schedule grouped by closet: on a job with two or more
 * closets, each Device's rows sit under its home closet (the riser's
 * `deviceHome`), main closet first, then the rest in the job's order. Desk,
 * PDF and Excel all read this, so they agree.
 */

/** What grouping reads: the closets, and the Sheets that give each Device its building. */
export type PatchingGroupHost = ClosetSource & {
  readonly sections?: readonly { readonly sheets: readonly Sheet[] }[];
};

export const NO_CLOSET_HEADING = "No closet";

/** heading prints across the table; closet is the closet's own name for the Closet column ("MDF (120)"). */
export type PatchingGroup<D> = { readonly heading: string; readonly closet?: string; readonly devices: readonly D[] };

/** Groups in print order, or null when the job has one closet or none (no headings then). */
export function patchingClosetGroups<D extends Device>(host: PatchingGroupHost, devices: readonly D[]): PatchingGroup<D>[] | null {
  const plan = closetPlanOf(host);
  if (plan.closets.length < 2) return null;
  const order = [...plan.closets].sort((a, b) => Number(b.id === plan.mainId) - Number(a.id === plan.mainId) || plan.closets.indexOf(a) - plan.closets.indexOf(b));
  const homeHost = { ...host, sections: host.sections ?? [] } as unknown as HomeHost;
  const byCloset = new Map<string, D[]>(order.map((closet) => [closet.id, []]));
  const homeless: D[] = [];
  for (const device of devices) {
    const home = deviceHome(homeHost, device);
    const list = home ? byCloset.get(home.closet.id) : undefined;
    (list ?? homeless).push(device);
  }
  const groups: PatchingGroup<D>[] = order.flatMap((closet) => {
    const list = byCloset.get(closet.id) ?? [];
    // "MDF (120), switch by others": the closet's one "by others" setting (closet-network.ts) reaches the schedule.
    const others = switchByOfContents(closet.contents) === "others";
    const label = closetLabelIn(closet, plan.closets);
    return list.length > 0 ? [{ heading: others ? `${label}, switch by others` : label, closet: label, devices: list }] : [];
  });
  if (homeless.length > 0) groups.push({ heading: NO_CLOSET_HEADING, devices: homeless });
  return groups;
}
