/**
 * One store for every hand change to a page Plot draws (ux-architecture
 * slice 8, generated-pages.md): `PlotDocument.overrides`, keyed
 * `<recipe>/<item key>/<prop>`. Plot draws its value; a change he makes is
 * kept here, survives every redraw, and resets to Plot's value in one click.
 *
 * Today it holds the riser labels he dragged (`riser/group/<group key>/offset`) or retyped (`/words`)
 * and the Legend rows he hid or added (`legend/symbol/<block id>/hidden`),
 * reworded (`/words`) or moved (`/order`, legend-overrides.ts).
 * A PLT from before kept these in `riser.labelOffsets` and the front record's
 * `legendHidden` and `legendAdded`; they move here when it opens.
 */

export type OverrideBy = "desk" | "cli";
export type Override = { readonly value: unknown; readonly by: OverrideBy; readonly at: string };
export type Overrides = Readonly<Record<string, Override>>;
export type OverrideHost = { readonly overrides?: Overrides };
export type LabelOffset = { readonly dxIn: number; readonly dyIn: number };

const RISER_LABEL = "riser/group/";
const RISER_CLOSET = "riser/closet/";
const LEGEND_ROW = "legend/symbol/";

export const riserLabelKey = (groupKey: string): string => `${RISER_LABEL}${groupKey}/offset`;
export const riserWordsKey = (groupKey: string): string => `${RISER_LABEL}${groupKey}/words`;
export const riserClosetPlaceKey = (closetId: string): string => `${RISER_CLOSET}${closetId}/at`;
export const riserClosetOrderKey = (closetId: string): string => `${RISER_CLOSET}${closetId}/order`;
export const legendRowKey = (blockId: string): string => `${LEGEND_ROW}${blockId}/hidden`;

/**
 * Is this hand value only where a thing sits on its page: a riser label or closet he dragged, a box he moved on
 * a wall layout? Such a value changes that one drawing and no table, page count or Sheet name.
 */
export const isPlaceKey = (key: string): boolean => (key.startsWith("wall/") && key.endsWith("/offset")) || (key.startsWith(RISER_LABEL) && key.endsWith("/offset")) || (key.startsWith(RISER_CLOSET) && key.endsWith("/at"));

const placeFree = new WeakMap<object, Overrides | undefined>();
let lastFree: Overrides | undefined;

/**
 * The hand values less the ones that only place a thing (`isPlaceKey`), or undefined when none are left. Two
 * lists that differ in places alone give the very same object, so a cache keyed on it holds through a drag or
 * an arrow nudge: each nudge of a wall box laid the Enclosure Schedule and every panel page out again, 280 ms a
 * press on a 44 box wall (Cape May PD G02, hand walk 2026-11-10).
 */
export function placeFreeOverrides(overrides: Overrides | undefined): Overrides | undefined {
  if (!overrides) return undefined;
  if (placeFree.has(overrides)) return placeFree.get(overrides);
  const names = Object.keys(overrides).filter((name) => !isPlaceKey(name));
  const was = lastFree;
  let free: Overrides | undefined;
  if (names.length === 0) free = undefined;
  else if (was && Object.keys(was).length === names.length && names.every((name) => was[name] === overrides[name])) free = was;
  else free = Object.fromEntries(names.map((name) => [name, overrides[name]!]));
  if (free) lastFree = free;
  placeFree.set(overrides, free);
  return free;
}

/** Do two lists of hand values differ only in where things sit? */
export const sameButPlaces = (a: Overrides | undefined, b: Overrides | undefined): boolean => a === b || placeFreeOverrides(a) === placeFreeOverrides(b);

/** A key's three parts. The item key sits between the first and last slash, so it may hold slashes itself. */
export function overrideParts(key: string): { recipe: string; kind: string; item: string; prop: string } | null {
  const first = key.indexOf("/");
  const last = key.lastIndexOf("/");
  if (first <= 0 || last <= first + 1 || last === key.length - 1) return null;
  const rest = key.slice(first + 1, last);
  const slash = rest.indexOf("/");
  if (slash <= 0) return null;
  return { recipe: key.slice(0, first), kind: rest.slice(0, slash), item: rest.slice(slash + 1), prop: key.slice(last + 1) };
}

export function overridesOf(host: OverrideHost): Overrides {
  return host.overrides ?? {};
}

