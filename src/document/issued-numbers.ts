import type { SetIssue } from "./front-matter.ts";

/**
 * The number each Device's cable tags went out with in the set's last issue (CR-D-01-07 gives 7),
 * by Device id. Bughunt 32: a door that can't have its own number (the intercom IC-1-01 is door
 * D-1-07, since CR-1-01 holds 01) keeps the number it went out with, so a door added later takes
 * the next free number and an issued door, and its labels, stay put. Empty before the first issue,
 * or for an issue recorded before Plot kept its tags. Made by Claude 2026-10-14; Isaiah may overrule.
 */

export type HeldNumbers = ReadonlyMap<string, number>;

const NONE: HeldNumbers = new Map();
const cache = new WeakMap<readonly SetIssue[], HeldNumbers>();

/** The number most of a Device's tags end in; none when they disagree evenly. */
function numberOf(tags: readonly string[]): number | null {
  const counts = new Map<number, number>();
  for (const tag of tags) {
    const match = /-(\d+)$/.exec(tag.trim());
    if (match) counts.set(Number(match[1]), (counts.get(Number(match[1])) ?? 0) + 1);
  }
  const ranked = [...counts].sort((a, b) => b[1] - a[1]);
  if (ranked.length === 0 || (ranked.length > 1 && ranked[0]![1] === ranked[1]![1])) return null;
  return ranked[0]![0];
}

export function issuedNumbers(host: { readonly issues?: readonly SetIssue[] }): HeldNumbers {
  const issues = host.issues;
  if (!issues || issues.length === 0) return NONE;
  const hit = cache.get(issues);
  if (hit) return hit;
  const tags = issues.at(-1)?.cableTags;
  const out = new Map<string, number>();
  for (const [deviceId, list] of Object.entries(tags ?? {})) {
    const n = numberOf(list);
    if (n !== null) out.set(deviceId, n);
  }
  cache.set(issues, out);
  return out;
}
