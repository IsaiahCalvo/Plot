import type { Underlay } from "./underlay.ts";

/**
 * Plan layers: the floor plan's own CAD layers, switched off on one Page, as
 * AutoCAD freezes an xref's furniture and dimensions. An architect's PDF from
 * AutoCAD or Revit keeps its layers as optional content groups, and a DXF or
 * DWG Plot opens writes one per layer (dxf-to-pdf.ts). The Underlay keeps the
 * names switched off; the desk draws without them (pdf.js), snaps skip their
 * lines, and the issued set keeps them hidden (print-underlay-pdf.ts).
 *
 * Names, not group ids: Revit repeats a name across groups, and the plan's file
 * is copied into the issued set, so a name stands for every group bearing it.
 */

/** One layer of the plan as a list shows it. `on` is how the plan's own file starts it. */
export type PlanLayer = { readonly name: string; readonly on: boolean };

/** One optional content group as a reader gives it. */
export type PdfLayerGroup = { readonly id: string; readonly name: string | null; readonly on: boolean };

/** The names switched off on this plan, or none. */
export function planLayersOff(underlay: Pick<Underlay, "layersOff"> | null | undefined): readonly string[] {
  return underlay?.layersOff ?? [];
}

/** Clean names as kept in the job: trimmed, once each, in a steady order. Empty means none. */
export function cleanLayersOff(names: readonly unknown[]): string[] {
  const kept = new Set<string>();
  for (const name of names) if (typeof name === "string" && name.trim()) kept.add(name.trim());
  return [...kept].sort((a, b) => a.localeCompare(b));
}

/** What a saved job holds, read back: a list of names, or nothing for a plan with every layer on. */
export function parseLayersOff(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const names = cleanLayersOff(value);
  return names.length > 0 ? names : undefined;
}

/** The plan with these layers off; an empty list takes the field away, so a job with every layer on reads as before. */
export function withLayersOff<T extends Underlay>(underlay: T, names: readonly string[]): T {
  const off = cleanLayersOff(names);
  const { layersOff: _was, ...rest } = underlay;
  return (off.length > 0 ? { ...rest, layersOff: off } : rest) as T;
}

/** A word for paint and cache keys: the same plan with other layers off is another picture. */
export function planLayersKey(underlay: Pick<Underlay, "layersOff"> | null | undefined): string {
  const off = planLayersOff(underlay);
  return off.length > 0 ? `|layers-off:${off.join("\u0001")}` : "";
}

/**
 * The plan's layers for the list: one row per name, in the reader's order, from the groups the page uses
 * (`used`, group ids; all when not given). A name is on in the file when any group bearing it starts on.
 */
export function groupPlanLayers(groups: readonly PdfLayerGroup[], used?: ReadonlySet<string>): PlanLayer[] {
  const out = new Map<string, boolean>();
  for (const group of groups) {
    const name = group.name?.trim();
    if (!name || (used && !used.has(group.id))) continue;
    out.set(name, (out.get(name) ?? false) || group.on);
  }
  return [...out].map(([name, on]) => ({ name, on }));
}

/** Names in the list that match `query`, any case; every one for a blank query. */
export function filterPlanLayers(layers: readonly PlanLayer[], query: string): PlanLayer[] {
  const want = query.trim().toLowerCase();
  return want ? layers.filter((layer) => layer.name.toLowerCase().includes(want)) : [...layers];
}

/**
 * The new list of names off after a change: one name on or off, or every name in `names` at once
 * (All on, All off: the filtered list when he searched). Names off that the plan no longer has stay off.
 */
export function nextLayersOff(off: readonly string[], names: readonly string[], on: boolean): string[] {
  const now = new Set(off);
  for (const name of names) {
    if (on) now.delete(name);
    else now.add(name);
  }
  return cleanLayersOff([...now]);
}