/** The host with one hand value set, or dropped (`value` undefined): Plot's value again. */
export function withOverride<H extends OverrideHost>(host: H, key: string, value: unknown, by: OverrideBy = "desk", now: Date = new Date()): H {
  const all = overridesOf(host);
  if (value === undefined && !(key in all)) return host;
  const { [key]: _was, ...rest } = all;
  const next: Record<string, Override> = value === undefined ? rest : { ...rest, [key]: { value, by, at: now.toISOString() } };
  const { overrides: _old, ...base } = host;
  return (Object.keys(next).length > 0 ? { ...base, overrides: next } : base) as H;
}

/**
 * How far a riser label or closet may sit from where Plot draws it (in). The inside of a Viewport is an endless
 * canvas (Isaiah, Nov 10), so this is only a guard against a typed slip, far past any Sheet.
 */
export const RISER_MOVE_MAX_IN = 100;

const isOffset = (value: unknown): value is LabelOffset => {
  if (typeof value !== "object" || value === null) return false;
  const { dxIn, dyIn } = value as Record<string, unknown>;
  return typeof dxIn === "number" && typeof dyIn === "number" && Number.isFinite(dxIn) && Number.isFinite(dyIn) && Math.abs(dxIn) <= RISER_MOVE_MAX_IN && Math.abs(dyIn) <= RISER_MOVE_MAX_IN;
};

/** The riser labels he dragged, by group key: inches off where Plot puts them. */
export function riserLabelOffsets(host: OverrideHost): Readonly<Record<string, LabelOffset>> {
  const out: Record<string, LabelOffset> = {};
  for (const [key, item] of Object.entries(overridesOf(host))) {
    if (!key.startsWith(RISER_LABEL) || !key.endsWith("/offset") || !isOffset(item.value)) continue;
    out[key.slice(RISER_LABEL.length, -"/offset".length)] = { dxIn: item.value.dxIn, dyIn: item.value.dyIn };
  }
  return out;
}

/** The riser labels he retyped, by group key: his words, one line per line. */
export function riserLabelWords(host: OverrideHost): Readonly<Record<string, string>> {
  const out: Record<string, string> = {};
  for (const [key, item] of Object.entries(overridesOf(host))) {
    if (!key.startsWith(RISER_LABEL) || !key.endsWith("/words") || typeof item.value !== "string" || !item.value.trim()) continue;
    out[key.slice(RISER_LABEL.length, -"/words".length)] = item.value;
  }
  return out;
}

/** The closets he dragged on the riser, by closet id: inches off where Plot draws them. */
export function riserClosetPlaces(host: OverrideHost): Readonly<Record<string, LabelOffset>> {
  const out: Record<string, LabelOffset> = {};
  for (const [key, item] of Object.entries(overridesOf(host))) {
    if (!key.startsWith(RISER_CLOSET) || !key.endsWith("/at") || !isOffset(item.value)) continue;
    out[key.slice(RISER_CLOSET.length, -"/at".length)] = { dxIn: item.value.dxIn, dyIn: item.value.dyIn };
  }
  return out;
}

/** Where he put each closet among the closets on its floor, by closet id: a sort key, left to right. */
export function riserClosetOrders(host: OverrideHost): Readonly<Record<string, number>> {
  const out: Record<string, number> = {};
  for (const [key, item] of Object.entries(overridesOf(host))) {
    if (!key.startsWith(RISER_CLOSET) || !key.endsWith("/order") || typeof item.value !== "number" || !Number.isFinite(item.value)) continue;
    out[key.slice(RISER_CLOSET.length, -"/order".length)] = item.value;
  }
  return out;
}

/** His hand choice for one Legend row: true hidden, false shown, undefined Plot's (shown once placed). */
export function legendRowHidden(host: OverrideHost, blockId: string): boolean | undefined {
  const value = overridesOf(host)[legendRowKey(blockId)]?.value;
  return typeof value === "boolean" ? value : undefined;
}

/** Every Legend row he changed, by block id. */
export function legendRowChanges(host: OverrideHost): { blockId: string; hidden: boolean }[] {
  return Object.entries(overridesOf(host)).flatMap(([key, item]) =>
    key.startsWith(LEGEND_ROW) && key.endsWith("/hidden") && typeof item.value === "boolean" ? [{ blockId: key.slice(LEGEND_ROW.length, -"/hidden".length), hidden: item.value }] : [],
  );
}

/**
 * Reset one hand change, or several in one step ("Reset all", `plot override
 * clear`); or set one (a wall layout box, gear-overrides.ts, which checks the
 * value before it builds the action; `value` undefined drops it).
 */
