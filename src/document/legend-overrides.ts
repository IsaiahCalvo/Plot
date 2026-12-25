import { overridesOf, type OverrideHost } from "./overrides.ts";

/**
 * His words and his order for a Legend symbol row (BUILD-PLAN slice 15),
 * kept in the one overrides store beside the row's hidden flag:
 * `legend/symbol/<block id>/words` and `legend/symbol/<block id>/order`.
 *
 * The order is a sort key, not a slot: Plot sorts the rows by it, and a row
 * he never moved sorts by its place in the Stencil (0, 1, 2 ...). Moving a
 * row writes only that row's key, halfway between its new neighbours, so one
 * move is one change with its own Reset.
 */

const LEGEND_ROW = "legend/symbol/";

export const LEGEND_WORDS_MAX = 120;

export const legendWordsKey = (blockId: string): string => `${LEGEND_ROW}${blockId}/words`;
export const legendOrderKey = (blockId: string): string => `${LEGEND_ROW}${blockId}/order`;
/** His words for one printed row of a Block that prints several (a dome and a PTZ): `legend/symbol/<block id>~<symbol>/words`. */
export const legendLineWordsKey = (blockId: string, symbol: string): string => `${LEGEND_ROW}${blockId}~${symbol}/words`;

/** The Block a Legend override's item names: "<block id>" or "<block id>~<symbol>". */
export const legendItemBlock = (item: string): string => item.split("~")[0] ?? item;

/** His words for a row, or undefined: Plot's words. */
export function legendRowWords(host: OverrideHost, blockId: string): string | undefined {
  const value = overridesOf(host)[legendWordsKey(blockId)]?.value;
  return typeof value === "string" && value.trim() ? value : undefined;
}

/** His words for one printed row, or undefined. */
export function legendLineWords(host: OverrideHost, blockId: string, symbol: string): string | undefined {
  const all = overridesOf(host);
  // Words saved before corner letters joined the key ("keypad" became "keypad~/K") still apply.
  const value = all[legendLineWordsKey(blockId, symbol)]?.value ?? all[legendLineWordsKey(blockId, symbol.replace(/~[^@]*/, ""))]?.value;
  return typeof value === "string" && value.trim() ? value : undefined;
}

/** His sort key for a row, or undefined: the row keeps its Stencil place. */
export function legendRowOrder(host: OverrideHost, blockId: string): number | undefined {
  const value = overridesOf(host)[legendOrderKey(blockId)]?.value;
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

/** True when he changed this row in any way: hidden, words or place. */
export function legendRowChanged(host: OverrideHost, blockId: string): boolean {
  const all = overridesOf(host);
  return [`${LEGEND_ROW}${blockId}/hidden`, legendWordsKey(blockId), legendOrderKey(blockId)].some((key) => key in all);
}

/** Every key he set on this row, for "Use Plot's value". */
export function legendRowKeys(host: OverrideHost, blockId: string): string[] {
  const all = overridesOf(host);
  return [`${LEGEND_ROW}${blockId}/hidden`, legendWordsKey(blockId), legendOrderKey(blockId)].filter((key) => key in all);
}

/** Words he typed, cleaned: one line, trimmed. Blank means Plot's words again. */
export function cleanLegendWords(words: string): string | undefined {
  const one = words.replace(/\s+/g, " ").trim();
  if (!one) return undefined;
  if (one.length > LEGEND_WORDS_MAX) throw new Error(`Keep a Legend row to ${LEGEND_WORDS_MAX} characters`);
  return one;
}

export type OrderedRow = { readonly blockId: string; readonly key: number };

/** The rows in printed order: by sort key, then by Stencil place. */
export function sortLegendRows<R extends { readonly blockId: string }>(host: OverrideHost, rows: readonly R[], stencilIndex: (blockId: string) => number): R[] {
  const keyOf = (row: R): number => legendRowOrder(host, row.blockId) ?? stencilIndex(row.blockId);
  return [...rows].sort((a, b) => keyOf(a) - keyOf(b) || stencilIndex(a.blockId) - stencilIndex(b.blockId));
}

/**
 * The sort keys to write so `blockId` lands at `to` (0-based) in `rows`
 * (printed order, keys included). Usually one key: halfway between the new
 * neighbours. When two neighbours share a key there is no room between them,
 * so every row gets its place as its key (a rare full rewrite).
 */
export function legendOrderWrites(rows: readonly OrderedRow[], blockId: string, to: number): Map<string, number> {
  const from = rows.findIndex((row) => row.blockId === blockId);
  if (from < 0) throw new Error("That row is not on the Legend");
  const rest = rows.filter((row) => row.blockId !== blockId);
  const at = Math.max(0, Math.min(rest.length, Math.round(to)));
  if (at === from) return new Map();
  const before = rest[at - 1];
  const after = rest[at];
  let key: number;
  if (!before && !after) return new Map();
  if (!before) key = after!.key - 1;
  else if (!after) key = before.key + 1;
  else key = (before.key + after.key) / 2;
  key = Math.round(key * 1e6) / 1e6;
  const roomy = (!before || key > before.key) && (!after || key < after.key);
  if (roomy) return new Map([[blockId, key]]);
  const order = [...rest.slice(0, at).map((row) => row.blockId), blockId, ...rest.slice(at).map((row) => row.blockId)];
  return new Map(order.map((id, index) => [id, index]));
}
