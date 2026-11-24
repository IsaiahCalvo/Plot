import { closetChoiceOf } from "./wall-fields/closet-choices.ts";
import { sameBuilding, type Backbone } from "./closets.ts";
import type { Overrides } from "./overrides.ts";

/**
 * Which backbone Plot gives a new closet, as a plain rule he can read and change (owner, 2026-11-16: "it depends on
 * the job"). Tallied from the rebuilt EDC jobs with two or more closets (docs/research/licences-by-maker.md, part 2):
 *
 * - The closet's wall is existing: the closet is already on the owner's network, so its link to the main closet is
 *   the owner's cable. Plot draws it Existing (By Others) and buys none. Hillsdale gap 14, St Leo's gap 3, Hardyston,
 *   Trenton CHS, Watchung (6 owner backbones), Varisco gap 6, Alpine gap 2 and Manchester phase 3 gap 16 (both had a
 *   new CAT6 invented and removed by hand).
 * - The wall is new plywood: a new closet EDC builds, so EDC pulls the uplink. One CAT6 (A1) in one building, 6-strand
 *   OM3 fiber (N1) between buildings (Isaiah, 2026-10-02). Davion IDF 3, Kent Place IDF FH, Rocket, Mountain Lakes HS,
 *   Spectrum 360, YMCA Camp Mason.
 * - Separate schools on one job (`riser sites separate`): no backbone between buildings (Hazlet gap 3, Mountainside 9,
 *   South Amboy 17, Elmwood Park, Adelphi), already in riserInStep.
 *
 * Schneider's sets in the repo draw every IDF's backbone to the MDF on the riser (SE-011 SEC-C01) and buy fiber on a
 * big new building (550 Madison: N1/N2, 12 strand), with the closet switch "SW (By Others)" by default; none says who
 * furnishes a backbone between existing closets, so the existing-wall half rests on EDC's jobs alone. The cable
 * follows Isaiah's 2026-10-02 rule (typicals-decisions.md): CAT6 to the existing switch, fiber when EDC pulls it.
 */
export type BackboneRuleHost = {
  readonly closets?: readonly { readonly id: string; readonly name: string; readonly building?: string; readonly kind?: string }[];
  readonly overrides?: Overrides;
};

/** Plot's rule for a closet's backbone: the owner's (existing wall) or a new one EDC pulls. */
export function backboneRuleExisting(host: BackboneRuleHost, fromClosetId: string): boolean {
  return closetChoiceOf(host as never, fromClosetId)?.wall === "existing";
}

/** The words that say why Plot picked this backbone, or null when it is his own. */
export function backboneRuleWords(host: BackboneRuleHost, backbone: Pick<Backbone, "fromClosetId" | "toClosetId" | "pick" | "existing">): string | null {
  if (!backbone.pick) return null;
  const from = host.closets?.find((closet) => closet.id === backbone.fromClosetId);
  const to = host.closets?.find((closet) => closet.id === backbone.toClosetId);
  if (!from || !to) return null;
  if (backbone.existing) return `${from.name}'s wall is existing, so it is already on the owner's network: the backbone to ${to.name} is theirs, Existing (By Others), and nothing is bought`;
  if (from.kind === "pole") return `${from.name} is a pole enclosure out on the site, so EDC pulls new 6-strand OM3 fiber (N1) to ${to.name}, into the pole switch's SFP port`;
  if (sameBuilding(from.building ?? "", to.building ?? "")) return `${from.name} is a new closet in ${to.name}'s building, so EDC pulls one new CAT6 (A1) to ${to.name}`;
  return `${from.name} is a new closet in another building from ${to.name}, so EDC pulls new 6-strand OM3 fiber (N1) to ${to.name}`;
}

/** How to change Plot's pick, said after the rule. */
export function backboneChangeWords(closetName: string): string {
  return `Change it: plot closet edit <job> "${closetName}" --backbone existing|none|new`;
}

/**
 * After a closet's wall changes: each backbone still on Plot's pick follows the rule again (Existing (By Others) on an
 * existing wall, new on a new one). A backbone he changed keeps his choice.
 */
export function backbonePicksInStep<H extends BackboneRuleHost & { readonly riser?: { readonly backbones?: readonly Backbone[] } }>(before: H, after: H): H {
  if (after.overrides === before.overrides && after.closets === before.closets) return after;
  const backbones = after.riser?.backbones;
  if (!backbones?.some((item) => item.pick)) return after;
  let changed = false;
  const next = backbones.map((item) => {
    if (!item.pick) return item;
    const existing = backboneRuleExisting(after, item.fromClosetId);
    if (existing === (item.existing === true)) return item;
    changed = true;
    const { existing: _was, ...rest } = item;
    return existing ? { ...rest, existing: true as const } : rest;
  });
  return changed ? { ...after, riser: { ...after.riser, backbones: next } } : after;
}
