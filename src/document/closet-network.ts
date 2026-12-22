import type { Closet as LinkCloset } from "./links/types.ts";
import type { ClosetSetting, NetworkBy } from "./wall-fields/closets.ts";
import { choiceKey, choiceKeyParts, closetChoiceOf, setRecorderNetwork } from "./wall-fields/closet-choices.ts";
import { overridesOf, withOverride, type Overrides } from "./overrides.ts";
import type { WallFieldHost } from "./wall-fields/closets.ts";
import { jobKeyLessPlotPages } from "./job-key.ts";
import { sharedAnswer } from "./set-schedules/device-reads.ts";

/**
 * Who furnishes a closet's switch, rack, UPS and PDU: one setting (ruling
 * 2026-10-03). The closet card's "By you / By others" choice and the riser's
 * "SW (By Others)" or "SW (By Contractor)" words in the closet's Inside field
 * are the same thing. Plot is sold to any contractor, so the words name none;
 * an old job's "SW (By EDC)" still reads as the contractor's and prints as
 * "SW (By Contractor)" (KAL-612 fix 168, as fix 160 did for the other words).
 * Setting one rewrites the other, and G02, the riser, the Patching Schedule,
 * the parts list and Land all read `closetNetworkBy`.
 *
 * Read order: the choice made in the closet card (the overrides store,
 * `wall/<closet>/choice/network`),
 * else the riser's SW words, else Schneider's default "SW (By Others)".
 * Inside words with no SW entry at all mean the contractor's, as G02 always
 * drew. A closet Plot finds from the plan (no closets of its own) has no riser
 * words, so it is the contractor's until he says otherwise.
 *
 * Plot's "SW (By Others)" gives way in a closet whose recorder EDC supplies
 * for new non-Verkada cameras: that camera system is EDC's own network
 * (Del Campo, blind test 03; Covenant House 70; Lake Parsippany FD 80;
 * Brandywine 160). His choice, or the recorder set by others, still wins.
 */

export const DEFAULT_SWITCH_ENTRY = "SW (By Others)";

const SW = /^\s*SW\b/i;

/**
 * The riser words for a switch the owner furnishes and you install (`gear set <closet> SW-1 --by owner`), as the
 * BOM's "(owner furnished, contractor installs)". Set 10 job 03 (Ravenwood ES) E504: "PoE switch (ASD furnished,
 * contractor installs)"; round 2 bug B3: C01 still drew "SW (by others)" after `--by owner`.
 */
export const OWNER_SWITCH_ENTRY = "SW (Owner furnished, contractor installs)";

/** "SW (By Others)" or the owner's -> others, "SW", "SW (By Contractor)" or an old "SW (By EDC)" -> edc, no SW entry -> null. */
export function switchByOfContents(contents: readonly string[] | undefined): NetworkBy | null {
  const entry = (contents ?? []).find((item) => SW.test(item));
  if (entry === undefined) return null;
  // An owner-furnished box reads by others everywhere else (gear-actions.ts): off the contractor's purchase.
  return /by\s+others|owner\s+furnished/i.test(entry) ? "others" : "edc";
}

/** The riser words for a switch: "SW (By Others)" or "SW (By Contractor)". */
export function switchEntry(by: NetworkBy): string {
  return by === "others" ? DEFAULT_SWITCH_ENTRY : "SW (By Contractor)";
}

/** An old job's "SW (By EDC)" in the riser words reads "SW (By Contractor)": app words name no contractor. */
function withoutCompanyName(contents: readonly string[]): readonly string[] {
  return contents.some((item) => SW.test(item) && /\bby\s+edc\b/i.test(item)) ? contents.map((item) => (SW.test(item) && /\bby\s+edc\b/i.test(item) ? switchEntry("edc") : item)) : contents;
}

/** True when he set a switch in this closet owner furnished (`gear set ... --by owner`): rack switches sw1, sw2 and an enclosure's. */
function ownerSwitch(host: NetworkHost, closetId: string): boolean {
  const prefix = `wall/${keyOf(closetId)}/`;
  return Object.entries(overridesOf(host)).some(([key, entry]) => key.startsWith(prefix) && /^(?:sw\d+|switch(?::\d+)?)\/ownerFurnished$/.test(key.slice(prefix.length)) && entry?.value === true);
}

/** The Inside words with the switch entry set to `by`; added at the end when there is none. Same list back when it already agrees. */
export function withSwitchBy(contents: readonly string[], by: NetworkBy): readonly string[] {
  if (switchByOfContents(contents) === by) return contents;
  const index = contents.findIndex((item) => SW.test(item));
  if (index < 0) return [...contents, switchEntry(by)];
  return contents.map((item, at) => (at === index ? switchEntry(by) : item));
}

export type NetworkHost = {
  readonly closets?: readonly Pick<LinkCloset, "id" | "contents">[];
  /** His choices sit in the one store (wall-fields/closet-choices.ts). */
  readonly overrides?: Overrides;
};

/** His choices for a closet, from the store; undefined when every one is Plot's. */
export function closetSettingOf(host: NetworkHost, closetId: string): ClosetSetting | undefined {
  return closetChoiceOf(host, closetId);
}

/** Who furnishes this closet's network gear. */
export function closetNetworkBy(host: NetworkHost, closetId: string): NetworkBy {
  const chosen = closetSettingOf(host, closetId)?.network;
  if (chosen) return chosen;
  const closet = (host.closets ?? []).find((item) => item.id === closetId);
  if (!closet) return "edc";
  const by = switchByOfContents(closet.contents ?? [DEFAULT_SWITCH_ENTRY]) ?? "edc";
  return by === "others" && recorderClosets(host).has(closet.id) ? "edc" : by;
}

