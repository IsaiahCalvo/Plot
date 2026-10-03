import type { Closet as LinkCloset } from "./links/types.ts";
import type { ClosetSetting, NetworkBy } from "./wall-fields/closets.ts";

/**
 * Who furnishes a closet's switch, rack, UPS and PDU: one setting (ruling
 * 2026-10-03). The closet card's "By EDC / By others" choice and the riser's
 * "SW (By Others)" words in the closet's Inside field are the same thing.
 * Setting one rewrites the other, and G02, the riser, the Patching Schedule,
 * the parts list and Land all read `closetNetworkBy`.
 *
 * Read order: the choice made in the closet card (Project.closetSettings),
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
  readonly closetSettings?: readonly ClosetSetting[];
};

/** The setting key of a closet id: the wall fields key settings lowercased (closetKeyOf). */
function keyOf(id: string): string {
  return id.trim().replace(/\s+/g, " ").toLowerCase();
}

export function closetSettingOf(host: NetworkHost, closetId: string): ClosetSetting | undefined {
  const key = keyOf(closetId);
  return (host.closetSettings ?? []).find((setting) => setting.key === key || setting.key === closetId);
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

type SyncHost = { readonly closets?: readonly LinkCloset[]; readonly closetSettings?: readonly ClosetSetting[] };

/** After the closet card's choice: the closet's Inside words say the same, in the same undo step. */
export function syncContentsToSetting<H extends SyncHost>(host: H, closetKey: string): H {
  const setting = closetSettingOf(host, closetKey);
  const closets = host.closets ?? [];
  const at = closets.findIndex((closet) => closet.id === closetKey || keyOf(closet.id) === keyOf(closetKey));
  if (!setting?.network || at < 0) return host;
  const closet = closets[at]!;
  const contents = withSwitchBy(closet.contents ?? [DEFAULT_SWITCH_ENTRY], setting.network);
  if (contents === closet.contents) return host;
  return { ...host, closets: closets.map((item, index) => (index === at ? { ...item, contents } : item)) };
}

/** After he types the Inside words: the closet card's choice follows their SW entry, or goes when there is none. */
export function syncSettingToContents<H extends SyncHost>(host: H, closetId: string): H {
  const closet = (host.closets ?? []).find((item) => item.id === closetId);
  if (!closet?.contents) return host;
  const by = switchByOfContents(closet.contents);
  const old = closetSettingOf(host, closetId);
  if ((old?.network ?? null) === by) return host;
  const key = old?.key ?? keyOf(closetId);
  const { network: _drop, ...rest } = old ?? { key };
  const next: ClosetSetting = by ? { ...rest, key, network: by } : { ...rest, key };
  return { ...host, closetSettings: [...(host.closetSettings ?? []).filter((setting) => setting !== old), next] };
}
