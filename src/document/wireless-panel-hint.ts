import type { PanelBuild } from "./panel-layout/build.ts";
import { deviceSite } from "./closet-homes.ts";
import { panelJob } from "./panel-layout/index.ts";
import { hasPim, VERKADA_GATEWAYS, VERKADA_WIRELESS_LOCKS } from "./panel-layout/wireless.ts";

/**
 * A new Verkada AC42 that runs only wireless lock hubs, where an AC12 does the job. EDC puts the AC12 on a panel of
 * hubs alone and keeps the AC42 for wired doors:
 *
 * - New Hanover Bradley Creek and Murrayville (blind test set 4 job 01, design PDF pp.1-2 and both calculators):
 *   one AC12 in Schlage mode a school, for 1 and 4 ACCX-HUB-PIMs ("AC12 is now at Verkada's four-hub limit").
 * - Hillsdale GGW (clickup-rebuilds/gaps/12-hillsdale.md, Oct 30 calculator): 8 AC12s for the PIM400s, an AC62 and
 *   two AC43s for the wired doors.
 * - Norwood AC (gaps/113): 2 AC12s for the hubs, 5 AC42s for the wired doors. Woodland Park Library (gaps/118):
 *   2 AC12s for a PIM and a GWE. Somers Point (gaps/148): an AC12 for each GWE chain, "ACU up to 16 Wireless Doors".
 *
 * Verkada's AD Series setup: the AC12 takes 4 hubs and 16 wireless locks on Reader 1, as the AC42 does on Door 1, so
 * an AC42 with no wired door leaves Doors 2 to 4 empty. A hint, never a fault: he may plan wired doors there later.
 * (blind test set 4 job 01 round 2: the designer typed AC42 at both schools, and nothing steered him.)
 */
export function wirelessOnlyPanelHint(build: PanelBuild, ref = build.panel.tag): string | null {
  if (build.family !== "verkada" || build.boards.length !== 1 || build.boards[0]!.product.model !== "AC42") return null;
  const landings = build.landings;
  if (landings.length === 0 || !landings.every((landing) => landing.door.gateway || hasPim(landing.door.wiring))) return null;
  if ((build.intercomLocks ?? []).length > 0) return null;
  const hubs = landings.length;
  const locks = build.wireless.length;
  if (hubs > VERKADA_GATEWAYS || locks > VERKADA_WIRELESS_LOCKS) return null;
  const tag = ref;
  const what = `${hubs} wireless lock ${hubs === 1 ? "hub" : "hubs"}${locks ? ` (${locks} ${locks === 1 ? "lock" : "locks"})` : ""}`;
  return `${tag} runs only ${what}, so an AC12 does the job: it takes ${VERKADA_GATEWAYS} hubs and ${VERKADA_WIRELESS_LOCKS} wireless locks on Reader 1. On the AC42, Doors 2 to 4 sit empty. Unless you plan wired doors there, set its Model to AC12: plot device set <job> ${/\s/.test(tag) ? `"${tag}"` : tag} --model AC12.`;
}

/**
 * How a command names this panel: its tag, or "Building/ACP-1-01" when two buildings each have that tag, as `device
 * set` takes it (a bare ACP-1-01 is refused there: blind test set 4 job 01 round 3, `panel list`'s AC12 hint).
 */
export function panelCommandRef(doc: Parameters<typeof panelJob>[0], builds: readonly PanelBuild[], build: PanelBuild): string {
  const twice = builds.filter((one) => one.panel.tag === build.panel.tag).length > 1;
  const building = twice ? deviceSite(doc as never, build.panel.device) : "";
  return building ? `${building}/${build.panel.tag}` : build.panel.tag;
}

/** Every such panel on the job, one line each: a `job check` hint. Null when there is none. */
export function wirelessPanelHint(doc: Parameters<typeof panelJob>[0]): string | null {
  let builds: readonly PanelBuild[];
  try {
    builds = panelJob(doc).builds;
  } catch {
    return null;
  }
  // Two buildings that each have an ACP-1-01 name each one with its building, as the commands take it.
  const lines = builds.flatMap((build) => wirelessOnlyPanelHint(build, panelCommandRef(doc, builds, build)) ?? []);
  return lines.length > 0 ? lines.join(" ") : null;
}
