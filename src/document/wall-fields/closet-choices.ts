import { overridesOf, type OverrideAction, type OverrideBy, type OverrideHost, type Overrides } from "../overrides.ts";
import { SWITCH_MAKERS, type RackChoice, type SwitchMaker } from "./catalog.ts";
import type { ClosetSetting, NetworkBy, WallKind } from "./closets.ts";

/**
 * A closet's four choices (BUILD-PLAN slice 10, the leftover): the wall (new
 * plywood or existing), who furnishes the network gear, the rack, and who
 * makes the switches. Each lives in the one overrides store, like every
 * other hand change, under `wall/<closet key>/choice/wall|network|rack|switches`,
 * so it wears the "set by hand" dot, lists on the page card, in Links and in
 * `plot override list`, and goes back with "Use Plot's choice". Plot's own
 * choice is never stored: a choice equal to it drops the entry.
 *
 * A PLT from before kept these in `Project.closetSettings`; they move here
 * when it opens (`closetChoicesFromOld`).
 */

export type ChoiceProp = "wall" | "network" | "rack" | "switches";
export const CHOICE_PROPS: readonly ChoiceProp[] = ["wall", "network", "rack", "switches"];
export const CHOICE_SLOT = "choice";

export const WALLS: readonly WallKind[] = ["new", "existing"];
export const NETWORKS: readonly NetworkBy[] = ["edc", "others"];
export const RACK_CHOICES: readonly RackChoice[] = ["auto", "3", "4", "6", "6e", "10", "12", "16", "18", "18f", "25", "42", "45", "existing", "none"];

export const choiceKey = (closetKey: string, prop: ChoiceProp): string => `wall/${closetKey}/${CHOICE_SLOT}/${prop}`;

/** A store key's closet and choice, when it is one of the four. The closet key may hold a slash. */
export function choiceKeyParts(key: string): { closetKey: string; prop: ChoiceProp } | null {
  const tail = CHOICE_PROPS.find((prop) => key.endsWith(`/${CHOICE_SLOT}/${prop}`));
  if (!tail || !key.startsWith("wall/")) return null;
  const closetKey = key.slice("wall/".length, key.length - `/${CHOICE_SLOT}/${tail}`.length);
  return closetKey ? { closetKey, prop: tail } : null;
}

export function choiceValueOk(prop: ChoiceProp, value: unknown): boolean {
  if (prop === "wall") return WALLS.includes(value as WallKind);
  if (prop === "network") return NETWORKS.includes(value as NetworkBy);
  if (prop === "rack") return RACK_CHOICES.includes(value as RackChoice);
  return SWITCH_MAKERS.includes(value as SwitchMaker);
}

/**
 * Plot's choice. Network: Schneider's "SW (By Others)" for a closet of the job, EDC's for one Plot finds from the plan,
 * and EDC's for a closet of the job whose recorder EDC supplies (closet-network.ts hands that rule in as `recorderNetwork`).
 */
export function plotChoice(prop: ChoiceProp, ownCloset: boolean, host?: OverrideHost, closetKey?: string): string {
  if (prop === "wall") return "new";
  if (prop === "rack") return "auto";
  if (prop === "switches") return "aruba";
  if (ownCloset && host && closetKey && recorderNetwork?.(host, closetKey)) return "edc";
  return ownCloset ? "others" : "edc";
}

let recorderNetwork: ((host: OverrideHost, closetKey: string) => boolean) | null = null;
/** closet-network.ts hands in its rule here, so this module imports none of the wall fields. */
export function setRecorderNetwork(rule: (host: OverrideHost, closetKey: string) => boolean): void {
  recorderNetwork = rule;
}

const FIELD: Record<ChoiceProp, keyof Omit<ClosetSetting, "key">> = { wall: "wall", network: "network", rack: "rack", switches: "switchMaker" };

const cache = new WeakMap<Overrides, readonly ClosetSetting[]>();

