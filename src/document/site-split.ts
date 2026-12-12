import { sameBuilding, type Backbone, type RiserData } from "./closets.ts";

/**
 * Whether a job's Buildings are separate sites, each with its own network, or one campus (KAL-672).
 *
 * EDC's Bellmawr set (blind test 02) is three schools across town, each with its own address and plan, and no
 * backbone between them; Plot linked the second school's MDF to the first's and printed a Campus Backbone Riser.
 * The rule: a job is one campus only when it says so, or when its Buildings share a site. The job says so with
 * `plot riser sites campus` (`sharedCampus`) or `separate` (`separateSites`). With neither, Buildings whose plans
 * each have their own site and address (Sheet.ownSite), and no two the same, are separate sites. Buildings drawn
 * on the set's own site, or a Building with no plan yet, are one campus, as before.
 */

type SiteSheet = {
  readonly building?: string;
  readonly ownSite?: true;
  readonly titleBlock?: { readonly site?: string; readonly address?: string };
};

export type SiteHost = {
  readonly riser?: RiserData;
  readonly closets?: readonly { readonly building?: string }[];
  readonly sections?: readonly { readonly sheets: readonly SiteSheet[] }[];
};

const norm = (text: string | undefined): string => (text ?? "").trim().replace(/\s+/g, " ").toUpperCase();

/** Each Building's sites, by its name: an own-site plan's site and address, or "@set" for the set's site. */
function buildingSites(sections: SiteHost["sections"]): Map<string, Set<string>> {
  const out = new Map<string, Set<string>>();
  for (const section of sections ?? []) {
    for (const sheet of section.sheets) {
      const building = norm(sheet.building);
      if (!building) continue;
      const site = sheet.ownSite ? `${norm(sheet.titleBlock?.site)}|${norm(sheet.titleBlock?.address)}` : "@set";
      out.set(building, (out.get(building) ?? new Set()).add(site));
    }
  }
  return out;
}

/** True when each Building is its own site: no backbone runs between Buildings and each has its own main closet. */
export function sitesSeparate(host: SiteHost): boolean {
  if (host.riser?.separateSites === true) return true;
  if (host.riser?.sharedCampus === true) return false;
  const buildings = [...new Set((host.closets ?? []).map((closet) => norm(closet.building)).filter(Boolean))];
  if (buildings.length < 2) return false;
  const sites = buildingSites(host.sections);
  const seen = new Set<string>();
  for (const building of buildings) {
    const own = sites.get(building);
    if (!own || own.has("@set")) return false;
    for (const site of own) {
      if (seen.has(site)) return false;
      seen.add(site);
    }
  }
  return true;
}

/**
 * A backbone he added or changed himself (not Plot's pick) joins its two buildings even when the job's sites are
 * separate: two buildings of one school share its network. Grafton Street School's two buildings (blind test set 11
 * job 02, the answer's Grafton closet map p23) back IDF 1 in building 1 up to the MDF in building 2, while the job's
 * other schools stay apart; `riser backbone add` said ok and the backbone was gone (bug B1, KAL-612 fixes 177).
 */
export function handJoinsBuildings(backbone: Pick<Backbone, "id" | "fromClosetId" | "pick">): boolean {
  // Plot names its own uplink after the closet it leaves (riserInStep), as it did before picks were marked.
  return backbone.pick !== true && backbone.id !== `backbone-${backbone.fromClosetId}`;
}

/**
 * Whether a closet is a main closet: the job's main one, or, when each Building is its own site, its Building's first
 * closet. The riser and `closet list` both ask this, so they agree (blind test set 10, job 02 bug 4: closet list said
 * main false for the second and third schools' first closets while the riser drew them as each site's main).
 */
export function isMainCloset(host: SiteHost, plan: { readonly mainId: string | null | undefined; readonly closets: readonly { readonly id: string; readonly building: string }[] }, closet: { readonly id: string; readonly building: string }): boolean {
  if (closet.id === plan.mainId) return true;
  if (!sitesSeparate(host)) return false;
  if (plan.closets.find((one) => sameBuilding(one.building, closet.building))?.id !== closet.id) return false;
  // A building he backed up to another building's closet shares that building's network: its first closet is no main.
  const to = new Map(plan.closets.map((one) => [one.id, one.building]));
  return !(host.riser?.backbones ?? []).some((item) => item.fromClosetId === closet.id && handJoinsBuildings(item) && to.has(item.toClosetId) && !sameBuilding(to.get(item.toClosetId)!, closet.building));
}