/** wall-fields/gear.ts hands in its rule, so this module imports none of the wall fields (an import loop there broke start-up order). */
let edcRecorderClosets: ((host: WallFieldHost) => ReadonlySet<string>) | null = null;
export function setEdcRecorderClosets(rule: (host: WallFieldHost) => ReadonlySet<string>): void {
  edcRecorderClosets = rule;
}

const recorderCache = new WeakMap<object, ReadonlySet<string>>();
const finding = new WeakSet<object>();
let depth = 0;

/** True while the recorder closets are being found: a closet plan read then has the raw riser words, so it must not be kept. */
export function findingRecorderClosets(): boolean {
  return depth > 0;
}

/** True while this very job's recorder closets are being found: its closets read their riser words as they are. */
export function findingRecorderClosetsOf(host: object): boolean {
  return finding.has(host);
}

/** The closets whose recorder EDC supplies (wall-fields/gear.ts), once per document. Finding them reads the closets again, which then take the riser words as they are. */
function recorderClosets(host: NetworkHost): ReadonlySet<string> {
  const full = host as Partial<WallFieldHost>;
  // A partial host (the riser's closets only, a Device being dropped) cannot say: the riser words stand.
  if (!edcRecorderClosets || !full.devices || !full.stencil || !full.typicals || !full.cableTypes || finding.has(host)) return new Set();
  const known = recorderCache.get(host);
  if (known) return known;
  const found = sharedRecorders(host as WallFieldHost);
  recorderCache.set(host, found);
  return found;
}

/** Found once per job, not once per schedule: it reads every Device's home (KAL-981). */
const sharedRecorders = sharedAnswer((host: WallFieldHost): ReadonlySet<string> => {
  finding.add(host);
  depth += 1;
  try {
    return edcRecorderClosets!(host);
  } finally {
    finding.delete(host);
    depth -= 1;
  }
}, jobKeyLessPlotPages);

export function closetSwitchByOthers(host: NetworkHost, closetId: string): boolean {
  return closetNetworkBy(host, closetId) === "others";
}

// Plot's own network choice for a closet follows the same rule, so choosing "by others" there is kept as his choice.
setRecorderNetwork((host, closetKey) => recorderClosets(host).has(closetKey));

/** The Inside words as the riser prints them: the switch entry follows the closet card's choice. */
export function closetContentsOf(host: NetworkHost, closet: Pick<LinkCloset, "id" | "contents">, fallback: readonly string[]): readonly string[] {
  const contents = withoutCompanyName(closet.contents ?? fallback);
  const chosen = closetSettingOf(host, closet.id)?.network;
  const base = chosen ? withSwitchBy(contents, chosen) : switchByOfContents(contents) === "others" && recorderClosets(host).has(closet.id) ? withSwitchBy(contents, "edc") : contents;
  // The switch's own owner-furnished mark wins over the closet's choice: it names that one box (set 10 job 03 bug B3).
  if (!ownerSwitch(host, closet.id)) return base;
  const at = base.findIndex((item) => SW.test(item));
  return at < 0 ? [...base, OWNER_SWITCH_ENTRY] : base.map((item, index) => (index === at ? OWNER_SWITCH_ENTRY : item));
}

/** A closet id any case and spacing, as the wall fields key closets (closetKeyOf). */
function keyOf(id: string): string {
  return id.trim().replace(/\s+/g, " ").toLowerCase();
}

type SyncHost = { readonly closets?: readonly LinkCloset[]; readonly overrides?: Overrides };

/** The closet's Inside words with the switch entry saying `by`. */
function withContents<H extends SyncHost>(host: H, closetKey: string, by: NetworkBy): H {
  const closets = host.closets ?? [];
  const at = closets.findIndex((closet) => closet.id === closetKey || keyOf(closet.id) === keyOf(closetKey));
  if (at < 0) return host;
  const closet = closets[at]!;
  const contents = withSwitchBy(closet.contents ?? [DEFAULT_SWITCH_ENTRY], by);
  if (contents === closet.contents) return host;
  return { ...host, closets: closets.map((item, index) => (index === at ? { ...item, contents } : item)) };
}

/** After the closet card's choice: the closet's Inside words say the same, in the same undo step. */
export function syncContentsToSetting<H extends SyncHost>(host: H, closetKey: string, by: NetworkBy): H {
  return withContents(host, closetKey, by);
}

/** After "Use Plot's choice" on the network gear: the Inside words go back to Plot's "SW (By Others)". */
export function syncContentsAfterReset<H extends SyncHost>(host: H, keys: readonly string[]): H {
  return keys.reduce((next, key) => {
    const parts = choiceKeyParts(key);
    return parts?.prop === "network" ? withContents(next, parts.closetKey, "others") : next;
  }, host);
}

/** After he types the Inside words: the closet card's choice follows their SW entry (none or "by others" is Plot's). */
export function syncSettingToContents<H extends SyncHost>(host: H, closetId: string): H {
  const closet = (host.closets ?? []).find((item) => item.id === closetId);
  if (!closet?.contents) return host;
  const by = switchByOfContents(closet.contents);
  const key = choiceKey(closet.id, "network");
  const value = by === "edc" ? "edc" : undefined;
  const now = overridesOf(host)[key]?.value;
  if (now === value) return host;
  return withOverride(host, key, value);
}