/** Every closet's choices from the store, one record per closet key; only his choices are set. */
export function closetChoicesOf(host: OverrideHost): readonly ClosetSetting[] {
  const store = host.overrides;
  if (!store) return [];
  const hit = cache.get(store);
  if (hit) return hit;
  const byKey = new Map<string, Record<string, string>>();
  for (const [key, item] of Object.entries(overridesOf(host))) {
    const parts = choiceKeyParts(key);
    if (!parts || !choiceValueOk(parts.prop, item.value)) continue;
    const one = byKey.get(parts.closetKey) ?? { key: parts.closetKey };
    one[FIELD[parts.prop]] = item.value as string;
    byKey.set(parts.closetKey, one);
  }
  const out = [...byKey.values()] as unknown as ClosetSetting[];
  cache.set(store, out);
  return out;
}

/** The setting key of a closet id, any case and spacing (closetKeyOf). */
const norm = (id: string): string => id.trim().replace(/\s+/g, " ").toLowerCase();

/** One closet's choices: by its exact key, else by the same words in any case. */
export function closetChoiceOf(host: OverrideHost, closetKey: string): ClosetSetting | undefined {
  const all = closetChoicesOf(host);
  return all.find((one) => one.key === closetKey) ?? all.find((one) => norm(one.key) === norm(closetKey));
}

export type ChoicePatch = { readonly wall?: WallKind; readonly network?: NetworkBy; readonly rack?: RackChoice; readonly switchMaker?: SwitchMaker; readonly typed?: true };
type ChoiceHost = OverrideHost & { readonly closets?: readonly { readonly id: string }[] };

/** The store key a closet's choices sit under: a closet of the job by its id, else the room words lowercased. */
export function choiceClosetKey(host: ChoiceHost, closetKey: string): { key: string; own: boolean } {
  const own = (host.closets ?? []).find((one) => one.id === closetKey) ?? (host.closets ?? []).find((one) => norm(one.id) === norm(closetKey));
  return own ? { key: own.id, own: true } : { key: norm(closetKey), own: false };
}

/** The store actions for a patch: a choice equal to Plot's drops his entry; an unknown value is ignored. */
export function choiceActions(host: ChoiceHost, closetKey: string, patch: ChoicePatch, by: OverrideBy = "desk"): OverrideAction[] {
  const { key, own } = choiceClosetKey(host, closetKey);
  const store = overridesOf(host);
  const wants: [ChoiceProp, string | undefined][] = [["wall", patch.wall], ["network", patch.network], ["rack", patch.rack], ["switches", patch.switchMaker]];
  return wants.flatMap(([prop, value]): OverrideAction[] => {
    if (value === undefined || !choiceValueOk(prop, value)) return [];
    const at = choiceKey(key, prop);
    // A network he typed is kept even when it is Plot's own, so the set knows he said it (KAL-612 fixes 96: a closet he
    // marked on the owner's network draws no network gear on its wall layout; owners-network-drawn.ts).
    const keep = prop === "network" && patch.typed === true;
    if (!keep && value === plotChoice(prop, own, host, key)) return at in store ? [{ type: "setOverride", key: at, by }] : [];
    return store[at]?.value === value ? [] : [{ type: "setOverride", key: at, value, by }];
  });
}

/** Put Plot's choice back for one of the four, or all four. */
export function choiceResetActions(host: ChoiceHost, closetKey: string, prop?: ChoiceProp): OverrideAction[] {
  const { key } = choiceClosetKey(host, closetKey);
  const keys = (prop ? [prop] : CHOICE_PROPS).map((one) => choiceKey(key, one)).filter((one) => one in overridesOf(host));
  return keys.length ? [{ type: "resetOverrides", keys }] : [];
}

/**
 * A PLT from before: its `closetSettings` as store entries, Plot's choices
 * left out. `ownIds` are the job's closet ids (their network default is
 * "by others").
 */
export function closetChoicesFromOld(raw: unknown, ownIds: readonly string[]): { key: string; value: string }[] {
  if (!Array.isArray(raw)) return [];
  const out: { key: string; value: string }[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object" || typeof (item as { key?: unknown }).key !== "string") continue;
    const setting = item as Record<string, unknown> & { key: string };
    const own = ownIds.find((id) => id === setting.key) ?? ownIds.find((id) => norm(id) === norm(setting.key));
    const key = own ?? norm(setting.key);
    for (const prop of CHOICE_PROPS) {
      const value = setting[FIELD[prop]];
      if (choiceValueOk(prop, value) && value !== plotChoice(prop, own !== undefined)) out.push({ key: choiceKey(key, prop), value: value as string });
    }
  }
  return out;
}
