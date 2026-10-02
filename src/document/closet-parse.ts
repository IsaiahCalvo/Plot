import { isRiserSystem, type Backbone, type RiserData } from "./closets.ts";
import type { CableItem } from "./device-links.ts";

/**
 * A saved job's Closets. A PLT from before Closets has none. Anything that
 * names a gone Closet or Device is dropped rather than refused, so one bad
 * row never keeps a job from opening.
 */

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const text = (value: unknown): string => (typeof value === "string" ? value.trim() : "");
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

function parseCables(value: unknown, cableIds: ReadonlySet<string>): CableItem[] {
  return list(value).flatMap((item) => {
    if (!isRecord(item) || !cableIds.has(text(item.cableTypeId))) return [];
    const count = typeof item.count === "number" && Number.isInteger(item.count) && item.count >= 1 ? item.count : 1;
    return [{ cableTypeId: text(item.cableTypeId), count }];
  });
}

/**
 * Integration: the Closets and floor rules are model-linking's and parse with
 * its lists (links/parse.ts). Here only the riser's own data, Project.riser:
 * the main Closet, the backbones and the hidden systems.
 */
export function parseRiserData(value: unknown, closetIds: ReadonlySet<string>, cableIds: ReadonlySet<string>): RiserData | undefined {
  if (!isRecord(value)) return undefined;
  const mainClosetId = closetIds.has(text(value.mainClosetId)) ? text(value.mainClosetId) : undefined;
  const backbones = list(value.backbones).flatMap((item): Backbone[] => {
    if (!isRecord(item) || !text(item.id)) return [];
    const from = text(item.fromClosetId);
    const to = text(item.toClosetId);
    if (!closetIds.has(from) || !closetIds.has(to) || from === to) return [];
    return [{ id: text(item.id), fromClosetId: from, toClosetId: to, cables: parseCables(item.cables, cableIds) }];
  });
  const hiddenSystems = [...new Set(list(value.hiddenSystems).filter(isRiserSystem))];
  const labelOffsets = parseOffsets(value.labelOffsets);
  return { ...(mainClosetId ? { mainClosetId } : {}), backbones, hiddenSystems, ...(labelOffsets ? { labelOffsets } : {}) };
}

/** Dragged riser labels: a finite inch offset per group key; anything else is dropped. */
function parseOffsets(value: unknown): RiserData["labelOffsets"] | undefined {
  if (!isRecord(value)) return undefined;
  const out: Record<string, { dxIn: number; dyIn: number }> = {};
  for (const [key, item] of Object.entries(value)) {
    if (!isRecord(item) || typeof item.dxIn !== "number" || typeof item.dyIn !== "number") continue;
    if (!Number.isFinite(item.dxIn) || !Number.isFinite(item.dyIn) || Math.abs(item.dxIn) > 12 || Math.abs(item.dyIn) > 12) continue;
    out[key] = { dxIn: item.dxIn, dyIn: item.dyIn };
  }
  return Object.keys(out).length > 0 ? out : undefined;
}