export type OverrideAction =
  | { readonly type: "resetOverride"; readonly key: string }
  | { readonly type: "resetOverrides"; readonly keys: readonly string[] }
  | { readonly type: "setOverride"; readonly key: string; readonly value?: unknown; readonly by?: OverrideBy };

export const OVERRIDE_ACTION_LABELS: Record<OverrideAction["type"], string> = {
  resetOverride: "Use Plot's value",
  resetOverrides: "Use Plot's values",
  setOverride: "Hand change",
};

export class OverrideError extends Error {
  readonly name = "OverrideError";
}

export function isOverrideAction(action: { readonly type: string }): action is OverrideAction {
  return action.type === "resetOverride" || action.type === "resetOverrides" || action.type === "setOverride";
}

export function applyOverrideAction<H extends OverrideHost>(host: H, action: OverrideAction): H {
  if (action.type === "setOverride") {
    if (overrideParts(action.key) === null) throw new OverrideError(`Plot can't keep a change under ${action.key}`);
    return withOverride(host, action.key, action.value, action.by ?? "desk");
  }
  const all = overridesOf(host);
  const keys = action.type === "resetOverride" ? [action.key] : [...new Set(action.keys)];
  if (keys.length === 0) throw new OverrideError("Pick a change to reset");
  const gone = keys.filter((key) => !(key in all));
  if (gone.length > 0) throw new OverrideError(`Plot has no change ${gone[0]}. It may be reset already.`);
  return keys.reduce((next, key) => withOverride(next, key, undefined), host);
}

const record = (value: unknown): Record<string, unknown> | null => (typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null);
const strings = (value: unknown): string[] => (Array.isArray(value) ? value.filter((item): item is string => typeof item === "string" && item !== "") : []);

/** A saved value Plot can use for its key; anything else is dropped. */
function usable(key: string, value: unknown): boolean {
  if (key.startsWith(RISER_CLOSET)) {
    // Where he dragged the closet on the riser, or its place among the closets on its floor.
    if (key.endsWith("/at")) return isOffset(value);
    return key.endsWith("/order") && typeof value === "number" && Number.isFinite(value);
  }
  if (key.startsWith(RISER_LABEL)) {
    if (key.endsWith("/offset")) return isOffset(value);
    // His words for a riser label: a few short lines.
    return key.endsWith("/words") && typeof value === "string" && value.trim() !== "" && value.length <= 400;
  }
  if (key.startsWith(LEGEND_ROW)) {
    if (key.endsWith("/hidden")) return typeof value === "boolean";
    // His words for a row (slice 15), and its place: a sort key among the rows (legend-overrides.ts).
    if (key.endsWith("/words")) return typeof value === "string" && value.trim() !== "" && value.length <= 120;
    if (key.endsWith("/order")) return typeof value === "number" && Number.isFinite(value);
    return false;
  }
  return overrideParts(key) !== null && value !== undefined;
}

/**
 * The store as saved, with what a PLT from before kept elsewhere moved in:
 * `riser.labelOffsets`, and the front record's `legendHidden` (rows hidden)
 * and `legendAdded` (rows shown with none placed). A saved store wins.
 */
export function parseOverrides(raw: Record<string, unknown>): Overrides | undefined {
  const stamp = record(raw.project)?.updatedAt;
  const at = typeof stamp === "string" ? stamp.slice(0, 40) : new Date(0).toISOString();
  const out: Record<string, Override> = {};
  const old = (key: string, value: unknown): void => {
    if (usable(key, value)) out[key] = { value, by: "desk", at };
  };
  for (const [group, offset] of Object.entries(record(record(raw.riser)?.labelOffsets) ?? {})) {
    const item = record(offset);
    if (item) old(riserLabelKey(group), { dxIn: item.dxIn, dyIn: item.dyIn });
  }
  const front = record(raw.front);
  for (const id of strings(front?.legendHidden)) old(legendRowKey(id), true);
  for (const id of strings(front?.legendAdded)) old(legendRowKey(id), false);
  for (const [key, item] of Object.entries(record(raw.overrides) ?? {})) {
    const saved = record(item);
    if (!saved || !usable(key, saved.value)) continue;
    out[key] = { value: saved.value, by: saved.by === "cli" ? "cli" : "desk", at: typeof saved.at === "string" ? saved.at.slice(0, 40) : at };
  }
  return Object.keys(out).length > 0 ? out : undefined;
}
