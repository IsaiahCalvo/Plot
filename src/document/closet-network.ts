import type { Closet as LinkCloset } from "./links/types.ts";
import type { ClosetSetting, NetworkBy } from "./wall-fields/closets.ts";
import { choiceKey, choiceKeyParts, closetChoiceOf } from "./wall-fields/closet-choices.ts";
import { overridesOf, withOverride, type Overrides } from "./overrides.ts";

/**
 * Who furnishes a closet's switch, rack, UPS and PDU: one setting (ruling
 * 2026-10-03). The closet card's "By EDC / By others" choice and the riser's
 * "SW (By Others)" words in the closet's Inside field are the same thing.
 * Setting one rewrites the other, and G02, the riser, the Patching Schedule,
 * the parts list and Land all read `closetNetworkBy`.
 *
 * Read order: the choice made in the closet card (the overrides store,
 * `wall/<closet>/choice/network`),
 * else the riser's SW words, else Schneider's default "SW (By Others)".
 * Inside words with no SW entry at all mean EDC's, as G02 always drew.
 * A closet Plot finds from the plan (no closets of its own) has no riser
 * words, so it is EDC's until he says otherwise.
 */

export const DEFAULT_SWITCH_ENTRY = "SW (By Others)";

const SW = /^\s*SW\b/i;

/** "SW (By Others)" -> others, "SW" or "SW (By EDC)" -> edc, no SW entry -> null. */
export function switchByOfContents(contents: readonly string[] | undefined): NetworkBy | null {
  const entry = (contents ?? []).find((item) => SW.test(item));
  if (entry === undefined) return null;
  return /by\s+others/i.test(entry) ? "others" : "edc";
}

/** The riser words for a switch: "SW (By Others)" or "SW (By EDC)". */
export function switchEntry(by: NetworkBy): string {
  return by === "others" ? DEFAULT_SWITCH_ENTRY : "SW (By EDC)";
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
  return switchByOfContents(closet.contents ?? [DEFAULT_SWITCH_ENTRY]) ?? "edc";
}

export function closetSwitchByOthers(host: NetworkHost, closetId: string): boolean {
  return closetNetworkBy(host, closetId) === "others";
}

/** The Inside words as the riser prints them: the switch entry follows the closet card's choice. */
export function closetContentsOf(host: NetworkHost, closet: Pick<LinkCloset, "id" | "contents">, fallback: readonly string[]): readonly string[] {
  const contents = closet.contents ?? fallback;
  const chosen = closetSettingOf(host, closet.id)?.network;
  return chosen ? withSwitchBy(contents, chosen) : contents;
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
